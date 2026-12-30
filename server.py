#!/usr/bin/env python3
"""clipkaro standalone server — FastAPI + yt-dlp + ffmpeg. One container."""
import asyncio, hashlib, json, logging, os, re, shutil, subprocess, time, uuid
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("clipkaro")
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).parent
DATA = Path(os.environ.get("CLIPKARO_DATA", ROOT / "data"))
(DATA / "clips").mkdir(parents=True, exist_ok=True)
(DATA / "cache").mkdir(parents=True, exist_ok=True)
(DATA / "uploads").mkdir(parents=True, exist_ok=True)
INSECURE = os.environ.get("CLIPKARO_INSECURE") == "1"  # local proxy test only
MAX_CLIP = 180
app = FastAPI(title="clipkaro")
JOBS = {}
SEM = asyncio.Semaphore(2)

# YouTube often bot-blocks datacenter IPs (e.g. Render) for some player
# clients but not others, so every yt-dlp call retries across clients.
# None = yt-dlp default client mix (best formats when it works).
# PO-token-friendly clients first (mweb/tv/web_safari trigger bgutil POT),
# then android_vr / default / ios as fallbacks.
YT_CLIENTS = ["mweb", "tv", "web_safari", "android_vr", None, "ios"]
POT_BASE = os.environ.get("POT_PROVIDER_URL", "http://127.0.0.1:4416")
# POT_MODE=server (default): bgutil HTTP server on localhost (entrypoint.sh).
# POT_MODE=script: on-demand generation script — no always-on node process,
# lower peak memory on Render free 512MB if the server mode OOMs.
POT_MODE = os.environ.get("POT_MODE", "server")
POT_HOME = os.environ.get("POT_SERVER_HOME", "/app/bgutil")
YT_BLOCKED_MSG = ("YouTube is blocking this server right now. "
                  "Try again in a minute, or upload the video from your phone.")

def is_youtube(url):
    return bool(re.search(r"(youtube\.com|youtu\.be|youtube-nocookie\.com)", url or "", re.I))

def yt_video_id(url):
    m = re.search(r"(?:youtu\.be/|youtube\.com/(?:watch\?v=|shorts/|live/|embed/|v/))([A-Za-z0-9_-]{11})", url or "")
    return m.group(1) if m else None

def ytdlp_args(client=None, fast=False):
    # deno ships in the Docker image (node also accepted) so yt-dlp-ejs can
    # solve YouTube n/signature JS challenges. The bgutil PO-token provider
    # runs on localhost in the same container (see entrypoint.sh); the
    # pip plugin bgutil-ytdlp-pot-provider talks to it.
    a = ["yt-dlp", "--no-warnings", "--no-playlist",
         "--js-runtimes", "deno", "--js-runtimes", "node",
         "--retries", "1" if fast else "3",
         "--fragment-retries", "3",
         "--extractor-retries", "1" if fast else "2",
         "--socket-timeout", "15" if fast else "30",
         "--extractor-args",
         f"youtubepot-bgutilscript:server_home={POT_HOME}" if POT_MODE == "script"
         else f"youtubepot-bgutilhttp:base_url={POT_BASE}"]
    if INSECURE: a.append("--no-check-certificates")
    cookies = os.environ.get("YTDLP_COOKIES_FILE", "")
    if cookies and os.path.exists(cookies): a += ["--cookies", cookies]
    ea = []
    if client: ea.append(f"player_client={client}")
    po = os.environ.get("YTDLP_PO_TOKEN", "")
    if po: ea.append(f"po_token={po}")
    if ea: a += ["--extractor-args", "youtube:" + ";".join(ea)]
    return a

async def ytdlp_run(url, extra, timeout=120, check=None, budget=None, fast=False):
    """Run yt-dlp, retrying across YouTube player clients on failure.
    extra = args before the URL. check(rc, out, err) -> bool success override.
    Returns last (rc, out, err). Raw errors are logged, never shown to users."""
    clients = YT_CLIENTS if is_youtube(url) else [None]
    rc, out, err = 1, "", ""
    deadline = time.time() + budget if budget else None
    for client in clients:
        attempt = timeout
        if deadline:
            attempt = min(timeout, deadline - time.time())
            if attempt < 3:
                log.warning("yt-dlp budget exhausted url=%s", url); break
        try:
            rc, out, err = await run(ytdlp_args(client, fast=fast) + extra + [url], attempt)
        except HTTPException:
            log.warning("yt-dlp timeout client=%s url=%s", client or "default", url)
            rc, out, err = 1, "", "timeout"
            continue
        ok = check(rc, out, err) if check else rc == 0
        if ok:
            if client: log.info("yt-dlp ok via client=%s url=%s", client, url)
            return rc, out, err
        log.warning("yt-dlp fail client=%s rc=%s url=%s err=%s",
                    client or "default", rc, url, (err or "").strip()[-300:])
    return rc, out, err

async def yt_oembed_fallback(url):
    """Last-resort probe: oEmbed title/channel/thumbnail (+ duration scrape)
    so the user can still pick a moment when extraction is blocked."""
    vid = yt_video_id(url)
    if not vid: return None
    import urllib.request, urllib.parse
    def fetch(u):
        req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r: return r.read().decode(errors="ignore")
    try:
        oe = json.loads(await asyncio.to_thread(
            fetch, "https://www.youtube.com/oembed?format=json&url=" +
            urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}", safe="")))
    except Exception as e:
        log.warning("oEmbed fallback failed for %s: %s", vid, e)
        return None
    duration = None
    try:
        html = await asyncio.to_thread(fetch, f"https://www.youtube.com/watch?v={vid}")
        m = re.search(r'"lengthSeconds":"(\d+)"', html)
        if m: duration = int(m.group(1))
    except Exception:
        pass
    return {"url": url, "title": oe.get("title"), "channel": oe.get("author_name"),
            "duration": duration, "duration_text": fmt_dur(duration) if duration else "",
            "thumbnail": oe.get("thumbnail_url") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
            "is_live": False, "width": None, "height": None, "limited": True}

async def run(cmd, timeout=600):
    p = await asyncio.create_subprocess_exec(*cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    try:
        out, err = await asyncio.wait_for(p.communicate(), timeout)
    except asyncio.TimeoutError:
        try: p.kill()
        except Exception: pass
        raise HTTPException(504, "Timed out. Try again.")
    except asyncio.CancelledError:
        try: p.kill()
        except Exception: pass
        raise
    return p.returncode, out.decode(errors="ignore"), err.decode(errors="ignore")

def clean_url(u):
    m = re.search(r"https?://[^\s]+", u or "")
    if not m: raise HTTPException(400, "Paste a valid YouTube, Twitch or Kick link.")
    return m.group(0).rstrip(").,")

def dev_id(d):
    if not re.fullmatch(r"[A-Za-z0-9-]{8,64}", d or ""): raise HTTPException(400, "Bad device id")
    return d

def fmt_dur(s):
    s = int(s or 0); h, m, sec = s//3600, s%3600//60, s%60
    return f"{h}:{m:02d}:{sec:02d}" if h else f"{m}:{sec:02d}"

# ---------- probe / upload ----------
@app.post("/api/probe")
async def probe(req: Request):
    url = clean_url((await req.json()).get("url", ""))
    # oEmbed runs in parallel from the start so title/thumbnail are ready
    # even when YouTube blocks extraction from this server's IP.
    fb_task = asyncio.create_task(yt_oembed_fallback(url)) if is_youtube(url) else None
    yt_task = asyncio.create_task(ytdlp_run(
        url, ["-j", "--ignore-no-formats-error"], 25, budget=25, fast=True,
        check=lambda rc, out, err: rc == 0 and bool(out.strip())))
    try:
        rc, out, err = await asyncio.wait_for(asyncio.shield(yt_task), 20)
    except asyncio.TimeoutError:
        rc, out = 1, ""
        if fb_task:
            fb = await fb_task
            if fb:
                log.warning("probe limited (oEmbed) after 20s url=%s", url)
                return fb  # yt_task keeps running briefly, budget-capped
        rc, out, err = await yt_task
    if rc != 0 or not out.strip():
        if fb_task:
            fb = await fb_task
            if fb: return fb
        raise HTTPException(400, YT_BLOCKED_MSG if is_youtube(url) else
                            "Could not read this link. Check the link and try again, or upload the video from your phone.")
    if fb_task: fb_task.cancel()
    d = json.loads(out)
    return {"url": url, "title": d.get("title"), "channel": d.get("channel") or d.get("uploader"),
            "duration": d.get("duration"), "duration_text": fmt_dur(d.get("duration")),
            "thumbnail": d.get("thumbnail"), "is_live": bool(d.get("is_live")),
            "width": d.get("width"), "height": d.get("height")}

@app.post("/api/upload")
async def upload(file: UploadFile = File(...), device: str = Form(...)):
    dev_id(device)
    ext = Path(file.filename or "v.mp4").suffix.lower() or ".mp4"
    if ext not in (".mp4", ".mov", ".mkv", ".webm"): raise HTTPException(400, "Upload an MP4/MOV/MKV/WEBM video.")
    name = uuid.uuid4().hex[:12] + ext
    path = DATA / "uploads" / name
    with open(path, "wb") as f:
        while chunk := await file.read(1 << 20):
            f.write(chunk)
            if f.tell() > 500 * 1024 * 1024: path.unlink(); raise HTTPException(413, "File too big (max 500 MB).")
    rc, out, _ = await run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-show_entries", "stream=width,height", "-of", "json", str(path)], 60)
    info = json.loads(out or "{}")
    dur = float(info.get("format", {}).get("duration", 0))
    st = next((s for s in info.get("streams", []) if s.get("width")), {})
    return {"url": f"upload:{name}", "title": file.filename, "channel": "From phone", "duration": dur,
            "duration_text": fmt_dur(dur), "thumbnail": None, "is_live": False,
            "width": st.get("width"), "height": st.get("height")}

def source_path(url):
    if url.startswith("upload:"):
        p = DATA / "uploads" / Path(url[7:]).name
        if not p.exists(): raise HTTPException(404, "Uploaded video expired. Upload again.")
        return p
    return None

async def download_segment(url, start, end, height, dest):
    """Segment-only download. Returns dest Path."""
    src = source_path(url)
    if src:
        rc, _, err = await run(["ffmpeg", "-y", "-ss", str(start), "-to", str(end), "-i", str(src),
                                "-vf", f"scale=-2:min({height}\\,ih)", "-c:v", "libx264", "-preset", "veryfast",
                                "-c:a", "aac", str(dest)], 600)
        if rc != 0: raise HTTPException(500, "Could not cut this part.")
        return dest
    sec = f"*{int(start//60)}:{int(start%60):02d}-{int(end//60)}:{int(end%60):02d}"
    # Format selector already falls back to smaller/muxed formats, so try
    # each player client at the wanted height, then once more capped at 360.
    for h in dict.fromkeys([height, 360]):
        fmt = f"bv*[height<={h}]+ba/b[height<={h}]/b"
        rc, _, err = await ytdlp_run(url, ["--download-sections", sec, "-f", fmt,
                                           "--merge-output-format", "mp4", "-o", str(dest)], 600,
                                     check=lambda rc, out, err: rc == 0 and dest.exists())
        if rc == 0 and dest.exists(): break
        dest.unlink(missing_ok=True)
    if not dest.exists():
        raise HTTPException(502, YT_BLOCKED_MSG if is_youtube(url) else
                            "Download failed. Try again in a minute, or upload the video from your phone.")
    return dest

def cache_key(*parts):
    return hashlib.sha1("|".join(map(str, parts)).encode()).hexdigest()[:20]

@app.post("/api/preview")
async def preview(req: Request):
    b = await req.json(); url = b["url"]; start = float(b["start"]); end = float(b["end"])
    end = min(end, start + 90)
    key = cache_key(url, int(start), int(end), "prev")
    dest = DATA / "cache" / f"{key}.mp4"
    if not dest.exists():
        await download_segment(url, start, end, 360, dest)
    return {"video": f"/media/cache/{key}.mp4", "start": start, "end": end}

@app.post("/api/frame")
async def frame(req: Request):
    b = await req.json(); url = b["url"]; t = float(b["time"])
    key = cache_key(url, int(t), "frame")
    dest = DATA / "cache" / f"{key}.jpg"
    if not dest.exists():
        seg = DATA / "cache" / f"{key}.mp4"
        await download_segment(url, t, t + 2, 720, seg)
        await run(["ffmpeg", "-y", "-ss", "0.5", "-i", str(seg), "-frames:v", "1", "-q:v", "3", str(dest)], 120)
        seg.unlink(missing_ok=True)
    if not dest.exists(): raise HTTPException(502, "Could not get a frame.")
    return {"frame": f"/media/cache/{key}.jpg", "detect": detect_face(dest)}

def detect_face(img):
    """Auto-detect facecam box (normalized). Falls back to top-right corner."""
    default = {"game": {"x": 0, "y": 0, "w": 0.78, "h": 1}, "cam": {"x": 0.78, "y": 0.02, "w": 0.21, "h": 0.30}, "face_found": False}
    try:
        import cv2
        im = cv2.imread(str(img)); gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
        casc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
        faces = casc.detectMultiScale(gray, 1.1, 5, minSize=(40, 40))
        if len(faces) == 0: return default
        H, W = im.shape[:2]
        x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
        cx, cy = (x + w/2)/W, (y + h/2)/H
        cw, ch = min(0.34, w/W*2.2), min(0.45, h/H*2.2)
        cam = {"x": max(0, min(1-cw, cx-cw/2)), "y": max(0, min(1-ch, cy-ch/2)), "w": cw, "h": ch}
        game = {"x": 0, "y": 0, "w": 1, "h": 1}
        return {"game": game, "cam": cam, "face_found": True}
    except Exception:
        return default

@app.post("/api/filmstrip")
async def filmstrip(req: Request):
    b = await req.json(); url = b["url"]; start = float(b["start"]); end = float(b["end"])
    key = cache_key(url, int(start), int(end), "strip")
    dest = DATA / "cache" / f"{key}.jpg"
    if not dest.exists():
        seg = DATA / "cache" / f"{key}.mp4"
        await download_segment(url, start, end, 240, seg)
        n = 10; step = max(1, (end-start)/n)
        await run(["ffmpeg", "-y", "-i", str(seg), "-vf", f"fps=1/{step:.2f},scale=160:90,tile={n}x1", "-frames:v", "1", str(dest)], 300)
        seg.unlink(missing_ok=True)
    if not dest.exists(): raise HTTPException(502, "Filmstrip failed.")
    return {"strip": f"/media/cache/{key}.jpg", "frames": 10}

# ---------- captions ----------
def parse_vtt(text):
    lines, cur = [], None
    for raw in text.splitlines():
        m = re.match(r"(\d+):(\d+):(\d+)[.,](\d+)\s+-->\s+(\d+):(\d+):(\d+)[.,](\d+)", raw)
        if m:
            g = list(map(int, m.groups()))
            cur = {"start": g[0]*3600+g[1]*60+g[2]+g[3]/1000, "end": g[4]*3600+g[5]*60+g[6]+g[7]/1000, "text": ""}
        elif cur is not None and raw.strip() and not raw.strip().isdigit():
            import html as _html
            t = _html.unescape(re.sub(r"<[^>]+>", "", raw)).strip().lstrip(">").strip()
            if t and t not in cur["text"]: cur["text"] = (cur["text"] + " " + t).strip()
        elif not raw.strip() and cur and cur["text"]:
            lines.append(cur); cur = None
    if cur and cur["text"]: lines.append(cur)
    # dedupe rolling auto-captions
    out = []
    for l in lines:
        if out and (l["text"] in out[-1]["text"] or out[-1]["text"] in l["text"]):
            out[-1]["end"] = l["end"]
            if len(l["text"]) > len(out[-1]["text"]): out[-1]["text"] = l["text"]
        else: out.append(l)
    return out

@app.post("/api/captions")
async def captions(req: Request):
    b = await req.json(); url = b["url"]; lang = b.get("lang", "auto")
    start, end = float(b["start"]), float(b["end"])
    if url.startswith("upload:"):
        return {"lines": [], "note": "No caption track in uploaded video. Add lines in Fix captions."}
    langs = {"hindi": "hi-orig,hi", "english": "en-orig,en", "hinglish": "hi-orig,hi", "auto": "hi-orig,en-orig,hi,en"}[lang]
    key = cache_key(url, langs, "cap")
    vtt = DATA / "cache" / f"{key}.vtt"
    if not vtt.exists():
        tmp = DATA / "cache" / key
        await ytdlp_run(url, ["--skip-download", "--ignore-no-formats-error", "--write-auto-subs", "--write-subs",
                              "--sub-langs", langs, "--sub-format", "vtt", "-o", str(tmp)], 90,
                        check=lambda rc, out, err: bool(sorted(DATA.glob(f"cache/{key}*.vtt"))))
        found = sorted(DATA.glob(f"cache/{key}*.vtt"))
        if found: found[0].rename(vtt)
    if not vtt.exists():
        return {"lines": [], "note": "No captions found for this video."}
    lines = [l for l in parse_vtt(vtt.read_text(errors="ignore")) if l["end"] > start and l["start"] < end]
    for l in lines:
        l["start"] = max(0, l["start"] - start); l["end"] = min(end - start, l["end"] - start)
    if lang == "hinglish":
        for l in lines: l["text"] = await translate(l["text"], "hi", "en", roman=True)
    return {"lines": lines}

async def translate(text, src, dst, roman=False):
    try:
        import urllib.request, urllib.parse
        q = urllib.parse.quote(text)
        u = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl={src}&tl={dst}&dt=t&q={q}"
        def fetch():
            with urllib.request.urlopen(u, timeout=15) as r: return json.loads(r.read())
        d = await asyncio.to_thread(fetch)
        return "".join(s[0] for s in d[0] if s and s[0])
    except Exception:
        return text

# ---------- ASS subtitles ----------
def ass_time(s):
    s = max(0, s); h = int(s//3600); m = int(s%3600//60); sec = s % 60
    return f"{h}:{m:02d}:{sec:05.2f}"

def ass_color(hexc):
    hexc = (hexc or "#FFFFFF").lstrip("#")
    r, g, b = hexc[0:2], hexc[2:4], hexc[4:6]
    return f"&H00{b}{g}{r}".upper()

FONT_MAP = {
    "default": "DejaVu Sans", "bold": "DejaVu Sans", "sans": "DejaVu Sans",
    "narrow": "DejaVu Sans Condensed", "condensed": "DejaVu Sans Condensed",
    "mono": "DejaVu Sans Mono", "monospace": "DejaVu Sans Mono", "typewriter": "DejaVu Sans Mono",
    "serif": "DejaVu Serif", "rounded": "DejaVu Sans",
    "dejavu sans": "DejaVu Sans", "dejavu sans condensed": "DejaVu Sans Condensed",
    "dejavu sans mono": "DejaVu Sans Mono", "dejavu serif": "DejaVu Serif",
}

def map_font(name, fallback="DejaVu Sans"):
    if not name: return fallback
    return FONT_MAP.get(str(name).strip().lower(), fallback)

STYLES = {
    "bluepop":    {"font": "DejaVu Sans", "bold": 1, "spoken": "#2196FF", "other": "#FFFFFF", "stroke": "#0A2A5E", "box": 0},
    "beast":      {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFE600", "other": "#FFFFFF", "stroke": "#000000", "box": 0},
    "karaoke":    {"font": "DejaVu Sans", "bold": 1, "spoken": "#00E5FF", "other": "#FFFFFF", "stroke": "#000000", "box": 0, "karaoke": 1},
    "boxpop":     {"font": "DejaVu Sans", "bold": 1, "spoken": "#111111", "other": "#111111", "stroke": "#FFFFFF", "box": 1},
    "neon":       {"font": "DejaVu Sans", "bold": 1, "spoken": "#00F5D4", "other": "#FFFFFF", "stroke": "#003B8E", "box": 0},
    "comic":      {"font": "DejaVu Sans", "bold": 1, "spoken": "#FF4081", "other": "#FFF9C4", "stroke": "#000000", "box": 0, "spacing": 1, "angle": -2},
    "pixel":      {"font": "DejaVu Sans Mono", "bold": 1, "spoken": "#00FF41", "other": "#CCFFCC", "stroke": "#003300", "box": 0, "spacing": 2},
    "glitch":     {"font": "DejaVu Sans Mono", "bold": 1, "spoken": "#FF004C", "other": "#00F5FF", "stroke": "#000000", "box": 0, "spacing": 3, "angle": -3},
    "fire":       {"font": "DejaVu Sans", "bold": 1, "spoken": "#FF6B00", "other": "#FFF3E0", "stroke": "#4A0E00", "box": 0},
    "ice":        {"font": "DejaVu Sans", "bold": 1, "spoken": "#AEE9FF", "other": "#FFFFFF", "stroke": "#005B8F", "box": 0},
    "typewriter": {"font": "DejaVu Sans Mono", "bold": 1, "spoken": "#FFE082", "other": "#FFFFFF", "stroke": "#000000", "box": 0, "typewriter": 1},
    "bubble":     {"font": "DejaVu Sans", "bold": 1, "spoken": "#FF80BF", "other": "#FFFFFF", "stroke": "#7B1FA2", "box": 0, "spacing": 1},
    "outline":    {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFFFFF", "other": "#FFFFFF", "stroke": "#000000", "box": 0, "outline_mult": 2.2},
    "shadow3d":   {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFD600", "other": "#FFFFFF", "stroke": "#B71C1C", "box": 0, "shadow": 6, "angle": -2},
    "clean":      {"font": "DejaVu Sans", "bold": 0, "spoken": "#FFFFFF", "other": "#E8E8E8", "stroke": "#000000", "box": 0},
    "meme":       {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFFFFF", "other": "#FFFFFF", "stroke": "#000000", "box": 0, "spacing": 2},
}

ENTRANCE_TAGS = {
    "pop": r"{\fscx60\fscy60\t(0,140,\fscx100\fscy100)}",
    "bounce": r"{\fscx70\fscy70\t(0,120,\fscx115\fscy115)\t(120,240,\fscx100\fscy100)}",
    "slide": r"{\fad(150,60)}",
    "shake": r"{\frz-4\t(0,70,\frz4)\t(70,140,\frz-3)\t(140,210,\frz0)}",
    "type": r"{\fad(80,40)}",
    "fade": r"{\fad(150,200)}",
    "none": "",
}

def _ass_esc(text):
    return str(text).replace("{", "").replace("}", "").replace("\r", " ").replace("\n", r"\N").strip()

def _pos_align(pos, default="bottom"):
    pos = str(pos or default).lower()
    if pos in ("auto", ""): pos = default
    if pos == "center": pos = "middle"
    return {"bottom": (2, 300), "middle": (5, 0), "top": (8, 180)}.get(pos, (2, 300))

def _color_of(d, keys, fallback):
    for k in keys:
        v = d.get(k)
        if isinstance(v, str) and re.fullmatch(r"#?[0-9A-Fa-f]{6}", v.strip()):
            return v if v.startswith("#") else "#" + v
    return fallback

def build_ass(spec, W=720, H=1280):
    cap = spec.get("captions", {}) or {}
    st = STYLES.get(str(cap.get("style", "beast")).lower(), STYLES["beast"])
    try: size = int(54 * float(cap.get("size", 100)) / 100)
    except Exception: size = 54
    size = max(20, min(140, size))
    align, margin_v = _pos_align(cap.get("position", "bottom"))
    box = cap.get("box", st["box"])
    border = 4 if box else 3
    stroke_raw = cap.get("stroke", 60)
    try: stroke_w = max(1, int(float(stroke_raw) / 20))
    except Exception: stroke_w = 3
    stroke_w = max(1, int(round(stroke_w * st.get("outline_mult", 1))))
    spoken = _color_of(cap, ["spoken", "spoken_color", "highlight", "highlight_color"], st["spoken"])
    other = _color_of(cap, ["other", "other_color", "color", "text_color"], st["other"])
    stroke_c = _color_of(cap, ["stroke_color", "outline_color", "stroke"], st["stroke"])
    # Karaoke: ASS Primary = sung colour, Secondary = unsung. Normal styles keep
    # Primary=other / Secondary=spoken (first-word highlight uses inline \c).
    primary, secondary = (spoken, other) if st.get("karaoke") else (other, spoken)
    spacing = cap.get("spacing", st.get("spacing", 0))
    angle = cap.get("angle", st.get("angle", 0))
    shadow = cap.get("shadow", st.get("shadow", 1))
    cap_font = map_font(cap.get("font"), st["font"])

    hook = spec.get("hook") or {}
    if isinstance(hook, str): hook = {"text": hook}
    hst = STYLES.get(str(hook.get("style", "")).lower()) if hook.get("style") else None
    h_align, h_margin = _pos_align(hook.get("position", "top"), default="top")
    if hook.get("position") in (None, "auto"): h_align, h_margin = 8, 120
    if hook.get("font_size"):
        try: h_size = max(20, min(160, int(float(hook["font_size"]))))
        except Exception: h_size = int(size * 1.15)
    elif hook.get("size") is not None:
        try: h_size = max(20, min(160, int(size * 1.15 * float(hook["size"]) / 100)))
        except Exception: h_size = int(size * 1.15)
    else:
        h_size = int(size * 1.15)
    h_font = map_font(hook.get("font"), hst["font"] if hst else st["font"])
    if hst:
        h_primary = _color_of(hook, ["color", "text_color", "other", "spoken"], hst["other"])
        h_stroke = _color_of(hook, ["stroke_color", "outline_color", "stroke"], hst["stroke"])
        h_border = 4 if hook.get("box", hst["box"]) else 3
        h_bold = 1 if hook.get("bold", hst["bold"]) else 0
        h_spacing, h_angle, h_shadow = hst.get("spacing", 0), hst.get("angle", 0), hst.get("shadow", 0)
    else:
        # Legacy default hook look: black text on white box.
        h_primary = _color_of(hook, ["color", "text_color", "other", "spoken"], "#111111")
        h_stroke = _color_of(hook, ["stroke_color", "outline_color", "stroke"], "#FFFFFF")
        h_border = 4 if hook.get("box", 1) else 3
        h_bold = 1 if hook.get("bold", 1) else 0
        h_spacing, h_angle, h_shadow = 0, 0, 0
    h_stroke_raw = hook.get("stroke_width", hook.get("stroke"))
    try: h_outline = max(1, int(float(h_stroke_raw) / 20)) if not isinstance(h_stroke_raw, str) else 6
    except Exception: h_outline = 6
    if h_border == 4 and h_outline < 4: h_outline = 6  # box padding

    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{cap_font},{size},{ass_color(primary)},{ass_color(secondary)},{ass_color(stroke_c)},&H64000000,{1 if cap.get('bold', st['bold']) else 0},0,0,0,100,100,{spacing},{angle},{border},{stroke_w},{shadow},{align},40,40,{margin_v},1
Style: Hook,{h_font},{h_size},{ass_color(h_primary)},{ass_color(h_primary)},{ass_color(h_stroke)},&H00000000,{h_bold},0,0,0,100,100,{h_spacing},{h_angle},{h_border},{h_outline},{h_shadow},{h_align},40,40,{h_margin},1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    hook_text = _ass_esc(hook.get("text", ""))
    if hook_text:
        if hook.get("capitals", True): hook_text = hook_text.upper()
        try: hs = float(hook.get("seconds", hook.get("duration", 3)))
        except Exception: hs = 3
        h_tag = ENTRANCE_TAGS.get(str(hook.get("entrance", "fade")).lower(), ENTRANCE_TAGS["fade"])
        events.append(f"Dialogue: 1,{ass_time(0)},{ass_time(max(0.5, hs))},Hook,,0,0,0,,{h_tag}{hook_text}")
    if cap.get("on", True):
        try: wpl = max(1, min(10, int(cap.get("words_per_line", 3))))
        except Exception: wpl = 3
        entrance = str(cap.get("entrance", "pop")).lower()
        tag = ENTRANCE_TAGS.get(entrance, "")
        progressive = bool(st.get("typewriter")) or entrance == "type"
        for line in spec.get("lines", []) or []:
            text = _ass_esc(line.get("text", ""))
            if not text: continue
            if cap.get("capitals", True): text = text.upper()
            words = text.split()
            chunks = [words[i:i+wpl] for i in range(0, len(words), wpl)] or [words]
            try: ls, le = float(line["start"]), float(line["end"])
            except Exception: continue
            dur = max(0.3, le - ls)
            for i, chunk in enumerate(chunks):
                s = ls + dur * i / len(chunks); e = ls + dur * (i + 1) / len(chunks)
                cdur = e - s
                if st.get("karaoke"):
                    total_chars = sum(len(w) for w in chunk) or 1
                    body = "".join(
                        "{\\k%d}%s " % (max(5, int(cdur * 100 * len(w) / total_chars)), w)
                        for w in chunk).strip()
                    events.append(f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Cap,,0,0,0,,{body}")
                elif progressive and len(chunk) > 1:
                    step = cdur / len(chunk)
                    for k in range(1, len(chunk) + 1):
                        body = " ".join(chunk[:k])
                        events.append(f"Dialogue: 0,{ass_time(s + step * (k - 1))},{ass_time(s + step * k)},Cap,,0,0,0,,{body}")
                else:
                    esc = " ".join(chunk)
                    parts = esc.split(" ", 1)
                    body = f"{{\\c{ass_color(spoken)}}}{parts[0]}"
                    if len(parts) > 1: body += f"{{\\c{ass_color(other)}}} {parts[1]}"
                    events.append(f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Cap,,0,0,0,,{tag}{body}")
    return head + "\n".join(events) + "\n"

# ---------- render ----------
def crop_filter(box, out_w, out_h, label_in="0:v"):
    return (f"[{label_in}]crop=iw*{box['w']:.4f}:ih*{box['h']:.4f}:iw*{box['x']:.4f}:ih*{box['y']:.4f},"
            f"scale={out_w}:{out_h}:force_original_aspect_ratio=increase,crop={out_w}:{out_h},setsar=1")

LAYOUTS = ["split", "circle", "gameonly", "whole", "bigcam", "cambox", "camgame",
           "camtop", "freecam", "sidecam", "triple", "twocams", "fullcam",
           "blurcam", "polaroid", "square"]

def _even(n):
    return max(2, int(n) // 2 * 2)

def _clamp_box(box, default):
    try:
        x, y = float(box.get("x", default["x"])), float(box.get("y", default["y"]))
        w, h = float(box.get("w", default["w"])), float(box.get("h", default["h"]))
    except Exception:
        return dict(default)
    w = min(1.0, max(0.05, w)); h = min(1.0, max(0.05, h))
    return {"x": min(1 - w, max(0.0, x)), "y": min(1 - h, max(0.0, y)), "w": w, "h": h}

def layout_filter(spec, W=720, H=1280):
    W, H = _even(W), _even(H)
    layout = str(spec.get("layout", "split")).lower()
    game = _clamp_box(spec.get("game_box") or {}, {"x": 0, "y": 0, "w": 1, "h": 1})
    cam = _clamp_box(spec.get("cam_box") or {}, {"x": 0.78, "y": 0.02, "w": 0.21, "h": 0.30})
    swapped = str(spec.get("order", "normal")).lower() == "swapped"

    def pct(default, use_size=True):
        # game_height (%) wins, then game_size (50/60/70), then layout default.
        v = spec.get("game_height")
        if v is None and use_size: v = spec.get("game_size")
        if v is None: v = default
        try: v = float(v)
        except Exception: v = default
        if 0 < v <= 1: v *= 100
        return min(85.0, max(15.0, v)) / 100.0

    def stack(top_box, top_h, bot_box):
        top_h = _even(top_h)
        return (f"[0:v]split[a][b];{crop_filter(top_box, W, top_h, 'a')}[ta];"
                f"{crop_filter(bot_box, W, H - top_h, 'b')}[tb];[ta][tb]vstack[v]")

    def blur_bg(label_in, label_out):
        return (f"[{label_in}]scale={W}:{H}:force_original_aspect_ratio=increase,"
                f"crop={W}:{H},gblur=sigma=30,setsar=1[{label_out}]")

    def pip(cam_w, cam_h, x, y, extra=""):
        cam_w, cam_h = _even(cam_w), _even(cam_h)
        x = _even(min(max(0, x), W - cam_w)); y = _even(min(max(0, y), H - cam_h))
        return (f"[0:v]split[g][c];{crop_filter(game, W, H, 'g')}[gv];"
                f"{crop_filter(cam, cam_w, cam_h, 'c')}{extra}[cv];"
                f"[gv][cv]overlay={x}:{y}[v]")

    if layout == "gameonly":
        return crop_filter(game, W, H) + "[v]"
    if layout == "fullcam":
        return crop_filter(cam, W, H) + "[v]"
    if layout == "whole":
        return (f"[0:v]split[a][b];{blur_bg('a', 'bg')};"
                f"[b]scale={W}:-2,setsar=1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[v]")
    if layout == "split":
        gh = _even(H * pct(60))
        return stack(cam, H - gh, game) if swapped else stack(game, gh, cam)
    if layout == "camgame":
        gh = _even(H * pct(50))
        return stack(game, gh, cam) if swapped else stack(cam, H - gh, game)
    if layout == "bigcam":
        if spec.get("game_height") is not None:
            gh = _even(H * pct(40))
        elif spec.get("game_size") is not None:
            gh = _even(H * (1 - pct(60)))  # game_size = game share in split; cam is big here
        else:
            gh = _even(H * 0.40)
        return stack(cam, H - gh, game) if swapped else stack(game, gh, cam)
    if layout == "camtop":
        cam_h = _even(H * (1 - pct(70, use_size=False)))  # ~30% cam strip by default
        return stack(game, cam_h, cam) if swapped else stack(cam, cam_h, game)
    if layout == "sidecam":
        gw = _even(W * pct(70))
        if swapped:
            return (f"[0:v]split[a][b];{crop_filter(cam, W - gw, H, 'a')}[ca];"
                    f"{crop_filter(game, gw, H, 'b')}[ga];[ca][ga]hstack[v]")
        return (f"[0:v]split[a][b];{crop_filter(game, gw, H, 'a')}[ga];"
                f"{crop_filter(cam, W - gw, H, 'b')}[ca];[ga][ca]hstack[v]")
    if layout == "triple":
        cam_frac = min(0.40, max(0.25, 1 - pct(70)))
        cam_h = _even(H * cam_frac)
        top_h = _even((H - cam_h) / 2); bot_h = H - cam_h - top_h
        zoom = {"x": game["x"] + game["w"] * 0.225, "y": game["y"] + game["h"] * 0.225,
                "w": game["w"] * 0.55, "h": game["h"] * 0.55}
        if swapped:
            parts = [(cam, top_h), (game, cam_h), (cam, bot_h)]
        else:
            parts = [(game, top_h), (cam, cam_h), (zoom, bot_h)]
        chains = ";".join(f"{crop_filter(b, W, h, lab)}[{lab}v]"
                           for (b, h), lab in zip(parts, "abc"))
        return f"[0:v]split=3[a][b][c];{chains};[av][bv][cv]vstack=inputs=3[v]"
    if layout == "circle":
        d = 340
        return (f"[0:v]split[g][c];{crop_filter(game, W, H, 'g')}[gv];{crop_filter(cam, d, d, 'c')},"
                f"format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(pow(X-{d//2},2)+pow(Y-{d//2},2),pow({d//2},2)),255,0)'[cv];"
                f"[gv][cv]overlay=W-w-24:H-h-220[v]")
    if layout == "freecam":
        cw, chh = 360, 480
        cx = (cam["x"] + cam["w"] / 2) * W; cy = (cam["y"] + cam["h"] / 2) * H
        return pip(cw, chh, cx - cw / 2, cy - chh / 2)
    if layout == "twocams":
        cw, chh = 240, 320
        return (f"[0:v]split=3[g][c1][c2];{crop_filter(game, W, H, 'g')}[gv];"
                f"{crop_filter(cam, cw, chh, 'c1')}[cv1];{crop_filter(cam, cw, chh, 'c2')}[cv2];"
                f"[gv][cv1]overlay=20:180[tmp];[tmp][cv2]overlay=W-w-20:H-h-220[v]")
    if layout == "blurcam":
        sharp = game if swapped else cam
        sh = _even(H * 0.62)
        return (f"[0:v]split[a][b];{blur_bg('a', 'bg')};"
                f"{crop_filter(sharp, W, sh, 'b')}[fg];[bg][fg]overlay=0:(H-h)/2[v]")
    if layout == "polaroid":
        cw, chh = 300, 380
        return (f"[0:v]split[g][c];{crop_filter(game, W, H, 'g')}[gv];"
                f"{crop_filter(cam, cw, chh, 'c')},pad=iw+28:ih+56:14:14:white,format=rgba,"
                f"rotate=0.06:c=none:ow=rotw(0.06):oh=roth(0.06)[cv];"
                f"[gv][cv]overlay=W-w-16:170[v]")
    if layout == "square":
        sq = W; top = _even((H - sq) / 2)
        cw, chh = 220, 280
        return (f"[0:v]split=3[a][g][c];{blur_bg('a', 'bg')};"
                f"{crop_filter(game, sq, sq, 'g')}[gv];{crop_filter(cam, cw, chh, 'c')}[cv];"
                f"[bg][gv]overlay=0:{top}[tmp];[tmp][cv]overlay=W-w-20:{top + 20}[v]")
    # cambox PiP (default / unknown layout)
    return pip(300, 400, W - 300 - 20, 180)

async def make_dub(spec, workdir, dur):
    """Returns (dub_wav_path, note). TTS per line, timed."""
    audio = spec.get("audio", {})
    lang = audio.get("mode", "original")
    if lang not in ("hindi", "english"): return None, ""
    lines = spec.get("lines", [])
    if not lines: return None, "No caption lines to dub. Add lines first."
    voice = {"hindi": {"female": "hi-IN-SwaraNeural", "male": "hi-IN-MadhurNeural"},
             "english": {"female": "en-US-AriaNeural", "male": "en-US-GuyNeural"}}[lang][audio.get("voice", "female")]
    src = "hi" if lang == "hindi" else "en"
    parts = []
    for i, line in enumerate(lines[:40]):
        text = line["text"].strip()
        if not text: continue
        # translate if script suggests other language
        is_dev = bool(re.search(r"[\u0900-\u097F]", text))
        if (lang == "hindi") != is_dev:
            text = await translate(text, "en" if lang == "hindi" else "hi", src)
        mp3 = workdir / f"dub{i}.mp3"
        rc, _, err = await run(["edge-tts", "--voice", voice, "--text", text, "--write-media", str(mp3)], 120)
        if rc != 0 or not mp3.exists():
            return None, "Voice service unavailable right now. Original audio kept."
        parts.append((line["start"], max(0.4, line["end"] - line["start"]), mp3))
    if not parts: return None, "Nothing to dub."
    inputs, filters = [], []
    for i, (start, slot, mp3) in enumerate(parts):
        inputs += ["-i", str(mp3)]
        filters.append(f"[{i}:a]atempo=1.0,adelay={int(start*1000)}:all=1[a{i}]")
    mix = "".join(f"[a{i}]" for i in range(len(parts))) + f"amix=inputs={len(parts)}:normalize=0,apad,atrim=0:{dur}[dub]"
    out = workdir / "dub.wav"
    rc, _, err = await run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters + [mix]),
                            "-map", "[dub]", str(out)], 300)
    return (out, "") if rc == 0 and out.exists() else (None, "Dub mix failed. Original audio kept.")

def clips_meta():
    p = DATA / "clips.json"
    return json.loads(p.read_text()) if p.exists() else []

def save_meta(m):
    (DATA / "clips.json").write_text(json.dumps(m))

async def render_job(job_id, spec):
    job = JOBS[job_id]
    async with SEM:
        try:
            job.update(status="downloading", progress=10, note="Downloading this part...")
            device = spec["device"]; start, end = float(spec["start"]), float(spec["end"])
            dur = end - start
            if dur <= 0 or dur > MAX_CLIP: raise HTTPException(400, f"Clip must be 1-{MAX_CLIP} seconds.")
            workdir = DATA / "cache" / job_id; workdir.mkdir(exist_ok=True)
            height = {"data": 480, "standard": 720, "best": 1080}.get(spec.get("quality", "standard"), 720)
            seg = await download_segment(spec["url"], start, end, height, workdir / "seg.mp4")
            job.update(status="rendering", progress=45, note="Making your clip...")
            ass = workdir / "cap.ass"; ass.write_text(build_ass(spec))
            dub, note = await make_dub(spec, workdir, dur)
            if note: job["note"] = note
            audio = spec.get("audio", {})
            vol = 0 if audio.get("mute") else float(audio.get("volume", 100)) / 100
            if dub: vol = float(audio.get("background", 18)) / 100
            vf = layout_filter(spec) + f";[v]ass={ass}[out]"
            cmd = ["ffmpeg", "-y", "-i", str(seg)]
            if dub: cmd += ["-i", str(dub)]
            norm = ",loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000" if audio.get("normalize") else ""
            fc = vf + f";[0:a]volume={vol}{norm}[oa]"
            if dub: fc += ";[oa][1:a]amix=inputs=2:normalize=0[aout]"
            else: fc += ";[oa]anull[aout]"
            out_name = f"{job_id}.mp4"
            out_dir = DATA / "clips" / device; out_dir.mkdir(parents=True, exist_ok=True)
            out = out_dir / out_name
            cmd += ["-filter_complex", fc, "-map", "[out]", "-map", "[aout]", "-t", str(dur),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)]
            rc, _, err = await run(cmd, 900)
            if rc != 0 or not out.exists():
                log.warning("render failed: %s", (err or "").strip()[-500:])
                raise HTTPException(500, "Render failed. Try again, or pick a shorter moment.")
            meta = clips_meta()
            entry = {"id": job_id, "device": device, "title": spec.get("title") or "clipkaro clip",
                     "file": f"/media/clips/{device}/{out_name}", "duration": round(dur, 1),
                     "size_mb": round(out.stat().st_size/1e6, 2), "created": int(time.time()), "spec": spec}
            meta = [m for m in meta if m["id"] != job_id] + [entry]
            save_meta(meta[-500:])
            job.update(status="ready", progress=100, clip={k: entry[k] for k in ("id", "title", "file", "duration", "size_mb", "created")})
            shutil.rmtree(workdir, ignore_errors=True)
        except HTTPException as e:
            job.update(status="error", error=e.detail)
        except Exception as e:
            log.exception("render job failed")
            job.update(status="error", error="Something went wrong making this clip. Try again in a minute.")

@app.post("/api/render")
async def render(req: Request):
    spec = await req.json(); dev_id(spec.get("device", ""))
    active = [j for j in JOBS.values() if j.get("device") == spec["device"] and j["status"] in ("queued", "downloading", "rendering")]
    if len(active) >= 2: raise HTTPException(429, "Two clips already making. Wait for them.")
    job_id = uuid.uuid4().hex[:12]
    JOBS[job_id] = {"status": "queued", "progress": 0, "device": spec["device"], "started": time.time()}
    asyncio.create_task(render_job(job_id, spec))
    return {"job": job_id}

@app.get("/api/job/{job_id}")
async def job_status(job_id: str):
    j = JOBS.get(job_id)
    if not j: raise HTTPException(404, "Job not found")
    return {**j, "elapsed": round(time.time() - j["started"], 1)}

@app.get("/api/clips")
async def list_clips(device: str):
    dev_id(device)
    return {"clips": [{k: m[k] for k in ("id", "title", "file", "duration", "size_mb", "created")}
                      for m in reversed(clips_meta()) if m["device"] == device]}

@app.delete("/api/clips/{clip_id}")
async def delete_clip(clip_id: str, device: str):
    dev_id(device)
    meta = clips_meta()
    keep = []
    for m in meta:
        if m["id"] == clip_id and m["device"] == device:
            (DATA / "clips" / device / f"{clip_id}.mp4").unlink(missing_ok=True)
        else: keep.append(m)
    save_meta(keep); return {"ok": True}

@app.get("/api/clips/{clip_id}/spec")
async def clip_spec(clip_id: str, device: str):
    dev_id(device)
    for m in clips_meta():
        if m["id"] == clip_id and m["device"] == device:
            return {"spec": m["spec"], "file": m["file"]}
    raise HTTPException(404, "Clip not found")

# ---------- templates (per-device) ----------
def _templates_all():
    p = DATA / "templates.json"
    try:
        d = json.loads(p.read_text()) if p.exists() else {}
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}

def _templates_save(d):
    tmp = DATA / "templates.json.tmp"
    tmp.write_text(json.dumps(d))
    tmp.replace(DATA / "templates.json")

@app.get("/api/templates")
async def list_templates(device: str):
    dev_id(device)
    return {"templates": _templates_all().get(device, [])}

@app.post("/api/templates")
async def create_template(req: Request):
    b = await req.json()
    device = dev_id(b.get("device", ""))
    settings = b.get("settings")
    if not isinstance(settings, dict): raise HTTPException(400, "Template settings missing.")
    name = str(b.get("name") or "My template").strip()[:80] or "My template"
    all_t = _templates_all()
    mine = all_t.get(device, [])
    if len(mine) >= 50: raise HTTPException(400, "Template limit reached (50). Delete one first.")
    entry = {"id": uuid.uuid4().hex[:12], "name": name, "settings": settings,
             "created": int(time.time())}
    mine.append(entry); all_t[device] = mine; _templates_save(all_t)
    return entry

@app.delete("/api/templates/{template_id}")
async def delete_template(template_id: str, device: str):
    dev_id(device)
    all_t = _templates_all()
    mine = all_t.get(device, [])
    keep = [t for t in mine if t.get("id") != template_id]
    if len(keep) == len(mine): raise HTTPException(404, "Template not found")
    all_t[device] = keep; _templates_save(all_t)
    return {"ok": True}

# ---------- share text (local generation, no external API) ----------
SHARE_KEYWORDS = [
    (r"\bgta\b|grand theft", ["#GTA", "#GTAV"]),
    (r"valorant", ["#Valorant"]),
    (r"minecraft", ["#Minecraft"]),
    (r"free ?fire", ["#FreeFire"]),
    (r"bgmi|pubg|battlegrounds", ["#BGMI"]),
    (r"fortnite", ["#Fortnite"]),
    (r"call of duty|\bcod\b|warzone", ["#COD"]),
    (r"apex", ["#ApexLegends"]),
    (r"roblox", ["#Roblox"]),
    (r"horror|scary|ghost", ["#HorrorGaming"]),
    (r"funny|comedy|lol", ["#FunnyMoments"]),
    (r"clutch", ["#Clutch"]),
    (r"headshot|sniper|sniping", ["#Headshot"]),
    (r"rage|angry", ["#RageMoment"]),
    (r"\blive\b|stream", ["#LiveGaming"]),
    (r"race|racing|car\b", ["#Racing"]),
    (r"football|fifa|fc ?2[45]", ["#FC25"]),
    (r"cricket", ["#Cricket"]),
]

@app.post("/api/share")
async def share(req: Request):
    b = await req.json()
    title = re.sub(r"https?://\S+", "", str(b.get("title") or ""))
    title = re.sub(r"#\S+", "", title)
    title = re.sub(r"\s+", " ", title).strip(" |-–—")
    if len(title) > 90: title = title[:90].rsplit(" ", 1)[0].strip()
    if not title: title = "Insane gaming moment"
    hook = re.sub(r"\s+", " ", str(b.get("hook") or "")).strip()
    hay = (title + " " + hook).lower()
    tags = []
    for pat, ts in SHARE_KEYWORDS:
        if re.search(pat, hay):
            for t in ts:
                if t not in tags: tags.append(t)
    for t in ["#Gaming", "#GamingClips", "#Shorts", "#Viral", "#ClipKaro"]:
        if len(tags) >= 5: break
        if t not in tags: tags.append(t)
    tags = tags[:5]
    head = f"{hook} 🔥" if hook and hook.lower() not in title.lower() else title
    caption = head
    if hook and hook.lower() not in title.lower():
        caption += f"\n{title}"
    caption += "\n\n" + " ".join(tags)
    return {"title": title, "hashtags": tags, "caption": caption}

# ---------- auto moments (captions + chapters, no video download) ----------
PROBE_CACHE = {}
EXCITE_WORDS = ["wow", "omg", "oh my god", "insane", "crazy", "clutch", "headshot",
                "let's go", "lets go", "finally", "amazing", "unbelievable", "oh no",
                "help", "run", "escape", "dead", "died", "kill", "killed", "win",
                "won", "victory", "no way", "danger", "attack", "boss",
                "bhai", "arre", "kya baat", "mar gaya", "jeet", "bach gaya",
                "khatarnak", "zabardast", "dhamaal", "loot", "chicken dinner"]

async def probe_cached(url):
    hit = PROBE_CACHE.get(url)
    if hit and time.time() - hit[0] < 3600: return hit[1]
    try:
        rc, out, err = await ytdlp_run(url, ["-j", "--ignore-no-formats-error"], 25,
                                       budget=25, fast=True,
                                       check=lambda rc, out, err: rc == 0 and bool(out.strip()))
    except FileNotFoundError:
        raise HTTPException(502, "Video reader unavailable on server.")
    if rc != 0 or not out.strip():
        fb = await yt_oembed_fallback(url)
        if fb:
            d = {"title": fb["title"], "duration": fb["duration"], "chapters": []}
            PROBE_CACHE[url] = (time.time(), d)
            return d
        raise HTTPException(400, YT_BLOCKED_MSG if is_youtube(url) else "Could not read this link.")
    d = json.loads(out)
    PROBE_CACHE[url] = (time.time(), d)
    if len(PROBE_CACHE) > 50: PROBE_CACHE.pop(next(iter(PROBE_CACHE)))
    return d

async def fetch_caption_lines(url):
    key = cache_key(url, "moments-cap")
    vtt = DATA / "cache" / f"{key}.vtt"
    if not vtt.exists():
        tmp = DATA / "cache" / key
        await ytdlp_run(url, ["--skip-download", "--ignore-no-formats-error", "--write-auto-subs", "--write-subs",
                              "--sub-langs", "en-orig,hi-orig,en,hi",
                              "--sub-format", "vtt", "-o", str(tmp)], 90,
                        check=lambda rc, out, err: bool(sorted(DATA.glob(f"cache/{key}*.vtt"))))
        found = sorted(DATA.glob(f"cache/{key}*.vtt"))
        if found: found[0].rename(vtt)
    if not vtt.exists(): return []
    return parse_vtt(vtt.read_text(errors="ignore"))

@app.post("/api/moments")
async def moments(req: Request):
    b = await req.json()
    url = clean_url(b.get("url", ""))
    if url.startswith("upload:"):
        return {"moments": [], "note": "Auto moments need a YouTube/Twitch/Kick link with captions."}
    info = await probe_cached(url)
    duration = float(info.get("duration") or 0)
    chapters = [c for c in (info.get("chapters") or []) if c.get("start_time") is not None]
    lines = []
    try:
        lines = await fetch_caption_lines(url)
    except Exception:
        lines = []
    if not duration and lines: duration = lines[-1]["end"]
    win = 30.0
    if lines and duration > 0:
        import bisect
        starts = [l["start"] for l in lines]
        step = 10 if duration <= 7200 else 30
        cands = []
        t = 0.0
        while t < max(1.0, duration - 5):
            lo = bisect.bisect_left(starts, t - 5)
            hi = bisect.bisect_left(starts, t + win)
            seg = [l for l in lines[lo:hi] if l["end"] > t and l["start"] < t + win]
            text = " ".join(l["text"] for l in seg)
            low = text.lower()
            hits = sum(min(low.count(w), 3) for w in EXCITE_WORDS)
            density = len(text.split()) / win
            excl = text.count("!")
            caps = sum(1 for w in text.split() if len(w) > 2 and w.isupper())
            score = hits * 0.8 + min(density, 2.5) * 0.6 + excl * 0.5 + min(caps, 5) * 0.2
            chap = next((c for c in chapters if t <= float(c["start_time"]) < t + win), None)
            if chap: score += 1.0
            best_line, best_hits = "", 0
            for l in seg:
                lh = sum(l["text"].lower().count(w) for w in EXCITE_WORDS)
                if lh > best_hits: best_hits, best_line = lh, l["text"]
            if best_line:
                label = re.sub(r"\s+", " ", best_line).strip()
                if len(label) > 60: label = label[:60].rsplit(" ", 1)[0]
            elif chap and chap.get("title"):
                label = str(chap["title"])[:60]
            elif hits or excl:
                label = "Exciting moment"
            else:
                label = "Busy moment"
            cands.append({"start": round(t, 1), "end": round(min(duration, t + win), 1),
                          "label": label, "score": round(min(10.0, score), 2)})
            t += step
        picked = []
        for c in sorted(cands, key=lambda c: -c["score"]):
            if c["score"] <= 0: continue
            if any(abs(c["start"] - p["start"]) < win + 10 for p in picked): continue
            if any(c["label"] == p["label"] for p in picked): continue
            picked.append(c)
            if len(picked) >= 6: break
        picked.sort(key=lambda c: c["start"])
        note = "" if picked else "No strong moments found in captions."
        return {"moments": picked, "note": note}
    if chapters:
        picked = [{"start": round(float(c["start_time"]), 1),
                   "end": round(min(duration or float(c["start_time"]) + win,
                                    float(c.get("end_time") or float(c["start_time"]) + win),
                                    float(c["start_time"]) + win), 1),
                   "label": str(c.get("title") or "Chapter")[:60], "score": 1.0}
                  for c in chapters[:6]]
        return {"moments": picked, "note": "No captions found. Moments are from video chapters."}
    return {"moments": [], "note": "No captions or chapters found for this video, so auto moments are not available. Pick a moment manually."}

# ---------- trending (best effort, real data only) ----------
TREND_CACHE = {}
@app.get("/api/trending")
async def trending(game: str = "live gaming", platform: str = "youtube"):
    platform = str(platform or "youtube").strip().lower()
    game = str(game or "live gaming").strip()[:80] or "live gaming"
    if platform != "youtube":
        return {"items": [], "note": "Twitch/Kick trending not available yet — paste a link to clip."}
    key = (game.lower(), platform)
    hit = TREND_CACHE.get(key)
    if hit and time.time() - hit[0] < 600 and hit[1]:
        return {"items": hit[1], "note": "Cached, refreshes every 10 min."}
    try:
        import urllib.parse
        q = urllib.parse.quote_plus(game + " live")
        rc, out, _ = await run(ytdlp_args() + ["--flat-playlist", "--playlist-end", "15", "-j",
            f"https://www.youtube.com/results?search_query={q}&sp=EgJAAQ%253D%253D"], 90)
        items = []
        for line in out.splitlines():
            try: d = json.loads(line)
            except Exception: continue
            if d.get("is_live") or d.get("live_status") == "is_live":
                items.append({"title": d.get("title"), "channel": d.get("channel") or d.get("uploader"),
                              "url": d.get("url") or f"https://youtu.be/{d.get('id')}",
                              "thumbnail": (d.get("thumbnails") or [{}])[-1].get("url"),
                              "viewers": d.get("concurrent_view_count"), "platform": "YouTube"})
        if items: TREND_CACHE[key] = (time.time(), items)
        return {"items": items, "note": "" if items else "No live streams found right now. Try again in a bit."}
    except Exception:
        return {"items": [], "note": "Trending is unavailable right now."}

@app.get("/health")
async def health():
    pot = False
    try:
        import urllib.request
        def ping():
            with urllib.request.urlopen(POT_BASE + "/ping", timeout=3) as r: return r.status == 200
        pot = await asyncio.to_thread(ping)
    except Exception:
        pot = False
    return {"ok": True, "app": "clipkaro", "layouts": LAYOUTS,
            "styles": list(STYLES), "pot_provider": pot}

app.mount("/media", StaticFiles(directory=DATA), name="media")
app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 7860)))
