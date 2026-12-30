#!/usr/bin/env python3
"""clipkaro standalone server — FastAPI + yt-dlp + ffmpeg. One container."""
import asyncio, hashlib, json, os, re, shutil, subprocess, time, uuid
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

def ytdlp_args():
    a = ["yt-dlp", "--no-warnings", "--no-playlist"]
    if INSECURE: a.append("--no-check-certificates")
    return a

async def run(cmd, timeout=600):
    p = await asyncio.create_subprocess_exec(*cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE)
    try:
        out, err = await asyncio.wait_for(p.communicate(), timeout)
    except asyncio.TimeoutError:
        p.kill(); raise HTTPException(504, "Timed out. Try again.")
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
    rc, out, err = await run(ytdlp_args() + ["-j", url], 120)
    if rc != 0: raise HTTPException(400, "Could not read this link. " + err.strip().splitlines()[-1][:200] if err.strip() else "Could not read this link.")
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
    rc, err = 1, ""
    for h in dict.fromkeys([height, 480, 360]):
        fmt = f"bv*[height<={h}]+ba/b[height<={h}]/b"
        rc, _, err = await run(ytdlp_args() + ["--download-sections", sec, "-f", fmt,
                                               "--merge-output-format", "mp4", "-o", str(dest), url], 900)
        if rc == 0 and dest.exists(): break
        dest.unlink(missing_ok=True)
    if rc != 0 or not dest.exists():
        raise HTTPException(502, "Download failed (source may be throttling). Try again in a minute.")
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
            t = re.sub(r"<[^>]+>", "", raw).strip()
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
        rc, _, err = await run(ytdlp_args() + ["--skip-download", "--write-auto-subs", "--write-subs",
                                               "--sub-langs", langs, "--sub-format", "vtt", "-o", str(tmp), url], 180)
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

STYLES = {
    "beast":  {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFE600", "other": "#FFFFFF", "stroke": "#000000", "box": 0},
    "boxpop": {"font": "DejaVu Sans", "bold": 1, "spoken": "#111111", "other": "#111111", "stroke": "#FFFFFF", "box": 1},
    "neon":   {"font": "DejaVu Sans", "bold": 1, "spoken": "#00F5D4", "other": "#FFFFFF", "stroke": "#003B8E", "box": 0},
    "fire":   {"font": "DejaVu Sans", "bold": 1, "spoken": "#FF6B00", "other": "#FFF3E0", "stroke": "#4A0E00", "box": 0},
    "clean":  {"font": "DejaVu Sans", "bold": 0, "spoken": "#FFFFFF", "other": "#E8E8E8", "stroke": "#000000", "box": 0},
    "meme":   {"font": "DejaVu Sans", "bold": 1, "spoken": "#FFFFFF", "other": "#FFFFFF", "stroke": "#000000", "box": 0},
}

def build_ass(spec, W=720, H=1280):
    cap = spec.get("captions", {}); st = STYLES.get(cap.get("style", "beast"), STYLES["beast"])
    size = int(54 * cap.get("size", 100) / 100)
    pos = cap.get("position", "bottom")
    align, margin_v = {"bottom": (2, 300), "middle": (5, 0), "top": (8, 180)}.get(pos, (2, 300))
    border = 4 if st["box"] else 3
    stroke_w = max(1, int(cap.get("stroke", 60) / 20))
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,{cap.get('font') or st['font']},{size},{ass_color(cap.get('other') or st['other'])},{ass_color(cap.get('spoken') or st['spoken'])},{ass_color(cap.get('stroke_color') or st['stroke'])},&H64000000,{st['bold']},0,0,0,100,100,0,0,{border},{stroke_w},1,{align},40,40,{margin_v},1
Style: Hook,{st['font']},{int(size*1.15)},{ass_color('#111111')},{ass_color('#111111')},{ass_color('#FFFFFF')},&H00000000,1,0,0,0,100,100,0,0,4,6,0,8,40,40,120,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    hook = (spec.get("hook") or {}).get("text", "").strip()
    if hook:
        hs = float((spec.get("hook") or {}).get("seconds", 3))
        events.append(f"Dialogue: 1,{ass_time(0)},{ass_time(hs)},Hook,,0,0,0,,{{\\fad(120,200)}}{hook.upper()}")
    if cap.get("on", True):
        wpl = int(cap.get("words_per_line", 3))
        entrance = cap.get("entrance", "pop")
        for line in spec.get("lines", []):
            text = line["text"].strip()
            if cap.get("capitals", True): text = text.upper()
            words = text.split()
            chunks = [" ".join(words[i:i+wpl]) for i in range(0, len(words), wpl)] or [text]
            dur = max(0.3, line["end"] - line["start"])
            for i, ch in enumerate(chunks):
                s = line["start"] + dur * i / len(chunks); e = line["start"] + dur * (i+1) / len(chunks)
                esc = ch.replace("{", "").replace("}", "")
                # highlight first word in spoken colour
                parts = esc.split(" ", 1)
                body = f"{{\\c{ass_color(cap.get('spoken') or st['spoken'])}}}{parts[0]}"
                if len(parts) > 1: body += f"{{\\c{ass_color(cap.get('other') or st['other'])}}} {parts[1]}"
                tag = {"pop": r"{\fscx60\fscy60\t(0,140,\fscx100\fscy100)}",
                       "bounce": r"{\fscx70\fscy70\t(0,120,\fscx115\fscy115)\t(120,240,\fscx100\fscy100)}",
                       "slide": r"{\fad(150,60)}", "shake": r"{\frz-4\t(0,70,\frz4)\t(70,140,\frz-3)\t(140,210,\frz0)}",
                       "type": r"{\fad(80,40)}", "none": ""}.get(entrance, "")
                events.append(f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Cap,,0,0,0,,{tag}{body}")
    return head + "\n".join(events) + "\n"

# ---------- render ----------
def crop_filter(box, out_w, out_h, label_in="0:v"):
    return (f"[{label_in}]crop=iw*{box['w']:.4f}:ih*{box['h']:.4f}:iw*{box['x']:.4f}:ih*{box['y']:.4f},"
            f"scale={out_w}:{out_h}:force_original_aspect_ratio=increase,crop={out_w}:{out_h},setsar=1")

def layout_filter(spec, W=720, H=1280):
    layout = spec.get("layout", "split")
    game = spec.get("game_box") or {"x": 0, "y": 0, "w": 1, "h": 1}
    cam = spec.get("cam_box") or {"x": 0.78, "y": 0.02, "w": 0.21, "h": 0.30}
    split_pct = int(spec.get("game_size", 55)) / 100
    if layout == "gameonly":
        return crop_filter(game, W, H) + "[v]"
    if layout == "whole":
        return (f"[0:v]split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=sigma=30[bg];"
                f"[b]scale={W}:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[v]")
    if layout in ("split", "bigcam"):
        gh = int(H * (split_pct if layout == "split" else 1 - split_pct)) // 2 * 2
        return (f"[0:v]split[g][c];{crop_filter(game, W, gh, 'g')}[gv];{crop_filter(cam, W, H-gh, 'c')}[cv];"
                f"[gv][cv]vstack[v]")
    if layout == "circle":
        d = 340
        return (f"[0:v]split[g][c];{crop_filter(game, W, H, 'g')}[gv];{crop_filter(cam, d, d, 'c')},"
                f"format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(pow(X-{d//2},2)+pow(Y-{d//2},2),pow({d//2},2)),255,0)'[cv];"
                f"[gv][cv]overlay=W-w-24:H-h-220[v]")
    # cambox PiP
    cw, chh = 300, 400
    return (f"[0:v]split[g][c];{crop_filter(game, W, H, 'g')}[gv];{crop_filter(cam, cw, chh, 'c')}[cv];"
            f"[gv][cv]overlay=W-w-20:180[v]")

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
            fc = vf + f";[0:a]volume={vol}[oa]"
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
                raise HTTPException(500, "Render failed. " + err.strip().splitlines()[-1][:200] if err.strip() else "Render failed.")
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
            job.update(status="error", error=str(e)[:300])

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

# ---------- trending (best effort, real data only) ----------
TREND_CACHE = {"at": 0, "items": []}
@app.get("/api/trending")
async def trending(game: str = "live gaming"):
    if time.time() - TREND_CACHE["at"] < 600 and TREND_CACHE["items"]:
        return {"items": TREND_CACHE["items"], "note": "Cached, refreshes every 10 min."}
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
        if items: TREND_CACHE.update(at=time.time(), items=items)
        return {"items": items, "note": "" if items else "No live streams found right now. Try again in a bit."}
    except Exception:
        return {"items": [], "note": "Trending is unavailable right now."}

@app.get("/health")
async def health(): return {"ok": True, "app": "clipkaro"}

app.mount("/media", StaticFiles(directory=DATA), name="media")
app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", 7860)))
