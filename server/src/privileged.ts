// Host-side clip engine: yt-dlp segment fetching + ffmpeg rendering.
// Runs in the privileged subprocess (Bun + node APIs), never in the action
// bundle. Actions import only the contract descriptors from @space/privileged.
//
// Speed design (measured 2026-12-29 on this VM): metadata ~5s. Segment
// download was the bottleneck: ffmpeg input-seeking on googlevideo URLs is
// throttled to ~2x realtime (60s segment = ~40s), while ranged fetches of
// the fragmented-MP4 segments (parsed from the sidx box) in parallel 1MB
// chunks take ~5s for the same 60s. Rendering 60s split 720x1280 ultrafast
// is ~9s. So: ranged segment download + whole-clip render in ONE call
// (parts only for clips over 60s, or as fallback if the whole render
// fails; join is concat-demuxer stream copy, never a re-encode), Fast quality
// caps the source at 720p and renders 720x1280, HD caps at 1080p and
// renders 1080x1920. (540p source made split-layout facecams blurry:
// the cam inset is only ~1/4 of the frame width, so it needs the pixels.)

import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const clipEngine = definePrivilegedContracts({
  analyzeSource: {
    request: z.object({ url: z.string(), cacheDir: z.string(), quality: z.enum(["data", "fast", "hd"]), captionLang: z.string(), captionsOn: z.boolean().optional(), captionsOnly: z.boolean().optional(), deviceId: z.string().optional() }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      title: z.string().nullable(),
      uploader: z.string().nullable(),
      durationSec: z.number().nullable(),
      isLive: z.boolean(),
      thumbnailUrl: z.string().nullable(),
      heatmap: z.array(
        z.object({ start: z.number(), end: z.number(), value: z.number() }),
      ),
      chapters: z.array(z.object({ start: z.number(), title: z.string() })),
      cues: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
      captionLang: z.string().nullable(),
      streamUrls: z.array(z.string()),
      dataUrls: z.array(z.string()),
      previewUrls: z.array(z.string()),
      liveEdgeSq: z.number().nullable(),
      liveSegDur: z.number().nullable(),
      viewers: z.number().nullable(),
      startedAtSec: z.number().nullable(),
      // True when this device already uploaded a phone segment for
      // the video: phone extraction is in play, so a phone caption
      // track may land moments after the segment. Actions waits a
      // bounded grace for it instead of rendering caption-less.
      phoneSegment: z.boolean().optional(),
    }),
    timeoutMs: 45000,
  },
  fetchSegment: {
    request: z.object({
      url: z.string(),
      startSec: z.number(),
      endSec: z.number(),
      quality: z.enum(["data", "fast", "hd"]),
      cacheDir: z.string(),
      fileName: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      path: z.string().nullable(),
      sizeBytes: z.number(),
      width: z.number(),
      height: z.number(),
      durationSec: z.number(),
      fromCache: z.boolean(),
    }),
    timeoutMs: 90000,
  },
  saveUpload: {
    request: z.object({
      cacheDir: z.string(),
      fileName: z.string(),
      base64: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      path: z.string().nullable(),
      sizeBytes: z.number(),
      width: z.number(),
      height: z.number(),
      durationSec: z.number(),
    }),
    timeoutMs: 120000,
  },
  renderClip: {
    request: z.object({
      segmentPath: z.string(),
      segmentBase64: z.string().nullable(),
      urls: z.array(z.string()),
      chunkStartSec: z.number(),
      chunkEndSec: z.number(),
      offsetSec: z.number(),
      durationSec: z.number(),
      layout: z.string(),
      layoutSettings: z.string(),
      captionsOn: z.boolean(),
      captionTemplate: z.string(),
      captionSettings: z.string(),
      cues: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
      // Exact caption language (auto/english/hindi/hinglish) and
      // audio mode (original/hindi/english) chosen by the user.
      // Actions converts cues before sending; the render engine
      // re-checks both as a last line of defence: Original never
      // mixes a dub, and explicit caption languages never burn
      // wrong-script raw phone cues.
      captionLang: z.string().optional(),
      audioMode: z.string().optional(),
      // True when the user explicitly cleared every caption line in
      // Fix captions: render must not resurrect phone-uploaded cues.
      noCaptionFallback: z.boolean().optional(),
      hook: z.string(),
      hookStyle: z.string(),
      hookTemplate: z.string().nullable().optional(),
      hookSettings: z.string().nullable().optional(),
      wholeClip: z.boolean().optional(),
      watermark: z.string(),
      progressBar: z.boolean(),
      normalizeAudio: z.boolean(),
      // Audio mix: original gain (1 = unchanged, ~0.18 = ducked under a
      // dub, 0 = muted) and an optional generated voice track (public
      // blob URL) mixed over it at voiceGain, offset for part renders.
      origGain: z.number().optional(),
      voiceGain: z.number().optional(),
      dubUrl: z.string().nullable().optional(),
      dubBase64: z.string().nullable().optional(),
      dubOffsetSec: z.number().optional(),
      punchZoom: z.boolean(),
      quality: z.enum(["data", "fast", "hd"]),
      cacheDir: z.string(),
      outName: z.string(),
      returnBase64: z.boolean(),
      progressOffsetSec: z.number(),
      progressTotalSec: z.number(),
      isLive: z.boolean(),
      liveEdgeSq: z.number().nullable(),
      liveSegDur: z.number().nullable(),
      liveBackSec: z.number(),
      clipDurationSec: z.number(),
      deviceId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
      posterBase64: z.string().nullable(),
      sizeBytes: z.number(),
      width: z.number(),
      height: z.number(),
      durationSec: z.number(),
      renderMs: z.number(),
      path: z.string().nullable(),
      hasAudio: z.boolean(),
      audioMeanDb: z.number().nullable(),
      // Caption cues actually burned (clip-relative), so the action can
      // persist phone-uploaded cues it did not know about at analyze.
      cuesUsed: z
        .array(z.object({ start: z.number(), end: z.number(), text: z.string() }))
        .optional(),
    }),
    timeoutMs: 900000,
  },
  dubVoice: {
    request: z.object({
      lines: z.array(
        z.object({ start: z.number(), end: z.number(), text: z.string() }),
      ),
      lang: z.enum(["hi", "en"]),
      gender: z.enum(["male", "female"]),
      speed: z.number(),
      durationSec: z.number(),
      cacheDir: z.string(),
      // Optional (backward compatible): when present, dubVoice first
      // looks for phone-synthesized line audio uploaded to
      // POST /phone-tts under <cacheDir>/phone-tts/<deviceId>/.
      deviceId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
      sizeBytes: z.number(),
      durationSec: z.number(),
      genMs: z.number(),
      lineCount: z.number(),
      audioMeanDb: z.number().nullable(),
    }),
    timeoutMs: 180000,
  },
  downloadChunk: {
    request: z.object({
      urls: z.array(z.string()),
      startSec: z.number(),
      endSec: z.number(),
      cacheDir: z.string(),
      fileName: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      path: z.string().nullable(),
      sizeBytes: z.number(),
      durationSec: z.number(),
      fromCache: z.boolean(),
      base64: z.string().nullable(),
    }),
    timeoutMs: 120000,
  },
  concatParts: {
    request: z.object({
      paths: z.array(z.string()),
      partsBase64: z.array(z.string()),
      cacheDir: z.string(),
      outName: z.string(),
      final: z.boolean().optional(),
      partUrls: z.array(z.string()).optional(),
      offset: z.number().optional(),
      length: z.number().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
      posterBase64: z.string().nullable(),
      sizeBytes: z.number(),
      width: z.number(),
      height: z.number(),
      durationSec: z.number(),
    }),
    timeoutMs: 120000,
  },
  makeCover: {
    request: z.object({
      segmentPath: z.string(),
      sourceBase64: z.string().nullable(),
      urls: z.array(z.string()),
      chunkStartSec: z.number(),
      atSec: z.number(),
      hook: z.string(),
      cacheDir: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
    }),
    timeoutMs: 120000,
  },
  probeSource: {
    request: z.object({ url: z.string(), cacheDir: z.string(), captionLang: z.string().optional(), deviceId: z.string().optional() }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      title: z.string().nullable(),
      uploader: z.string().nullable(),
      durationSec: z.number().nullable(),
      isLive: z.boolean(),
      viewers: z.number().nullable(),
      startedAtSec: z.number().nullable(),
      thumbnailUrl: z.string().nullable(),
      frameBase64: z.string().nullable(),
      frameAtSec: z.number().nullable(),
      // Cached by the action so analyze can skip re-reading this link.
      streamUrls: z.array(z.string()),
      // 240p URLs for the moment preview + filmstrip (fewer bytes = faster).
      previewUrls: z.array(z.string()),
      // 480p URLs for sharp layout/probe frames (854px wide, half the
      // segment bytes of 720p, still clear facecam boundaries).
      dataUrls: z.array(z.string()),
      heatmap: z.array(z.object({ start: z.number(), end: z.number(), value: z.number() })),
      chapters: z.array(z.object({ start: z.number(), title: z.string() })),
      cues: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
      liveEdgeSq: z.number().nullable(),
      liveSegDur: z.number().nullable(),
    }),
    timeoutMs: 30000,
  },
  previewSegment: {
    request: z.object({
      url: z.string(),
      streamUrls: z.array(z.string()),
      startSec: z.number(),
      endSec: z.number(),
      cacheDir: z.string(),
      deviceId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
      durationSec: z.number(),
      sizeBytes: z.number(),
      debug: z.string(),
    }),
    timeoutMs: 45000,
  },
  filmstrip: {
    request: z.object({
      url: z.string(),
      streamUrls: z.array(z.string()).optional(),
      startSec: z.number(),
      windowSec: z.number(),
      cacheDir: z.string(),
      deviceId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      frames: z.array(z.object({ atSec: z.number(), base64: z.string() })),
    }),
    timeoutMs: 30000,
  },
  layoutFrame: {
    request: z.object({
      url: z.string(),
      streamUrls: z.array(z.string()),
      atSec: z.number(),
      cacheDir: z.string(),
      deviceId: z.string().optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base64: z.string().nullable(),
      atSec: z.number(),
      width: z.number(),
      height: z.number(),
      debug: z.string(),
    }),
    timeoutMs: 30000,
  },
  liveCatalog: {
    request: z.object({ cacheDir: z.string() }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      streams: z.array(
        z.object({
          platform: z.enum(["youtube", "twitch", "kick"]),
          title: z.string(),
          streamer: z.string(),
          category: z.string().nullable(),
          kind: z.string().nullable(),
          language: z.string().nullable(),
          viewers: z.number().nullable(),
          url: z.string(),
          thumbnailUrl: z.string().nullable(),
          startedAtSec: z.number().nullable(),
        }),
      ),
    }),
    timeoutMs: 30000,
  },
  // High-energy auto moments: loudness + scene-change scan. Modes:
  // VOD/upload sampled windows; live = capture (DVR tail for YouTube,
  // forward-record for Twitch/Kick) then picks relative to capture.
  energyMoments: {
    request: z.object({
      urls: z.array(z.string()),
      segmentPath: z.string().nullable().optional(),
      segmentBase64: z.string().nullable().optional(),
      isLive: z.boolean(),
      liveEdgeSq: z.number().nullable().optional(),
      liveSegDur: z.number().nullable().optional(),
      durationSec: z.number(),
      clipLengthSec: z.number(),
      count: z.number(),
      cacheDir: z.string(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      picks: z.array(
        z.object({
          startSec: z.number(),
          endSec: z.number(),
          score: z.number(),
          loudDb: z.number(),
          scene: z.number(),
        }),
      ),
      capturePath: z.string().nullable(),
      captureDurSec: z.number(),
      scannedSec: z.number(),
      debug: z.string(),
    }),
    timeoutMs: 300000,
  },
});

// ---------- process helpers ----------

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

// ---- hosted-port glue: YouTube bot-block countermeasures ----
// On datacenter IPs (Render) YouTube blocks some player clients and
// demands proof-of-origin tokens. The hosted image ships deno (for
// yt-dlp-ejs n/signature solving) and a bgutil PO-token provider on
// localhost (entrypoint.sh; POT_MODE=script for on-demand generation).
// Every yt-dlp invocation gets these args injected here so all call
// sites benefit without touching their logic. Inert unless the env is
// set (CLIPKARO_HOSTED=1 in Docker), so local/original behaviour is
// unchanged.
function hostedYtDlpArgs(): string[] {
  const env = process.env;
  if (!env.CLIPKARO_HOSTED && !env.POT_PROVIDER_URL && !env.YTDLP_COOKIES_FILE)
    return [];
  const args: string[] = [];
  const runtimes = (env.YTDLP_JS_RUNTIMES ?? "deno,node").split(",").filter(Boolean);
  for (const rt of runtimes) args.push("--js-runtimes", rt.trim());
  if ((env.POT_MODE ?? "server") === "off") {
    // No PO-token provider: frees ~225MB RAM + CPU on Render free;
    // client diversity + fast fallbacks carry the load instead.
  } else if ((env.POT_MODE ?? "server") === "script") {
    args.push(
      "--extractor-args",
      `youtubepot-bgutilscript:server_home=${env.POT_SERVER_HOME ?? "/app/bgutil"}`,
    );
  } else {
    args.push(
      "--extractor-args",
      `youtubepot-bgutilhttp:base_url=${env.POT_PROVIDER_URL ?? "http://127.0.0.1:4416"}`,
    );
  }
  if (env.YTDLP_PO_TOKEN)
    args.push("--extractor-args", `youtube:po_token=${env.YTDLP_PO_TOKEN}`);
  if (env.YTDLP_COOKIES_FILE && existsSync(env.YTDLP_COOKIES_FILE))
    args.push("--cookies", env.YTDLP_COOKIES_FILE);
  if (env.CLIPKARO_INSECURE === "1") args.push("--no-check-certificates");
  return args;
}


function isYouTubeUrl(url: string): boolean {
  return /youtube\.com|youtu\.be|youtube-nocookie\.com/i.test(url);
}

function run(
  cmd: string,
  args: string[],
  opts: { timeoutMs?: number; env?: Record<string, string> } = {},
): Promise<RunResult> {
  // Inject hosted yt-dlp args after the argv prefix
  // (yt-dlp | python3 -m yt_dlp | python3 <zipapp>).
  const isYtDlp =
    /(^|\/)yt-dlp$/.test(cmd) ||
    (args[0] === "-m" && args[1] === "yt_dlp") ||
    (args[0] ?? "").endsWith("yt-dlp-zipapp");
  if (isYtDlp && !args.includes("--version")) {
    const extra = hostedYtDlpArgs();
    if (extra.length > 0) {
      const prefixLen =
        args[0] === "-m" && args[1] === "yt_dlp"
          ? 2
          : (args[0] ?? "").endsWith("yt-dlp-zipapp")
            ? 1
            : 0;
      args = [...args.slice(0, prefixLen), ...extra, ...args.slice(prefixLen)];
    }
  }
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      env: { ...process.env, ...(opts.env ?? {}) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, opts.timeoutMs ?? 120000);
    child.stdout.on("data", (d: Buffer) => {
      stdout += d.toString();
      if (stdout.length > 64 * 1024 * 1024) child.kill("SIGKILL");
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString();
      if (stderr.length > 4 * 1024 * 1024) stderr = stderr.slice(-2 * 1024 * 1024);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: String(e) });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

function ytdlpEnv(cacheDir: string): Record<string, string> {
  const pylibs = join(cacheDir, "pylibs");
  // The privileged subprocess may run with a different HOME than the user
  // who pip-installed yt-dlp, so list the known user-site locations too.
  const candidates = [
    pylibs,
    join(homedir(), ".local/lib/python3.12/site-packages"),
    "/home/hatch/.local/lib/python3.12/site-packages",
    "/root/.local/lib/python3.12/site-packages",
    process.env.PYTHONPATH ?? "",
  ];
  return { PYTHONPATH: [...new Set(candidates)].filter(Boolean).join(":") };
}

let ytDlpArgvCache: string[] | null = null;

async function ensureYtDlp(cacheDir: string): Promise<string[]> {
  if (ytDlpArgvCache) return ytDlpArgvCache;
  const argv = await ensureYtDlpInner(cacheDir);
  ytDlpArgvCache = argv;
  return argv;
}

async function ensureYtDlpInner(cacheDir: string): Promise<string[]> {
  // Returns argv prefix. Prefer a cached pip --target install (the user-site
  // install is invisible to root python: ENABLE_USER_SITE=False), else the
  // user-site copy via PYTHONPATH, else install into the cache once.
  // Several fallbacks: a single pip failure must not kill every clip.
  mkdirSync(cacheDir, { recursive: true });
  const env = ytdlpEnv(cacheDir);
  const works = async (argv: string[]): Promise<boolean> => {
    const check = await run(argv[0]!, [...argv.slice(1), "--version"], {
      timeoutMs: 4000,
      env,
    });
    return check.code === 0;
  };
  if (await works(["python3", "-m", "yt_dlp"])) return ["python3", "-m", "yt_dlp"];
  if (await works(["yt-dlp"])) return ["yt-dlp"];
  const zipapp = join(cacheDir, "yt-dlp-zipapp");
  if (existsSync(zipapp) && (await works(["python3", zipapp])))
    return ["python3", zipapp];
  // If installing just failed, fail fast for a while instead of re-running
  // slow pip attempts on every clip step; the caller falls back to the
  // background render path meanwhile.
  const failMarker = join(cacheDir, ".ytdlp-install-failed");
  try {
    if (existsSync(failMarker)) {
      const ageMs = Date.now() - statSync(failMarker).mtimeMs;
      if (ageMs < 15 * 60 * 1000) {
        const detail = readFileSync(failMarker, "utf8").slice(0, 300);
        throw new Error(
          `The download engine could not be installed on the server. Please retry. (${detail})`,
        );
      }
    }
  } catch (e) {
    if (e instanceof Error && e.message.includes("could not be installed")) throw e;
  }

  const pylibs = join(cacheDir, "pylibs");
  const failures: string[] = [];
  const attempts: { cmd: string; args: string[] }[] = [
    {
      cmd: "pip3",
      args: ["install", "--break-system-packages", "--target", pylibs, "-U", "yt-dlp"],
    },
    {
      cmd: "python3",
      args: ["-m", "pip", "install", "--break-system-packages", "--target", pylibs, "-U", "yt-dlp"],
    },
    {
      cmd: "pip3",
      args: ["install", "--break-system-packages", "--target", pylibs, "yt-dlp"],
    },
  ];
  for (const attempt of attempts) {
    const install = await run(attempt.cmd, attempt.args, { timeoutMs: 240000 });
    if (install.code === 0 && (await works(["python3", "-m", "yt_dlp"])))
      return ["python3", "-m", "yt_dlp"];
    const tail = (install.stderr || install.stdout).trim().split("\n").slice(-2).join(" ");
    failures.push(`${attempt.cmd}: ${tail.slice(0, 160)}`);
  }
  // Last resort: the official single-file zipapp, run with python3.
  const dl = await run(
    "curl",
    [
      "-fsSL", "--max-time", "120",
      "-o", zipapp,
      "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp",
    ],
    { timeoutMs: 150000 },
  );
  if (dl.code === 0 && existsSync(zipapp) && (await works(["python3", zipapp])))
    return ["python3", zipapp];
  failures.push(`zipapp: ${(dl.stderr || "").trim().split("\n").slice(-2).join(" ").slice(0, 160)}`);
  try {
    writeFileSync(failMarker, failures.join(" | ").slice(0, 300));
  } catch {
    // marker is best-effort
  }
  throw new Error(
    `The download engine could not be installed on the server. Please retry. (${failures.join(" | ").slice(0, 400)})`,
  );
}

async function probe(
  path: string,
): Promise<{
  width: number;
  height: number;
  durationSec: number;
  hasAudio: boolean;
} | null> {
  const res = await run(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "stream=codec_type,width,height",
      "-show_entries", "format=duration",
      "-of", "json",
      path,
    ],
    { timeoutMs: 60000 },
  );
  if (res.code !== 0) return null;
  try {
    const data = JSON.parse(res.stdout) as {
      streams?: { codec_type?: string; width?: number; height?: number }[];
      format?: { duration?: string };
    };
    const stream = (data.streams ?? []).find((s) => s.codec_type === "video");
    if (!stream?.width || !stream?.height) return null;
    return {
      width: stream.width,
      height: stream.height,
      durationSec: Number(data.format?.duration ?? 0),
      hasAudio: (data.streams ?? []).some((s) => s.codec_type === "audio"),
    };
  } catch {
    return null;
  }
}

// Duration of an audio-only file (TTS line, dub track).
async function probeDuration(path: string): Promise<number> {
  const res = await run(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "format=duration",
      "-of", "csv=p=0",
      path,
    ],
    { timeoutMs: 10000 },
  );
  const dur = Number(res.stdout.trim());
  return Number.isFinite(dur) ? dur : 0;
}

// Audio-stream presence + duration for a separate audio track file
// (probe() above requires a video stream and returns null for .m4a).
async function probeAudio(
  path: string,
): Promise<{ hasAudio: boolean; durationSec: number }> {
  const res = await run(
    "ffprobe",
    [
      "-v", "error",
      "-show_entries", "stream=codec_type",
      "-show_entries", "format=duration",
      "-of", "json",
      path,
    ],
    { timeoutMs: 30000 },
  );
  try {
    const data = JSON.parse(res.stdout) as {
      streams?: { codec_type?: string }[];
      format?: { duration?: string };
    };
    return {
      hasAudio: (data.streams ?? []).some((st) => st.codec_type === "audio"),
      durationSec: Number(data.format?.duration ?? 0) || 0,
    };
  } catch {
    return { hasAudio: false, durationSec: 0 };
  }
}

// Mean audio level of a rendered file, so a Ready clip can prove its
// audio track is really there (and a dub is not silent). Sampled, not
// a full decode: on Render free (0.1 CPU) volumedetect over a whole
// 60s clip costs real seconds for a yes/no mute check. One 6s window
// starting a quarter in is enough for real audio; only if that window
// is silent do we probe two more windows (3/4 in, then the start), so
// a quiet intro / dub gap can never false-fail a clip that has sound,
// while a truly mute render still returns null after 3 short windows
// instead of a full decode. "Silent" = mean <= -85dB: AAC-encoded
// digital silence measures -91dB (not -inf — verified 2026-12-30, so
// the old null-only check let encoded silence through), while even a
// 1%-volume original measures ~-55dB.
async function audioMeanDb(
  path: string,
  durationSec?: number,
): Promise<number | null> {
  const dur = durationSec && durationSec > 0 ? durationSec : 0;
  const win = dur > 0 ? Math.min(6, dur) : 6;
  const starts =
    dur > win
      ? [dur * 0.25, Math.max(0, dur * 0.75 - win / 2), 0]
      : [0];
  for (const start of starts) {
    const res = await run(
      "ffmpeg",
      [
        "-hide_banner", "-loglevel", "info",
        "-ss", start.toFixed(2), "-t", win.toFixed(2),
        "-i", path, "-vn", "-af", "volumedetect", "-f", "null", "-",
      ],
      { timeoutMs: 30000 },
    );
    const m = res.stderr.match(/mean_volume:\s*(-?[\d.]+) dB/);
    if (m && Number(m[1]) > -85) return Number(m[1]);
  }
  return null;
}

function friendlyDownloadError(stderr: string): string {
  const s = stderr.toLowerCase();
  if (s.includes("private video") || s.includes("this video is private"))
    return "This video is private, so it cannot be clipped.";
  if (s.includes("sign in") || s.includes("login") || s.includes("age"))
    return "This video needs sign-in or age verification, so it cannot be clipped here.";
  if (s.includes("not available in your country") || s.includes("region"))
    return "This video is region-blocked on the server.";
  if (s.includes("video unavailable") || s.includes("removed") || s.includes("deleted"))
    return "This video is unavailable or was removed.";
  if (s.includes("not currently live") || s.includes("is offline") || s.includes("channel is not live"))
    return "This channel is not live right now. Paste a VOD link from the channel, or try again when the stream is live.";
  if (s.includes("subscribers-only") || s.includes("members-only") || s.includes("subscriber-only") || s.includes("paid content"))
    return "This VOD is for subscribers/members only, so it cannot be clipped here.";
  if (s.includes("is live") || s.includes("live event") || s.includes("premieres"))
    return "This stream is live and its live feed could not be read just now. Retrying automatically...";
  if (
    s.includes("unable to download") || s.includes("incompleteread") ||
    s.includes("remote end closed") || s.includes("connection reset") ||
    s.includes("read operation timed out") || s.includes("timed out")
  )
    return "The platform connection dropped while reading this link. Retrying automatically...";
  if (s.includes("429") || s.includes("too many requests") || s.includes("bot"))
    return "The platform is rate-limiting the server right now. Wait a few minutes and tap Retry.";
  const lastLine = stderr.trim().split("\n").filter(Boolean).pop() ?? "";
  return `Download failed: ${lastLine.slice(0, 220) || "unknown error"}`;
}

function formatForQuality(quality: "data" | "fast" | "hd" | "preview"): string {
  // Prefer H.264: AV1/VP9 googlevideo URLs return 403 to ffmpeg and decode
  // slowly; H.264 segment URLs work and render fast.
  const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : quality === "preview" ? 240 : 480;
  // Multi-audio videos: ba alone can grab a dubbed track (English
  // auto-dub on a Hindi video, 2026-12-31). Prefer the original
  // track (yt-dlp puts "original" in format_note), fall back to
  // plain ba for single-track videos.
  if (quality === "preview")
    return `bv*[height<=240][vcodec^=avc1]+worstaudio[format_note*=original][ext=m4a]/bv*[height<=240][vcodec^=avc1]+worstaudio[ext=m4a]/bv*[height<=240][vcodec^=avc1]+ba[ext=m4a]/b[height<=240][vcodec^=avc1]/b[height<=360][vcodec^=avc1]/b[height<=360]/worst`;
  // Capped combined formats MUST come before any uncapped fallback:
  // Kick (and some Twitch) HLS has no audio-only format, so bv+ba
  // fails there and an uncapped b[ext=mp4] used to grab 1080p60 for
  // Fast quality and even for 240p previews (measured 2026-12-30).
  return `bv*[height<=${cap}][vcodec^=avc1]+ba[format_note*=original][ext=m4a]/bv*[height<=${cap}][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=${cap}][vcodec^=avc1]+ba/b[height<=${cap}][vcodec^=avc1]/b[height<=${cap}]/bv*[vcodec^=avc1]+ba[format_note*=original]/bv*[vcodec^=avc1]+ba/b[ext=mp4][vcodec^=avc1]/b`;
}


// YouTube live HLS manifests only list the last ~30s, but segment URLs are
// addressable by sequence number (/sq/<n>/), so the DVR window minutes
// behind the live edge can be fetched directly. Verified 2026-12-29:
// segments 20 minutes behind the edge return 200.
async function fetchLiveManifest(
  manifestUrl: string,
): Promise<{ edgeSq: number; segDur: number; segmentTemplate: string } | null> {
  try {
    const res = await fetch(manifestUrl, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    const text = await res.text();
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const segUrls = lines.filter((l) => l.startsWith("http"));
    const durs = lines
      .filter((l) => l.startsWith("#EXTINF:"))
      .map((l) => Number(l.replace("#EXTINF:", "").replace(",", "")));
    const last = segUrls[segUrls.length - 1];
    if (!last) return null;
    const m = last.match(/\/sq\/(\d+)\//);
    if (!m) return null;
    return {
      edgeSq: Number(m[1]),
      segDur: durs[durs.length - 1] || 5,
      segmentTemplate: last,
    };
  } catch {
    return null;
  }
}

// ---------- subtitles ----------

interface Cue {
  start: number;
  end: number;
  text: string;
}

function parseJson3(raw: string): Cue[] {
  try {
    const data = JSON.parse(raw) as {
      events?: { tStartMs?: number; dDurationMs?: number; segs?: { utf8?: string }[] }[];
    };
    const cues: Cue[] = [];
    for (const ev of data.events ?? []) {
      const text = (ev.segs ?? [])
        .map((s) => s.utf8 ?? "")
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      if (!text || ev.tStartMs === undefined) continue;
      const start = ev.tStartMs / 1000;
      const end = start + Math.max(0.6, (ev.dDurationMs ?? 2000) / 1000);
      cues.push({ start, end, text });
    }
    // json3 auto-caption durations overlap the next cues by seconds;
    // clamp each cue to the next start so captions never stack.
    cues.sort((a, b) => a.start - b.start);
    for (let i = 0; i < cues.length - 1; i++) {
      const next = cues[i + 1]!;
      if (next.start > cues[i]!.start && cues[i]!.end > next.start)
        cues[i]!.end = next.start;
    }
    return cues.filter((c) => c.end > c.start);
  } catch {
    return [];
  }
}

function parseVtt(raw: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = raw.split(/\n\n+/);
  const timeRe = /(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/;
  for (const block of blocks) {
    const m = block.match(timeRe);
    if (!m) continue;
    const start =
      Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    const end =
      Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number(m[8]) / 1000;
    const text = block
      .split("\n")
      .filter((line) => !line.includes("-->") && !/^\d+$/.test(line.trim()))
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text) cues.push({ start, end, text });
  }
  // Rolling auto-captions repeat lines; drop exact consecutive duplicates
  // and clamp overlaps so captions never stack on screen.
  const deduped = cues.filter((c, i) => i === 0 || c.text !== cues[i - 1]?.text);
  deduped.sort((a, b) => a.start - b.start);
  for (let i = 0; i < deduped.length - 1; i++) {
    const next = deduped[i + 1]!;
    if (next.start > deduped[i]!.start && deduped[i]!.end > next.start)
      deduped[i]!.end = next.start;
  }
  return deduped.filter((c) => c.end > c.start);
}

// srv3 XML (<timedtext><body><p t="ms" d="ms"><s>word </s>…</p>) and
// srv1 (<transcript><text start="s" dur="s">…). YouTube returns this
// when a caption baseUrl already carries fmt=srv3 and a second
// fmt=json3 is appended (first fmt wins) — the phone upload that
// 400'd on 2026-12-30. server-main now normalises uploads to json3,
// but parse it here too so a raw XML file can never silently lose cues.
function parseTimedtextXml(raw: string): Cue[] {
  const decode = (s: string) =>
    s
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) =>
        String.fromCodePoint(parseInt(h, 16)),
      )
      .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  const cues: Cue[] = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(raw)) !== null) {
    const t = Number(m[1]!.match(/\bt="(\d+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(t)) continue;
    const d = Number(m[1]!.match(/\bd="(\d+)"/)?.[1] ?? 2000);
    const text = decode(m[2]!.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    if (text)
      cues.push({
        start: t / 1000,
        end: t / 1000 + Math.max(0.4, (Number.isFinite(d) ? d : 2000) / 1000),
        text,
      });
  }
  if (cues.length === 0) {
    const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    while ((m = textRe.exec(raw)) !== null) {
      const start = Number(m[1]!.match(/\bstart="([\d.]+)"/)?.[1] ?? NaN);
      if (!Number.isFinite(start)) continue;
      const dur = Number(m[1]!.match(/\bdur="([\d.]+)"/)?.[1] ?? 2);
      const text = decode(m[2]!.replace(/<[^>]+>/g, ""))
        .replace(/\s+/g, " ")
        .trim();
      if (text)
        cues.push({
          start,
          end: start + Math.max(0.4, Number.isFinite(dur) ? dur : 2),
          text,
        });
    }
  }
  cues.sort((a, b) => a.start - b.start);
  for (let i = 0; i < cues.length - 1; i++) {
    const next = cues[i + 1]!;
    if (next.start > cues[i]!.start && cues[i]!.end > next.start)
      cues[i]!.end = next.start;
  }
  return cues.filter((c) => c.end > c.start);
}

// Any caption payload shape YouTube/phone can hand us.
function parseAnyCaptions(raw: string): Cue[] {
  const head = raw.trimStart();
  if (head.startsWith("{")) return parseJson3(raw);
  if (head.startsWith("<")) return parseTimedtextXml(raw);
  if (head.startsWith("WEBVTT")) return parseVtt(raw);
  return [];
}

// Caption baseUrls from some clients already contain fmt=srv3;
// appending &fmt=json3 makes a duplicate param and YouTube honours
// the first (XML). Replace any existing fmt instead of appending.
function withCaptionFmt(baseUrl: string, fmt: string): string {
  if (/[?&]fmt=[^&]*/.test(baseUrl))
    return baseUrl.replace(/([?&])fmt=[^&]*/, `$1fmt=${fmt}`);
  return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}fmt=${fmt}`;
}


// Slim metadata extraction. Full -J JSON for a long post-live VOD can be
// ~74MB and takes 15-50s; a --print of only the fields we use is ~400
// bytes in ~3s, and -g resolves stream URLs in ~3s. This is what keeps
// analyze inside the action wall-clock budget.
// Last-resort probe metadata via YouTube oEmbed (+ duration scrape) so
// the moment picker still works when extraction is bot-blocked. Only
// used by probeSource; analyzeSource keeps the real error so its
// retry/background logic runs instead of pretending stream URLs exist.
async function oEmbedInfo(
  url: string,
): Promise<Record<string, unknown> | null> {
  const vid = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/,
  )?.[1];
  if (!vid) return null;
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${vid}`,
      )}`,
      {
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "Mozilla/5.0" },
      },
    );
    if (!res.ok) return null;
    const oe = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    let duration: number | null = null;
    try {
      const html = await (
        await fetch(`https://www.youtube.com/watch?v=${vid}`, {
          signal: AbortSignal.timeout(8000),
          headers: { "user-agent": "Mozilla/5.0" },
        })
      ).text();
      const m = html.match(/"lengthSeconds":"(\d+)"/);
      if (m) duration = Number(m[1]);
    } catch {
      // duration stays null; the picker still shows title/thumbnail
    }
    return {
      id: vid,
      title: oe.title ?? null,
      uploader: oe.author_name ?? null,
      channel: oe.author_name ?? null,
      thumbnail:
        oe.thumbnail_url ?? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
      duration,
      is_live: false,
      live_status: "not_live",
    };
  } catch {
    return null;
  }
}


// ---------- fast YouTube paths (no yt-dlp extraction needed) ----------
// On datacenter IPs (Render) yt-dlp extraction is bot-blocked and each
// client retry used to stack 7-9s timeouts until actions hung >90s.
// These paths use plain HTTPS pages YouTube serves to anyone:
// oEmbed + watch-page HTML (title/author/duration/live/heatmap/
// storyboard spec/caption tracks), i.ytimg.com thumbnails + storyboard
// sheets (real frames at real timestamps), and search-results HTML
// (real LIVE badges + viewer counts for Trending). All capped.

const FAST_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function youtubeVideoId(url: string): string | null {
  if (url.startsWith("phone://")) {
    const id = url.slice("phone://".length).split(/[/?#]/)[0] ?? "";
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  return (
    url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/,
    )?.[1] ?? null
  );
}

// ---------- phone-uploaded segments ----------
// YouTube bot-blocks video download from datacenter IPs (Render), but
// the user's phone IP is not blocked. The APK extracts the needed
// segment on-device (Innertube + ranged sidx download) and uploads the
// video+audio tracks to POST /phone-segment (server-main.ts), which
// stores them under <cacheDir>/phone-segments/ with a JSON sidecar:
// { videoId, deviceId, startSec, endSec, segStartSec, segEndSec,
//   audioSegStartSec, height, videoFile, audioFile, createdAt }.
// segStartSec is the first DASH segment's start (<= startSec), so
// offset = startSec - segStartSec trims to the exact moment, exactly
// like downloadRangedTrack's offsetSec. Preview/fetch/render/layout
// check here FIRST; server download stays as fallback (browser users).
export interface PhoneSegment {
  videoPath: string;
  audioPath: string | null;
  // True when the uploaded video file itself carries the audio track
  // (APK muxed=1). A segment with neither audioPath nor muxed is
  // VIDEO-ONLY: rendering from it produced a completely mute clip
  // (captions fine, voice gone) because the silent lavfi fallback
  // filled the gap and hasAudio was hardcoded true.
  muxed: boolean;
  offsetSec: number;
  audioOffsetSec: number;
  height: number;
  segStartSec: number;
  segEndSec: number;
}

// Parsed sidecar cache, validated by the directory mtime: uploads land via tmp+rename (which bumps the dir mtime), so
// a stale index is never served after a new segment arrives, while
// repeat have-checks (render parts, analyze, preview, driver waits)
// stop re-reading/parsing every sidecar on disk each call
// (measured ~2ms/call with 200 sidecars, now a dir stat + scan).
interface PhoneSegMeta {
  videoId?: string;
  segStartSec?: number;
  segEndSec?: number;
  audioSegStartSec?: number;
  height?: number;
  muxed?: boolean;
  videoFile?: string;
  audioFile?: string | null;
  createdAt?: number;
  deviceId?: string;
}
let phoneSegCache: { dir: string; mtimeMs: number; metas: PhoneSegMeta[] } | null = null;
function phoneSegMetas(cacheDir: string): PhoneSegMeta[] {
  const dir = join(cacheDir, "phone-segments");
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(dir).mtimeMs;
  } catch {
    return [];
  }
  // Dir mtime alone validates: segment files land via rename and
  // the sidecar is written synchronously in the same handler, so
  // no reader can observe a renamed file with a stale sidecar.
  if (phoneSegCache && phoneSegCache.dir === dir && phoneSegCache.mtimeMs === mtimeMs)
    return phoneSegCache.metas;
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const metas: PhoneSegMeta[] = [];
  for (const name of names) {
    try {
      metas.push(JSON.parse(readFileSync(join(dir, name), "utf8")) as PhoneSegMeta);
    } catch {
      // skip unreadable sidecar
    }
  }
  phoneSegCache = { dir, mtimeMs, metas };
  return metas;
}

export function findPhoneSegment(
  cacheDir: string,
  videoId: string | null,
  startSec: number,
  endSec: number,
  // Per-device isolation: a segment uploaded by one phone is only
  // used for that same device's jobs (when the caller knows it).
  deviceId?: string | null,
): PhoneSegment | null {
  if (!videoId) return null;
  const dir = join(cacheDir, "phone-segments");
  // Filter + rank from the cached sidecars first; only stat files
  // for candidates in rank order until one actually validates.
  // Sound beats sharpness: a video-only 1080p segment must never
  // shadow a 720p segment that actually has its audio track
  // (that shadowing was a mute-clip path). Height decides only
  // among segments that both carry sound (or both lack it).
  const cands = phoneSegMetas(cacheDir)
    .filter((meta) => {
      if (meta.videoId !== videoId) return false;
      if (deviceId && meta.deviceId && meta.deviceId !== deviceId) return false;
      const segStart = Number(meta.segStartSec);
      const segEnd = Number(meta.segEndSec);
      if (!Number.isFinite(segStart) || !Number.isFinite(segEnd)) return false;
      // Must cover the whole requested window (small tolerance: the
      // last DASH segment may end a hair before endSec).
      if (segStart > startSec + 0.6 || segEnd < endSec - 0.6) return false;
      return !!meta.videoFile && !meta.videoFile.includes("/") && !meta.videoFile.includes("..");
    })
    .sort((a, b) => {
      const sound = (m: PhoneSegMeta) => (m.audioFile || m.muxed ? 1 : 0);
      return (
        sound(b) - sound(a) ||
        (Number(b.height) || 0) - (Number(a.height) || 0) ||
        (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
      );
    });
  for (const meta of cands) {
    const segStart = Number(meta.segStartSec);
    const segEnd = Number(meta.segEndSec);
    const videoPath = join(dir, meta.videoFile!);
    try {
      if (!existsSync(videoPath) || statSync(videoPath).size < 10000) continue;
    } catch {
      continue;
    }
    let audioPath: string | null = null;
    if (
      meta.audioFile &&
      !meta.audioFile.includes("/") &&
      !meta.audioFile.includes("..")
    ) {
      const ap = join(dir, meta.audioFile);
      try {
        if (existsSync(ap) && statSync(ap).size > 1000) audioPath = ap;
      } catch {
        // treat as video-only
      }
    }
    return {
      videoPath,
      audioPath,
      muxed: meta.muxed === true,
      offsetSec: Math.max(0, startSec - segStart),
      audioOffsetSec: Math.max(
        0,
        startSec - (Number.isFinite(Number(meta.audioSegStartSec))
          ? Number(meta.audioSegStartSec)
          : segStart),
      ),
      height: Number(meta.height) || 0,
      segStartSec: segStart,
      segEndSec: segEnd,
    };
  }
  return null;
}

// Any phone segment for this video (any range): the phone is clearly
// driving this clip, so server stream resolves (6 yt-dlp processes,
// ~6s on a bot-blocked IP) can be skipped in analyze/probe.
export function hasPhoneSegmentAny(
  cacheDir: string,
  videoId: string | null,
  deviceId?: string | null,
): boolean {
  if (!videoId) return false;
  const dir = join(cacheDir, "phone-segments");
  return phoneSegMetas(cacheDir).some(
    (meta) =>
      meta.videoId === videoId &&
      (!deviceId || !meta.deviceId || meta.deviceId === deviceId) &&
      !!meta.videoFile &&
      !meta.videoFile.includes("/") &&
      existsSync(join(dir, meta.videoFile)),
  );
}

// ---------- phone-uploaded captions ----------
// Same bot-block story as segments: timedtext from the datacenter IP
// returns empty/429, so the APK fetches the caption track on-device
// and uploads it to POST /phone-captions (server-main.ts). Convention:
// <cacheDir>/phone-captions/<videoId>.json (or .json3), raw YouTube
// json3 {events:[{tStartMs,dDurationMs,segs:[{utf8}]}]}. Wrapper
// shapes ({cues:[...]}, {json3:{events}}, lang-suffixed file names)
// are also accepted so a convention drift cannot silently lose cues.
const phoneCaptionsCache = new Map<
  string,
  { dirMtimeMs: number; result: { cues: Cue[]; lang: string | null } }
>();

export function readPhoneCaptions(
  cacheDir: string,
  videoId: string | null,
  // Per-device isolation: captions are stored per uploading device
  // (<videoId>.<deviceId>.json); another device never reads them.
  // Legacy unscoped files are only read when no device is known.
  deviceId?: string | null,
): { cues: Cue[]; lang: string | null } {
  if (!videoId) return { cues: [], lang: null };
  const dir = join(cacheDir, "phone-captions");
  // Parsed-cue cache: caption files run to MBs and analyze/render/
  // dub all re-read them per step. Uploads land via atomic rename
  // (dir mtime bumps), so validation is one stat.
  let dirMtimeMs = -1;
  try {
    dirMtimeMs = statSync(dir).mtimeMs;
  } catch {
    return { cues: [], lang: null };
  }
  const cacheKey = `${dir}|${videoId}|${deviceId ?? ""}`;
  const hit = phoneCaptionsCache.get(cacheKey);
  if (hit && hit.dirMtimeMs === dirMtimeMs) return hit.result;
  const result = readPhoneCaptionsUncached(cacheDir, videoId, deviceId);
  if (phoneCaptionsCache.size > 64) phoneCaptionsCache.clear();
  phoneCaptionsCache.set(cacheKey, { dirMtimeMs, result });
  return result;
}

function readPhoneCaptionsUncached(
  cacheDir: string,
  videoId: string,
  deviceId?: string | null,
): { cues: Cue[]; lang: string | null } {
  const dir = join(cacheDir, "phone-captions");
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((n) => {
      if (deviceId)
        return n === `${videoId}.${deviceId}.json` ||
          n === `${videoId}.${deviceId}.json3`;
      return (
        n !== `${videoId}.meta.json` &&
        (n === `${videoId}.json` ||
          n === `${videoId}.json3` ||
          n === `${videoId}.xml` ||
          n === `${videoId}.vtt` ||
          (n.startsWith(`${videoId}.`) && /\.(json|json3|xml|vtt)$/.test(n)))
      );
    });
  } catch {
    return { cues: [], lang: null };
  }
  // Exact names first, then newest lang-suffixed variant.
  names.sort((a, b) => {
    const rank = (n: string) =>
      n === `${videoId}.json` ? 0 : n === `${videoId}.json3` ? 1 : 2;
    return rank(a) - rank(b);
  });
  for (const name of names) {
    try {
      const raw = readFileSync(join(dir, name), "utf8");
      if (!raw.trim()) continue;
      // json3, srv3/srv1 XML or vtt — whatever the phone uploaded.
      let cues = parseAnyCaptions(raw);
      if (cues.length === 0 && raw.trimStart().startsWith("{")) {
        const data = JSON.parse(raw) as Record<string, unknown>;
        const inner =
          (data.json3 as Record<string, unknown> | undefined) ??
          (data.data as Record<string, unknown> | undefined) ??
          (data.captions as Record<string, unknown> | undefined);
        if (inner && Array.isArray(inner.events))
          cues = parseJson3(JSON.stringify(inner));
        const cueList = (data.cues ?? data.lines) as
          | { start?: number; end?: number; text?: string }[]
          | undefined;
        if (cues.length === 0 && Array.isArray(cueList)) {
          cues = cueList
            .filter(
              (c) =>
                typeof c?.text === "string" &&
                c.text.trim() &&
                typeof c.start === "number" &&
                typeof c.end === "number" &&
                c.end > c.start,
            )
            .map((c) => ({
              start: Math.max(0, c.start!),
              end: c.end!,
              text: c.text!.replace(/\s+/g, " ").trim(),
            }))
            .sort((a, b) => a.start - b.start);
          for (let i = 0; i < cues.length - 1; i++) {
            const next = cues[i + 1]!;
            if (next.start > cues[i]!.start && cues[i]!.end > next.start)
              cues[i]!.end = next.start;
          }
          cues = cues.filter((c) => c.end > c.start);
        }
        const lang =
          typeof data.lang === "string"
            ? data.lang
            : typeof data.languageCode === "string"
              ? data.languageCode
              : null;
        if (cues.length > 0)
          return { cues: cues.slice(0, 12000), lang: lang ?? "phone" };
        continue;
      }
      const langSuffix = name
        .slice(videoId.length + 1)
        .replace(/\.(json|json3|xml|vtt)$/, "");
      // Real lang lives in the server-main sidecar (<videoId>.meta.json).
      let metaLang: string | null = null;
      try {
        const meta = JSON.parse(
          readFileSync(
            join(
              dir,
              deviceId
                ? `${videoId}.${deviceId}.meta.json`
                : `${videoId}.meta.json`,
            ),
            "utf8",
          ),
        ) as { lang?: unknown };
        if (typeof meta.lang === "string" && meta.lang) metaLang = meta.lang;
      } catch {
        // no sidecar: fall back to the file-name suffix
      }
      if (cues.length === 0) continue;
      return {
        cues: cues.slice(0, 12000),
        lang:
          metaLang ??
          (langSuffix && langSuffix !== "json" ? langSuffix : "phone"),
      };
    } catch {
      // unreadable file: try the next candidate
    }
  }
  return { cues: [], lang: null };
}

async function fetchTextCapped(
  url: string,
  timeoutMs: number,
  headers: Record<string, string> = {},
): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": FAST_UA, "accept-language": "en-IN,en;q=0.9", ...headers },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchBytesCapped(
  url: string,
  timeoutMs: number,
): Promise<Buffer | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": FAST_UA, referer: "https://www.youtube.com/" },
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

function jsonUnescape(s: string): string {
  try {
    return JSON.parse(`"${s}"`) as string;
  } catch {
    return s;
  }
}

interface WatchInfo {
  id: string;
  title: string | null;
  uploader: string | null;
  durationSec: number | null;
  isLive: boolean;
  viewers: number | null;
  thumbnailUrl: string;
  heatmap: { start: number; end: number; value: number }[];
  captionTracks: { baseUrl: string; languageCode?: string; kind?: string }[];
  storyboardSpec: string | null;
}

const watchInfoCache = new Map<string, { at: number; info: WatchInfo }>();

async function fastWatchInfo(
  url: string,
  timeoutMs = 6000,
): Promise<WatchInfo | null> {
  const vid = youtubeVideoId(url);
  if (!vid) return null;
  const cached = watchInfoCache.get(vid);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.info;
  const [html, oeRaw] = await Promise.all([
    fetchTextCapped(`https://www.youtube.com/watch?v=${vid}&hl=en`, timeoutMs),
    fetchTextCapped(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${vid}`,
      )}`,
      Math.min(timeoutMs, 4000),
    ),
  ]);
  let oe: { title?: string; author_name?: string } | null = null;
  try {
    if (oeRaw) oe = JSON.parse(oeRaw) as { title?: string; author_name?: string };
  } catch {
    oe = null;
  }
  if (!html && !oe) return null;
  const h = html ?? "";
  const titleM = h.match(
    /"videoDetails":\{"videoId":"[^"]+","title":"((?:[^"\\]|\\.)*)","lengthSeconds":"(\d+)"/,
  );
  const authorM = h.match(/"author":"((?:[^"\\]|\\.)*)","isCrawlable"/);
  const durationSec = titleM
    ? Number(titleM[2])
    : (() => {
        const m = h.match(/"lengthSeconds":"(\d+)"/);
        return m ? Number(m[1]) : null;
      })();
  const isLive =
    /"isLiveContent":true/.test(h) &&
    (/"isLive":true/.test(h) || /"liveBroadcastDetails":\{"isLiveNow":true/.test(h));
  const viewersM = h.match(/"concurrentViewers":"(\d+)"/);
  const heatmap: WatchInfo["heatmap"] = [];
  for (const m of h.matchAll(
    /\{"startMillis":"(\d+)","durationMillis":"(\d+)","intensityScoreNormalized":([\d.]+)\}/g,
  )) {
    heatmap.push({
      start: Number(m[1]) / 1000,
      end: (Number(m[1]) + Number(m[2])) / 1000,
      value: Number(m[3]),
    });
    if (heatmap.length >= 120) break;
  }
  let captionTracks: WatchInfo["captionTracks"] = [];
  const capM = h.match(/"captionTracks":(\[.*?\])\s*,\s*"audioTracks"/s);
  if (capM) {
    try {
      captionTracks = JSON.parse(capM[1]!) as WatchInfo["captionTracks"];
    } catch {
      captionTracks = [];
    }
  }
  const specM = h.match(/"playerStoryboardSpecRenderer":\{"spec":"([^"]+)"/);
  const info: WatchInfo = {
    id: vid,
    title: titleM ? jsonUnescape(titleM[1]!) : (oe?.title ?? null),
    uploader: authorM ? jsonUnescape(authorM[1]!) : (oe?.author_name ?? null),
    durationSec: durationSec && durationSec > 0 ? durationSec : null,
    isLive,
    viewers: viewersM ? Number(viewersM[1]) : null,
    thumbnailUrl: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
    heatmap,
    captionTracks,
    storyboardSpec: specM ? specM[1]! : null,
  };
  if (info.title || info.durationSec) watchInfoCache.set(vid, { at: Date.now(), info });
  return info;
}

// Real frame at a real timestamp from the storyboard sheet (320x180
// tiles at L3, one every 10s), upscaled for box placement. This is
// what keeps layout/filmstrip working when stream extraction is
// blocked: it never hangs and the frame is genuinely from the video.
async function storyboardFrame(
  url: string,
  atSec: number,
  cacheDir: string,
  targetW: number,
  preferLevel = 3,
): Promise<Buffer | null> {
  const info = await fastWatchInfo(url, 6000);
  const vid = youtubeVideoId(url);
  if (!vid) return null;
  const spec = info?.storyboardSpec;
  if (spec) {
    try {
      const parts = spec.split("|");
      const base = parts[0]!;
      const levels = parts.slice(1).map((l) => l.split("#"));
      const levelIdx = Math.min(preferLevel, levels.length - 1);
      const f = levels[levelIdx]!;
      const tileW = Number(f[0]);
      const tileH = Number(f[1]);
      const cols = Number(f[3]);
      const rows = Number(f[4]);
      const intervalMs = Number(f[5]) || 10000;
      const name = f[6] ?? "default";
      const sigh = f[7] ?? "";
      const frameIdx = Math.max(0, Math.floor((atSec * 1000) / intervalMs));
      const perSheet = cols * rows;
      const sheet = Math.floor(frameIdx / perSheet);
      const within = frameIdx % perSheet;
      const sheetName = name.includes("$M")
        ? name.replace("$M", String(sheet))
        : String(sheet);
      let sheetUrl = base
        .replace("$L", String(levelIdx))
        .replace("$N", sheetName);
      if (sigh) sheetUrl += `&sigh=${sigh}`;
      const sheetBytes = await fetchBytesCapped(sheetUrl, 6000);
      if (sheetBytes && sheetBytes.length > 3000) {
        mkdirSync(cacheDir, { recursive: true });
        const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const sheetPath = join(cacheDir, `sb-sheet-${stamp}.jpg`);
        const outPath = join(cacheDir, `sb-frame-${stamp}.jpg`);
        writeFileSync(sheetPath, sheetBytes);
        const x = (within % cols) * tileW;
        const y = Math.floor(within / cols) * tileH;
        const fr = await run(
          "ffmpeg",
          [
            "-hide_banner", "-loglevel", "error",
            "-i", sheetPath,
            "-vf", `crop=${tileW}:${tileH}:${x}:${y},scale=${targetW}:-2:flags=lanczos`,
            "-frames:v", "1", "-q:v", "3",
            "-y", outPath,
          ],
          { timeoutMs: 10000 },
        );
        if (fr.code === 0 && existsSync(outPath)) {
          const bytes = readFileSync(outPath);
          if (bytes.length > 2000) return bytes;
        }
      }
    } catch {
      // fall through to thumbnail
    }
  }
  // Worst case: the video thumbnail. Layout boxes can still be set;
  // never a hang, never a black box.
  for (const name of ["maxresdefault.jpg", "hqdefault.jpg", "mqdefault.jpg"]) {
    const bytes = await fetchBytesCapped(
      `https://i.ytimg.com/vi/${vid}/${name}`,
      5000,
    );
    if (bytes && bytes.length > 3000) return bytes;
  }
  return null;
}

// Captions straight from the watch-page caption tracks (signed
// timedtext URLs). Often empty from datacenter IPs; capped hard so
// moments fall back to the heatmap instead of waiting.
async function cuesFromWatchInfo(
  info: WatchInfo | null,
  langPref = "auto",
): Promise<{ cues: Cue[]; lang: string | null }> {
  if (!info || info.captionTracks.length === 0) return { cues: [], lang: null };
  // Track preference by exact caption language. Hinglish needs the
  // Hindi source track first (actions Roman-transliterates it);
  // the old fall-through picked Hindi and burned it as Devanagari,
  // or English and burned English. Auto prefers the original
  // speech-recognition (asr) track in either language over a
  // translated standard track.
  const pref =
    langPref === "english"
      ? ["en", "hi"]
      : ["hi", "en"]; // hindi, hinglish, auto
  const score = (t: { languageCode?: string; kind?: string }) => {
    const langIdx = pref.indexOf((t.languageCode ?? "").split("-")[0]!);
    const langScore = langIdx < 0 ? 9 : langIdx * 2;
    const asrBonus = t.kind === "asr" ? 0 : 1;
    // Auto: original track wins over language preference.
    return langPref === "auto" ? asrBonus * 10 + langScore : langScore + asrBonus;
  };
  const ordered = [...info.captionTracks].sort((a, b) => score(a) - score(b));
  for (const track of ordered.slice(0, 2)) {
    if (!track.baseUrl) continue;
    const raw = await fetchTextCapped(withCaptionFmt(track.baseUrl, "json3"), 3000, {
      referer: "https://www.youtube.com/",
    });
    if (!raw || !raw.trim()) continue;
    const cues = parseAnyCaptions(raw).filter((c) => c.text.trim() && c.end > c.start);
    if (cues.length > 0)
      return { cues: cues.slice(0, 12000), lang: track.languageCode ?? null };
  }
  return { cues: [], lang: null };
}

interface LiveStreamRow {
  platform: "youtube" | "twitch" | "kick";
  title: string;
  streamer: string;
  category: string | null;
  kind: string | null;
  language: string | null;
  viewers: number | null;
  url: string;
  thumbnailUrl: string | null;
  startedAtSec: number | null;
}

function parseViewers(text: string): number | null {
  const m = text.replace(/,/g, "").match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  const mult = m[2]?.toUpperCase() === "K" ? 1e3 : m[2]?.toUpperCase() === "M" ? 1e6 : m[2]?.toUpperCase() === "B" ? 1e9 : 1;
  const n = Math.round(Number(m[1]) * mult);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Real live streams from YouTube search-results HTML (LIVE badge +
// "watching" counts). Works from datacenter IPs where yt-dlp search
// extraction is blocked. One query, hard-capped.
async function searchLiveStreams(item: {
  q: string;
  category: string;
  kind: string;
  language: string | null;
  must: RegExp;
}): Promise<LiveStreamRow[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(item.q)}&sp=EgJAAQ%253D%253D&hl=en&gl=IN`;
  const html = await fetchTextCapped(url, 9000);
  if (!html) return [];
  const rows: LiveStreamRow[] = [];
  const chunks = html.split('"videoRenderer":{').slice(1);
  for (const chunk of chunks) {
    if (!chunk.includes("BADGE_STYLE_TYPE_LIVE_NOW")) continue;
    const id = chunk.match(/"videoId":"([A-Za-z0-9_-]{11})"/)?.[1];
    if (!id) continue;
    const titleRaw = chunk.match(
      /"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/,
    )?.[1];
    const ownerRaw =
      chunk.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ??
      chunk.match(/"longBylineText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1];
    const title = titleRaw ? jsonUnescape(titleRaw) : "Live stream";
    const streamer = ownerRaw ? jsonUnescape(ownerRaw) : "YouTube";
    if (!item.must.test(`${title} ${streamer}`)) continue;
    const viewRaw =
      chunk.match(/"viewCountText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ??
      chunk.match(/"viewCountText":\{"simpleText":"((?:[^"\\]|\\.)*)"/)?.[1] ??
      "";
    rows.push({
      platform: "youtube",
      title: title.slice(0, 300),
      streamer: streamer.slice(0, 120),
      category: item.category,
      kind: item.kind,
      language: item.language,
      viewers: parseViewers(jsonUnescape(viewRaw)),
      url: `https://www.youtube.com/watch?v=${id}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      startedAtSec: null,
    });
    if (rows.length >= 8) break;
  }
  return rows;
}

let liveCatalogMemCache: { at: number; streams: LiveStreamRow[] } | null = null;


export async function slimInfo(
  ytdlp: string[],
  cacheDir: string,
  url: string,
  extra: string[] = [],
  opts: { oembedFallback?: boolean } = {},
): Promise<{ info: Record<string, unknown> | null; error: string }> {
  const attempt = (extraArgs: string[], timeoutMs: number) =>
    run(
      ytdlp[0]!,
      [
        ...ytdlp.slice(1),
        "--no-playlist", "--skip-download",
        "--socket-timeout", "8", "--no-warnings",
        ...extraArgs,
        "--print",
        "%(.{id,title,duration,is_live,live_status,channel,uploader,thumbnail,concurrent_view_count,release_timestamp,timestamp,chapters,heatmap})j",
        url,
      ],
      { timeoutMs, env: ytdlpEnv(cacheDir) },
    );
  const parse = (res: RunResult) => {
    const line = res.stdout.trim().split("\n").filter(Boolean).pop() ?? "{}";
    return JSON.parse(line) as Record<string, unknown>;
  };
  // Parallel race, hard-capped: sequential client retries on a
  // blocked datacenter IP used to stack past 90s. First success wins;
  // total budget ~6s, then fast watch-page metadata.
  const attempts: Promise<RunResult>[] = [
    attempt(extra, isYouTubeUrl(url) ? 6000 : 15000),
  ];
  if (
    process.env.CLIPKARO_HOSTED &&
    isYouTubeUrl(url) &&
    !extra.some((a) => a.includes("player_client"))
  ) {
    for (const client of ["tv_embedded", "mweb"]) {
      attempts.push(
        attempt(["--extractor-args", `youtube:player_client=${client}`], 6000),
      );
    }
  }
  let results = await Promise.all(attempts);
  // Kick/Twitch extraction intermittently drops connections
  // (IncompleteRead / remote-closed, measured 2026-12-30): one retry.
  if (!results.some((r) => r.code === 0) && !isYouTubeUrl(url))
    results = [await attempt(extra, 15000)];
  const res = results.find((r) => r.code === 0) ?? results[0]!;
  if (res.code === 0) {
    try {
      return { info: parse(res), error: "" };
    } catch {
      return { info: null, error: "The platform returned unreadable video details. Retrying..." };
    }
  }
  if (opts.oembedFallback && isYouTubeUrl(url)) {
    const fast = await fastWatchInfo(url, 6000);
    if (fast && (fast.title || fast.durationSec)) {
      return {
        info: {
          id: fast.id,
          title: fast.title,
          uploader: fast.uploader,
          channel: fast.uploader,
          thumbnail: fast.thumbnailUrl,
          duration: fast.durationSec,
          is_live: fast.isLive,
          live_status: fast.isLive ? "is_live" : "not_live",
          concurrent_view_count: fast.viewers,
          heatmap: fast.heatmap.map((h) => ({
            start_time: h.start,
            end_time: h.end,
            value: h.value,
          })),
        },
        error: "",
      };
    }
    const info = await oEmbedInfo(url);
    if (info) return { info, error: "" };
  }
  return { info: null, error: friendlyDownloadError(res.stderr) };
}

// One extraction for Twitch/Kick: metadata + every format URL in a
// single yt-dlp call. The old path ran slim+fast+data+preview as 4
// parallel extractions; Kick's playback API truncates connections
// under that burst (IncompleteRead, measured 2026-12-30).
async function nonYtInfo(
  ytdlp: string[],
  cacheDir: string,
  url: string,
  quality: "data" | "fast" | "hd",
): Promise<{
  info: Record<string, unknown> | null;
  error: string;
  streamUrls: string[];
  dataUrls: string[];
  previewUrls: string[];
}> {
  const attempt = () =>
    run(
      ytdlp[0]!,
      [
        ...ytdlp.slice(1),
        "--no-playlist", "--skip-download",
        "--socket-timeout", "8", "--no-warnings",
        "--print",
        "%(.{id,title,duration,is_live,live_status,channel,uploader,thumbnail,concurrent_view_count,release_timestamp,timestamp,formats})j",
        url,
      ],
      { timeoutMs: 20000, env: ytdlpEnv(cacheDir) },
    );
  let res = await attempt();
  if (res.code !== 0) res = await attempt(); // one retry: Kick drops
  if (res.code !== 0)
    return {
      info: null,
      error: friendlyDownloadError(res.stderr),
      streamUrls: [], dataUrls: [], previewUrls: [],
    };
  try {
    const line = res.stdout.trim().split("\n").filter(Boolean).pop() ?? "{}";
    const info = JSON.parse(line) as Record<string, unknown>;
    const formats = (
      Array.isArray(info.formats) ? info.formats : []
    ) as {
      url?: string;
      height?: number;
      vcodec?: string;
      acodec?: string;
    }[];
    const pick = (cap: number): string[] => {
      const usable = formats.filter(
        (f) =>
          typeof f.url === "string" &&
          f.url.startsWith("http") &&
          typeof f.height === "number" &&
          f.height > 0 &&
          f.vcodec !== "none",
      );
      const capped = usable
        .filter((f) => f.height! <= cap)
        .sort((a, b) => b.height! - a.height!);
      const chosen =
        capped.find((f) => (f.vcodec ?? "").startsWith("avc1")) ??
        capped[0] ??
        usable.sort((a, b) => a.height! - b.height!)[0];
      return chosen?.url ? [chosen.url] : [];
    };
    const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : 480;
    return {
      info,
      error: "",
      streamUrls: pick(cap),
      dataUrls: pick(480),
      previewUrls: pick(240),
    };
  } catch {
    return {
      info: null,
      error: "The platform returned unreadable video details. Retrying...",
      streamUrls: [], dataUrls: [], previewUrls: [],
    };
  }
}

async function resolveStreamUrls(
  ytdlp: string[],
  cacheDir: string,
  url: string,
  quality: "data" | "fast" | "hd" | "preview",
  isLive: boolean,
): Promise<string[]> {
  const cap = quality === "hd" ? 1080 : quality === "fast" ? 720 : quality === "preview" ? 240 : 480;
  const selector = isLive
    ? `b[vcodec^=avc1][height<=${cap + 60}]/b[height<=${cap + 60}]/b`
    : formatForQuality(quality);
  // Parallel client race, 6s cap: sequential retries hung actions on
  // blocked datacenter IPs. First non-empty result wins.
  // Twitch/Kick: ONE extraction (the youtube player_client args are
  // no-ops there, so the old parallel pair just extracted twice and
  // doubled the flake/rate-limit surface) with a longer cap — Kick
  // live resolve measured >6s and intermittently drops connections.
  const clientAttempts: string[][] = isYouTubeUrl(url)
    ? process.env.CLIPKARO_HOSTED
      ? [
          ["--extractor-args", "youtube:player_client=tv_embedded"],
          ["--extractor-args", "youtube:player_client=mweb"],
        ]
      : [["--extractor-args", "youtube:player_client=tv_embedded"], []]
    : [[]];
  const results = await Promise.all(
    clientAttempts.map((extra) =>
      run(
        ytdlp[0]!,
        [
          ...ytdlp.slice(1),
          "--no-playlist", "--skip-download",
          "--socket-timeout", "5", "--no-warnings",
          ...extra,
          "-f", selector, "-g", url,
        ],
        {
          timeoutMs: isYouTubeUrl(url) ? 6000 : 15000,
          env: ytdlpEnv(cacheDir),
        },
      ),
    ),
  );
  for (const res of results) {
    if (res.code === 0) {
      const urls = res.stdout.trim().split("\n").filter(Boolean).slice(0, 2);
      if (urls.length > 0) return urls;
    }
  }
  if (!isYouTubeUrl(url)) {
    const retry = await run(
      ytdlp[0]!,
      [
        ...ytdlp.slice(1),
        "--no-playlist", "--skip-download",
        "--socket-timeout", "8", "--no-warnings",
        "-f", selector, "-g", url,
      ],
      { timeoutMs: 15000, env: ytdlpEnv(cacheDir) },
    );
    if (retry.code === 0) {
      const urls = retry.stdout.trim().split("\n").filter(Boolean).slice(0, 2);
      if (urls.length > 0) return urls;
    }
  }
  return [];
}

async function slimSubs(
  ytdlp: string[],
  cacheDir: string,
  url: string,
): Promise<Record<string, unknown>> {
  const attempt = (extra: string[]) =>
    run(
      ytdlp[0]!,
      [
        ...ytdlp.slice(1),
        "--no-playlist", "--skip-download",
        "--socket-timeout", "5", "--no-warnings",
        ...extra,
        "--print", "%(.{subtitles,automatic_captions})j",
        url,
      ],
      { timeoutMs: 5000, env: ytdlpEnv(cacheDir) },
    );
  const attempts = [attempt([])];
  if (process.env.CLIPKARO_HOSTED && isYouTubeUrl(url))
    attempts.push(attempt(["--extractor-args", "youtube:player_client=mweb"]));
  const results = await Promise.all(attempts);
  const res = results.find((r) => r.code === 0);
  if (!res) return {};
  try {
    const line = res.stdout.trim().split("\n").filter(Boolean).pop() ?? "{}";
    return JSON.parse(line) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

async function fetchCues(
  info: Record<string, unknown>,
  langPref = "auto",
): Promise<{
  cues: Cue[];
  lang: string | null;
}> {
  const subs = (info.subtitles ?? {}) as Record<
    string,
    { ext?: string; url?: string }[]
  >;
  const auto = (info.automatic_captions ?? {}) as Record<
    string,
    { ext?: string; url?: string }[]
  >;
  // The "-orig" tracks are the speech-recognition originals. Translated
  // tracks (plain "hi"/"en" when they are translations) frequently return
  // HTTP 429 from the timedtext endpoint — verified 2026-12-29 on the GTA
  // link: "hi" 429s while "hi-orig" and "en-orig" return full cues. The
  // old code picked "hi", got 429, and silently rendered NO captions.
  // Prefer originals, and fall through every candidate until one returns
  // real cues instead of giving up on the first failure.
  const preferred =
    langPref === "english"
      ? ["en-orig", "en", "en-IN", "en-US", "en-GB", "hi-orig", "hi", "hi-IN"]
      : langPref === "hindi"
        ? ["hi-orig", "hi", "hi-IN", "en-orig", "en", "en-IN"]
        : langPref === "hinglish"
          ? ["hi-orig", "hi", "hi-IN", "en-orig", "en", "en-IN"]
          : ["hi-orig", "en-orig", "hi", "en", "hi-IN", "en-IN", "en-US", "en-GB"];
  interface Candidate { lang: string; url: string; ext: string }
  const candidates: Candidate[] = [];
  const seen = new Set<string>();
  for (const table of [subs, auto]) {
    const langs = Object.keys(table);
    const ordered = [
      ...preferred.filter((l) => langs.includes(l)),
      // Any other original-language track beats a translation.
      ...langs.filter((l) => l.endsWith("-orig") && !preferred.includes(l)),
    ];
    for (const lang of ordered) {
      const formats = table[lang] ?? [];
      for (const ext of ["json3", "vtt"]) {
        const f = formats.find((x) => x.ext === ext && x.url);
        if (f?.url && !seen.has(f.url)) {
          seen.add(f.url);
          candidates.push({ lang, url: f.url, ext });
        }
      }
    }
  }
  for (const cand of candidates.slice(0, 4)) {
    try {
      const res = await fetch(cand.url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Referer: "https://www.youtube.com/",
        },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) continue;
      const raw = await res.text();
      if (!raw.trim()) continue;
      const cues = parseAnyCaptions(raw)
        .filter((c) => c.text.trim().length > 0 && c.end > c.start);
      if (cues.length > 0) return { cues: cues.slice(0, 12000), lang: cand.lang };
    } catch {
      // Try the next track/format.
    }
  }
  return { cues: [], lang: null };
}

// ---------- layout + caption rendering ----------

interface Region {
  x: number;
  y: number;
  zoom: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface LayoutSettings {
  split: number;
  swap: boolean;
  main: Region;
  face: Region;
  gameBox: Box;
  camBox: Box;
  pipCorner: string;
  pipSize: number;
  pipX: number;
  pipY: number;
  hookPos: string;
  captionPos: string;
  camShape: string;
  borderPx: number;
  borderColor: string;
  textBar: string;
}
interface CaptionSettings {
  fontSize: number;
  color: string;
  highlight: string;
  bg: boolean;
  position: string;
  customX: number;
  customY: number;
  font: string;
  wordsPerLine: number;
  stroke: string;
  strokePct: number;
  entrance: string;
  capitals: string;
  seconds?: number;
}

function parseLayoutSettings(raw: string): LayoutSettings {
  const base: LayoutSettings = {
    split: 0.5,
    swap: false,
    main: { x: 0.5, y: 0.5, zoom: 1 },
    face: { x: 0.85, y: 0.2, zoom: 1 },
    // Default GAME box covers most of the frame; CAM box sits top-right
    // where gaming facecams usually are. The user drags both on the frame.
    gameBox: { x: 0.02, y: 0.02, w: 0.72, h: 0.96 },
    camBox: { x: 0.775, y: 0.06, w: 0.21, h: 0.3 },
    pipCorner: "tr",
    pipSize: 0.34,
    pipX: 0.97,
    pipY: 0.03,
    hookPos: "top",
    captionPos: "bottom",
    camShape: "box",
    borderPx: 6,
    borderColor: "#2f7cff",
    textBar: "",
  };
  try {
    const data = JSON.parse(raw) as Partial<LayoutSettings>;
    return {
      ...base,
      ...data,
      main: { ...base.main, ...(data.main ?? {}) },
      face: { ...base.face, ...(data.face ?? {}) },
      gameBox: { ...base.gameBox, ...(data.gameBox ?? {}) },
      camBox: { ...base.camBox, ...(data.camBox ?? {}) },
    };
  } catch {
    return base;
  }
}

type CaptionDefaults = Omit<
  CaptionSettings,
  "customX" | "stroke" | "strokePct" | "entrance" | "capitals"
>;
const CAPTION_DEFAULTS: Record<string, CaptionDefaults> = {
  "bold-yellow": { fontSize: 68, color: "#FFFFFF", highlight: "#FFE600", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  karaoke: { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 5 },
  "minimal-white": { fontSize: 46, color: "#FFFFFF", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 7 },
  "neon-gaming": { fontSize: 66, color: "#2dd4bf", highlight: "#60a5fa", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  hindi: { fontSize: 60, color: "#FFFFFF", highlight: "#FFD54F", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 5 },
  boxed: { fontSize: 50, color: "#FFFFFF", highlight: "#FFE600", bg: true, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 6 },
  "violet-pop": { fontSize: 68, color: "#FFFFFF", highlight: "#2f7cff", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "beast-pop": { fontSize: 76, color: "#FFFFFF", highlight: "#FF3B30", bg: false, position: "middle", customY: 0.5, font: "bold", wordsPerLine: 3 },
  "box-pop": { fontSize: 58, color: "#071426", highlight: "#2f7cff", bg: true, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "neon-pop": { fontSize: 64, color: "#2dd4bf", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "comic-pop": { fontSize: 62, color: "#FFE600", highlight: "#60a5fa", bg: false, position: "bottom", customY: 0.78, font: "marker", wordsPerLine: 4 },
  "pixel-pop": { fontSize: 52, color: "#2dd4bf", highlight: "#FFFFFF", bg: true, position: "bottom", customY: 0.8, font: "mono", wordsPerLine: 5 },
  glitch: { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "middle", customY: 0.55, font: "mono", wordsPerLine: 4 },
  "fire-pop": { fontSize: 68, color: "#FFD54F", highlight: "#FF5C39", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "ice-pop": { fontSize: 64, color: "#DFF6FF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "clean", wordsPerLine: 4 },
  typewriter: { fontSize: 50, color: "#FFFFFF", highlight: "#2dd4bf", bg: true, position: "bottom", customY: 0.82, font: "mono", wordsPerLine: 6 },
  bubble: { fontSize: 60, color: "#FFFFFF", highlight: "#60a5fa", bg: true, position: "bottom", customY: 0.78, font: "rounded", wordsPerLine: 4 },
  outline: { fontSize: 70, color: "#FFFFFF", highlight: "#2f7cff", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "shadow-3d": { fontSize: 68, color: "#FFFFFF", highlight: "#FFD54F", bg: false, position: "bottom", customY: 0.78, font: "bold", wordsPerLine: 4 },
  "clean-pop": { fontSize: 54, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.82, font: "clean", wordsPerLine: 6 },
  "meme-pop": { fontSize: 72, color: "#FFFFFF", highlight: "#FFFFFF", bg: false, position: "top", customY: 0.12, font: "bold", wordsPerLine: 5 },
  "royal-gold": { fontSize: 66, color: "#FFD54F", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "serif", wordsPerLine: 4 },
  "mint-fresh": { fontSize: 60, color: "#6EE7B7", highlight: "#FFFFFF", bg: true, position: "bottom", customY: 0.78, font: "carlito", wordsPerLine: 4 },
  "sunset-pop": { fontSize: 68, color: "#FF9F43", highlight: "#FF5C8A", bg: false, position: "bottom", customY: 0.78, font: "baloo", wordsPerLine: 3 },
  "sky-bold": { fontSize: 66, color: "#7DD3FC", highlight: "#FFE600", bg: false, position: "middle", customY: 0.55, font: "grotesk", wordsPerLine: 3 },
  "pink-pop": { fontSize: 66, color: "#FF7EB6", highlight: "#FFFFFF", bg: false, position: "bottom", customY: 0.78, font: "rounded", wordsPerLine: 4 },
  "script-pop": { fontSize: 64, color: "#FFFFFF", highlight: "#2dd4bf", bg: false, position: "bottom", customY: 0.78, font: "script", wordsPerLine: 4 },
};

function parseCaptionSettings(raw: string, template: string): CaptionSettings {
  const base: CaptionSettings = {
    ...(CAPTION_DEFAULTS[template] ?? CAPTION_DEFAULTS["bold-yellow"]!),
    customX: 0.5,
    stroke: "#000000",
    strokePct: 22,
    entrance: "none",
    capitals: "auto",
  };
  try {
    return { ...base, ...(JSON.parse(raw) as Partial<CaptionSettings>) };
  } catch {
    return base;
  }
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// Crop expression: crop the source to the target aspect, zoomed, centered on
// the region point (fractions of the source frame), then scale to w x h.
function cropScale(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  region: Region,
): string {
  const aspect = targetW / targetH;
  let cropW = srcW;
  let cropH = srcW / aspect;
  if (cropH > srcH) {
    cropH = srcH;
    cropW = srcH * aspect;
  }
  const zoom = clamp(region.zoom || 1, 1, 3);
  cropW = even(cropW / zoom);
  cropH = even(cropH / zoom);
  const cx = clamp(region.x, 0, 1) * srcW;
  const cy = clamp(region.y, 0, 1) * srcH;
  const x = Math.round(clamp(cx - cropW / 2, 0, Math.max(0, srcW - cropW)));
  const y = Math.round(clamp(cy - cropH / 2, 0, Math.max(0, srcH - cropH)));
  // Bilinear, no unsharp: lanczos+unsharp per region per frame was a
  // measurable slice of render CPU on 0.1-CPU hosting and its edge
  // gain is invisible after ultrafast CRF23 at 720x1280.
  return `crop=${cropW}:${cropH}:${x}:${y},scale=${targetW}:${targetH}:flags=fast_bilinear,setsar=1`;
}

// Crop exactly the user's GAME/CAM box (fractions of the source frame),
// then cover-scale into the target region. Aspect is always preserved
// (crop to fill, never stretch). When the box must be trimmed to the
// target aspect, anchor toward the middle of the source frame: a GAME
// box placed left of the facecam keeps the screen-center action (where
// the character is) instead of centering on empty left-side scenery,
// and a CAM box in a corner keeps the side facing frame center.
function cropBox(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  box: Box,
): string {
  const bw = clamp(box.w, 0.08, 1);
  const bh = clamp(box.h, 0.08, 1);
  const bx = clamp(box.x, 0, 1 - bw);
  const by = clamp(box.y, 0, 1 - bh);
  let cropW = Math.round(bw * srcW);
  let cropH = Math.round(bh * srcH);
  const aspect = targetW / targetH;
  if (cropW / cropH > aspect) cropW = Math.round(cropH * aspect);
  else cropH = Math.round(cropW / aspect);
  cropW = even(Math.min(cropW, srcW));
  cropH = even(Math.min(cropH, srcH));
  const boxLeft = bx * srcW;
  const boxTop = by * srcH;
  const boxRight = boxLeft + bw * srcW;
  const boxBottom = boxTop + bh * srcH;
  // Horizontal anchor: box hugging the left edge -> keep its right side
  // (toward frame center); hugging the right edge -> keep its left side;
  // otherwise center on the box.
  let x: number;
  if (bx <= 0.02 && bx + bw < 0.98) x = boxRight - cropW;
  else if (bx + bw >= 0.98 && bx > 0.02) x = boxLeft;
  else x = (boxLeft + boxRight) / 2 - cropW / 2;
  let y: number;
  if (by <= 0.02 && by + bh < 0.98) y = boxTop + (boxBottom - boxTop - cropH) * 0.25;
  else if (by + bh >= 0.98 && by > 0.02) y = boxBottom - cropH;
  else y = (boxTop + boxBottom) / 2 - cropH / 2;
  x = Math.round(clamp(x, 0, Math.max(0, srcW - cropW)));
  y = Math.round(clamp(y, 0, Math.max(0, srcH - cropH)));
  return `crop=${cropW}:${cropH}:${x}:${y},scale=${targetW}:${targetH}:flags=fast_bilinear,setsar=1`;
}

function fitWidth(srcW: number, srcH: number, targetW: number): number {
  return even((targetW * srcH) / srcW);
}

function buildLayoutFilter(
  layout: string,
  s: LayoutSettings,
  srcW: number,
  srcH: number,
  W: number,
  H: number,
): string {
  const split = clamp(s.split || 0.6, 0.3, 0.8);
  const topH = even(H * split);
  const botH = H - topH;
  const stack = (top: string, bot: string) =>
    `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${bot}[bot];[top][bot]vstack=inputs=2`;
  // Solid-colour background WITHOUT scaling the full frame first (the
  // old scale=W:H + drawbox-fill painted over a full-size scale every
  // frame): shrink to 2x2, paint it, pad out to size. Same pixels.
  const solid = (w: number, h: number, color: string) =>
    `scale=2:2:flags=fast_bilinear,drawbox=x=0:y=0:w=2:h=2:color=${color}:t=fill,pad=${w}:${h}:0:0:color=${color},setsar=1`;
  // Fit-width foreground, bilinear, no unsharp (see cropScale).
  const fitFg = (fh: number) =>
    `scale=${W}:${fh}:flags=fast_bilinear,setsar=1`;
  // Blurred background at 1/4 size, then one cheap bilinear upscale:
  // the old chain cover-scaled a 720p source to ~2276x1280 and
  // boxblurred at full res. Blurred pixels look identical this way.
  const bw4 = even(W / 4);
  const bh4 = even(H / 4);
  const blurBg = `split=2[bg][fg];[bg]scale=${bw4}:${bh4}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=${bw4}:${bh4},boxblur=6:2,scale=${W}:${H}:flags=fast_bilinear,setsar=1[bgb]`;

  const gameTop = cropBox(srcW, srcH, W, topH, s.gameBox);
  const gameBot = cropBox(srcW, srcH, W, botH, s.gameBox);
  const camTop = cropBox(srcW, srcH, W, topH, s.camBox);
  const camBot = cropBox(srcW, srcH, W, botH, s.camBox);
  const gameFull = cropBox(srcW, srcH, W, H, s.gameBox);
  const camFull = cropBox(srcW, srcH, W, H, s.camBox);
  const borderHex = `0x${(s.borderColor || "#2f7cff").replace("#", "")}`;
  const borderW = Math.round(clamp(s.borderPx ?? 6, 0, 24) * (W / 1080));
  const pipOverlay = (base: string, pipW: number, pipH: number, circle: boolean) => {
    const margin = Math.round(W * 0.035);
    const x = Math.round(clamp(s.pipX, 0, 1) * (W - pipW - margin * 2)) + margin;
    const y = Math.round(clamp(s.pipY, 0, 1) * (H - pipH - margin * 2)) + margin;
    const pip = cropBox(srcW, srcH, pipW, pipH, s.camBox);
    const shape = circle ? "circle" : s.camShape;
    const mask =
      shape === "circle"
        ? `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte(pow(X-W/2,2)+pow(Y-H/2,2),pow(min(W,H)/2,2)),255,0)'`
        : shape === "round"
          ? `,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(abs(X-W/2),W/2-${Math.round(pipW * 0.14)})+lt(abs(Y-H/2),H/2-${Math.round(pipW * 0.14)})+lte(pow(max(0,abs(X-W/2)-(W/2-${Math.round(pipW * 0.14)})),2)+pow(max(0,abs(Y-H/2)-(H/2-${Math.round(pipW * 0.14)})),2),pow(${Math.round(pipW * 0.14)},2)),255,0)'${borderW > 0 ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}` : ""}`
          : borderW > 0
            ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}`
            : "";
    return `[0:v]fps=30,split=2[a][b];[a]${base}[base];[b]${pip}${mask}[pip];[base][pip]overlay=${x}:${y}`;
  };

  switch (layout) {
    case "split": // game on top, cam below (split = game height share)
    case "gaming_pro":
      return s.swap ? stack(camTop, gameBot) : stack(gameTop, camBot);
    case "cam_top": // cam on top, game below
    case "gaming":
      return s.swap ? stack(gameTop, camBot) : stack(camTop, gameBot);
    case "big_cam": {
      const t = even(H * 0.65);
      return stack(
        cropBox(srcW, srcH, W, t, s.swap ? s.gameBox : s.camBox),
        cropBox(srcW, srcH, W, H - t, s.swap ? s.camBox : s.gameBox),
      );
    }
    case "reaction_split":
      return s.swap ? stack(camTop, gameBot) : stack(gameTop, camBot);
    case "game_only":
      return `[0:v]fps=30,${gameFull}`;
    case "full_cam": {
      const pipW = even(W * clamp(s.pipSize || 0.34, 0.2, 0.55));
      const pipH = even(pipW * 0.62);
      const margin = Math.round(W * 0.035);
      const pip = cropBox(srcW, srcH, pipW, pipH, s.gameBox);
      return `[0:v]fps=30,split=2[a][b];[a]${camFull}[base];[b]${pip}${borderW > 0 ? `,drawbox=x=0:y=0:w=iw:h=ih:color=${borderHex}:t=${borderW}` : ""}[pip];[base][pip]overlay=${margin}:H-h-${Math.round(H * 0.14)}`;
    }
    case "circle_cam": {
      const d = even(W * clamp(s.pipSize || 0.36, 0.22, 0.55));
      return pipOverlay(gameFull, d, d, true);
    }
    case "cam_box":
    case "free_cam":
    case "gaming_pip": {
      const pipW = even(W * clamp(s.pipSize || 0.34, 0.2, 0.55));
      return pipOverlay(gameFull, pipW, even(pipW * 0.75), false);
    }
    case "side_cam": {
      const gw = even(W * 0.68);
      const cw = W - gw;
      const g = cropBox(srcW, srcH, gw, H, s.gameBox);
      const c = cropBox(srcW, srcH, cw, H, s.camBox);
      return s.swap
        ? `[0:v]fps=30,split=2[a][b];[a]${cropBox(srcW, srcH, cw, H, s.camBox)}[l];[b]${cropBox(srcW, srcH, gw, H, s.gameBox)}[r];[l][r]hstack=inputs=2`
        : `[0:v]fps=30,split=2[a][b];[a]${g}[l];[b]${c}[r];[l][r]hstack=inputs=2`;
    }
    case "triple": {
      const t1 = even(H / 3);
      const t2 = even(H / 3);
      const t3 = H - t1 - t2;
      return `[0:v]fps=30,split=3[a][b][c];[a]${cropBox(srcW, srcH, W, t1, s.camBox)}[t];[b]${cropBox(srcW, srcH, W, t2, s.gameBox)}[m];[c]${cropScale(srcW, srcH, W, t3, { ...s.main, zoom: 1.6 })}[bot];[t][m][bot]vstack=inputs=3`;
    }
    case "two_cams": {
      const t = even(H * split);
      const bh = H - t;
      const hw = even(W / 2);
      const cam2: Box = { ...s.camBox, x: clamp(1 - s.camBox.x - s.camBox.w, 0, 1) };
      return `[0:v]fps=30,split=3[a][b][c];[a]${cropBox(srcW, srcH, W, t, s.gameBox)}[top];[b]${cropBox(srcW, srcH, hw, bh, s.camBox)}[bl];[c]${cropBox(srcW, srcH, W - hw, bh, cam2)}[br];[bl][br]hstack=inputs=2[bot];[top][bot]vstack=inputs=2`;
    }
    case "whole": {
      const fh = fitWidth(srcW, srcH, W);
      const barY = Math.round((H - fh) / 2);
      return `[0:v]fps=30,split=2[bg][fg];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${barY}`;
    }
    case "cam_game": {
      const fh = fitWidth(srcW, srcH, W);
      const camH = even(H * 0.34);
      const y = camH + Math.round((H - camH - fh) / 2);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[cm]${cropBox(srcW, srcH, W, camH, s.camBox)}[cams];[bgb][fgs]overlay=0:${y}[mid];[mid][cams]overlay=0:0`;
    }
    case "blur_cam": {
      const fh = fitWidth(srcW, srcH, W);
      const camH = even(H * 0.3);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]scale=${bw4}:${bh4}:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=${bw4}:${bh4},boxblur=6:2,scale=${W}:${H}:flags=fast_bilinear,setsar=1[bgb];[fg]${fitFg(fh)}[fgs];[cm]${cropBox(srcW, srcH, W, camH, s.camBox)}[cams];[bgb][cams]overlay=0:${Math.round(H * 0.06)}[mid];[mid][fgs]overlay=0:${Math.round(H * 0.42)}`;
    }
    case "polaroid": {
      const cardW = even(W * 0.86);
      const imgH = even(cardW * 0.82);
      const cardH = imgH + even(H * 0.13);
      const x = Math.round((W - cardW) / 2);
      const y = Math.round(H * 0.1);
      const pad = Math.round(W * 0.035);
      return `[0:v]fps=30,split=3[bg][fg][cm];[bg]${solid(W, H, "0x0A1C33")},drawbox=x=${x}:y=${y}:w=${cardW}:h=${cardH}:color=0xFFFFFF:t=fill[bgb];[fg]${cropBox(srcW, srcH, cardW - pad * 2, imgH, s.gameBox)}[fgs];[cm]${cropBox(srcW, srcH, even(W * 0.3), even(W * 0.22), s.camBox)},drawbox=x=0:y=0:w=iw:h=ih:color=0x60A5FA:t=5[cams];[bgb][fgs]overlay=${x + pad}:${y + pad}[mid];[mid][cams]overlay=W-w-${Math.round(W * 0.06)}:H-h-${Math.round(H * 0.16)}`;
    }
    case "square": {
      const t = Math.min(W, even(H * split));
      const hasBar = (s.textBar ?? "").trim().length > 0;
      const divider = hasBar ? even(H * 0.07) : 8;
      return `[0:v]fps=30,split=3[a][b][bg];[a]${cropBox(srcW, srcH, W, t, s.gameBox)}[top];[b]${cropBox(srcW, srcH, W, H - t - divider, s.camBox)}[bot];[bg]${solid(W, divider, hasBar ? "0x071426" : "0xFFFFFF")}[div];[top][div][bot]vstack=inputs=3`;
    }
    case "podcast_split": {
      const left = { ...s.main, x: s.main.x === 0.5 ? 0.25 : s.main.x };
      const right = { ...s.face, x: s.face.x === 0.16 ? 0.75 : s.face.x, y: 0.5 };
      const top = cropScale(srcW, srcH, W, even(H / 2), s.swap ? right : left);
      const bot = cropScale(srcW, srcH, W, H - even(H / 2), s.swap ? left : right);
      return stack(top, bot);
    }
    case "blur": {
      const fh = fitWidth(srcW, srcH, W);
      return `[0:v]fps=30,${blurBg};[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:(H-h)/2`;
    }
    case "minimal_fit": {
      const fh = fitWidth(srcW, srcH, W);
      const barY = Math.round((H - fh) / 2);
      return `[0:v]fps=30,split=2[bg][fg];[bg]${solid(W, H, "0x071426")}[bgb];[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${barY},drawbox=x=0:y=${barY - 6}:w=${W}:h=6:color=0x2F7CFF:t=fill,drawbox=x=0:y=${barY + fh}:w=${W}:h=6:color=0x2F7CFF:t=fill`;
    }
    case "hook_banner": {
      const fh = fitWidth(srcW, srcH, W);
      const bandH = even(H * 0.2);
      const y = bandH + Math.round((H - bandH - fh) / 2);
      return `[0:v]fps=30,${blurBg};[fg]${fitFg(fh)}[fgs];[bgb][fgs]overlay=0:${y},drawbox=x=0:y=0:w=${W}:h=${bandH}:color=0x2F7CFF:t=fill`;
    }
    case "caption_focus": {
      const top = cropScale(srcW, srcH, W, even(H * 0.6), s.main);
      return `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${solid(W, H - even(H * 0.6), "0x071426")}[bot];[top][bot]vstack=inputs=2`;
    }
    case "podcast_solo": {
      const top = cropScale(srcW, srcH, W, even(H * 0.55), s.main);
      return `[0:v]fps=30,split=2[a][b];[a]${top}[top];[b]${solid(W, H - even(H * 0.55), "0x0A1C33")}[bot];[top][bot]vstack=inputs=2`;
    }
    case "full_zoom": {
      const zoomed = { ...s.main, zoom: Math.max(1.55, s.main.zoom || 1) };
      return `[0:v]fps=30,${cropScale(srcW, srcH, W, H, zoomed)}`;
    }
    case "face":
    default:
      return `[0:v]fps=30,${cropScale(srcW, srcH, W, H, s.main)}`;
  }
}

function assColor(hex: string): string {
  const m = hex.replace("#", "");
  const r = m.slice(0, 2) || "FF";
  const g = m.slice(2, 4) || "FF";
  const b = m.slice(4, 6) || "FF";
  return `&H00${b}${g}${r}`.toUpperCase();
}

function assTime(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function buildAss(
  cues: Cue[],
  template: string,
  cs: CaptionSettings,
  W: number,
  H: number,
  durationSec: number,
  opts: { multiline?: boolean } = {},
): string {
  const scale = W / 1080;
  const fontSize = Math.round(clamp(cs.fontSize, 28, 130) * scale);
  // Font choices map to the closest fonts actually installed on the VM
  // (DejaVu / Liberation / Noto families), with weight/width tweaks so each
  // choice visibly changes the rendered captions.
  const fontByChoice: Record<string, { name: string; scaleX: number; italic: number }> = {
    bold: { name: "DejaVu Sans", scaleX: 100, italic: 0 },
    clean: { name: "Liberation Sans", scaleX: 100, italic: 0 },
    rounded: { name: "Noto Sans", scaleX: 104, italic: 0 },
    marker: { name: "DejaVu Serif", scaleX: 100, italic: -1 },
    mono: { name: "DejaVu Sans Mono", scaleX: 100, italic: 0 },
    // fonts-noto-core ships Noto Sans (not Condensed) and
    // fonts-liberation ships no Narrow: use installed families with
    // ScaleX narrowing instead of names fontconfig cannot resolve
    // in the Docker image (it silently fell back / tofu'd Devanagari).
    anton: { name: "Noto Sans", scaleX: 82, italic: 0 },
    bangers: { name: "DejaVu Serif", scaleX: 96, italic: -1 },
    bebas: { name: "Noto Sans", scaleX: 76, italic: 0 },
    luckiest: { name: "DejaVu Sans", scaleX: 112, italic: 0 },
    pixel: { name: "Liberation Mono", scaleX: 100, italic: 0 },
    permanent: { name: "DejaVu Serif", scaleX: 104, italic: -1 },
    poppins: { name: "Noto Sans", scaleX: 100, italic: 0 },
    baloo: { name: "Noto Sans", scaleX: 108, italic: 0 },
    mukta: { name: "Noto Sans", scaleX: 96, italic: 0 },
    narrow: { name: "Liberation Sans", scaleX: 82, italic: 0 },
    grotesk: { name: "Liberation Sans", scaleX: 104, italic: 0 },
    serif: { name: "DejaVu Serif", scaleX: 100, italic: 0 },
    carlito: { name: "Carlito", scaleX: 100, italic: 0 },
    caladea: { name: "Caladea", scaleX: 100, italic: 0 },
    gothic: { name: "URW Gothic", scaleX: 100, italic: 0 },
    script: { name: "Z003", scaleX: 110, italic: -1 },
    "typewriter-font": { name: "Nimbus Mono PS", scaleX: 100, italic: 0 },
  };
  const fontChoice = fontByChoice[cs.font] ?? fontByChoice.bold!;
  const hasDeva = cues.some((c) => /[\u0900-\u097F]/.test(c.text));
  const font =
    template === "hindi" || hasDeva ? "Noto Sans Devanagari" : fontChoice.name;
  const bold = cs.font === "clean" || template === "minimal-white" ? 0 : -1;
  const pos = cs.position === "auto" ? "bottom" : cs.position;
  const align = pos === "top" ? 8 : pos === "middle" || pos === "custom" ? 5 : 2;
  const marginV =
    pos === "top"
      ? Math.round(H * 0.1)
      : pos === "middle" || pos === "custom"
        ? 0
        : Math.round(H * 0.16);
  const borderStyle = cs.bg || template === "boxed" ? 3 : 1;
  // ASS BorderStyle 3 (opaque box): libass paints the box with the
  // OUTLINE colour, not BackColour. The old code set outline=black and
  // back=white for Box Pop, producing dark text on a black box
  // (unreadable hook in the user's clip). Box colour goes in outline.
  const boxColour =
    template === "box-pop"
      ? "&H00FFFFFF"
      : template === "bubble"
        ? assColor("#2f7cff")
        : "&H30000000";
  const strokeBase = template === "outline" ? 9 : borderStyle === 3 ? 9 : 5;
  const outline = Math.max(
    borderStyle === 3 ? Math.round(6 * scale) : 0,
    Math.round(strokeBase * scale * (clamp(cs.strokePct || 22, 0, 60) / 22)),
  );
  const outlineColour =
    borderStyle === 3 ? boxColour : assColor(cs.stroke || "#000000");
  // No shadow behind an opaque box: it reads as a second offset copy of
  // the text ("double text" in the user's clip).
  // Stroke slider = outline only. Shadow stays 0 (it read as a
  // second offset copy) except the styles that ARE shadow/glow.
  const shadow =
    borderStyle === 3
      ? 0
      : template === "shadow-3d"
        ? Math.round(7 * scale)
        : template === "glitch" || template === "neon-pop" || template === "ice-pop"
          ? Math.round(2 * scale)
          : 0;
  const backColour = "&H30000000";
  const spacing = template === "pixel-pop" || template === "typewriter" ? 2 : 0;
  const primary = assColor(cs.color);
  const highlight = assColor(cs.highlight);
  const lines: string[] = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${W}`,
    `PlayResY: ${H}`,
    "WrapStyle: 0",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,${font},${fontSize},${primary},${primary},${outlineColour},${backColour},${bold},${fontChoice.italic},0,0,${fontChoice.scaleX},100,${spacing},0,${borderStyle},${outline},${shadow},${align},${Math.round(W * 0.055)},${Math.round(W * 0.055)},${marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  const wordsPerLine = Math.round(clamp(cs.wordsPerLine || 4, 1, 10));
  const anchorY =
    pos === "top"
      ? 0.14
      : pos === "middle"
        ? 0.5
        : pos === "custom"
          ? clamp(cs.customY || 0.78, 0.08, 0.94)
          : 0.82;
  const anchorX = pos === "custom" ? clamp(cs.customX || 0.5, 0.12, 0.88) : 0.5;
  // Entrance animations, applied to every caption chunk in the render.
  // Tags are relative to the event start in libass.
  const entranceTag = (): string => {
    switch (cs.entrance) {
      case "pop":
        return "{\\fscx40\\fscy40\\t(0,130,\\fscx112\\fscy112)\\t(130,220,\\fscx100\\fscy100)}";
      case "bounce":
        return "{\\fscx30\\fscy30\\t(0,150,\\fscx118\\fscy118)\\t(150,240,\\fscx92\\fscy92)\\t(240,340,\\fscx100\\fscy100)}";
      case "slide": {
        const fromY = pos === "top" ? Math.round(H * 0.02) : Math.round(H * 0.98);
        return `{\\move(${Math.round(W * anchorX)},${fromY},${Math.round(W * anchorX)},${Math.round(H * anchorY)},0,240)}`;
      }
      case "shake":
        return "{\\frz-4\\t(0,60,\\frz4)\\t(60,120,\\frz-3)\\t(120,180,\\frz2)\\t(180,260,\\frz0)}";
      default:
        return "";
    }
  };
  const posTag = (): string => {
    if (cs.entrance === "slide") return entranceTag();
    if (pos === "custom")
      return `{\\pos(${Math.round(W * anchorX)},${Math.round(H * anchorY)})}${entranceTag()}`;
    return entranceTag();
  };
  const templateUpper = [
    "bold-yellow", "neon-gaming", "violet-pop", "beast-pop", "box-pop",
    "neon-pop", "comic-pop", "fire-pop", "ice-pop", "outline",
    "shadow-3d", "meme-pop", "glitch", "bubble", "royal-gold", "mint-fresh", "sunset-pop", "sky-bold", "pink-pop",
  ].includes(template);
  const upper =
    cs.capitals === "all" ? true : cs.capitals === "spoken" ? false : templateUpper;
  const show = (w: string) => (upper ? w.toUpperCase() : w);
  const wordByWord =
    template === "karaoke" || template === "typewriter" || cs.entrance === "type";

  for (const cue of cues) {
    if (cue.end <= 0 || cue.start >= durationSec) continue;
    const words = cue.text
      .replace(/[{}]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    if (words.length === 0) continue;
    const chunks: string[][] = [];
    for (let i = 0; i < words.length; i += wordsPerLine)
      chunks.push(words.slice(i, i + wordsPerLine));
    const cueStart = Math.max(0, cue.start);
    const cueEnd = Math.min(durationSec, Math.max(cue.end, cueStart + 0.4));
    const span = Math.max(0.4, cueEnd - cueStart);

    if (opts.multiline) {
      // Hook: every line on screen together for the whole cue.
      const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "");
      const text = chunks
        .map((chunk) =>
          chunk
            .map((w) =>
              w === longest && cs.highlight !== cs.color
                ? `{\\c${highlight}}${show(w)}{\\c${primary}}`
                : show(w),
            )
            .join(" "),
        )
        .join("\\N");
      lines.push(
        `Dialogue: 1,${assTime(cueStart)},${assTime(cueEnd)},Cap,,0,0,0,,${posTag()}${text}`,
      );
      continue;
    }

    chunks.forEach((chunk, idx) => {
      const start = cueStart + (span * idx) / chunks.length;
      const end = Math.min(durationSec, cueStart + (span * (idx + 1)) / chunks.length);
      if (end <= start) return;
      if (wordByWord) {
        // Type/karaoke: one event per word. Words already spoken stay,
        // the current word is highlighted, later words are invisible —
        // a real typewriter reveal synced across the chunk.
        const per = (end - start) / chunk.length;
        chunk.forEach((_w, wi) => {
          const ws = start + per * wi;
          const we = wi === chunk.length - 1 ? end : start + per * (wi + 1);
          const text = chunk
            .map((w, i) => {
              if (i < wi) return show(w);
              if (i === wi)
                return cs.highlight !== cs.color
                  ? `{\\c${highlight}}${show(w)}{\\c${primary}}`
                  : show(w);
              return `{\\alpha&HFF&}${show(w)}{\\alpha&H00&}`;
            })
            .join(" ");
          lines.push(
            `Dialogue: 1,${assTime(ws)},${assTime(we)},Cap,,0,0,0,,${posTag()}${text}`,
          );
        });
        return;
      }
      // Highlight the longest word, Hormozi-style (matches the preview).
      const longest = chunk.reduce((a, b) => (b.length > a.length ? b : a), "");
      const text = chunk
        .map((w) =>
          w === longest && cs.highlight !== cs.color
            ? `{\\c${highlight}}${show(w)}{\\c${primary}}`
            : show(w),
        )
        .join(" ");
      if (template === "glitch") {
        const plain = chunk.map(show).join(" ");
        lines.push(
          `Dialogue: 0,${assTime(start)},${assTime(end)},Cap,,0,0,0,,{\\c${assColor("#2dd4bf")}\\pos(${Math.round(W / 2 - 4 * scale)},${Math.round(H * anchorY)})}${plain}`,
          `Dialogue: 0,${assTime(start)},${assTime(end)},Cap,,0,0,0,,{\\c${assColor("#60a5fa")}\\pos(${Math.round(W / 2 + 4 * scale)},${Math.round(H * anchorY)})}${plain}`,
        );
      }
      lines.push(
        `Dialogue: 1,${assTime(start)},${assTime(end)},Cap,,0,0,0,,${posTag()}${text}`,
      );
    });
  }
  return lines.join("\n");
}

const FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
// fonts-noto-core provides this in Docker; if it is ever missing,
// drawtext with a nonexistent fontfile fails the WHOLE render, so
// fall back to DejaVu instead of losing the clip.
const FONT_DEVANAGARI = existsSync(
  "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf",
)
  ? "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf"
  : FONT_BOLD;

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function wrapText(text: string, maxChars: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = (line + " " + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3).join("\n");
}

// ---------- handlers ----------


// Download one chunk (video+audio in parallel) to a local file. The
// privileged filesystem does not persist between calls, so download and
// render of a part happen inside ONE call and bytes travel as base64.

// Ranged segment download: YouTube/Twitch/Kick VOD files are fragmented
// MP4 with an sidx index mapping time -> byte ranges. ffmpeg input-seeking
// on these URLs is throttled to ~2x realtime; fetching the exact segment
// byte ranges in parallel 1MB chunks measured ~8x faster (60s segment:
// ~5s vs ~40s). Returns null when the file has no sidx (caller falls back
// to ffmpeg).
const RANGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function fetchRange(
  url: string,
  start: number,
  end: number,
): Promise<Buffer | null> {
  // Short timeout + one retry: a stalled chunk must fail fast so the
  // caller can refresh stream URLs instead of spinning for a minute.
  // (node:https keep-alive agent was measured slower here 2026-12-29
  // and pushed a preview past the 30s action budget; plain fetch wins.)
  for (let attempt = 0; attempt < 1; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": RANGE_UA,
          Referer: "https://www.youtube.com/",
          Range: `bytes=${start}-${end}`,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (res.status !== 206 && res.status !== 200) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0) return buf;
    } catch {
      // retry
    }
  }
  return null;
}

interface SidxSegment {
  startSec: number;
  endSec: number;
  startByte: number;
  endByte: number;
}

function parseSidx(head: Buffer): { headBytes: number; segments: SidxSegment[] } | null {
  let i = 0;
  let sidxOff = -1;
  let firstMoof = -1;
  while (i + 8 <= head.length) {
    const size = head.readUInt32BE(i);
    const type = head.toString("latin1", i + 4, i + 8);
    if (size < 8) return null;
    if (type === "sidx") sidxOff = i;
    if (type === "moof") {
      firstMoof = i;
      break;
    }
    i += size;
  }
  if (sidxOff < 0 || firstMoof < 0) return null;
  const sidxSize = head.readUInt32BE(sidxOff);
  if (sidxOff + sidxSize > head.length) return null;
  let off = sidxOff + 8;
  const version = head[off]!;
  off += 4;
  off += 4; // reference_ID
  const timescale = head.readUInt32BE(off);
  off += 4;
  off += version === 1 ? 16 : 8; // earliest presentation time + first offset
  off += 2; // reserved
  const refCount = head.readUInt16BE(off);
  off += 2;
  if (!timescale || refCount === 0 || off + refCount * 12 > head.length)
    return null;
  const segments: SidxSegment[] = [];
  let t = 0;
  let b = firstMoof;
  for (let k = 0; k < refCount; k++) {
    const refSize = head.readUInt32BE(off) & 0x7fffffff;
    const dur = head.readUInt32BE(off + 4) / timescale;
    off += 12;
    segments.push({ startSec: t, endSec: t + dur, startByte: b, endByte: b + refSize });
    t += dur;
    b += refSize;
  }
  return { headBytes: firstMoof, segments };
}

interface TrackIndex {
  head: Buffer;
  headBytes: number;
  segments: SidxSegment[];
  debug: string;
}

// Head: ftyp + moov + sidx. sidx for a multi-hour video is ~50KB, so a
// 384KB head almost always covers it; only fall back to 1MB when the
// parse fails. Fetching a full 1MB head for every filmstrip frame was
// 12MB of waste and a big reason the timeline stayed dark.
// Track index cache: the head fetch is a serial bottleneck (measured
// 128KB in 7.3s on a throttled googlevideo host) before any segment
// chunk can start. Segment byte offsets are stable per video+format,
// so cache the parsed index in the engine cache dir keyed by the
// googlevideo id+itag params; probe warms it, preview/filmstrip/layout/
// render then go straight to parallel segment chunks.
function trackIndexCachePath(cacheDir: string, url: string): string | null {
  try {
    const u = new URL(url);
    const id = u.searchParams.get("id") ?? "";
    const itag = u.searchParams.get("itag") ?? "";
    if (!id || !itag) return null;
    let h = 0;
    const raw = `${id}|${itag}`;
    for (let i = 0; i < raw.length; i++)
      h = (Math.imul(h, 31) + raw.charCodeAt(i)) >>> 0;
    return join(cacheDir, `track-index-${h.toString(16)}-${itag}.json`);
  } catch {
    return null;
  }
}

async function getTrackIndex(
  url: string,
  cacheDir?: string,
): Promise<TrackIndex | null> {
  const started = Date.now();
  const cachePath = cacheDir ? trackIndexCachePath(cacheDir, url) : null;
  if (cachePath && existsSync(cachePath)) {
    try {
      const cached = JSON.parse(readFileSync(cachePath, "utf8")) as {
        headBase64: string;
        headBytes: number;
        segments: SidxSegment[];
        savedAt: number;
      };
      if (Date.now() - cached.savedAt < 6 * 60 * 60 * 1000 && cached.segments.length > 0) {
        return {
          head: Buffer.from(cached.headBase64, "base64"),
          headBytes: cached.headBytes,
          segments: cached.segments,
          debug: `index-cache:${Date.now() - started}ms,headBytes=${cached.headBytes},segs=${cached.segments.length}`,
        };
      }
    } catch {
      // fall through to fetch
    }
  }
  // Parallel head fetch: per-connection slow-start makes one 128KB
  // request take seconds; four 32KB ranges in parallel beat it.
  // Most heads (moov+sidx) fit in 32KB; fetch that first and only pull
  // more when the sidx runs past it (very long videos). Every extra
  // parallel head request is another chance for a 7s straggler.
  const headPartMs: number[] = [];
  const timedRange = async (s: number, e: number) => {
    const t = Date.now();
    const r = await fetchRange(url, s, e);
    headPartMs.push(Date.now() - t);
    return r;
  };
  let head = await timedRange(0, 32767);
  if (head && !parseSidx(head)) {
    const rest = await Promise.all([
      timedRange(32768, 65535),
      timedRange(65536, 98303),
      timedRange(98304, 131071),
    ]);
    head = rest.every(Boolean)
      ? Buffer.concat([head, ...(rest as Buffer[])])
      : await fetchRange(url, 0, 131071);
  }
  let result: TrackIndex | null = null;
  if (head) {
    const parsed = parseSidx(head);
    if (parsed)
      result = {
        head, headBytes: parsed.headBytes, segments: parsed.segments,
        debug: `head128k:${Date.now() - started}ms[parts=${headPartMs.join("/")}],headBytes=${parsed.headBytes},segs=${parsed.segments.length}`,
      };
  }
  if (!result) {
    // Head fetch itself failed (blocked/throttled googlevideo):
    // a 1MB retry will fail too and burn the action budget.
    // Fail fast so the caller falls back to ffmpeg seeking.
    if (!head) return null;
    const bigHead = await fetchRange(url, 0, 1048575);
    if (!bigHead) return null;
    const parsed = parseSidx(bigHead);
    if (!parsed) return null;
    result = {
      head: bigHead, headBytes: parsed.headBytes, segments: parsed.segments,
      debug: `head1m:${Date.now() - started}ms,headBytes=${parsed.headBytes},segs=${parsed.segments.length}`,
    };
  }
  if (cachePath) {
    try {
      mkdirSync(cacheDir!, { recursive: true });
      writeFileSync(
        cachePath,
        JSON.stringify({
          headBase64: result.head
            .subarray(0, result.headBytes)
            .toString("base64"),
          headBytes: result.headBytes,
          segments: result.segments,
          savedAt: Date.now(),
        }),
      );
    } catch {
      // cache is best-effort
    }
  }
  return result;
}

async function downloadRangedTrack(
  url: string,
  startSec: number,
  endSec: number,
  cacheDir: string,
  fileName: string,
  index?: TrackIndex | null,
): Promise<{ path: string; offsetSec: number; debug: string } | null> {
  const parsed = index ?? (await getTrackIndex(url, cacheDir));
  if (!parsed) return null;
  const head = parsed.head;
  const chosen = parsed.segments.filter(
    (s) => s.endSec > startSec && s.startSec < endSec,
  );
  if (chosen.length === 0) return null;
  const byteStart = chosen[0]!.startByte;
  const byteEnd = chosen[chosen.length - 1]!.endByte - 1;
  const chunkSize = 131072;
  const ranges: { s: number; e: number }[] = [];
  for (let s = byteStart; s <= byteEnd; s += chunkSize)
    ranges.push({ s, e: Math.min(byteEnd, s + chunkSize - 1) });
  const parts: (Buffer | null)[] = new Array(ranges.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < ranges.length) {
      const idx = next++;
      const r = ranges[idx]!;
      parts[idx] = await fetchRange(url, r.s, r.e);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(24, ranges.length) }, () => worker()),
  );
  // One stalled chunk must not kill the whole segment (that drops the
  // caller into a 24s throttled ffmpeg seek). Retry only the missing
  // chunks, twice, before giving up.
  for (let round = 0; round < 1; round++) {
    const missing = parts
      .map((part, idx) => (part === null ? idx : -1))
      .filter((idx) => idx >= 0);
    if (missing.length === 0) break;
    await Promise.all(
      missing.map(async (idx) => {
        const r = ranges[idx]!;
        parts[idx] = await fetchRange(url, r.s, r.e);
      }),
    );
  }
  if (parts.some((p) => p === null)) return null;
  const outPath = join(cacheDir, fileName);
  writeFileSync(
    outPath,
    Buffer.concat([head.subarray(0, parsed.headBytes), ...(parts as Buffer[])]),
  );
  return {
    path: outPath,
    offsetSec: Math.max(0, startSec - chosen[0]!.startSec),
    debug: `${parsed.debug},segBytes=${byteEnd - byteStart + 1},chunks=${ranges.length}`,
  };
}

// Post-live VODs (and some live replays) only expose http_dash_segments
// URLs: ffmpeg seeking on them hangs/403s, but fragments are addressable
// by &sq=<n> (2s each, verified 2026-12-29). Fetch the fragment range for
// video+audio in parallel, concat, and normalize timestamps by re-encode.
async function downloadDashChunk(
  urls: string[],
  startSec: number,
  endSec: number,
  cacheDir: string,
  fileName: string,
): Promise<{ ok: boolean; error: string | null; path: string | null; durationSec: number; offsetSec: number }> {
  const segDur = 2;
  const sqStart = Math.max(0, Math.floor(startSec / segDur));
  const sqEnd = Math.max(sqStart + 1, Math.ceil(endSec / segDur));
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const fetchSq = async (url: string, sq: number): Promise<Buffer | null> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const sep = url.includes("?") ? "&" : "?";
        const res = await fetch(`${url}${sep}sq=${sq}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 200) return buf;
        }
      } catch {
        // retry
      }
    }
    return null;
  };
  const tracks: string[] = [];
  for (let t = 0; t < Math.min(2, urls.length); t++) {
    const sqs = Array.from({ length: sqEnd - sqStart }, (_, i) => sqStart + i);
    const parts = await Promise.all(sqs.map((sq) => fetchSq(urls[t]!, sq)));
    if (parts.some((part) => part === null)) {
      return {
        ok: false,
        error: "A stream segment could not be downloaded. Retrying automatically...",
        path: null,
        durationSec: 0,
        offsetSec: 0,
      };
    }
    const trackPath = join(cacheDir, `dash-track-${stamp}-${t}.mp4`);
    writeFileSync(trackPath, Buffer.concat(parts as Buffer[]));
    tracks.push(trackPath);
  }
  const outPath = join(cacheDir, fileName);
  const muxArgs =
    tracks.length >= 2
      ? [
          "-hide_banner", "-loglevel", "error",
          "-i", tracks[0]!, "-i", tracks[1]!,
          "-map", "0:v:0", "-map", "1:a:0",
          "-vf", "setpts=N/(30*TB)",
          "-af", "asetpts=N/SR/TB",
          "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18",
          "-c:a", "aac", "-b:a", "160k",
          "-movflags", "+faststart", "-y", outPath,
        ]
      : [
          "-hide_banner", "-loglevel", "error",
          "-i", tracks[0]!,
          "-vf", "setpts=N/(30*TB)",
          "-af", "asetpts=N/SR/TB",
          "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18",
          "-c:a", "aac", "-b:a", "160k",
          "-movflags", "+faststart", "-y", outPath,
        ];
  const mux = await run("ffmpeg", muxArgs, { timeoutMs: 25000 });
  if (mux.code !== 0 || !existsSync(outPath)) {
    return {
      ok: false,
      error: `Segment download failed: ${mux.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "mux error"}. Tap Retry.`,
      path: null,
      durationSec: 0,
      offsetSec: 0,
    };
  }
  const probed = await probe(outPath);
  const wantDur = endSec - startSec;
  if (!probed || probed.durationSec < Math.min(3, wantDur - 2)) {
    return {
      ok: false,
      error: "The downloaded segment was empty. Retrying automatically...",
      path: null,
      durationSec: 0,
      offsetSec: 0,
    };
  }
  return {
    ok: true, error: null, path: outPath,
    durationSec: probed.durationSec,
    offsetSec: Math.max(0, startSec - sqStart * segDur),
  };
}

interface ChunkResult {
  ok: boolean;
  error: string | null;
  path: string | null;
  durationSec: number;
  offsetSec: number;
  audioPath: string | null;
  audioOffsetSec: number;
  debug?: string;
}

async function downloadChunkToFile(
  urls: string[],
  startSec: number,
  endSec: number,
  cacheDir: string,
  fileName: string,
): Promise<ChunkResult> {
  mkdirSync(cacheDir, { recursive: true });
  const outPath = join(cacheDir, fileName);
  const wantDur = endSec - startSec;
  const fail = (error: string): ChunkResult => ({
    ok: false, error, path: null, durationSec: 0, offsetSec: 0,
    audioPath: null, audioOffsetSec: 0,
  });
  if (urls[0]?.includes("source=yt_live_broadcast")) {
    const dash = await downloadDashChunk(urls, startSec, endSec, cacheDir, fileName);
    return { ...dash, audioPath: null, audioOffsetSec: 0 };
  }
  if (urls.length === 0)
    return fail("No downloadable stream URL is available. Tap Retry to refresh the link.");
  // Twitch/Kick VOD: HLS segment-range download (ffmpeg seeking on
  // these playlists measured ~20s for 30s, over the chunk timeout).
  if (urls.length === 1 && isHlsUrl(urls[0]!)) {
    const hls = await downloadHlsRange(
      urls[0]!, startSec, endSec, cacheDir, fileName,
    );
    if (hls)
      return {
        ok: true, error: null, path: hls.path,
        durationSec: hls.durationSec, offsetSec: hls.offsetSec,
        audioPath: null, audioOffsetSec: 0, debug: "hls-range",
      };
  }
  // Fast path: ranged sidx segment fetch, video+audio in parallel.
  const rangedStarted = Date.now();
  let rangedDebug = "ranged:skipped";
  try {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const [video, audio] = await Promise.all([
      downloadRangedTrack(urls[0]!, startSec, endSec, cacheDir, `ranged-v-${stamp}.mp4`),
      urls.length >= 2
        ? downloadRangedTrack(urls[1]!, startSec, endSec, cacheDir, `ranged-a-${stamp}.m4a`)
        : Promise.resolve(null),
    ]);
    rangedDebug = `ranged:v=${video ? `ok[${video.debug}]` : "null"},a=${audio ? `ok[${audio.debug}]` : "null"},${Date.now() - rangedStarted}ms`;
    if (video && (urls.length < 2 || audio)) {
      return {
        ok: true,
        error: null,
        path: video.path,
        durationSec: wantDur,
        offsetSec: video.offsetSec,
        audioPath: audio?.path ?? null,
        audioOffsetSec: audio?.offsetSec ?? 0,
        debug: rangedDebug,
      };
    }
    // Video ranged worked but audio did not: keep the fast video and
    // fetch only the small audio track with ffmpeg instead of redoing
    // the whole segment through throttled seeking.
    if (video && urls.length >= 2) {
      const ua2 =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
      const aPath = join(cacheDir, `ranged-a-ff-${stamp}.m4a`);
      const aRes = await run("ffmpeg", [
        "-hide_banner", "-loglevel", "error",
        "-user_agent", ua2,
        "-referer", "https://www.youtube.com/",
        "-ss", String(Math.max(0, startSec)),
        "-t", String(wantDur + 1),
        "-i", urls[1]!,
        "-map", "0:a:0", "-c", "copy", "-y", aPath,
      ], { timeoutMs: 6000 });
      if (aRes.code === 0 && existsSync(aPath)) {
        return {
          ok: true,
          error: null,
          path: video.path,
          durationSec: wantDur,
          offsetSec: video.offsetSec,
          audioPath: aPath,
          audioOffsetSec: 0,
          debug: `${rangedDebug}+audio-ffmpeg:${Date.now() - rangedStarted}ms`,
        };
      }
      // No audio is better than a 20s wait: preview plays muted first.
      return {
        ok: true,
        error: null,
        path: video.path,
        durationSec: wantDur,
        offsetSec: video.offsetSec,
        audioPath: null,
        audioOffsetSec: 0,
        debug: `${rangedDebug}+no-audio`,
      };
    }
  } catch (e) {
    rangedDebug = `ranged:threw ${e instanceof Error ? e.message.slice(0, 80) : ""}`;
  }
  if (Date.now() - rangedStarted > 12000) {
    // No time left for a throttled ffmpeg seek inside the 30s action
    // budget; fail fast so the caller retries/downgrades instead of
    // the daemon killing the step mid-flight.
    return {
      ...fail(
        "The stream is answering slowly right now. Retrying automatically...",
      ),
      debug: rangedDebug,
    };
  }
  const ua =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const inputArgs = (url: string) => [
    "-hide_banner", "-loglevel", "error",
    "-user_agent", ua,
    "-referer", "https://www.youtube.com/",
    "-ss", String(Math.max(0, startSec)),
    "-t", String(wantDur + 1),
    "-i", url,
  ];
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  if (urls.length >= 2) {
    const vPath = join(cacheDir, `chunk-v-${stamp}.mp4`);
    const aPath = join(cacheDir, `chunk-a-${stamp}.m4a`);
    const [vRes, aRes] = await Promise.all([
      run("ffmpeg", [...inputArgs(urls[0]!), "-map", "0:v:0", "-c", "copy", "-y", vPath], { timeoutMs: 18000 }),
      run("ffmpeg", [...inputArgs(urls[1]!), "-map", "0:a:0", "-c", "copy", "-y", aPath], { timeoutMs: 18000 }),
    ]);
    if (vRes.code !== 0 || aRes.code !== 0) {
      const bad = vRes.code !== 0 ? vRes : aRes;
      return fail(`Segment download failed: ${bad.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "network error"}. Tap Retry.`);
    }
    const mux = await run("ffmpeg", [
      "-hide_banner", "-loglevel", "error",
      "-i", vPath, "-i", aPath,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c", "copy", "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart", "-y", outPath,
    ], { timeoutMs: 15000 });
    if (mux.code !== 0)
      return fail(`Segment download failed: ${mux.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "mux error"}. Tap Retry.`);
  } else {
    const dl = await run("ffmpeg", [
      ...inputArgs(urls[0]!),
      "-c", "copy", "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart", "-y", outPath,
    ], { timeoutMs: 18000 });
    if (dl.code !== 0)
      return fail(`Segment download failed: ${dl.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "network error"}. Tap Retry.`);
  }
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, wantDur - 2))
    return fail("The downloaded segment was empty. The link may be blocked right now. Retrying automatically...");
  return {
    ok: true, error: null, path: outPath,
    durationSec: probed.durationSec, offsetSec: 0,
    audioPath: null, audioOffsetSec: 0,
    debug: `${rangedDebug} -> ffmpeg-seek:${Date.now() - rangedStarted}ms`,
  };
}

// ---------- HLS segment-range download (Twitch/Kick VOD + live tail) ----------
// Twitch/Kick stream URLs are HLS media playlists of 2-10s .ts segments.
// ffmpeg input-seeking on them measured ~20s for a 30s segment (over the
// 18s chunk timeout, so renders failed); fetching only the overlapping
// segments in parallel and concat-copying takes ~1-3s. Live playlists
// only carry a short tail (Twitch ~6-30s, Kick ~28s measured
// 2026-12-30), so live capture uses the tail when the wanted window
// fits and forward-records otherwise.

interface HlsSegment {
  url: string;
  dur: number;
  start: number; // cumulative seconds from playlist start
  title: string;
}

function isHlsUrl(url: string): boolean {
  return /\.m3u8($|\?)/.test(url) || url.includes("/playlist/") ||
    url.includes("live-video.net") || url.includes("ttvnw.net");
}

async function fetchHlsSegments(
  playlistUrl: string,
): Promise<{ segments: HlsSegment[]; totalDur: number; isLive: boolean } | null> {
  try {
    let url = playlistUrl;
    for (let hop = 0; hop < 3; hop++) {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": FAST_UA },
      });
      if (!res.ok) return null;
      const text = await res.text();
      if (!text.includes("#EXTM3U")) return null;
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      // Master playlist: pick the best variant at or under 720p.
      const variants: { url: string; height: number }[] = [];
      for (let i = 0; i < lines.length; i++) {
        if (lines[i]!.startsWith("#EXT-X-STREAM-INF")) {
          const h = Number(lines[i]!.match(/RESOLUTION=\d+x(\d+)/)?.[1] ?? 0);
          const next = lines[i + 1];
          if (next && !next.startsWith("#"))
            variants.push({ url: new URL(next, url).toString(), height: h });
        }
      }
      if (variants.length > 0) {
        variants.sort((a, b) => a.height - b.height);
        const pick =
          [...variants].reverse().find((v) => v.height > 0 && v.height <= 720) ??
          variants[0]!;
        url = pick.url;
        continue;
      }
      const segments: HlsSegment[] = [];
      let acc = 0;
      let pendingDur: number | null = null;
      let pendingTitle = "";
      for (const line of lines) {
        if (line.startsWith("#EXTINF:")) {
          pendingDur = Number(line.slice(8).split(",")[0]) || 0;
          pendingTitle = line.slice(8).split(",").slice(1).join(",");
        } else if (!line.startsWith("#") && pendingDur !== null) {
          segments.push({
            url: new URL(line, url).toString(),
            dur: pendingDur,
            start: acc,
            title: pendingTitle,
          });
          acc += pendingDur;
          pendingDur = null;
          pendingTitle = "";
        }
      }
      if (segments.length === 0) return null;
      return {
        segments,
        totalDur: acc,
        isLive: !text.includes("#EXT-X-ENDLIST"),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function downloadHlsSegmentsToFile(
  segments: HlsSegment[],
  cacheDir: string,
  outPath: string,
): Promise<boolean> {
  if (segments.length === 0) return false;
  mkdirSync(cacheDir, { recursive: true });
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const paths = segments.map((_, i) => join(cacheDir, `hls-${stamp}-${i}.ts`));
  let idx = 0;
  let failed = false;
  const worker = async () => {
    while (idx < segments.length && !failed) {
      const i = idx++;
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const res = await fetch(segments[i]!.url, {
            signal: AbortSignal.timeout(30000),
            headers: { "user-agent": FAST_UA },
          });
          if (!res.ok) continue;
          const bytes = new Uint8Array(await res.arrayBuffer());
          if (bytes.length < 1000) continue;
          writeFileSync(paths[i]!, bytes);
          ok = true;
        } catch {
          // retry
        }
      }
      if (!ok) failed = true;
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(6, segments.length) }, worker),
  );
  if (failed) return false;
  const listPath = join(cacheDir, `hls-list-${stamp}.txt`);
  writeFileSync(
    listPath,
    paths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
  );
  const mux = await run(
    "ffmpeg",
    [
      "-hide_banner", "-loglevel", "error",
      "-f", "concat", "-safe", "0", "-i", listPath,
      "-c", "copy", "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart", "-y", outPath,
    ],
    { timeoutMs: 60000 },
  );
  return mux.code === 0 && existsSync(outPath);
}

// Download [startSec,endSec] of an HLS VOD by segment range. offsetSec
// is where startSec sits inside the returned file (segment granularity).
async function downloadHlsRange(
  playlistUrl: string,
  startSec: number,
  endSec: number,
  cacheDir: string,
  fileName: string,
): Promise<{ path: string; offsetSec: number; durationSec: number } | null> {
  const pl = await fetchHlsSegments(playlistUrl);
  if (!pl || pl.isLive) return null;
  const wanted = pl.segments.filter(
    (seg) => seg.start + seg.dur > startSec && seg.start < endSec,
  );
  if (wanted.length === 0) return null;
  const outPath = join(cacheDir, fileName);
  if (!(await downloadHlsSegmentsToFile(wanted, cacheDir, outPath)))
    return null;
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, endSec - startSec - 2))
    return null;
  return {
    path: outPath,
    offsetSec: Math.max(0, startSec - wanted[0]!.start),
    durationSec: probed.durationSec,
  };
}

// ---------- high-energy auto moments (loudness + scene change) ----------
// Fallback when there is no most-replayed heatmap (Twitch/Kick/upload,
// most YouTube): per-second audio RMS + scene-change score, sliding
// clip-length window, top non-overlapping picks. This is the "audience
// pagal" signal: shouting/cheering + fast visual change.

interface EnergyPick {
  startSec: number;
  endSec: number;
  score: number;
  loudDb: number;
  scene: number;
}

async function scanEnergyPerSecond(
  input: string,
  offsetSec: number,
  windowSec: number,
  isRemote: boolean,
): Promise<{ rmsDb: number[]; scene: number[] } | null> {
  const seek = isRemote
    ? ["-user_agent", FAST_UA, "-ss", String(Math.max(0, offsetSec))]
    : ["-ss", String(Math.max(0, offsetSec))];
  const [audio, video] = await Promise.all([
    run(
      "ffmpeg",
      [
        "-hide_banner", "-loglevel", "info",
        ...seek, "-t", String(windowSec), "-i", input,
        "-vn", "-af",
        "aresample=8000,asetnsamples=n=8000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level",
        "-f", "null", "-",
      ],
      { timeoutMs: isRemote ? 45000 : 90000 },
    ),
    run(
      "ffmpeg",
      [
        "-hide_banner", "-loglevel", "info",
        ...seek, "-t", String(windowSec), "-i", input,
        "-an", "-vf",
        "fps=2,scale=320:-2,select='gte(scene,0)',metadata=print:key=lavfi.scene_score",
        "-f", "null", "-",
      ],
      { timeoutMs: isRemote ? 45000 : 90000 },
    ),
  ]);
  const rmsDb: number[] = [];
  for (const m of audio.stderr.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)) {
    const v = m[1] === "-inf" ? -80 : Number(m[1]);
    if (Number.isFinite(v)) rmsDb.push(Math.max(-80, v));
  }
  // Scene scores arrive at 2fps; fold to per-second max.
  const sceneHalf: number[] = [];
  for (const m of video.stderr.matchAll(/scene_score=([\d.]+)/g))
    sceneHalf.push(Number(m[1]) || 0);
  const scene: number[] = [];
  for (let i = 0; i < sceneHalf.length; i += 2)
    scene.push(Math.max(sceneHalf[i] ?? 0, sceneHalf[i + 1] ?? 0));
  if (rmsDb.length < 5 && scene.length < 5) return null;
  return { rmsDb, scene };
}

function pickEnergyWindows(
  windows: {
    baseSec: number;
    rmsDb: number[];
    scene: number[];
  }[],
  clipLengthSec: number,
  count: number,
  durationSec: number,
): EnergyPick[] {
  const len = Math.max(10, Math.min(clipLengthSec, durationSec || clipLengthSec));
  // Normalise loudness against the scanned material itself: a quiet
  // podcast's loudest second should still win over its own silence.
  const allRms = windows.flatMap((w) => w.rmsDb).sort((a, b) => a - b);
  if (allRms.length === 0) return [];
  const floor = allRms[Math.floor(allRms.length * 0.25)] ?? -50;
  const ceil = allRms[Math.floor(allRms.length * 0.98)] ?? -10;
  const span = Math.max(6, ceil - floor);
  const candidates: EnergyPick[] = [];
  for (const w of windows) {
    const n = Math.max(w.rmsDb.length, w.scene.length);
    const perSec: number[] = [];
    for (let i = 0; i < n; i++) {
      const loud = Math.min(
        1,
        Math.max(0, ((w.rmsDb[i] ?? floor) - floor) / span),
      );
      const scene = Math.min(1, (w.scene[i] ?? 0) * 2.5);
      // Loudness dominates (cheering/shouting), scene breaks ties.
      perSec.push(loud * 0.75 + scene * 0.25);
    }
    const step = 2;
    for (let s = 0; s + Math.min(len, n) <= n; s += step) {
      const end = Math.min(n, s + len);
      let sum = 0;
      let peak = 0;
      for (let i = s; i < end; i++) {
        sum += perSec[i]!;
        peak = Math.max(peak, perSec[i]!);
      }
      const score = sum / Math.max(1, end - s) + peak * 0.35;
      const rmsSlice = w.rmsDb.slice(s, end);
      candidates.push({
        startSec: Math.round(w.baseSec + s),
        endSec: Math.round(w.baseSec + s + len),
        score: Math.round(score * 1000) / 1000,
        loudDb: rmsSlice.length
          ? Math.round(Math.max(...rmsSlice) * 10) / 10
          : -80,
        scene:
          Math.round(
            Math.max(0, ...w.scene.slice(s, end)) * 1000,
          ) / 1000,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const picked: EnergyPick[] = [];
  for (const cand of candidates) {
    if (picked.length >= count) break;
    if (durationSec > 0 && cand.endSec > durationSec + 2) continue;
    if (picked.some((p) => cand.startSec < p.endSec && cand.endSec > p.startSec))
      continue;
    picked.push(cand);
  }
  return picked.sort((a, b) => b.score - a.score);
}

// ---------- Twitch/Kick live metadata + trending sources ----------

function channelSlugFromUrl(
  url: string,
): { platform: "twitch" | "kick"; slug: string } | null {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
    const first = u.pathname.split("/").filter(Boolean)[0] ?? "";
    if (host === "twitch.tv" && /^[A-Za-z0-9_]{3,25}$/.test(first))
      return { platform: "twitch", slug: first.toLowerCase() };
    if (host === "kick.com" && /^[A-Za-z0-9_-]{3,30}$/.test(first))
      return { platform: "kick", slug: first.toLowerCase() };
  } catch {
    // not a URL
  }
  return null;
}

const TWITCH_GQL_CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko";

async function twitchGql(query: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch("https://gql.twitch.tv/gql", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Client-Id": TWITCH_GQL_CLIENT_ID,
        "Content-Type": "application/json",
        "user-agent": FAST_UA,
      },
      body: JSON.stringify({ query }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: Record<string, unknown> };
    return data.data ?? null;
  } catch {
    return null;
  }
}

// yt-dlp's Twitch live title is generic ("Name (live) date") with no
// viewers; Kick live has no thumbnail. Enrich from the platforms' own
// public APIs (same data their web pages show). Best-effort, capped.
async function enrichLiveMeta(url: string): Promise<{
  title: string | null;
  viewers: number | null;
  thumbnailUrl: string | null;
  startedAtSec: number | null;
  category: string | null;
} | null> {
  const ch = channelSlugFromUrl(url);
  if (!ch) return null;
  if (ch.platform === "twitch") {
    const data = await twitchGql(
      `query{user(login:"${ch.slug}"){stream{title viewersCount createdAt previewImageURL(width:640,height:360) game{name}}}}`,
    );
    const stream = (data?.user as { stream?: Record<string, unknown> } | null)
      ?.stream;
    if (!stream) return null;
    return {
      title: typeof stream.title === "string" ? stream.title : null,
      viewers:
        typeof stream.viewersCount === "number" ? stream.viewersCount : null,
      thumbnailUrl:
        typeof stream.previewImageURL === "string"
          ? stream.previewImageURL
          : null,
      startedAtSec:
        typeof stream.createdAt === "string"
          ? Math.floor(Date.parse(stream.createdAt) / 1000) || null
          : null,
      category:
        typeof (stream.game as { name?: unknown } | null)?.name === "string"
          ? ((stream.game as { name: string }).name)
          : null,
    };
  }
  try {
    const res = await fetch(`https://kick.com/api/v1/channels/${ch.slug}`, {
      signal: AbortSignal.timeout(10000),
      headers: { "user-agent": FAST_UA, accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      livestream?: {
        session_title?: string;
        viewer_count?: number;
        start_time?: string;
        thumbnail?: { url?: string };
        categories?: { name?: string }[];
      } | null;
    };
    const ls = data.livestream;
    if (!ls) return null;
    return {
      title: ls.session_title ?? null,
      viewers: typeof ls.viewer_count === "number" ? ls.viewer_count : null,
      thumbnailUrl: ls.thumbnail?.url ?? null,
      startedAtSec: ls.start_time
        ? Math.floor(Date.parse(`${ls.start_time.replace(" ", "T")}Z`) / 1000) ||
          null
        : null,
      category: ls.categories?.[0]?.name ?? null,
    };
  } catch {
    return null;
  }
}

function kindForCategory(category: string | null): string {
  const c = (category ?? "").toLowerCase();
  if (/just chatting|talk|podcast/.test(c)) return "Just Chatting";
  if (/irl|travel|outdoor/.test(c)) return "IRL";
  if (/music|dj/.test(c)) return "Music";
  if (/sport|football|cricket|soccer|basketball/.test(c)) return "Sports";
  if (/news/.test(c)) return "News";
  return "Games";
}

async function fetchTwitchLiveCatalog(): Promise<LiveStreamRow[]> {
  const data = await twitchGql(
    `query{streams(first:24,options:{sort:VIEWER_COUNT}){edges{node{title viewersCount broadcaster{login displayName} game{name} previewImageURL(width:640,height:360) createdAt}}}}`,
  );
  const edges =
    (data?.streams as { edges?: { node?: Record<string, unknown> }[] } | null)
      ?.edges ?? [];
  const rows: LiveStreamRow[] = [];
  for (const edge of edges) {
    const node = edge.node;
    if (!node) continue;
    const broadcaster = node.broadcaster as
      | { login?: string; displayName?: string }
      | undefined;
    if (!broadcaster?.login) continue;
    const category =
      typeof (node.game as { name?: unknown } | null)?.name === "string"
        ? (node.game as { name: string }).name
        : null;
    if (category && /slots|casino/i.test(category)) continue;
    rows.push({
      platform: "twitch",
      title: typeof node.title === "string" ? node.title.slice(0, 300) : "Live stream",
      streamer: (broadcaster.displayName ?? broadcaster.login).slice(0, 120),
      category,
      kind: kindForCategory(category),
      language: null,
      viewers: typeof node.viewersCount === "number" ? node.viewersCount : null,
      url: `https://www.twitch.tv/${broadcaster.login}`,
      thumbnailUrl:
        typeof node.previewImageURL === "string" ? node.previewImageURL : null,
      startedAtSec:
        typeof node.createdAt === "string"
          ? Math.floor(Date.parse(node.createdAt) / 1000) || null
          : null,
    });
  }
  return rows;
}

// Kick has no public directory API (livestreams endpoints 404/401 from
// datacenter IPs, measured 2026-12-30); the per-channel API works, so
// check a curated set of big channels and list only those really live.
const KICK_TRENDING_SLUGS = [
  "xqc", "adinross", "trainwreckstv", "n3on", "roshtein", "zackrawrr",
  "sneako", "jynxzi", "caseoh", "scump", "gaules", "stableronaldo",
  "jasontheween", "plaqueboymax", "yourrage", "emiru", "pokimane",
  "hasanabi", "asmongold", "summit1g", "shroud", "tarik", "tenz",
  "ibai", "auronplay", "rubius", "ishowspeed", "kaicenat", "classybeef",
  "brucedropemoff", "agent00", "fazeclan", "extraemily", "valkyrae",
];

async function fetchKickLiveCatalog(): Promise<LiveStreamRow[]> {
  const rows = await Promise.all(
    KICK_TRENDING_SLUGS.map(async (slug): Promise<LiveStreamRow | null> => {
      try {
        const res = await fetch(`https://kick.com/api/v1/channels/${slug}`, {
          signal: AbortSignal.timeout(8000),
          headers: { "user-agent": FAST_UA, accept: "application/json" },
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          user?: { username?: string };
          livestream?: {
            session_title?: string;
            viewer_count?: number;
            start_time?: string;
            thumbnail?: { url?: string };
            categories?: { name?: string }[];
          } | null;
        };
        const ls = data.livestream;
        if (!ls) return null;
        const category = ls.categories?.[0]?.name ?? null;
        if (category && /slots|casino/i.test(category)) return null;
        return {
          platform: "kick",
          title: (ls.session_title ?? "Live stream").slice(0, 300),
          streamer: (data.user?.username ?? slug).slice(0, 120),
          category,
          kind: kindForCategory(category),
          language: null,
          viewers: typeof ls.viewer_count === "number" ? ls.viewer_count : null,
          url: `https://kick.com/${slug}`,
          thumbnailUrl: ls.thumbnail?.url ?? null,
          startedAtSec: ls.start_time
            ? Math.floor(
                Date.parse(`${ls.start_time.replace(" ", "T")}Z`) / 1000,
              ) || null
            : null,
        };
      } catch {
        return null;
      }
    }),
  );
  return rows
    .filter((r): r is LiveStreamRow => !!r)
    .sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0));
}

// Live capture by playlist polling: seed with the segments already in
// the playlist tail (~28s Kick / ~6-30s Twitch), then collect new
// segments as they publish until captureDur is covered. Deterministic
// and hang-free, unlike ffmpeg HLS forward-recording which stalls
// indefinitely on Kick playlists (measured 2026-12-30: 60s record
// hit the 106s timeout with no file).
async function captureLiveHls(
  playlistUrl: string,
  captureDurSec: number,
  cacheDir: string,
  outPath: string,
): Promise<{ ok: boolean; error: string | null; durationSec: number }> {
  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const seen = new Set<string>();
  const paths: string[] = [];
  let collected = 0;
  let failures = 0;
  const deadline = Date.now() + (captureDurSec + 45) * 1000;
  const fetchSeg = async (seg: HlsSegment): Promise<boolean> => {
    const path = join(cacheDir, `livecap-${stamp}-${paths.length}.ts`);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(seg.url, {
          signal: AbortSignal.timeout(20000),
          headers: { "user-agent": FAST_UA },
        });
        if (!res.ok) continue;
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length < 1000) continue;
        writeFileSync(path, bytes);
        paths.push(path);
        collected += seg.dur;
        return true;
      } catch {
        // retry
      }
    }
    return false;
  };
  while (collected < captureDurSec && Date.now() < deadline) {
    const pl = await fetchHlsSegments(playlistUrl);
    if (!pl) {
      failures += 1;
      if (failures >= 5)
        return {
          ok: false,
          error:
            "The live feed could not be read. The stream may have ended or the link expired. Retrying automatically...",
          durationSec: collected,
        };
      await new Promise((r) => setTimeout(r, 2000));
      continue;
    }
    failures = 0;
    let added = false;
    for (const seg of pl.segments) {
      if (collected >= captureDurSec) break;
      if (seen.has(seg.url)) continue;
      seen.add(seg.url);
      if (/amazon|stitched-ad/i.test(seg.title)) continue;
      if (await fetchSeg(seg)) added = true;
    }
    if (collected >= captureDurSec) break;
    if (!added) await new Promise((r) => setTimeout(r, 1500));
  }
  if (paths.length === 0 || collected < Math.min(10, captureDurSec - 5))
    return {
      ok: false,
      error:
        "The live capture came back too short. The stream may have ended. Retrying automatically...",
      durationSec: collected,
    };
  const listPath = join(cacheDir, `livecap-list-${stamp}.txt`);
  writeFileSync(
    listPath,
    paths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
  );
  const mux = await run(
    "ffmpeg",
    [
      "-hide_banner", "-loglevel", "error",
      "-f", "concat", "-safe", "0", "-i", listPath,
      "-c", "copy", "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart", "-y", outPath,
    ],
    { timeoutMs: 60000 },
  );
  if (mux.code !== 0 || !existsSync(outPath))
    return {
      ok: false,
      error: "Live capture join failed. Retrying automatically...",
      durationSec: collected,
    };
  const probed = await probe(outPath);
  return {
    ok: true,
    error: null,
    durationSec: probed?.durationSec ?? collected,
  };
}

// Capture one part of a LIVE stream. YouTube: fetch DVR segments by
// sequence number ending ~20s behind the live edge (stable, no waiting).
// Twitch/Kick HLS without addressable segments: record forward in real
// time for the part length.
async function downloadLiveChunk(
  manifestUrl: string,
  edgeSq: number | null,
  segDur: number | null,
  backSec: number,
  clipDurationSec: number,
  partOffsetSec: number,
  partDurationSec: number,
  cacheDir: string,
  fileName: string,
): Promise<{ ok: boolean; error: string | null; path: string | null; offsetSec: number }> {
  mkdirSync(cacheDir, { recursive: true });
  const outPath = join(cacheDir, fileName);
  const manifest = await fetchLiveManifest(manifestUrl);
  if (manifest && edgeSq !== null) {
    const seg = segDur && segDur > 0 ? segDur : manifest.segDur;
    const bufferSec = 20;
    const partEndAgo =
      backSec + bufferSec + (clipDurationSec - (partOffsetSec + partDurationSec));
    const partStartAgo = partEndAgo + partDurationSec;
    const endSq = edgeSq - Math.floor(partEndAgo / seg);
    const startSq = endSq - Math.ceil(partDurationSec / seg);
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const segPaths: string[] = [];
    const fetches: Promise<boolean>[] = [];
    for (let sq = startSq; sq <= endSq; sq++) {
      const url = manifest.segmentTemplate.replace(/\/sq\/\d+\//, `/sq/${sq}/`);
      const segPath = join(cacheDir, `live-seg-${stamp}-${sq}.ts`);
      segPaths.push(segPath);
      fetches.push(
        (async () => {
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
              if (!res.ok) continue;
              const bytes = new Uint8Array(await res.arrayBuffer());
              if (bytes.length < 10000) continue;
              writeFileSync(segPath, bytes);
              return true;
            } catch {
              // retry
            }
          }
          return false;
        })(),
      );
    }
    const results = await Promise.all(fetches);
    if (results.some((r) => !r)) {
      return {
        ok: false,
        error:
          "A live segment could not be downloaded. The stream may have just ended or the connection dropped. Retrying automatically...",
        path: null,
        offsetSec: 0,
      };
    }
    const listPath = join(cacheDir, `live-list-${stamp}.txt`);
    writeFileSync(
      listPath,
      segPaths.map((path) => `file '${path.replace(/'/g, "'\\''")}'`).join("\n"),
    );
    const mux = await run(
      "ffmpeg",
      [
        "-hide_banner", "-loglevel", "error",
        "-f", "concat", "-safe", "0",
        "-i", listPath,
        "-c", "copy",
        "-avoid_negative_ts", "make_zero",
        "-movflags", "+faststart",
        "-y", outPath,
      ],
      { timeoutMs: 60000 },
    );
    if (mux.code !== 0 || !existsSync(outPath)) {
      return {
        ok: false,
        error: `Live segment join failed: ${mux.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "ffmpeg error"}`,
        path: null,
        offsetSec: 0,
      };
    }
    // Offset of the wanted part start inside the concatenated segments.
    const coveredAgo = (edgeSq - startSq + 1) * seg;
    const offsetSec = Math.max(0, coveredAgo - partStartAgo);
    return { ok: true, error: null, path: outPath, offsetSec };
  }
  // HLS tail: if the wanted window is still inside the live playlist
  // (Twitch ~6-30s, Kick ~28s), fetch those segments instantly
  // instead of recording in real time.
  if (isHlsUrl(manifestUrl)) {
    const pl = await fetchHlsSegments(manifestUrl);
    if (pl && pl.isLive) {
      const partEndAgo =
        backSec + 20 + (clipDurationSec - (partOffsetSec + partDurationSec));
      const partStartAgo = partEndAgo + partDurationSec;
      if (partStartAgo <= pl.totalDur - 1) {
        const fromSec = pl.totalDur - partStartAgo;
        const toSec = pl.totalDur - partEndAgo;
        const wanted = pl.segments.filter(
          (seg) =>
            seg.start + seg.dur > fromSec &&
            seg.start < toSec &&
            !/amazon|stitched-ad/i.test(seg.title),
        );
        if (
          wanted.length > 0 &&
          (await downloadHlsSegmentsToFile(wanted, cacheDir, outPath))
        ) {
          const probedTail = await probe(outPath);
          if (probedTail && probedTail.durationSec >= Math.min(3, partDurationSec - 2))
            return {
              ok: true, error: null, path: outPath,
              offsetSec: Math.max(0, fromSec - wanted[0]!.start),
            };
        }
      }
    }
  }
  // Playlist-polling capture (Twitch/Kick): tail segments now, new
  // segments as they publish, until the part is covered.
  if (isHlsUrl(manifestUrl)) {
    const cap = await captureLiveHls(
      manifestUrl, partDurationSec + 2, cacheDir, outPath,
    );
    if (cap.ok) return { ok: true, error: null, path: outPath, offsetSec: 0 };
    return { ok: false, error: cap.error, path: null, offsetSec: 0 };
  }
  // Forward recording fallback (non-HLS live): record in real time.
  const rec = await run(
    "ffmpeg",
    [
      "-hide_banner", "-loglevel", "error",
      "-rw_timeout", "15000000",
      "-user_agent", FAST_UA,
      "-live_start_index", "-2",
      "-i", manifestUrl,
      "-t", String(partDurationSec + 1),
      "-c", "copy",
      "-avoid_negative_ts", "make_zero",
      "-movflags", "+faststart",
      "-y", outPath,
    ],
    { timeoutMs: (partDurationSec + 45) * 1000 },
  );
  if (rec.code !== 0 || !existsSync(outPath)) {
    return {
      ok: false,
      error: `Live recording failed: ${rec.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "network error"}. Retrying automatically...`,
      path: null,
      offsetSec: 0,
    };
  }
  const probed = await probe(outPath);
  if (!probed || probed.durationSec < Math.min(3, partDurationSec - 2)) {
    return {
      ok: false,
      error: "The live recording came back empty. The stream may have ended. Retrying automatically...",
      path: null,
      offsetSec: 0,
    };
  }
  return { ok: true, error: null, path: outPath, offsetSec: 0 };
}

// Trending seed: real live streams captured during testing
// (2026-12-30). Used only if search fetch fails AND seed <12h old.
const TRENDING_SEED_AT = 1798611103270;
const TRENDING_SEED: LiveStreamRow[] = [
  {
    "platform": "youtube",
    "title": "First Trade 30th December 2026: Zee Business Live | Share Market Live Updates | Stock Market News",
    "streamer": "Zee Business",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 16944,
    "url": "https://www.youtube.com/watch?v=UpZxWs9x7Bk",
    "thumbnailUrl": "https://i.ytimg.com/vi/UpZxWs9x7Bk/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "lofi hip hop radio 📚 beats to relax/study to",
    "streamer": "Lofi Girl",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 7263,
    "url": "https://www.youtube.com/watch?v=rFZHOHl-L8A",
    "thumbnailUrl": "https://i.ytimg.com/vi/rFZHOHl-L8A/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🔴LIVE - SOU ADM DA GARENA NO FREE FIRE! campeonato hoje",
    "streamer": "Apelapato999",
    "category": "Free Fire",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 5413,
    "url": "https://www.youtube.com/watch?v=RH3OwTq5EkM",
    "thumbnailUrl": "https://i.ytimg.com/vi/RH3OwTq5EkM/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Aaj Ki Taja Khabar LIVE: आज की ताजा 100 बड़ी खबरें | Headlines | Hindi News | 30 December | Breaking",
    "streamer": "ABP NEWS",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 3586,
    "url": "https://www.youtube.com/watch?v=LAqD6xyab74",
    "thumbnailUrl": "https://i.ytimg.com/vi/LAqD6xyab74/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "lofi hip hop radio 💤 beats to sleep/chill to",
    "streamer": "Lofi Girl",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 2622,
    "url": "https://www.youtube.com/watch?v=JD-kMIpDfnY",
    "thumbnailUrl": "https://i.ytimg.com/vi/JD-kMIpDfnY/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Zee Business 24x7 Live | Share Market Live Updates | Stock Market News | Zee Biz",
    "streamer": "Zee Business",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 2399,
    "url": "https://www.youtube.com/watch?v=Br3J_1l_Jlw",
    "thumbnailUrl": "https://i.ytimg.com/vi/Br3J_1l_Jlw/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "ABP NEWS TV LIVE: Winter Session | UP Election 2027 | Akhilesh Yadav | Rahul Gandhi | US-Cuba War",
    "streamer": "ABP NEWS",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 2388,
    "url": "https://www.youtube.com/watch?v=nyd-xznCpJc",
    "thumbnailUrl": "https://i.ytimg.com/vi/nyd-xznCpJc/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Bloomberg Business News Live",
    "streamer": "Bloomberg Television",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 2114,
    "url": "https://www.youtube.com/watch?v=QB5BNdBFujE",
    "thumbnailUrl": "https://i.ytimg.com/vi/QB5BNdBFujE/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "TV9 Bharatvarsh LIVE: US Attack on Cuba | Sheikh Hasina | UP Election 2027 | PM Modi | Hindi News",
    "streamer": "TV9 Bharatvarsh",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 2019,
    "url": "https://www.youtube.com/watch?v=nSpwwcHVp80",
    "thumbnailUrl": "https://i.ytimg.com/vi/nSpwwcHVp80/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🔴News18 India LIVE TV : Parliament Winter Session | PM Modi | Heavy Snowfall | UP Election 2027",
    "streamer": "News18 India",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 1452,
    "url": "https://www.youtube.com/watch?v=Io-G_aiF8HA",
    "thumbnailUrl": "https://i.ytimg.com/vi/Io-G_aiF8HA/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "💀ROYAL PASS CUSTOM ROOM BGMI AIR🥶| BGMI LIVE ‪‪@LoLzZzGaming🔴​",
    "streamer": "Mayur Gaming React",
    "category": "BGMI",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 1226,
    "url": "https://www.youtube.com/watch?v=1Cp_CMmfPyY",
    "thumbnailUrl": "https://i.ytimg.com/vi/1Cp_CMmfPyY/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Relaxing Jazz Piano Radio - Slow Jazz Music - 24/7 Live Stream - Music For Work & Study",
    "streamer": "Cafe Music BGM channel",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 847,
    "url": "https://www.youtube.com/watch?v=Dx5qFachd3A",
    "thumbnailUrl": "https://i.ytimg.com/vi/Dx5qFachd3A/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🔴 NB vs CS | Northern Brave vs Central Stags | 6th T20 | Live Score & Fan Commentary.",
    "streamer": "baljit SPORTS",
    "category": "Cricket",
    "kind": "Sports",
    "language": "Hindi",
    "viewers": 719,
    "url": "https://www.youtube.com/watch?v=uTPDsGTNGR0",
    "thumbnailUrl": "https://i.ytimg.com/vi/uTPDsGTNGR0/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "jazz lofi radio 🎷 beats to chill/study to",
    "streamer": "Lofi Girl",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 683,
    "url": "https://www.youtube.com/watch?v=E2vONfzoyRI",
    "thumbnailUrl": "https://i.ytimg.com/vi/E2vONfzoyRI/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🌿FREE FIRE LIVE🌿PLAYING BR-RANKED😎PHONE SPEED GAME PLAY 🎮🎯 ON LIVE - GARENA FREE FIRE",
    "streamer": "Gw Shooter ",
    "category": "Free Fire",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 582,
    "url": "https://www.youtube.com/watch?v=_w5nfx3R9f4",
    "thumbnailUrl": "https://i.ytimg.com/vi/_w5nfx3R9f4/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "lets play together yooo | JD Mehra Free Fire Live #freefire #freefireemax #shorts#gta6",
    "streamer": "JD MEHRA GAMING",
    "category": "Free Fire",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 300,
    "url": "https://www.youtube.com/watch?v=IDVbX9D8mPs",
    "thumbnailUrl": "https://i.ytimg.com/vi/IDVbX9D8mPs/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🔴 Cozy Lofi Room Radio 🎧 Chill Lofi Beats to Study, Work & Relax",
    "streamer": "Lofi All Day",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 284,
    "url": "https://www.youtube.com/watch?v=7oHxpusmRfU",
    "thumbnailUrl": "https://i.ytimg.com/vi/7oHxpusmRfU/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Bloomberg Live: Business, Finance, Earnings & Investment News | Watch 7AM - 6PM ET Weekdays",
    "streamer": "Bloomberg Podcasts",
    "category": "Podcast",
    "kind": "Podcast",
    "language": "Hindi",
    "viewers": 257,
    "url": "https://www.youtube.com/watch?v=f39oHo6vFLg",
    "thumbnailUrl": "https://i.ytimg.com/vi/f39oHo6vFLg/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Coffee Shop Radio  - 24/7 Chill Lo-Fi & Jazzy Beats",
    "streamer": "STEEZYASFUCK",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 193,
    "url": "https://www.youtube.com/watch?v=blAFxjhg62k",
    "thumbnailUrl": "https://i.ytimg.com/vi/blAFxjhg62k/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "Stock Market Updates Live | Share Market LIVE | IPO News | Best Stock To Buy |  Business News LIVE",
    "streamer": "ET Now Swadesh",
    "category": "News",
    "kind": "News",
    "language": "Hindi",
    "viewers": 176,
    "url": "https://www.youtube.com/watch?v=F2GCud8rZSY",
    "thumbnailUrl": "https://i.ytimg.com/vi/F2GCud8rZSY/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "🔴 FREE FIRE LIVE WITH RICHA & SUBSCRIBERS 😎 #Richa777 #shortsfeed #shorts",
    "streamer": "Richa777",
    "category": "Free Fire",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 126,
    "url": "https://www.youtube.com/watch?v=FS2dhogDYr4",
    "thumbnailUrl": "https://i.ytimg.com/vi/FS2dhogDYr4/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "sad lofi radio ☔ beats for rainy days",
    "streamer": "Lofi Girl",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 117,
    "url": "https://www.youtube.com/watch?v=CwPCy1GLS38",
    "thumbnailUrl": "https://i.ytimg.com/vi/CwPCy1GLS38/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "BGMI LIVE 🔴| SOLO 43 KILLS DONE | #bgmi #bgmilive #shortslive",
    "streamer": "Helaa YT",
    "category": "BGMI",
    "kind": "Games",
    "language": "Hindi",
    "viewers": 105,
    "url": "https://www.youtube.com/watch?v=ykiWbrWXVes",
    "thumbnailUrl": "https://i.ytimg.com/vi/ykiWbrWXVes/hqdefault.jpg",
    "startedAtSec": null
  },
  {
    "platform": "youtube",
    "title": "summer lofi radio ☀️ music to put you in a better mood",
    "streamer": "Lofi Girl",
    "category": "Music",
    "kind": "Music",
    "language": "English",
    "viewers": 92,
    "url": "https://www.youtube.com/watch?v=0muHFBSiybw",
    "thumbnailUrl": "https://i.ytimg.com/vi/0muHFBSiybw/hqdefault.jpg",
    "startedAtSec": null
  }
];

// ---------- dub voice line synthesis (phone TTS + fallbacks) ----------
// edge-tts hi-IN-MadhurNeural dies with websocket close 1006 from
// Render, which used to terminally fail the whole clip. Per line the
// order is now:
//   1. phone-synthesized audio uploaded to POST /phone-tts
//      (<cacheDir>/phone-tts/<deviceId>/<hash>.wav|mp3, sibling of
//      phone-segments/ under the same cacheDir actions.ts hands us)
//   2. gTTS (translate.google.com translate_tts, chunked <=180 chars)
//   3. edge-tts wrapper, primary Neural voice then alternate-gender
//      Neural voice (the wrapper itself also retries the alternate)
// Each server fallback gets 2 attempts with backoff; a line only
// fails after every source has failed. Hash contract with the APK:
// sha256(`${lang}|${gender}|${text}`), lang hi|en, gender
// male|female, text = line whitespace-collapsed + trimmed, max 320
// chars (exactly dubVoice's line normalisation), UTF-8 hex.

const EDGE_VOICES = {
  hi: { male: "hi-IN-MadhurNeural", female: "hi-IN-SwaraNeural" },
  en: { male: "en-IN-PrabhatNeural", female: "en-IN-NeerjaNeural" },
} as const;

function dubLineHash(
  lang: "hi" | "en",
  gender: "male" | "female",
  text: string,
): string {
  return createHash("sha256")
    .update(`${lang}|${gender}|${text}`, "utf8")
    .digest("hex");
}

function findPhoneTtsLine(
  cacheDir: string,
  deviceId: string | undefined,
  lang: "hi" | "en",
  gender: "male" | "female",
  text: string,
): string | null {
  if (!deviceId || !/^[A-Za-z0-9-]{8,80}$/.test(deviceId)) return null;
  const hash = dubLineHash(lang, gender, text);
  for (const ext of ["wav", "mp3"]) {
    const p = join(cacheDir, "phone-tts", deviceId, `${hash}.${ext}`);
    try {
      if (existsSync(p) && statSync(p).size >= 512) return p;
    } catch {
      // unreadable candidate: keep looking / fall through
    }
  }
  return null;
}

// Batch have-check for a whole dub script: one directory listing
// instead of two stats per line. Returns hash -> audio path.
function phoneTtsIndex(
  cacheDir: string,
  deviceId: string | undefined,
): Map<string, string> {
  const index = new Map<string, string>();
  if (!deviceId || !/^[A-Za-z0-9-]{8,80}$/.test(deviceId)) return index;
  const dir = join(cacheDir, "phone-tts", deviceId);
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return index;
  }
  // wav wins over mp3 for the same hash (phone uploads are wav;
  // a stale mp3 beside it is the older synthesis).
  for (const ext of ["mp3", "wav"]) {
    for (const name of names) {
      if (!name.endsWith(`.${ext}`)) continue;
      const hash = name.slice(0, -4);
      if (!/^[a-f0-9]{64}$/.test(hash)) continue;
      const p = join(dir, name);
      try {
        if (statSync(p).size >= 512) index.set(hash, p);
      } catch {
        // unreadable candidate: skip
      }
    }
  }
  return index;
}

// Split into <=180-char chunks on sentence/space boundaries (gTTS
// rejects longer q values). Hard-splits a single over-long word.
function chunkTtsText(text: string, max = 180): string[] {
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const window = rest.slice(0, max + 1);
    let cut = Math.max(
      window.lastIndexOf(". "),
      window.lastIndexOf("। "),
      window.lastIndexOf("! "),
      window.lastIndexOf("? "),
      window.lastIndexOf(", "),
    );
    if (cut < max * 0.4) cut = window.lastIndexOf(" ");
    if (cut <= 0) cut = max;
    else cut += 1; // keep the punctuation with its chunk
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
}

function looksLikeMp3(bytes: Buffer): boolean {
  if (bytes.length < 512) return false;
  if (bytes.toString("ascii", 0, 3) === "ID3") return true;
  return (
    bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0 && (bytes[1]! & 0x06) !== 0
  );
}

// One gTTS attempt: fetch every chunk, concat the mp3 frames (ffmpeg
// reads the concatenated stream fine). Gender is not selectable on
// gTTS — it is a reliability fallback, phone TTS keeps the gender.
async function gttsLineOnce(
  text: string,
  lang: "hi" | "en",
  out: string,
): Promise<string | null> {
  if (process.env.CLIPKARO_GTTS_DISABLED === "1")
    return "gTTS disabled (CLIPKARO_GTTS_DISABLED=1)";
  // Chunks (<=2 for a 320-char line) fetch in parallel, order kept.
  const fetched = await Promise.all(
    chunkTtsText(text).map(async (chunk): Promise<Buffer | string> => {
      const url =
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob` +
        `&tl=${lang}&q=${encodeURIComponent(chunk)}`;
      let res: Response;
      try {
        res = await fetch(url, {
          headers: {
            "user-agent":
              "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 " +
              "(KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
            referer: "https://translate.google.com/",
          },
          signal: AbortSignal.timeout(7000),
        });
      } catch (e) {
        return `gTTS fetch failed: ${e instanceof Error ? e.message : String(e)}`;
      }
      if (!res.ok) return `gTTS HTTP ${res.status}`;
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!looksLikeMp3(bytes))
        return `gTTS returned non-audio (${bytes.length}B)`;
      return bytes;
    }),
  );
  const bad = fetched.find((f): f is string => typeof f === "string");
  if (bad) return bad;
  const parts = fetched as Buffer[];
  if (parts.length === 0) return "gTTS produced no audio";
  writeFileSync(out, Buffer.concat(parts));
  return null;
}

// One edge-tts wrapper attempt with an explicit Neural voice id (the
// wrapper passes *Neural ids through and retries the alternate
// gender internally before giving up).
async function edgeLineOnce(
  text: string,
  lang: "hi" | "en",
  neuralVoice: string,
  speedPct: number,
  out: string,
): Promise<string | null> {
  const res = await run(
    process.env.CLIPKARO_TTS_BIN ?? "/opt/hatch/bin/tts",
    [
      "speak",
      "--output", out,
      "--voice", neuralVoice,
      "--language", lang,
      "--speed", String(speedPct),
      "--timeout-secs", "12",
      "--text", text,
    ],
    { timeoutMs: 28000 },
  );
  if (res.code === 0 && existsSync(out) && statSync(out).size >= 512)
    return null;
  return (
    res.stderr.trim().split("\n").filter(Boolean).pop()?.slice(0, 160) ??
    `edge-tts exit ${res.code}`
  );
}

// Synthesize one dub line to `out` (mp3 path; a phone wav is returned
// as its own path instead). Returns the audio path, or an error
// string after phone + gTTS x2 + edge(primary, alternate) all fail.
async function synthDubLine(opts: {
  cacheDir: string;
  deviceId?: string;
  lang: "hi" | "en";
  gender: "male" | "female";
  speedPct: number;
  text: string;
  out: string;
  // Precomputed by the caller's batch phone-TTS index (dubVoice);
  // undefined = look it up here (single-line callers).
  phonePath?: string | null;
}): Promise<{ path: string } | { error: string }> {
  const phone =
    opts.phonePath !== undefined
      ? opts.phonePath
      : findPhoneTtsLine(
          opts.cacheDir,
          opts.deviceId,
          opts.lang,
          opts.gender,
          opts.text,
        );
  if (phone) return { path: phone };
  const speakText = opts.text.startsWith("-") ? ` ${opts.text}` : opts.text;
  const errors: string[] = [];
  // gTTS, then edge, then gTTS once more: interleaving means a hung
  // provider costs one capped attempt before the next provider runs,
  // instead of two serial failures of the same provider. No sleeps
  // between attempts — the caps are the backoff.
  const gtts1 = await gttsLineOnce(speakText, opts.lang, opts.out);
  if (!gtts1) return { path: opts.out };
  errors.push(gtts1);
  // One wrapper call: tts-wrapper.py itself retries the alternate
  // gender voice, so a second call here only repeated both voices.
  const primary = EDGE_VOICES[opts.lang][opts.gender];
  const edgeErr = await edgeLineOnce(
    speakText,
    opts.lang,
    primary,
    opts.speedPct,
    opts.out,
  );
  if (!edgeErr) return { path: opts.out };
  errors.push(`edge ${primary}: ${edgeErr}`);
  const gtts2 = await gttsLineOnce(speakText, opts.lang, opts.out);
  if (!gtts2) return { path: opts.out };
  errors.push(gtts2);
  return { error: errors.join(" | ").slice(0, 400) };
}


// ---------- caption script guard (last line of defence) ----------
// Actions converts cues to the exact captionLang before render;
// this guard only strips script leakage at burn time so a stale or
// fallback cue can never burn Devanagari for hinglish/english, or
// Latin words for hindi. Keep in sync with the full engine in
// actions.ts (which owns proper Hinglish spelling/translation).
const GUARD_CONS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng", "च": "ch",
  "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny", "ट": "t", "ठ": "th",
  "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d",
  "ध": "dh", "न": "n", "प": "p", "फ": "ph", "ब": "b", "भ": "bh",
  "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "क़": "q", "ख़": "kh", "ग़": "g",
  "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
};
const GUARD_VOWEL: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
  "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o",
};
const GUARD_MATRA: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};
const GUARD_OVERRIDES: Record<string, string> = {
  "है": "hai", "हैं": "hain", "नहीं": "nahi", "मैं": "main", "में": "mein",
  "भाई": "bhai", "यार": "yaar", "वाला": "wala", "वाली": "wali",
  "क्या": "kya", "क्यों": "kyun", "अच्छा": "accha", "ठीक": "theek",
  "बहुत": "bahut", "सीन": "scene", "मुझे": "mujhe", "ये": "ye",
  "वो": "wo", "और": "aur", "भी": "bhi", "तो": "toh", "जल्दी": "jaldi",
};
function guardDevaToRoman(text: string): string {
  return text.replace(/[\u0900-\u097F]+/g, (run) => {
    if (GUARD_OVERRIDES[run]) return GUARD_OVERRIDES[run]!;
    const chars = [...run];
    // Aksharas with schwa flags, same deletion rules as actions.ts:
    // final inherent "a" drops, medial schwa drops before an
    // explicit-vowel syllable, final aa/ee/oo shorten.
    const ak: { roman: string; schwa: boolean; cons: boolean }[] = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]!;
      if (GUARD_VOWEL[ch]) { ak.push({ roman: GUARD_VOWEL[ch]!, schwa: false, cons: false }); continue; }
      let cons = ch;
      if (chars[i + 1] === "\u093C") { cons = ch + "\u093C"; i += 1; }
      const base = GUARD_CONS[cons] ?? GUARD_CONS[ch];
      if (base === undefined) {
        if (ch === "ं" || ch === "ँ") { const prev = ak[ak.length - 1]; if (prev) prev.roman += "n"; }
        else if (ch === "ः") { const prev = ak[ak.length - 1]; if (prev) prev.roman += "h"; }
        else if (ch === "।" || ch === "॥") ak.push({ roman: ".", schwa: false, cons: false });
        else if (/[०-९]/.test(ch)) ak.push({ roman: String("०१२३४५६७८९".indexOf(ch)), schwa: false, cons: false });
        continue;
      }
      const next = chars[i + 1];
      if (next === "्") { ak.push({ roman: base, schwa: false, cons: true }); i += 1; continue; }
      if (next && GUARD_MATRA[next]) {
        let roman = base + GUARD_MATRA[next]!;
        i += 1;
        if (chars[i + 1] === "ं" || chars[i + 1] === "ँ") { roman += "n"; i += 1; }
        ak.push({ roman, schwa: false, cons: true });
        continue;
      }
      if (next === "ं" || next === "ँ") {
        ak.push({ roman: base + "an", schwa: false, cons: true });
        i += 1;
        continue;
      }
      ak.push({ roman: base + "a", schwa: true, cons: true });
    }
    for (let k = 0; k < ak.length; k++) {
      const a = ak[k]!;
      if (!a.schwa) continue;
      const nextA = ak[k + 1];
      if (k === ak.length - 1) {
        if (ak.length > 1) a.roman = a.roman.slice(0, -1);
      } else if (k > 0 && nextA && nextA.cons && !nextA.schwa && /[aeiou]$/.test(nextA.roman)) {
        a.roman = a.roman.slice(0, -1);
      }
    }
    let roman = ak.map((a) => a.roman).join("");
    if (roman.length > 3) roman = roman.replace(/(aa|ee|oo)$/, (m) => m[0]!);
    return roman;
  });
}
function guardCaptionText(text: string, captionLang: string | undefined): string {
  if (captionLang === "hinglish" || captionLang === "english")
    return guardDevaToRoman(text).replace(/\s+/g, " ").trim();
  if (captionLang === "hindi") {
    // Drop Latin words except Capitalised names / acronyms / numbers.
    return text
      .split(/(\s+)/)
      .filter((tok) => {
        if (!/[A-Za-z]/.test(tok)) return true;
        const w = tok.replace(/[^A-Za-z]/g, "");
        return /^[A-Z]{2,}$/.test(w) || /^[A-Z][a-z]+$/.test(w);
      })
      .join("")
      .replace(/\s+/g, " ")
      .trim();
  }
  return text;
}

export const handlers = definePrivilegedHandlers(clipEngine, {
  async analyzeSource(args) {
    const empty = {
      ok: false,
      error: null as string | null,
      title: null as string | null,
      uploader: null as string | null,
      durationSec: null as number | null,
      isLive: false,
      thumbnailUrl: null as string | null,
      heatmap: [] as { start: number; end: number; value: number }[],
      chapters: [] as { start: number; title: string }[],
      cues: [] as Cue[],
      captionLang: null as string | null,
      streamUrls: [] as string[],
      dataUrls: [] as string[],
      previewUrls: [] as string[],
      liveEdgeSq: null as number | null,
      liveSegDur: null as number | null,
      viewers: null as number | null,
      startedAtSec: null as number | null,
    };
    try {
      const vid = youtubeVideoId(args.url);
      // Captions-only callers (Fix captions "Make captions", dub script
      // fetch): never resolve streams. Phone-uploaded cues answer
      // instantly; otherwise only the watch-page caption tracks are
      // tried (hard-capped). Routing these through full analyze made
      // Make captions spin up to the 45s contract timeout behind
      // yt-dlp stream resolving on a bot-blocked IP — the dead click.
      if (args.captionsOnly && vid) {
        const fromPhone = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
        const phoneSegment = hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId);
        if (fromPhone.cues.length > 0)
          return {
            ...empty,
            ok: true,
            cues: fromPhone.cues,
            captionLang: fromPhone.lang,
            phoneSegment,
            thumbnailUrl: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          };
        const fast = await fastWatchInfo(args.url, 6000);
        const fromWatch = await withTimeout(
          cuesFromWatchInfo(fast, args.captionLang),
          4000,
          { cues: [] as Cue[], lang: null },
        );
        return {
          ...empty,
          ok: fromWatch.cues.length > 0,
          error:
            fromWatch.cues.length > 0
              ? null
              : "No caption track could be read for this video.",
          title: fast?.title ?? null,
          uploader: fast?.uploader ?? null,
          durationSec: fast?.durationSec ?? null,
          isLive: fast?.isLive ?? false,
          thumbnailUrl:
            fast?.thumbnailUrl ??
            `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          heatmap: fast?.heatmap ?? [],
          cues: fromWatch.cues,
          captionLang: fromWatch.lang,
          viewers: fast?.viewers ?? null,
          phoneSegment,
        };
      }
      // Phone already uploaded a segment: skip yt-dlp entirely
      // (ensure + 6 parallel resolve processes measured ~6-7s even
      // though render/preview use the phone files; on a bot-blocked
      // IP those resolves only burn their caps and return nothing).
      // Captions still come from the phone file or the watch page
      // below — a missing phone caption track is not a reason to
      // pay for stream resolves the render will never use.
      const phoneFast =
        !!vid && hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId);
      const ytdlp = phoneFast ? [] : await ensureYtDlp(args.cacheDir);
      if (vid) {
        // Fast path: watch-page metadata + parallel stream resolve,
        // all hard-capped. If extraction is blocked we still return
        // title/duration/heatmap fast with an honest error instead
        // of hanging through sequential client retries.
        const [fast, streamUrls, dataUrls, previewUrls] = await Promise.all([
          fastWatchInfo(args.url, 6000),
          phoneFast
            ? Promise.resolve([] as string[])
            : resolveStreamUrls(ytdlp, args.cacheDir, args.url, args.quality, false),
          phoneFast || args.quality === "data"
            ? Promise.resolve([] as string[])
            : resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false),
          phoneFast
            ? Promise.resolve([] as string[])
            : resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false),
        ]);
        if (phoneFast)
          console.log("[analyzeSource] phone segment: yt-dlp skipped");
        let cues: Cue[] = [];
        let captionLang: string | null = null;
        if (args.captionsOn !== false) {
          // Phone-uploaded captions first: timedtext from this
          // datacenter IP is empty/429 (the no-captions bug), and
          // waiting on it also made every clip late. Only when the
          // phone has not uploaded do we try the server tracks.
          const fromPhone = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
          cues = fromPhone.cues;
          captionLang = fromPhone.lang;
          if (cues.length > 0)
            console.log(`[analyzeSource] phone captions n=${cues.length}`);
          if (cues.length === 0) {
            const fromWatch = await withTimeout(
              cuesFromWatchInfo(fast, args.captionLang),
              3000,
              { cues: [] as Cue[], lang: null },
            );
            cues = fromWatch.cues;
            captionLang = fromWatch.lang;
          }
          if (cues.length === 0 && streamUrls.length > 0) {
            const subs = await slimSubs(ytdlp, args.cacheDir, args.url);
            const fromSubs = await withTimeout(
              fetchCues(subs, args.captionLang),
              5000,
              { cues: [] as Cue[], lang: null },
            );
            cues = fromSubs.cues;
            captionLang = fromSubs.lang;
          }
        }
        const base = {
          ...empty,
          title: fast?.title ?? null,
          uploader: fast?.uploader ?? null,
          durationSec: fast?.durationSec ?? null,
          isLive: fast?.isLive ?? false,
          thumbnailUrl: fast?.thumbnailUrl ?? `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          heatmap: fast?.heatmap ?? [],
          cues,
          captionLang,
          // Phone segment is the stream: hand back the marker so
          // callers/cache treat analyze as done instead of retrying
          // yt-dlp on the next step.
          streamUrls: streamUrls.length
            ? streamUrls
            : dataUrls.length
              ? dataUrls
              : phoneFast
                ? [`phone://${vid}`]
                : [],
          dataUrls: dataUrls.length ? dataUrls : streamUrls,
          previewUrls,
          viewers: fast?.viewers ?? null,
          phoneSegment: phoneFast,
        };
        if (base.streamUrls.length === 0) {
          return {
            ...base,
            ok: false,
            error:
              "YouTube is blocking video download from this server right now, so this link cannot be clipped here. Upload the video from your phone instead, or tap Retry in a few minutes.",
          };
        }
        let liveEdgeSq: number | null = null;
        let liveSegDur: number | null = null;
        if (base.isLive && streamUrls[0]) {
          const manifest = await fetchLiveManifest(streamUrls[0]);
          if (manifest) {
            liveEdgeSq = manifest.edgeSq;
            liveSegDur = manifest.segDur;
          }
        }
        return { ...base, ok: true, error: null, liveEdgeSq, liveSegDur };
      }
      // Non-YouTube (Twitch/Kick VOD, clip, live): slim metadata +
      // stream/preview/data resolves in parallel, capped. Preview
      // URLs matter: without them preview/filmstrip/energy scan had
      // to pull the 720p track.
      const { info, error, streamUrls, dataUrls, previewUrls } =
        await nonYtInfo(ytdlp, args.cacheDir, args.url, args.quality);
      if (!info) return { ...empty, error };
      const isLive = info.is_live === true || info.live_status === "is_live";
      let startedAtSec =
        typeof info.release_timestamp === "number"
          ? info.release_timestamp
          : typeof info.timestamp === "number"
            ? info.timestamp
            : null;
      // Twitch live title is generic and Kick live has no thumbnail:
      // enrich from the platform's public API when live.
      const liveMeta = isLive ? await enrichLiveMeta(args.url) : null;
      if (liveMeta?.startedAtSec) startedAtSec = liveMeta.startedAtSec;
      const durationSec =
        typeof info.duration === "number"
          ? info.duration
          : isLive && startedAtSec
            ? Math.max(0, Math.floor(Date.now() / 1000) - startedAtSec)
            : null;
      return {
        ...empty,
        ok: streamUrls.length > 0,
        error:
          streamUrls.length > 0
            ? null
            : "The stream could not be downloaded from this server right now. Upload the video from your phone, or tap Retry in a few minutes.",
        title:
          liveMeta?.title ??
          (typeof info.title === "string" ? info.title : null),
        uploader:
          typeof info.uploader === "string"
            ? info.uploader
            : typeof info.channel === "string"
              ? info.channel
              : null,
        durationSec,
        isLive,
        thumbnailUrl:
          liveMeta?.thumbnailUrl ??
          (typeof info.thumbnail === "string" ? info.thumbnail : null),
        streamUrls,
        dataUrls: dataUrls.length ? dataUrls : streamUrls,
        previewUrls,
        viewers:
          liveMeta?.viewers ??
          (typeof info.concurrent_view_count === "number"
            ? info.concurrent_view_count
            : null),
        startedAtSec,
      };
    } catch (e) {
      return {
        ...empty,
        error: e instanceof Error ? e.message : "Could not read this link.",
      };
    }
  },
  async fetchSegment(args) {
    const fail = (error: string) => ({
      ok: false,
      error,
      path: null,
      sizeBytes: 0,
      width: 0,
      height: 0,
      durationSec: 0,
      fromCache: false,
    });
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.fileName);
      const wantDur = args.endSec - args.startSec;
      if (existsSync(outPath)) {
        const cached = await probe(outPath);
        if (cached && cached.durationSec >= wantDur - 2) {
          return {
            ok: true,
            error: null,
            path: outPath,
            sizeBytes: statSync(outPath).size,
            width: cached.width,
            height: cached.height,
            durationSec: cached.durationSec,
            fromCache: true,
          };
        }
      }
      // Phone-uploaded segment first (server IP is bot-blocked).
      const phone = findPhoneSegment(
        args.cacheDir, youtubeVideoId(args.url), args.startSec, args.endSec,
      );
      if (phone) {
        const mux = await run(
          "ffmpeg",
          [
            "-hide_banner", "-loglevel", "error",
            "-ss", String(phone.offsetSec), "-t", String(wantDur),
            "-i", phone.videoPath,
            ...(phone.audioPath
              ? ["-ss", String(phone.audioOffsetSec), "-t", String(wantDur), "-i", phone.audioPath]
              : []),
            "-map", "0:v:0",
            "-map", phone.audioPath ? "1:a:0" : "0:a?",
            "-c", "copy", "-avoid_negative_ts", "make_zero",
            "-movflags", "+faststart", "-y", outPath,
          ],
          { timeoutMs: 30000 },
        );
        const probed = mux.code === 0 ? await probe(outPath) : null;
        if (probed && probed.durationSec >= Math.min(3, wantDur - 2)) {
          console.log(`[fetchSegment] phone ${Date.now() - started}ms`);
          return {
            ok: true, error: null, path: outPath,
            sizeBytes: statSync(outPath).size,
            width: probed.width, height: probed.height,
            durationSec: probed.durationSec, fromCache: true,
          };
        }
      }
      const ytdlp = await ensureYtDlp(args.cacheDir);
      // One quality attempt, parallel clients, hard budget: segment
      // download must fail honestly within ~60s, never hang.
      const quality = args.quality === "hd" ? "hd" : "fast";
      const urls = await resolveStreamUrls(
        ytdlp, args.cacheDir, args.url, quality, false,
      );
      if (urls.length === 0) {
        return fail(
          "YouTube is blocking video download from this server right now, so this segment cannot be fetched. Upload the video from your phone instead, or tap Retry in a few minutes.",
        );
      }
      const dl = await downloadChunkToFile(
        urls, args.startSec, args.endSec, args.cacheDir, args.fileName,
      );
      if (!dl.ok || !dl.path) {
        return fail(
          dl.error ??
            "Segment download failed. Upload the video from your phone, or tap Retry.",
        );
      }
      // downloadChunkToFile may return separate video/audio ranged
      // tracks; mux them into the requested file when needed.
      let finalPath = dl.path;
      if (dl.audioPath) {
        const mux = await run(
          "ffmpeg",
          [
            "-hide_banner", "-loglevel", "error",
            "-i", dl.path, "-i", dl.audioPath,
            "-map", "0:v:0", "-map", "1:a:0",
            "-c", "copy", "-avoid_negative_ts", "make_zero",
            "-movflags", "+faststart", "-y", outPath,
          ],
          { timeoutMs: 20000 },
        );
        if (mux.code === 0 && existsSync(outPath)) finalPath = outPath;
      }
      const probed = await probe(finalPath);
      if (!probed || probed.durationSec < Math.min(3, wantDur - 2)) {
        return fail(
          "The downloaded segment was empty. The link may be blocked right now. Upload the video from your phone, or tap Retry.",
        );
      }
      console.log(`[fetchSegment] ok ${Date.now() - started}ms`);
      return {
        ok: true,
        error: null,
        path: finalPath,
        sizeBytes: statSync(finalPath).size,
        width: probed.width,
        height: probed.height,
        durationSec: probed.durationSec,
        fromCache: false,
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Segment download failed.");
    }
  },
  async saveUpload(args) {
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.fileName);
      const bytes = Buffer.from(args.base64, "base64");
      writeFileSync(outPath, bytes);
      const probed = await probe(outPath);
      if (!probed) {
        return {
          ok: false,
          error: "This file does not look like a playable video.",
          path: null,
          sizeBytes: statSync(outPath).size,
          width: 0,
          height: 0,
          durationSec: 0,
        };
      }
      return {
        ok: true,
        error: null,
        path: outPath,
        sizeBytes: statSync(outPath).size,
        width: probed.width,
        height: probed.height,
        durationSec: probed.durationSec,
      };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Upload could not be saved.",
        path: null,
        sizeBytes: 0,
        width: 0,
        height: 0,
        durationSec: 0,
      };
    }
  },

  async renderClip(args) {
    const started = Date.now();
    const fail = (error: string) => ({
      ok: false,
      error,
      base64: null,
      posterBase64: null,
      sizeBytes: 0,
      width: 0,
      height: 0,
      durationSec: 0,
      renderMs: Date.now() - started,
      path: null,
      hasAudio: false,
      audioMeanDb: null,
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      let segmentPath = args.segmentPath;
      let audioPath: string | null = null;
      let audioOffsetSec = 0;
      let liveOffsetSec: number | null = null;
      // Phone-uploaded segment first: urls may carry a phone://<videoId>
      // marker (actions prepends it for YouTube jobs). Server download
      // is bot-blocked on datacenter IPs; the phone segment is not.
      const phoneUrl = args.urls.find((u) => u.startsWith("phone://"));
      const phone = !args.isLive
        ? findPhoneSegment(
            args.cacheDir,
            phoneUrl ? youtubeVideoId(phoneUrl) : null,
            args.chunkStartSec,
            args.chunkEndSec,
            args.deviceId,
          )
        : null;
      let phoneVideoOnly = false;
      if (phone) {
        segmentPath = phone.videoPath;
        audioPath = phone.audioPath;
        audioOffsetSec = phone.audioOffsetSec;
        liveOffsetSec = phone.offsetSec;
        phoneVideoOnly = !phone.audioPath && !phone.muxed;
        console.log(
          `[renderClip] phone segment h=${phone.height} offset=${phone.offsetSec.toFixed(2)} audio=${phone.audioPath ? "separate" : phone.muxed ? "muxed" : "MISSING"}`,
        );
      } else if (
        args.isLive &&
        args.segmentPath &&
        existsSync(args.segmentPath)
      ) {
        // Energy-picked live capture already on disk: render the
        // picked range from it instead of recording a new window.
        segmentPath = args.segmentPath;
        liveOffsetSec = Math.max(0, args.offsetSec);
      } else if (args.isLive && args.urls.length > 0) {
        const dl = await downloadLiveChunk(
          args.urls[0]!,
          args.liveEdgeSq,
          args.liveSegDur,
          args.liveBackSec,
          args.clipDurationSec,
          args.progressOffsetSec,
          args.durationSec,
          args.cacheDir,
          `live-chunk-${Date.now()}.mp4`,
        );
        if (!dl.ok || !dl.path) return fail(dl.error ?? "Live capture failed.");
        segmentPath = dl.path;
        liveOffsetSec = dl.offsetSec;
      } else if (args.urls.some((u) => !u.startsWith("phone://"))) {
        const dl = await downloadChunkToFile(
          args.urls.filter((u) => !u.startsWith("phone://")),
          args.chunkStartSec, args.chunkEndSec,
          args.cacheDir, `chunk-${Date.now()}.mp4`,
        );
        if (!dl.ok || !dl.path) return fail(`${dl.error ?? "Segment download failed."} [${dl.debug ?? ""}]`);
        segmentPath = dl.path;
        audioPath = dl.audioPath;
        audioOffsetSec = dl.audioOffsetSec;
        liveOffsetSec = dl.offsetSec;
      } else if (args.segmentBase64) {
        segmentPath = join(args.cacheDir, `segment-${Date.now()}.mp4`);
        writeFileSync(segmentPath, Buffer.from(args.segmentBase64, "base64"));
      }
      if (!existsSync(segmentPath))
        return fail(
          phoneUrl
            ? "The video segment has not arrived from your phone yet. Keep the app open and tap Retry."
            : "The cached source segment is missing. Tap Retry to download it again.",
        );
      const src = await probe(segmentPath);
      if (!src) return fail("The source segment could not be read. Tap Retry.");
      const W = args.quality === "hd" ? 1080 : 720;
      const H = args.quality === "hd" ? 1920 : 1280;
      const ls = parseLayoutSettings(args.layoutSettings);
      const cs = parseCaptionSettings(args.captionSettings, args.captionTemplate);
      let filter = buildLayoutFilter(args.layout, ls, src.width, src.height, W, H);
      if (args.punchZoom) {
        // Real slow push-in: scale grows 1x -> 1.12x across the whole
        // clip (eval=frame; crop w/h expressions do NOT re-evaluate
        // per frame — measured), then centre-crop back to W x H.
        // (The old code was a static 1.12x crop — no movement at all.)
        const z = `(1+0.12*min((t+${args.progressOffsetSec.toFixed(2)})/${Math.max(1, args.progressTotalSec).toFixed(2)},1))`;
        filter += `,scale=w='trunc(${W}*${z}/2)*2':h='trunc(${H}*${z}/2)*2':eval=frame:flags=fast_bilinear,crop=${W}:${H},setsar=1`;
      }
      filter += ",format=yuv420p";

      const extras: string[] = [];
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      // Last-resort caption source: analyze may have run before the
      // phone uploaded its caption track (or a cue-less source cache
      // was reused). If captions are on, no cues were passed, and the
      // user did not explicitly clear them, read the phone captions
      // file now and slice it to this chunk. This is the guarantee
      // that a captions-on clip never renders caption-less when the
      // phone track exists.
      const captionLang =
        args.captionLang === "english" ||
        args.captionLang === "hindi" ||
        args.captionLang === "hinglish"
          ? args.captionLang
          : "auto";
      let renderCues = args.cues;
      if (
        args.captionsOn &&
        renderCues.length === 0 &&
        !args.noCaptionFallback &&
        // Explicit caption language: never resurrect raw phone cues
        // (Devanagari burned for a Hinglish pick was the bug).
        // Actions fetches + converts them before render instead.
        captionLang === "auto" &&
        phoneUrl
      ) {
        const fromPhone = readPhoneCaptions(
          args.cacheDir,
          youtubeVideoId(phoneUrl),
          args.deviceId,
        ).cues;
        renderCues = fromPhone
          .filter(
            (c) => c.end > args.chunkStartSec && c.start < args.chunkEndSec,
          )
          .map((c) => ({
            start: Math.max(0, c.start - args.chunkStartSec),
            end: Math.min(args.durationSec, c.end - args.chunkStartSec),
            text: c.text,
          }))
          .filter((c) => c.end > c.start + 0.05);
        if (renderCues.length > 0)
          console.log(
            `[renderClip] phone captions fallback n=${renderCues.length}`,
          );
      }
      if (args.captionsOn && renderCues.length > 0) {
        renderCues = renderCues
          .map((c) => ({ ...c, text: guardCaptionText(c.text, captionLang) }))
          .filter((c) => c.text.length > 0);
      }
      if (args.captionsOn && renderCues.length > 0) {
        const assPath = join(args.cacheDir, `cap-${stamp}.ass`);
        writeFileSync(
          assPath,
          buildAss(renderCues, args.captionTemplate, cs, W, H, args.durationSec),
        );
        extras.push(`ass=${assPath.replace(/:/g, "\\:")}`);
      } else if (args.captionsOn) {
        console.log("[renderClip] captions on but no cues available");
      }
      const hook = args.hook.trim();
      const hookHs = args.hookTemplate
        ? parseCaptionSettings(args.hookSettings ?? "{}", args.hookTemplate)
        : null;
      const hookSecs = Math.min(8, Math.max(1, hookHs?.seconds ?? 3));
      if (hook && args.hookTemplate && hookHs && args.progressOffsetSec < hookSecs) {
        // Hook styled like a caption template, shown for the first seconds.
        const hs = hookHs;
        const hookAssPath = join(args.cacheDir, `hook-${stamp}.ass`);
        // Hook sits where the layout says (top by default), all lines on
        // screen together, sized down when the text is long so it stays
        // one clean readable block for the first 3 seconds.
        const hookFontSize =
          hook.length > 44
            ? Math.min(hs.fontSize, 46)
            : hook.length > 28
              ? Math.min(hs.fontSize, 54)
              : hs.fontSize;
        writeFileSync(
          hookAssPath,
          buildAss(
            [{ start: 0, end: Math.max(0.4, Math.min(hookSecs - args.progressOffsetSec, args.durationSec)), text: hook }],
            args.hookTemplate,
            {
              ...hs,
              wordsPerLine: Math.round(clamp(hs.wordsPerLine || 5, 1, 7)),
              fontSize: hookFontSize,
              // The position picked in the hook controls wins;
              // layout hookPos is only the fallback for "auto".
              position:
                hs.position === "custom" ||
                hs.position === "top" ||
                hs.position === "middle" ||
                hs.position === "bottom"
                  ? hs.position
                  : ls.hookPos === "middle" || ls.hookPos === "bottom"
                    ? ls.hookPos
                    : "top",
            },
            W,
            H,
            Math.max(0.4, Math.min(hookSecs - args.progressOffsetSec, args.durationSec)),
            { multiline: true },
          ),
        );
        extras.push(`ass=${hookAssPath.replace(/:/g, "\\:")}`);
      } else if (hook && args.progressOffsetSec < hookSecs) {
        const hookPath = join(args.cacheDir, `hook-${stamp}.txt`);
        const fontSize = Math.round((args.hookStyle === "minimal" ? 44 : 58) * (W / 1080));
        writeFileSync(hookPath, wrapText(hook, args.hookStyle === "minimal" ? 26 : 20));
        const fontFile = hasDevanagari(hook) ? FONT_DEVANAGARI : FONT_BOLD;
        const inBanner = args.layout === "hook_banner";
        const yPos =
          inBanner || ls.hookPos === "top"
            ? inBanner
              ? `${Math.round(H * 0.045)}`
              : `${Math.round(H * 0.07)}`
            : ls.hookPos === "middle"
              ? "(h-text_h)/2"
              : `h-text_h-${Math.round(H * 0.22)}`;
        const box =
          args.hookStyle === "banner" && !inBanner
            ? `:box=1:boxcolor=black@0.55:boxborderw=${Math.round(18 * (W / 1080))}`
            : args.hookStyle === "lime"
              ? `:box=1:boxcolor=0x2F7CFF@0.95:boxborderw=${Math.round(18 * (W / 1080))}`
              : "";
        const color = "white";
        extras.push(
          `drawtext=fontfile=${fontFile}:textfile=${hookPath}:fontsize=${fontSize}:fontcolor=${color}:x=(w-text_w)/2:y=${yPos}:line_spacing=6${box}:shadowcolor=black@0.6:shadowx=2:shadowy=2:enable='between(t,0,${Math.max(0.5, hookSecs - args.progressOffsetSec)})'`,
        );
      }
      if (args.layout === "square" && ls.textBar.trim()) {
        const barPath = join(args.cacheDir, `textbar-${stamp}.txt`);
        writeFileSync(barPath, ls.textBar.trim().slice(0, 60));
        const barY = Math.round(H * clamp(ls.split || 0.5, 0.3, 0.8) + H * 0.012);
        extras.push(
          `drawtext=fontfile=${hasDevanagari(ls.textBar) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${barPath}:fontsize=${Math.round(44 * (W / 1080))}:fontcolor=white:x=(w-text_w)/2:y=${barY}:shadowcolor=black@0.6:shadowx=2:shadowy=2`,
        );
      }
      const watermark = args.watermark.trim();
      if (watermark) {
        const wmPath = join(args.cacheDir, `wm-${stamp}.txt`);
        writeFileSync(wmPath, watermark.slice(0, 40));
        extras.push(
          `drawtext=fontfile=${hasDevanagari(watermark) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${wmPath}:fontsize=${Math.round(34 * (W / 1080))}:fontcolor=white@0.85:x=(w-text_w)/2:y=h-text_h-${Math.round(H * 0.045)}:box=1:boxcolor=black@0.35:boxborderw=10`,
        );
      }
      const baseFilter = extras.length ? `${filter},${extras.join(",")}` : filter;
      // Animated progress bar: a full-width teal strip slides in from
      // the left, so the visible part grows with clip progress
      // (including across part renders via progressOffsetSec).
      // (A single drawbox with a t-based width does NOT animate —
      // drawbox geometry is evaluated once at config, verified
      // 2026-12-30; overlay x is the per-frame expression.)
      // Caption/hook ASS + drawtext extras are already in baseFilter,
      // so everything burns in this single filtergraph pass.
      const videoFilter = args.progressBar
        ? `${baseFilter},split=2[pbBase][pbSrc];[pbSrc]crop=${W}:10:0:${H - 10},drawbox=x=0:y=0:w=${W}:h=10:color=0x2DD4BF:t=fill[pbStrip];[pbBase][pbStrip]overlay=x='-${W}+${W}*min((${args.progressOffsetSec.toFixed(2)}+t)/${Math.max(1, args.progressTotalSec).toFixed(2)},1)':y=${H - 10}[v]`
        : `${baseFilter}[v]`;
      const outPath = join(args.cacheDir, args.outName);
      // Audio mix. The generated dub voice track (when present) is the
      // main track and the original is ducked under it by origGain;
      // original mode is just origGain (volume / mute) on the source.
      // Hard guarantee: Original audio NEVER mixes a dub track,
      // even if a stale caller still passes dubUrl/dubBase64.
      const audioMode =
        args.audioMode === "hindi" || args.audioMode === "english"
          ? args.audioMode
          : "original";
      let dubPath: string | null = null;
      if (audioMode === "original" && (args.dubBase64 || args.dubUrl))
        console.log("[renderClip] audioMode=original: ignoring passed dub track");
      if (audioMode !== "original" && args.dubBase64) {
        dubPath = join(args.cacheDir, `dub-${stamp}.mp3`);
        writeFileSync(dubPath, Buffer.from(args.dubBase64, "base64"));
      } else if (audioMode !== "original" && args.dubUrl) {
        try {
          const dubRes = await fetch(args.dubUrl, {
            signal: AbortSignal.timeout(20000),
          });
          if (!dubRes.ok) throw new Error(`HTTP ${dubRes.status}`);
          dubPath = join(args.cacheDir, `dub-${stamp}.mp3`);
          writeFileSync(dubPath, Buffer.from(await dubRes.arrayBuffer()));
        } catch (e) {
          return fail(
            `The generated voice track could not be loaded for mixing (${e instanceof Error ? e.message : "fetch failed"}). Tap Retry — the voice itself is saved and will be reused.`,
          );
        }
      }
      const origGain = Math.min(1.5, Math.max(0, args.origGain ?? 1));
      const voiceGain =
        audioMode === "original"
          ? 0
          : Math.min(1.5, Math.max(0, args.voiceGain ?? 1));
      // Validate the separate audio track before encoding: a missing
      // stream or a seek offset past the end of the audio file makes
      // ffmpeg emit digital silence (apad then pads it to full
      // length) — a valid-looking but completely mute MP4. Probe is
      // audio-only metadata, ~50ms, run for audio+dub in parallel.
      let audioSeekSec = Math.max(0, audioOffsetSec);
      let dubSeekSec = Math.max(0, args.dubOffsetSec ?? 0);
      const [audioProbe, dubProbe] = await Promise.all([
        audioPath
          ? probeAudio(audioPath).catch(() => null)
          : Promise.resolve(null),
        dubPath ? probeDuration(dubPath).catch(() => 0) : Promise.resolve(0),
      ]);
      if (audioPath && audioProbe && !audioProbe.hasAudio) {
        console.log("[renderClip] separate audio file has no audio stream; treating as missing");
        audioPath = null;
      } else if (
        audioPath &&
        audioProbe &&
        audioProbe.durationSec > 1 &&
        audioSeekSec >= audioProbe.durationSec - 0.1
      ) {
        // Offset past the end (stale/overwritten sidecar): end-align
        // instead of seeking into silence.
        audioSeekSec = Math.max(0, audioProbe.durationSec - args.durationSec);
        console.log(`[renderClip] audio offset clamped to ${audioSeekSec.toFixed(2)}s`);
      }
      if (dubPath && dubProbe > 1 && dubSeekSec >= dubProbe - 0.1)
        dubSeekSec = Math.max(0, dubProbe - args.durationSec);
      const origRef = audioPath ? "[1:a]" : src.hasAudio ? "[0:a]" : null;
      // NEVER silently render mute when sound is expected. The old
      // anullsrc fallback turned "phone uploaded video but its audio
      // track never arrived" into a Ready clip with no voice. Fail
      // with a phone-re-extract error instead (api.ts force-extracts
      // once on this message; actions treats it as retryable).
      const soundExpected = origGain > 0 || (dubPath !== null && voiceGain > 0);
      if (soundExpected && !origRef && !dubPath) {
        return fail(
          phoneVideoOnly || phoneUrl
            ? "The sound track has not arrived from your phone yet (only the video did). Keep the app open — it will fetch the sound and retry automatically."
            : "The source segment has no sound track, so the clip would be mute. Tap Retry to download it again.",
        );
      }
      const dubIdx = 1 + (audioPath ? 1 : 0);
      const audioChains: string[] = [];
      const trim = `apad,atrim=0:${args.durationSec.toFixed(3)}`;
      // Fast path (the common case): single original track, gain 1, no
      // normalize -> no aresample/aformat/volume chain at all; the AAC
      // encoder's -ac 2 -ar 48000 does the one conversion that matters.
      // Resample/format matching is only needed to amix two tracks.
      if (origRef && !dubPath && !args.normalizeAudio) {
        audioChains.push(
          origGain === 1
            ? `${origRef}${trim}[aout]`
            : `${origRef}volume=${origGain.toFixed(3)},${trim}[aout]`,
        );
      } else {
        if (origRef) {
          audioChains.push(
            `${origRef}aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${args.normalizeAudio ? ",dynaudnorm=f=150:g=15:p=0.9" : ""}${origGain === 1 ? "" : `,volume=${origGain.toFixed(3)}`}[orig]`,
          );
        }
        if (dubPath) {
          audioChains.push(
            `[${dubIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${voiceGain === 1 ? "" : `,volume=${voiceGain.toFixed(3)}`}[voice]`,
          );
        }
        if (origRef && dubPath) {
          audioChains.push(
            `[orig][voice]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95,${trim}[aout]`,
          );
        } else if (dubPath) {
          audioChains.push(`[voice]alimiter=limit=0.95,${trim}[aout]`);
        } else if (origRef) {
          audioChains.push(`[orig]${trim}[aout]`);
        }
      }
      const silentIdx = dubIdx + (dubPath ? 1 : 0);
      const ffArgs = [
        "-hide_banner", "-loglevel", "error",
        // Bound decoder threads too: on the Render host many cores are
        // visible but the quota is 0.1 CPU, so auto threads only add
        // contention + frame-buffer memory (512MB box).
        "-threads", "2",
        "-ss", String(Math.max(0, liveOffsetSec ?? args.offsetSec)),
        "-t", String(args.durationSec),
        "-i", segmentPath,
        ...(audioPath
          ? [
              "-ss", String(audioSeekSec),
              "-t", String(args.durationSec),
              "-i", audioPath,
            ]
          : []),
        ...(dubPath
          ? [
              "-ss", String(dubSeekSec),
              "-t", String(args.durationSec),
              "-i", dubPath,
            ]
          : []),
        ...(audioChains.length === 0
          ? [
              "-f", "lavfi",
              "-t", String(args.durationSec),
              "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
            ]
          : []),
        "-filter_complex",
        audioChains.length
          ? `${videoFilter};${audioChains.join(";")}`
          : videoFilter,
        "-map", "[v]",
        "-map", audioChains.length ? "[aout]" : `${silentIdx}:a`,
        // Threads measured 2026-12-30 (45s split+captions, 1 CPU
        // pinned): encoder threads 0/1/2 all ~12.4-12.6s — no gain
        // past 1 on a quota'd CPU. threads 0 = host core count, which
        // on Render free means many threads fighting over a 0.1-CPU
        // quota + frame buffers on a 512MB box, so cap at 2 (lets
        // decode/filter/encode overlap). Filter graph stays
        // single-threaded (split branches are cheap crops/scales,
        // threading them only copies frames).
        "-threads", "2",
        "-filter_threads", "1",
        "-filter_complex_threads", "1",
        "-c:v", "libx264",
        // ultrafast CRF23 at 720x1280 (was veryfast CRF20): on
        // 0.1 CPU the preset is the render time. Measured same 45s
        // split clip, 1 CPU: veryfast parts ~43s total, ultrafast
        // one-pass ~15s, superfast ~25s. CRF23 + the maxrate cap
        // below keeps gaming motion clean enough at phone size;
        // HD (1080x1920, user explicitly chose quality) gets
        // superfast CRF22, still far faster than veryfast CRF20.
        // HD ultrafast CRF21 (was superfast CRF22): measured 30s
        // 1080x1920 split+captions, 1 CPU pinned: superfast 20.7s,
        // ultrafast 13.4s (-35%). On Render free 0.1 CPU that is the
        // difference between ~5m24 render and ~3m30. CRF21+7Mbps cap
        // keeps gaming/facecam sharp at phone size; file grows ~25%.
        "-preset", "ultrafast",
        "-crf", args.quality === "hd" ? "21" : args.quality === "data" ? "24" : "23",
        "-maxrate", args.quality === "hd" ? "7000k" : args.quality === "data" ? "1800k" : "3200k",
        "-bufsize", args.quality === "hd" ? "14000k" : args.quality === "data" ? "3600k" : "6400k",
        "-x264-params", "scenecut=0:keyint=150:min-keyint=150:ref=1:subme=0:trellis=0:weightp=0:aq-mode=0",
        "-r", "30",
        "-c:a", "aac",
        "-b:a", "128k",
        "-ac", "2",
        "-ar", "48000",
        "-movflags", "+faststart",
        "-y", outPath,
      ];
      const res = await run("ffmpeg", ffArgs, { timeoutMs: 600000 });
      if (res.code !== 0 || !existsSync(outPath)) {
        return fail(
          `Render failed: ${res.stderr.trim().split("\n").slice(-3).join(" | ").slice(0, 400) ?? "ffmpeg error"}`,
        );
      }
      const bytes = args.returnBase64 ? readFileSync(outPath) : Buffer.alloc(0);
      let posterBase64: string | null = null;
      if (args.wholeClip) {
        const posterPath = join(args.cacheDir, `poster-${stamp}.jpg`);
        const poster = await run(
          "ffmpeg",
          [
            "-hide_banner", "-loglevel", "error",
            "-ss", "1", "-i", outPath,
            "-frames:v", "1", "-q:v", "4",
            "-y", posterPath,
          ],
          { timeoutMs: 60000 },
        );
        if (poster.code === 0 && existsSync(posterPath)) {
          posterBase64 = readFileSync(posterPath).toString("base64");
        }
      }
      // Audio proof before Ready: sampled volumedetect (6s window,
      // more only if silent — see audioMeanDb), cheap insurance
      // against ever shipping another mute clip. Null here means
      // every sampled window was digital silence (<= -85dB): an
      // empty/mis-seeked track, not a quiet scene. If sound was expected, fail
      // retryable instead of marking Ready-mute.
      const meanDb = await audioMeanDb(outPath, args.durationSec).catch(() => null);
      console.log(
        `[renderClip] done ${Date.now() - started}ms cues=${args.captionsOn ? renderCues.length : 0} captionLang=${captionLang} audioMode=${audioMode} audioMeanDb=${meanDb ?? "-inf"} origGain=${origGain} dub=${!!dubPath}`,
      );
      if (soundExpected && meanDb === null) {
        return fail(
          "The rendered clip came out silent, so it was not saved. Keep the app open — the sound will be fetched again and the clip retried automatically.",
        );
      }
      return {
        ok: true,
        error: null,
        base64: args.returnBase64 ? bytes.toString("base64") : null,
        posterBase64,
        sizeBytes: statSync(outPath).size,
        width: W,
        height: H,
        durationSec: args.durationSec,
        renderMs: Date.now() - started,
        path: outPath,
        hasAudio: meanDb !== null || !soundExpected,
        audioMeanDb: meanDb,
        cuesUsed: args.captionsOn ? renderCues : [],
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Render failed.");
    }
  },

  // AI voiceover dub: speak each script line with a real TTS voice,
  // fit it to its original timing window (atempo within sane limits,
  // spilling into the silence gap before the next line when needed),
  // and assemble one voice-only track exactly clip-length. The render
  // mixes this over the ducked original.
  async dubVoice(args) {
    const started = Date.now();
    const fail = (error: string) => ({
      ok: false,
      error,
      base64: null,
      sizeBytes: 0,
      durationSec: 0,
      genMs: Date.now() - started,
      lineCount: 0,
      audioMeanDb: null,
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const lines = args.lines
        .map((l) => ({
          start: Math.max(0, l.start),
          end: Math.max(l.start + 0.4, l.end),
          // Exact dub language at synthesis: an English voice is
          // never fed Devanagari (actions translates; this is the
          // leakage guard), a Hindi voice keeps its Devanagari.
          text: (args.lang === "en" ? guardDevaToRoman(l.text) : l.text)
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 320),
        }))
        .filter((l) => l.text.length > 0)
        .sort((a, b) => a.start - b.start)
        .slice(0, 40);
      if (lines.length === 0)
        return fail("No spoken lines were found in this clip, so no voice could be made.");
      const speedPct = Math.round(
        Math.min(1.2, Math.max(0.8, args.speed || 1)) * 100,
      );
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const linePaths: (string | null)[] = lines.map(() => null);
      let firstError: string | null = null;
      // Speak lines in parallel, capped at 4: synthesis is network
      // bound (gTTS fetch / edge websocket / phone file), and 2-wide
      // left a 12-line dub queueing behind itself. Identical lines
      // synthesize once and share the audio. Per line: phone TTS
      // (batch index below), then gTTS/edge (see synthDubLine).
      const phoneIndex = phoneTtsIndex(args.cacheDir, args.deviceId);
      const uniqueTexts = [...new Set(lines.map((l) => l.text))];
      const pathByText = new Map<string, string>();
      let next = 0;
      const worker = async () => {
        while (next < uniqueTexts.length && !firstError) {
          const i = next++;
          const text = uniqueTexts[i]!;
          const out = join(args.cacheDir, `dubline-${stamp}-${i}.mp3`);
          const res = await synthDubLine({
            cacheDir: args.cacheDir,
            deviceId: args.deviceId,
            lang: args.lang,
            gender: args.gender,
            speedPct,
            text,
            out,
            phonePath:
              phoneIndex.get(dubLineHash(args.lang, args.gender, text)) ??
              null,
          });
          if ("error" in res) {
            firstError =
              `The ${args.lang === "hi" ? "Hindi" : "English"} voice could not be generated for a line. ` +
              res.error;
            return;
          }
          pathByText.set(text, res.path);
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(4, uniqueTexts.length) }, worker),
      );
      if (firstError) return fail(firstError);
      lines.forEach((line, i) => {
        linePaths[i] = pathByText.get(line.text)!;
      });
      const durationByPath = new Map<string, Promise<number>>();
      const durations = await Promise.all(
        linePaths.map((p) => {
          let d = durationByPath.get(p!);
          if (!d) {
            d = probeDuration(p!);
            durationByPath.set(p!, d);
          }
          return d;
        }),
      );
      const chains: string[] = [];
      lines.forEach((line, i) => {
        const window = Math.max(0.6, line.end - line.start);
        const nextStart = lines[i + 1]?.start ?? args.durationSec;
        const gap = Math.max(window, nextStart - line.start);
        const target = Math.min(gap, Math.max(window, window * 1.3));
        const tempo = Math.min(
          1.7,
          Math.max(0.85, (durations[i] || window) / target),
        );
        const delayMs = Math.round(line.start * 1000);
        chains.push(
          `[${i}:a]aresample=48000,atempo=${tempo.toFixed(3)},adelay=${delayMs}|${delayMs}[l${i}]`,
        );
      });
      const mixInputs = lines.map((_, i) => `[l${i}]`).join("");
      chains.push(
        `${mixInputs}amix=inputs=${lines.length}:duration=longest:dropout_transition=0:normalize=0,` +
          `dynaudnorm=f=150:g=15:p=0.9,alimiter=limit=0.95,` +
          `apad,atrim=0:${args.durationSec.toFixed(3)}[aout]`,
      );
      const outPath = join(args.cacheDir, `dubtrack-${stamp}.mp3`);
      const ffArgs = [
        "-hide_banner", "-loglevel", "error",
        ...linePaths.flatMap((p) => ["-i", p!]),
        "-filter_complex", chains.join(";"),
        "-map", "[aout]",
        "-c:a", "libmp3lame",
        "-b:a", "96k",
        "-ac", "2",
        "-y", outPath,
      ];
      const res = await run("ffmpeg", ffArgs, { timeoutMs: 120000 });
      if (res.code !== 0 || !existsSync(outPath)) {
        return fail(
          `The voice track could not be assembled: ${res.stderr.trim().split("\n").slice(-2).join(" | ").slice(0, 300)}`,
        );
      }
      const bytes = readFileSync(outPath);
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        sizeBytes: bytes.length,
        durationSec: args.durationSec,
        genMs: Date.now() - started,
        lineCount: lines.length,
        // No volumedetect pass: nothing reads this field, and it was
        // a full extra ffmpeg decode of the assembled track per dub.
        audioMeanDb: null,
      };
    } catch (e) {
      return fail(
        e instanceof Error ? e.message : "Voice generation failed.",
      );
    }
  },

  async downloadChunk(args) {
    const fail = (error: string) => ({
      ok: false, error, path: null, sizeBytes: 0, durationSec: 0, fromCache: false, base64: null,
    });
    try {
      const res = await downloadChunkToFile(
        args.urls, args.startSec, args.endSec, args.cacheDir, args.fileName,
      );
      if (!res.ok || !res.path) return fail(res.error ?? "Segment download failed.");
      return {
        ok: true, error: null, path: res.path,
        sizeBytes: statSync(res.path).size,
        durationSec: res.durationSec, fromCache: false,
        base64: readFileSync(res.path).toString("base64"),
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Segment download failed.");
    }
  },

  async concatParts(args) {
    const fail = (error: string) => ({
      ok: false, error, base64: null, posterBase64: null,
      sizeBytes: 0, width: 0, height: 0, durationSec: 0,
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const outPath = join(args.cacheDir, args.outName);
      // Chunked join: the action passes a deterministic outName per clip,
      // so chunks after the first reuse the already-joined file instead
      // of re-downloading every part and re-concatenating the whole clip
      // for each 1.2MB slice (that was the stuck-at-94% join).
      if (
        args.final &&
        (args.offset ?? 0) > 0 &&
        existsSync(outPath) &&
        statSync(outPath).size > (args.offset ?? 0)
      ) {
        const bytes = readFileSync(outPath);
        const slice =
          args.length != null
            ? bytes.subarray(args.offset ?? 0, (args.offset ?? 0) + args.length)
            : bytes;
        return {
          ok: true, error: null,
          base64: slice.toString("base64"),
          posterBase64: null,
          sizeBytes: bytes.length,
          width: 0, height: 0, durationSec: 0,
        };
      }
      const partPaths = [...args.paths];
      args.partsBase64.forEach((b64, i) => {
        const path = join(args.cacheDir, `concat-part-${Date.now()}-${i}.mp4`);
        writeFileSync(path, Buffer.from(b64, "base64"));
        partPaths[i] = path;
      });
      if (args.partUrls && args.partUrls.length > 0) {
        const fetched = await Promise.all(
          args.partUrls.map(async (url, i) => {
            const path = join(
              args.cacheDir,
              `concat-url-${args.outName.replace(/[^a-zA-Z0-9.-]/g, "_")}-${i}.mp4`,
            );
            if (existsSync(path) && statSync(path).size > 1024) return path;
            const r = await fetch(url);
            if (!r.ok) throw new Error(`Part download failed (${r.status}).`);
            writeFileSync(path, Buffer.from(await r.arrayBuffer()));
            return path;
          }),
        );
        partPaths.length = 0;
        partPaths.push(...fetched);
      }
      for (const path of partPaths) {
        if (!existsSync(path))
          return fail("A rendered part is missing from the cache. Tap Retry to render again.");
      }
      if (partPaths.length === 1) {
        const bytes = readFileSync(partPaths[0]!);
        writeFileSync(outPath, bytes);
      } else {
        const listPath = join(args.cacheDir, `concat-${Date.now()}.txt`);
        writeFileSync(
          listPath,
          partPaths.map((path) => `file '${path.replace(/'/g, "'\\''")}'`).join("\n"),
        );
        const res = await run(
          "ffmpeg",
          [
            "-hide_banner", "-loglevel", "error",
            "-f", "concat", "-safe", "0",
            "-i", listPath,
            "-c", "copy",
            ...(args.final ? ["-movflags", "+faststart"] : []),
            "-y", outPath,
          ],
          { timeoutMs: 90000 },
        );
        if (res.code !== 0 || !existsSync(outPath))
          return fail(
            `Joining clip parts failed: ${res.stderr.trim().split("\n").pop()?.slice(0, 200) ?? "ffmpeg error"}`,
          );
      }
      const probed = args.final ? await probe(outPath) : null;
      const bytes = readFileSync(outPath);
      let posterBase64: string | null = null;
      if (args.final) {
      const posterPath = join(args.cacheDir, `poster-${Date.now()}.jpg`);
      const poster = await run(
        "ffmpeg",
        [
          "-hide_banner", "-loglevel", "error",
          "-ss", "1", "-i", outPath,
          "-frames:v", "1", "-q:v", "4",
          "-y", posterPath,
        ],
        { timeoutMs: 60000 },
      );
      if (poster.code === 0 && existsSync(posterPath))
        posterBase64 = readFileSync(posterPath).toString("base64");
      }
      const slice =
        args.length != null
          ? bytes.subarray(args.offset ?? 0, (args.offset ?? 0) + args.length)
          : bytes;
      return {
        ok: true, error: null,
        base64: slice.toString("base64"),
        posterBase64,
        sizeBytes: bytes.length,
        width: probed?.width ?? 0,
        height: probed?.height ?? 0,
        durationSec: probed?.durationSec ?? 0,
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Joining clip parts failed.");
    }
  },

  async makeCover(args) {
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      let segmentPath = args.segmentPath;
      if (args.urls.length > 0) {
        const dl = await downloadChunkToFile(
          args.urls, args.chunkStartSec, args.chunkStartSec + 4,
          args.cacheDir, `cover-chunk-${Date.now()}.mp4`,
        );
        if (!dl.ok || !dl.path)
          return { ok: false, error: dl.error ?? "Segment download failed.", base64: null };
        segmentPath = dl.path;
      } else if (args.sourceBase64) {
        segmentPath = join(args.cacheDir, `cover-src-${Date.now()}.mp4`);
        writeFileSync(segmentPath, Buffer.from(args.sourceBase64, "base64"));
      }
      if (!existsSync(segmentPath))
        return { ok: false, error: "Source segment is missing. Re-render the clip first.", base64: null };
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const outPath = join(args.cacheDir, `cover-${stamp}.jpg`);
      const hook = args.hook.trim();
      let filter = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920";
      if (hook) {
        const hookPath = join(args.cacheDir, `cover-hook-${stamp}.txt`);
        writeFileSync(hookPath, wrapText(hook, 18));
        filter += `,drawtext=fontfile=${hasDevanagari(hook) ? FONT_DEVANAGARI : FONT_BOLD}:textfile=${hookPath}:fontsize=84:fontcolor=white:x=(w-text_w)/2:y=h*0.12:line_spacing=10:box=1:boxcolor=black@0.55:boxborderw=28`;
      }
      const res = await run(
        "ffmpeg",
        [
          "-hide_banner", "-loglevel", "error",
          "-ss", String(Math.max(0, args.atSec)),
          "-i", segmentPath,
          "-frames:v", "1",
          "-vf", filter,
          "-q:v", "3",
          "-y", outPath,
        ],
        { timeoutMs: 90000 },
      );
      if (res.code !== 0 || !existsSync(outPath)) {
        return { ok: false, error: "Cover could not be created.", base64: null };
      }
      return { ok: true, error: null, base64: readFileSync(outPath).toString("base64") };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Cover could not be created.",
        base64: null,
      };
    }
  },

  async probeSource(args) {
    const empty = {
      ok: false,
      error: null as string | null,
      title: null as string | null,
      uploader: null as string | null,
      durationSec: null as number | null,
      isLive: false,
      viewers: null as number | null,
      startedAtSec: null as number | null,
      thumbnailUrl: null as string | null,
      frameBase64: null as string | null,
      frameAtSec: null as number | null,
      streamUrls: [] as string[],
      previewUrls: [] as string[],
      dataUrls: [] as string[],
      heatmap: [] as { start: number; end: number; value: number }[],
      chapters: [] as { start: number; title: string }[],
      cues: [] as Cue[],
      liveEdgeSq: null as number | null,
      liveSegDur: null as number | null,
    };
    const started = Date.now();
    try {
      const vid = youtubeVideoId(args.url);
      if (vid) {
        // Fast probe (<=~8s): watch-page metadata + thumbnail +
        // storyboard frame in parallel with a capped stream resolve.
        // Never waits on sequential yt-dlp client retries.
        const phoneFast =
          hasPhoneSegmentAny(args.cacheDir, vid, args.deviceId) &&
          readPhoneCaptions(args.cacheDir, vid, args.deviceId).cues.length > 0;
        const ytdlp = phoneFast
          ? null
          : await ensureYtDlp(args.cacheDir).catch(() => null);
        const [fast, streamUrls, dataUrls, previewUrls] = await Promise.all([
          fastWatchInfo(args.url, 6000),
          ytdlp
            ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "fast", false)
            : Promise.resolve([] as string[]),
          ytdlp
            ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false)
            : Promise.resolve([] as string[]),
          ytdlp
            ? resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false)
            : Promise.resolve([] as string[]),
        ]);
        if (!fast || (!fast.title && !fast.durationSec)) {
          return {
            ...empty,
            error:
              "This link could not be read. Check the link is public and paste it again.",
            thumbnailUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          };
        }
        const frameAtSec = fast.durationSec
          ? Math.round(Math.min(Math.max(5, fast.durationSec * 0.25), Math.max(5, fast.durationSec - 5)))
          : 5;
        const phoneCues = readPhoneCaptions(args.cacheDir, vid, args.deviceId);
        const [frameBytes, cueResult] = await Promise.all([
          storyboardFrame(args.url, frameAtSec, args.cacheDir, 854, 3),
          phoneCues.cues.length > 0
            ? Promise.resolve(phoneCues)
            : withTimeout(
                cuesFromWatchInfo(fast, args.captionLang ?? "auto"),
                2500,
                { cues: [] as Cue[], lang: null },
              ),
        ]);
        let liveEdgeSq: number | null = null;
        let liveSegDur: number | null = null;
        if (fast.isLive && streamUrls[0]) {
          const manifest = await fetchLiveManifest(streamUrls[0]);
          if (manifest) {
            liveEdgeSq = manifest.edgeSq;
            liveSegDur = manifest.segDur;
          }
        }
        console.log(
          `[probeSource] fast ${Date.now() - started}ms urls=${streamUrls.length} frame=${!!frameBytes}`,
        );
        return {
          ok: true,
          error: null,
          title: fast.title,
          uploader: fast.uploader,
          durationSec: fast.durationSec,
          isLive: fast.isLive,
          viewers: fast.viewers,
          startedAtSec: null,
          thumbnailUrl: fast.thumbnailUrl,
          frameBase64: frameBytes ? frameBytes.toString("base64") : null,
          frameAtSec: frameBytes ? frameAtSec : null,
          streamUrls: streamUrls.length ? streamUrls : dataUrls,
          previewUrls,
          dataUrls: dataUrls.length ? dataUrls : streamUrls,
          heatmap: fast.heatmap,
          chapters: [],
          cues: cueResult.cues,
          liveEdgeSq,
          liveSegDur,
        };
      }
      // Non-YouTube: capped slim info + resolves in parallel.
      const ytdlp = await ensureYtDlp(args.cacheDir);
      const { info, error, streamUrls, dataUrls, previewUrls } =
        await nonYtInfo(ytdlp, args.cacheDir, args.url, "fast");
      if (!info) return { ...empty, error };
      const isLive = info.is_live === true || info.live_status === "is_live";
      const liveMeta = isLive ? await enrichLiveMeta(args.url) : null;
      const startedAtSec =
        liveMeta?.startedAtSec ??
        (typeof info.timestamp === "number" ? info.timestamp : null);
      return {
        ...empty,
        ok: true,
        error: null,
        title:
          liveMeta?.title ??
          (typeof info.title === "string" ? info.title : null),
        uploader:
          typeof info.uploader === "string"
            ? info.uploader
            : typeof info.channel === "string"
              ? info.channel
              : null,
        durationSec:
          typeof info.duration === "number"
            ? info.duration
            : isLive && startedAtSec
              ? Math.max(0, Math.floor(Date.now() / 1000) - startedAtSec)
              : null,
        isLive,
        viewers:
          liveMeta?.viewers ??
          (typeof info.concurrent_view_count === "number"
            ? info.concurrent_view_count
            : null),
        startedAtSec,
        thumbnailUrl:
          liveMeta?.thumbnailUrl ??
          (typeof info.thumbnail === "string" ? info.thumbnail : null),
        streamUrls,
        previewUrls,
        dataUrls: dataUrls.length ? dataUrls : streamUrls,
      };
    } catch (e) {
      return { ...empty, error: e instanceof Error ? e.message : "Could not read this link." };
    }
  },
  async previewSegment(args) {
    const fail = (error: string) => ({
      ok: false, error, base64: null, durationSec: 0, sizeBytes: 0, debug: "",
    });
    const started = Date.now();
    try {
      const dur = Math.min(15, Math.max(2, args.endSec - args.startSec));
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const buildFrom = async (dl: {
        path: string;
        audioPath: string | null;
        offsetSec: number;
        audioOffsetSec: number;
      }): Promise<Buffer | null> => {
        const outPath = join(args.cacheDir, `preview-${stamp}.mp4`);
        // Stream-copy cannot trim to the exact moment; only use it when
        // the segment already starts at the picked second.
        const copy = dl.offsetSec > 0.4 ? { code: 1 } : await run("ffmpeg", [
          "-hide_banner", "-loglevel", "error",
          "-i", dl.path,
          ...(dl.audioPath ? ["-i", dl.audioPath] : []),
          "-map", "0:v:0",
          "-map", dl.audioPath ? "1:a:0" : "0:a?",
          "-c", "copy",
          "-t", String(dur + dl.offsetSec + 1),
          "-movflags", "+faststart",
          "-y", outPath,
        ], { timeoutMs: 12000 });
        if (copy.code === 0 && existsSync(outPath)) {
          const bytes = readFileSync(outPath);
          if (bytes.length >= 10000) return bytes;
        }
        const ff = await run("ffmpeg", [
          "-hide_banner", "-loglevel", "error",
          "-ss", String(Math.max(0, dl.offsetSec)),
          "-t", String(dur),
          "-i", dl.path,
          ...(dl.audioPath
            ? ["-ss", String(Math.max(0, dl.audioOffsetSec)), "-t", String(dur), "-i", dl.audioPath]
            : []),
          "-map", "0:v:0",
          "-map", dl.audioPath ? "1:a:0" : "0:a?",
          "-vf", "scale='min(360,iw)':-2:flags=fast_bilinear,fps=24",
          "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency",
          "-crf", "30", "-maxrate", "500k", "-bufsize", "1000k",
          "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-b:a", "64k", "-ac", "2",
          "-movflags", "+faststart",
          "-y", outPath,
        ], { timeoutMs: 15000 });
        if (ff.code !== 0 || !existsSync(outPath)) return null;
        const bytes = readFileSync(outPath);
        return bytes.length >= 10000 ? bytes : null;
      };
      const build = async (urls: string[]): Promise<Buffer | null> => {
        const dl = await downloadChunkToFile(
          urls, args.startSec, args.startSec + dur, args.cacheDir,
          `preview-chunk-${stamp}.mp4`,
        );
        if (!dl.ok || !dl.path) {
          console.log(`[previewSegment] download fail: ${dl.error ?? ""} [${dl.debug ?? ""}]`);
          return null;
        }
        return buildFrom({
          path: dl.path,
          audioPath: dl.audioPath,
          offsetSec: dl.offsetSec,
          audioOffsetSec: dl.audioOffsetSec,
        });
      };
      // Hard budget ~25s total: preview must play or fail honestly,
      // never spin. Phone-uploaded segment first (server IP is
      // bot-blocked), then cached URLs, one fresh resolve retry.
      let urls = args.streamUrls.filter((u) => u && !u.startsWith("phone://"));
      let bytes: Buffer | null = null;
      const phone = findPhoneSegment(
        args.cacheDir, youtubeVideoId(args.url), args.startSec, args.startSec + dur,
        args.deviceId,
      );
      if (phone)
        bytes = await withTimeout(
          buildFrom({
            path: phone.videoPath,
            audioPath: phone.audioPath,
            offsetSec: phone.offsetSec,
            audioOffsetSec: phone.audioOffsetSec,
          }),
          15000, null,
        );
      if (!bytes && urls.length > 0)
        bytes = await withTimeout(build(urls), 12000, null);
      if (!bytes && Date.now() - started < 8000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false);
          if (urls.length > 0)
            bytes = await withTimeout(build(urls), 12000, null);
        }
      }
      console.log(`[previewSegment] ${bytes ? "ok" : "fail"} ${Date.now() - started}ms urls=${urls.length}`);
      if (!bytes)
        return fail(
          "Preview could not load yet. Tap Retry preview — your phone will fetch it.",
        );
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        durationSec: dur,
        sizeBytes: bytes.length,
        debug: `preview:${Date.now() - started}ms`,
      };
    } catch (e) {
      return fail(e instanceof Error ? e.message : "Preview could not be loaded. Tap Retry.");
    }
  },
  async filmstrip(args) {
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const count = 6;
      const vid = youtubeVideoId(args.url);
      if (vid) {
        // Storyboard frames first: real frames at the timeline
        // timestamps, ~1s, no stream extraction needed.
        const frames = (
          await Promise.all(
            Array.from({ length: count }, async (_, i) => {
              const atSec = Math.round(
                args.startSec + (args.windowSec * i) / (count - 1),
              );
              const bytes = await storyboardFrame(
                args.url, atSec, args.cacheDir, 384, 2,
              );
              return bytes ? { atSec, base64: bytes.toString("base64") } : null;
            }),
          )
        ).filter((f): f is { atSec: number; base64: string } => f !== null);
        if (frames.length >= 4) {
          console.log(`[filmstrip] storyboard ${Date.now() - started}ms n=${frames.length}`);
          return { ok: true, error: null, frames };
        }
      }
      // Fallback: stream segment frames, hard-capped.
      let urls = (args.streamUrls ?? []).filter(Boolean);
      const collect = async (u: string[]) => {
        const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
        const hls = isHlsUrl(u[0]!);
        const index = hls ? null : await getTrackIndex(u[0]!, args.cacheDir);
        const jobs = Array.from({ length: count }, async (_, i) => {
          const atSec = Math.round(args.startSec + (args.windowSec * i) / (count - 1));
          // Twitch/Kick HLS: segment-range download per frame.
          const ranged = hls
            ? await downloadHlsRange(
                u[0]!, atSec, atSec + 1, args.cacheDir,
                `strip-seg-${stamp}-${i}.mp4`,
              ).catch(() => null)
            : await downloadRangedTrack(
                u[0]!, atSec, atSec + 1, args.cacheDir,
                `strip-seg-${stamp}-${i}.mp4`, index,
              ).catch(() => null);
          if (!ranged) return null;
          const framePath = join(args.cacheDir, `strip-${stamp}-${i}.jpg`);
          const fr = await run("ffmpeg", [
            "-hide_banner", "-loglevel", "error",
            "-ss", String(ranged.offsetSec),
            "-i", ranged.path,
            "-frames:v", "1", "-vf", "scale=384:-2", "-q:v", "4",
            "-y", framePath,
          ], { timeoutMs: 8000 });
          return fr.code === 0 && existsSync(framePath)
            ? { atSec, base64: readFileSync(framePath).toString("base64") }
            : null;
        });
        return (await Promise.all(jobs)).filter(
          (f): f is { atSec: number; base64: string } => f !== null,
        );
      };
      let frames: { atSec: number; base64: string }[] = [];
      if (urls.length > 0) frames = await withTimeout(collect(urls), 15000, []);
      if (frames.length < 4 && Date.now() - started < 12000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "preview", false);
          if (urls.length > 0) {
            const retry = await withTimeout(collect(urls), 15000, []);
            if (retry.length > frames.length) frames = retry;
          }
        }
      }
      if (frames.length === 0)
        return {
          ok: false,
          error: "Timeline frames could not be loaded. You can still type the moment time manually.",
          frames: [],
        };
      return { ok: true, error: null, frames };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Timeline frames could not be loaded.",
        frames: [],
      };
    }
  },
  async layoutFrame(args) {
    const started = Date.now();
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const grab = async (urls: string[]): Promise<Buffer | null> => {
        const ranged = await downloadRangedTrack(
          urls[0]!, args.atSec, args.atSec + 0.1, args.cacheDir,
          `layout-chunk-${stamp}.mp4`,
        ).catch(() => null);
        const dl = ranged
          ? { ok: true, path: ranged.path, offsetSec: ranged.offsetSec }
          : await downloadChunkToFile(
              urls, args.atSec, args.atSec + 2, args.cacheDir,
              `layout-chunk-${stamp}.mp4`,
            );
        if (!dl.ok || !dl.path) return null;
        const framePath = join(args.cacheDir, `layout-frame-${stamp}.jpg`);
        const fr = await run("ffmpeg", [
          "-hide_banner", "-loglevel", "error",
          "-ss", String(Math.max(0, dl.offsetSec + 0.4)),
          "-i", dl.path,
          "-frames:v", "1",
          "-vf", "scale='min(1280,iw)':-2:flags=fast_bilinear",
          "-q:v", "3",
          "-y", framePath,
        ], { timeoutMs: 10000 });
        if (fr.code !== 0 || !existsSync(framePath)) return null;
        return readFileSync(framePath);
      };
      // Stream frame raced at 12s; storyboard/thumbnail fallback
      // guarantees a frame so boxes can always be placed.
      let urls = args.streamUrls.filter((u) => u && !u.startsWith("phone://"));
      let bytes: Buffer | null = null;
      let debug = "stream";
      // Phone-uploaded segment: sharp real frame, no server download.
      const phone = findPhoneSegment(
        args.cacheDir, youtubeVideoId(args.url), args.atSec, args.atSec + 1,
        args.deviceId,
      );
      if (phone) {
        const framePath = join(args.cacheDir, `layout-frame-${stamp}.jpg`);
        const fr = await run("ffmpeg", [
          "-hide_banner", "-loglevel", "error",
          "-ss", String(Math.max(0, phone.offsetSec + 0.4)),
          "-i", phone.videoPath,
          "-frames:v", "1",
          "-vf", "scale='min(1280,iw)':-2:flags=fast_bilinear",
          "-q:v", "3",
          "-y", framePath,
        ], { timeoutMs: 10000 });
        if (fr.code === 0 && existsSync(framePath)) {
          const b = readFileSync(framePath);
          if (b.length > 2000) {
            bytes = b;
            debug = "phone-segment";
          }
        }
      }
      // Storyboard joins the race after 4s so a slow stream grab
      // never leaves the layout screen spinning. With no cached
      // stream URLs it is the primary path (no resolve wait).
      const storyboardDelayed = (async () => {
        if (urls.length > 0)
          await new Promise((r) => setTimeout(r, 4000));
        const sb = await storyboardFrame(args.url, args.atSec, args.cacheDir, 854, 3);
        if (sb && sb.length > 2000) debug = "storyboard-race";
        return sb;
      })();
      if (!bytes)
        bytes =
          urls.length > 0
            ? await Promise.race([
                withTimeout(grab(urls), 12000, null),
                storyboardDelayed,
              ])
            : await storyboardDelayed;
      if ((!bytes || bytes.length < 5000) && Date.now() - started < 6000) {
        const ytdlp = await ensureYtDlp(args.cacheDir).catch(() => null);
        if (ytdlp) {
          urls = await resolveStreamUrls(ytdlp, args.cacheDir, args.url, "data", false);
          if (urls.length > 0)
            bytes = await withTimeout(grab(urls), 12000, null);
        }
      }
      if (!bytes || bytes.length < 5000) {
        const sb = await storyboardFrame(args.url, args.atSec, args.cacheDir, 854, 3);
        if (sb && sb.length > 2000) {
          bytes = sb;
          debug = "storyboard-fallback";
        }
      }
      if (!bytes || bytes.length < 2000) {
        return {
          ok: false,
          error: "A frame could not be pulled at this moment. Tap Retry.",
          base64: null,
          atSec: Math.round(args.atSec),
          width: 0,
          height: 0,
          debug: "",
        };
      }
      console.log(`[layoutFrame] ${debug} ${Date.now() - started}ms`);
      return {
        ok: true,
        error: null,
        base64: bytes.toString("base64"),
        atSec: Math.round(args.atSec),
        width: 854,
        height: 480,
        debug: `${debug}:${Date.now() - started}ms`,
      };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "A sharp frame could not be pulled. Tap Retry.",
        base64: null,
        atSec: Math.round(args.atSec),
        width: 0,
        height: 0,
        debug: "",
      };
    }
  },
  async liveCatalog(args) {
    // Real live streams from search-results HTML (LIVE badges),
    // cached in memory + disk. Fresh cache returns instantly;
    // stale cache is returned while a background refresh runs;
    // seed (real streams captured at build/test time, <12h old)
    // is the last resort so Trending is never empty-handed.
    const queries: { q: string; category: string; kind: string; language: string | null; must: RegExp }[] = [
      { q: "bgmi live", category: "BGMI", kind: "Games", language: "Hindi", must: /bgmi|battlegrounds/i },
      { q: "free fire live", category: "Free Fire", kind: "Games", language: "Hindi", must: /free ?fire/i },
      { q: "gta 5 live gameplay hindi", category: "GTA", kind: "Games", language: "Hindi", must: /gta|grand theft/i },
      { q: "valorant live", category: "Valorant", kind: "Games", language: "English", must: /valorant|valo/i },
      { q: "minecraft live", category: "Minecraft", kind: "Games", language: "English", must: /minecraft/i },
      { q: "hindi podcast live", category: "Podcast", kind: "Podcast", language: "Hindi", must: /podcast|talk show|interview|baithak|adda/i },
      { q: "just chatting live hindi", category: "Just Chatting", kind: "Just Chatting", language: "Hindi", must: /chatting|talk|chat|adda|q&a|ama/i },
      { q: "hindi news live tv", category: "News", kind: "News", language: "Hindi", must: /news|samachar|khabar|live tv/i },
      { q: "lofi radio live music", category: "Music", kind: "Music", language: "English", must: /lofi|radio|beats|music|chill/i },
      { q: "cricket live hindi commentary", category: "Cricket", kind: "Sports", language: "Hindi", must: /cricket|t20|ipl|match/i },
    ];
    const cachePath = join(args.cacheDir, "live-catalog-cache.json");
    const readDiskCache = (): { at: number; streams: LiveStreamRow[] } | null => {
      try {
        if (!existsSync(cachePath)) return null;
        const data = JSON.parse(readFileSync(cachePath, "utf8")) as {
          at: number;
          streams: LiveStreamRow[];
        };
        return data.streams?.length ? data : null;
      } catch {
        return null;
      }
    };
    const fetchFresh = async (): Promise<LiveStreamRow[]> => {
      const [results, twitchRows, kickRows] = await Promise.all([
        Promise.all(queries.map((q) => searchLiveStreams(q))),
        fetchTwitchLiveCatalog().catch(() => [] as LiveStreamRow[]),
        fetchKickLiveCatalog().catch(() => [] as LiveStreamRow[]),
      ]);
      const seen = new Set<string>();
      const streams = [...results.flat(), ...twitchRows, ...kickRows]
        .filter((s) => {
          if (seen.has(s.url)) return false;
          seen.add(s.url);
          return true;
        })
        .sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0))
        .slice(0, 48);
      if (streams.length > 0) {
        liveCatalogMemCache = { at: Date.now(), streams };
        try {
          mkdirSync(args.cacheDir, { recursive: true });
          writeFileSync(cachePath, JSON.stringify(liveCatalogMemCache));
        } catch {
          // cache is best-effort
        }
      }
      return streams;
    };
    try {
      const mem = liveCatalogMemCache;
      if (mem && Date.now() - mem.at < 5 * 60 * 1000)
        return { ok: true, error: null, streams: mem.streams };
      const disk = readDiskCache();
      if (disk && Date.now() - disk.at < 5 * 60 * 1000) {
        liveCatalogMemCache = disk;
        return { ok: true, error: null, streams: disk.streams };
      }
      if (disk && Date.now() - disk.at < 60 * 60 * 1000) {
        // Serve stale instantly, refresh in background.
        liveCatalogMemCache = disk;
        void fetchFresh().catch(() => undefined);
        return { ok: true, error: null, streams: disk.streams };
      }
      const started = Date.now();
      const streams = await withTimeout(fetchFresh(), 20000, [] as LiveStreamRow[]);
      console.log(
        `[liveCatalog] yt+twitch+kick ${Date.now() - started}ms n=${streams.length} tw=${streams.filter((x) => x.platform === "twitch").length} kick=${streams.filter((x) => x.platform === "kick").length}`,
      );
      if (streams.length > 0) return { ok: true, error: null, streams };
      if (disk) return { ok: true, error: null, streams: disk.streams };
      const seedAgeH = (Date.now() - TRENDING_SEED_AT) / 3600000;
      if (TRENDING_SEED.length > 0 && seedAgeH < 12)
        return { ok: true, error: null, streams: TRENDING_SEED };
      return {
        ok: false,
        error: "Live streams could not be fetched just now. Tap refresh in a minute.",
        streams: [],
      };
    } catch (e) {
      const disk = readDiskCache();
      if (disk) return { ok: true, error: null, streams: disk.streams };
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Live streams could not be fetched.",
        streams: [],
      };
    }
  },
  async energyMoments(args) {
    const fail = (error: string, debug = "") => ({
      ok: false, error, picks: [] as EnergyPick[],
      capturePath: null as string | null, captureDurSec: 0,
      scannedSec: 0, debug,
    });
    try {
      mkdirSync(args.cacheDir, { recursive: true });
      const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      const clipLen = Math.max(10, args.clipLengthSec);
      const count = Math.max(1, Math.min(5, args.count));

      // ---- live: capture a recent window, pick inside it ----
      if (args.isLive) {
        const url = args.urls.find((u) => !u.startsWith("phone://"));
        if (!url) return fail("Live feed URL is missing. Tap Retry.");
        const captureDur = Math.round(
          Math.min(150, Math.max(60, clipLen * 2 + 30)),
        );
        const dl = await downloadLiveChunk(
          url,
          args.liveEdgeSq ?? null,
          args.liveSegDur ?? null,
          0,
          captureDur,
          0,
          captureDur,
          args.cacheDir,
          `live-capture-${stamp}.mp4`,
        );
        if (!dl.ok || !dl.path)
          return fail(dl.error ?? "Live capture failed.", "live-capture");
        const probed = await probe(dl.path);
        const actualDur = probed?.durationSec ?? captureDur;
        if (actualDur < Math.min(20, clipLen))
          return fail(
            "The live capture was too short to pick a moment. Tap Retry.",
            `captureDur=${actualDur}`,
          );
        const scan = await scanEnergyPerSecond(
          dl.path, dl.offsetSec, actualDur - dl.offsetSec, false,
        );
        if (!scan) return fail("Could not read the live capture audio.", "scan");
        const picks = pickEnergyWindows(
          [{ baseSec: dl.offsetSec, ...scan }],
          clipLen, count, actualDur,
        );
        console.log(
          `[energyMoments] live capture=${Math.round(actualDur)}s picks=${picks.map((p) => `${p.startSec}-${p.endSec}@${p.score}`).join(",")}`,
        );
        return {
          ok: picks.length > 0,
          error: picks.length ? null : "No high-energy moment found in the live capture.",
          picks,
          capturePath: dl.path,
          captureDurSec: actualDur,
          scannedSec: Math.round(actualDur),
          debug: `live-capture ${captureDur}s`,
        };
      }

      // ---- upload / local file ----
      let localPath: string | null = null;
      if (args.segmentPath && existsSync(args.segmentPath))
        localPath = args.segmentPath;
      else if (args.segmentBase64) {
        localPath = join(args.cacheDir, `energy-src-${stamp}.mp4`);
        writeFileSync(localPath, Buffer.from(args.segmentBase64, "base64"));
      }
      const durationSec = Math.max(0, args.durationSec);
      if (!localPath && args.urls.length === 0)
        return fail("No source available to scan for moments.");
      if (durationSec > 0 && durationSec < 15)
        return fail("Video is too short for auto moments.");

      // Sampled windows: whole video when short, else 8 windows
      // spread across it (a 10h VOD cannot be fully decoded).
      const windowLen = durationSec <= 900 ? 240 : 90;
      const starts: number[] = [];
      if (durationSec <= 900) {
        for (let s = 0; s < durationSec; s += windowLen) starts.push(s);
      } else {
        const n = 8;
        for (let i = 0; i < n; i++)
          starts.push(
            Math.floor(
              durationSec * 0.02 +
                (durationSec * 0.93 - windowLen) * (i / (n - 1)),
            ),
          );
      }
      const windows: { baseSec: number; rmsDb: number[]; scene: number[] }[] =
        [];
      let scannedSec = 0;
      const scanOne = async (start: number) => {
        const len = Math.min(windowLen, durationSec - start);
        if (len < Math.min(20, clipLen)) return;
        let scan: { rmsDb: number[]; scene: number[] } | null = null;
        if (localPath) {
          scan = await scanEnergyPerSecond(localPath, start, len, false);
        } else if (isHlsUrl(args.urls[0]!)) {
          // HLS VOD: segment-range download then local scan (exact,
          // parallel segments; ffmpeg playlist seeking is ~20s/window).
          const seg = await downloadHlsRange(
            args.urls[0]!, start, start + len, args.cacheDir,
            `energy-${stamp}-${start}.mp4`,
          );
          if (seg)
            scan = await scanEnergyPerSecond(
              seg.path, seg.offsetSec, len, false,
            );
        } else {
          scan = await scanEnergyPerSecond(args.urls[0]!, start, len, true);
        }
        if (scan) {
          windows.push({ baseSec: start, ...scan });
          scannedSec += len;
        }
      };
      // Bounded parallelism (Render free tier CPU/RAM).
      let idx = 0;
      await Promise.all(
        Array.from({ length: Math.min(3, starts.length) }, async () => {
          while (idx < starts.length) await scanOne(starts[idx++]!);
        }),
      );
      if (windows.length === 0)
        return fail(
          "Could not scan this video for high-energy moments.",
          `windows=${starts.length}`,
        );
      const picks = pickEnergyWindows(windows, clipLen, count, durationSec);
      console.log(
        `[energyMoments] scanned=${scannedSec}s windows=${windows.length} picks=${picks.map((p) => `${p.startSec}-${p.endSec}@${p.score}/loud${p.loudDb}`).join(",")}`,
      );
      return {
        ok: picks.length > 0,
        error: picks.length ? null : "No high-energy moment found.",
        picks,
        capturePath: null,
        captureDurSec: 0,
        scannedSec,
        debug: `windows=${windows.length}/${starts.length}`,
      };
    } catch (e) {
      return fail(
        e instanceof Error ? e.message : "Moment scan failed.",
        "exception",
      );
    }
  },
});
