// clipkaro standalone server runtime (hosted port).
//
// Replaces the Hatch Space runtime for server/src/actions.ts +
// server/src/privileged.ts, which are used verbatim except for small
// env-based glue (see README "Diffs to server/src"):
//   - ctx.db            -> drizzle-orm/bun-sqlite over bun:sqlite,
//                          drizzle/*.sql migrations applied on boot
//   - ctx.blobs         -> files under $DATA_DIR/blobs, served at
//                          GET /blobs/<key> with Range support
//   - ctx.executePrivileged(contract, args)
//                       -> handlers[contract.name](args) in-process
//   - ctx.agent.spawnTask
//                       -> in-process background driver that runs the
//                          same processStep/joinClip pipeline the client
//                          drives (render guarantee path); the Trending
//                          Twitch/Kick supplement is a no-op (the YouTube
//                          live catalog is already saved by refreshTrending)
//   - ctx.inference.complete
//                       -> heuristics: hook/SEO from the title, dub
//                          translation via the free Google Translate
//                          endpoint (fallback: original lines), vision
//                          (detectLayout) throws so the caller's own
//                          fallback boxes are used
//   - ctx.viewer        -> { isOwner: false } so per-device isolation
//                          applies to everyone; legacy null-device rows
//                          stay hidden
//   - ctx.slug          -> "clipping-tool" (cacheDir is env-overridden
//                          via CLIPKARO_CACHE_DIR, see entrypoint.sh)
//
// Wire contract (shim/space-sdk/client.ts):
//   POST /actions { action, args } -> 200 action response JSON directly,
//   non-2xx { error } for transport/validation failures.
//   GET  /health, GET /blobs/<key>, static client/dist with SPA fallback.

import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { eq } from "drizzle-orm";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, normalize, resolve, sep } from "node:path";
import { Actions } from "./server/src/actions";
import { handlers } from "./server/src/privileged";
import * as schema from "./server/src/schema";

// Bundled build lives in dist-server/; source run lives at repo root.
const ROOT =
  process.env.APP_ROOT ??
  (import.meta.dir.endsWith(`${sep}dist-server`)
    ? dirname(import.meta.dir)
    : import.meta.dir);
const PORT = Number(process.env.PORT ?? 7860);
const HOST = process.env.HOST ?? "0.0.0.0";
const DATA_DIR = resolve(process.env.DATA_DIR ?? join(ROOT, "data"));
const BLOB_DIR = join(DATA_DIR, "blobs");
const CLIENT_DIST = resolve(process.env.CLIENT_DIST ?? join(ROOT, "client", "dist"));
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");

mkdirSync(BLOB_DIR, { recursive: true });
mkdirSync(join(DATA_DIR, "cache"), { recursive: true });

// ---------- database + migrations ----------

const sqlite = new Database(join(DATA_DIR, "app.db"), { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA busy_timeout = 8000;");
// FULL (not NORMAL): a committed job/clip row must survive a crash.
// Retention: nothing here expires jobs/clips/blobs — the only TTL
// in this file is the 24h phone-segment cache cleanup below. The
// real wipe risk is the host's ephemeral disk resetting DATA_DIR
// on restart/deploy, which no in-process setting can prevent; the
// durable copy is the phone-gallery auto-save (api.ts + APK v1.6).
sqlite.exec("PRAGMA synchronous = FULL;");
sqlite.exec(
  "CREATE TABLE IF NOT EXISTS __hosted_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)",
);

function runMigrations(): string[] {
  const dir = join(ROOT, "drizzle");
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const applied = new Set(
    (sqlite.query("SELECT name FROM __hosted_migrations").all() as { name: string }[]).map(
      (r) => r.name,
    ),
  );
  const done: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(dir, file), "utf8");
    const statements = sql
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    const tx = sqlite.transaction(() => {
      for (const stmt of statements) sqlite.exec(stmt);
      sqlite
        .query("INSERT INTO __hosted_migrations (name, applied_at) VALUES (?, ?)")
        .run(file, Date.now());
    });
    tx();
    done.push(file);
  }
  return done;
}

const migrationsApplied = runMigrations();
const db = drizzle(sqlite, { schema });

// ---------- blobs (disk) ----------

const MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  json: "application/json",
};

function blobPath(key: string): string {
  const clean = normalize(key).replace(/^(\.\.[/\\])+/, "");
  const path = resolve(join(BLOB_DIR, clean));
  if (path !== BLOB_DIR && !path.startsWith(BLOB_DIR + sep))
    throw new Error(`Invalid blob key: ${key}`);
  return path;
}

function blobContentType(key: string, path: string): string {
  try {
    const meta = JSON.parse(readFileSync(`${path}.meta.json`, "utf8")) as {
      contentType?: string;
    };
    if (meta.contentType) return meta.contentType;
  } catch {
    // fall through to extension
  }
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

function makeBlobs(origin: string) {
  return {
    async put(
      key: string,
      bytes: Uint8Array | ArrayBuffer | string,
      opts?: { contentType?: string; public?: boolean },
    ) {
      const path = blobPath(key);
      mkdirSync(dirname(path), { recursive: true });
      const data =
        typeof bytes === "string"
          ? Buffer.from(bytes.replace(/^data:[^;]+;base64,/, ""), "base64")
          : bytes instanceof ArrayBuffer
            ? new Uint8Array(bytes)
            : bytes;
      await Promise.all([
        Bun.write(path, data),
        ...(opts?.contentType
          ? [
              Bun.write(
                `${path}.meta.json`,
                JSON.stringify({ contentType: opts.contentType, public: !!opts.public }),
              ),
            ]
          : []),
      ]);
      return { key, size: data.byteLength };
    },
    async getUrl(key: string, _opts?: { public?: boolean }) {
      // Absolute URL: the client plays/downloads it, and actions.ts also
      // fetch()es some blob URLs server-side (fetchBlobBytes, dubUrl,
      // getUploadBase64), so a relative path would break those.
      const encoded = key.split("/").map(encodeURIComponent).join("/");
      return `${origin}/blobs/${encoded}`;
    },
    async head(key: string) {
      const path = blobPath(key);
      if (!existsSync(path)) return null;
      const st = statSync(path);
      return { key, size: st.size, contentType: blobContentType(key, path) };
    },
    async delete(key: string) {
      const path = blobPath(key);
      await Bun.file(path).delete().catch(() => undefined);
      await Bun.file(`${path}.meta.json`).delete().catch(() => undefined);
      return { key, deleted: true };
    },
  };
}

// ---------- inference heuristics ----------

const PROFANITY: [RegExp, string][] = [
  [/\bfuck(ing|er|ed)?\b/gi, "freaking"],
  [/\bshit\b/gi, "stuff"],
  [/\bbitch\b/gi, "jerk"],
  [/\bbastard\b/gi, "jerk"],
  [/\basshole\b/gi, "jerk"],
  [/\b(bhenchod|madarchod|chutiya|gaandu|harami|kamina)\b/gi, "yaar"],
];

function censorText(text: string): string {
  let out = text;
  for (const [re, repl] of PROFANITY) out = out.replace(re, repl);
  return out;
}

async function googleTranslate(text: string, target: "hi" | "en"): Promise<string> {
  // client=gtx is bot-blocked from datacenter IPs (returns an HTML
  // "Sorry..." page, so res.json() threw and English captions fell
  // back to Roman transliteration of the Hindi track — measured
  // 2026-12-31). client=dict-chrome-ex answers from the same IP.
  // Try it first, keep gtx as the second attempt.
  let lastError: Error | null = null;
  for (const client of ["dict-chrome-ex", "gtx"]) {
    try {
      const url =
        `https://translate.googleapis.com/translate_a/single?client=${client}&sl=auto` +
        `&tl=${target}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(5000),
        headers: { "user-agent": "Mozilla/5.0" },
      });
      if (!res.ok) throw new Error(`translate ${res.status}`);
      const data = (await res.json()) as unknown;
      // Shape: [[["translated","original",...], ...], ...]
      const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : [];
      const out = segments
        .map((s) => (Array.isArray(s) && typeof s[0] === "string" ? s[0] : ""))
        .join("")
        .trim();
      if (!out) throw new Error("empty translation");
      return out;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error("translate failed");
    }
  }
  throw lastError ?? new Error("translate failed");
}

// Second free provider (no key; small daily quota per IP). Used only
// when Google's unofficial endpoint rate-limits the server IP (429).
async function myMemoryTranslate(
  text: string,
  target: "hi" | "en",
): Promise<string> {
  const source = /[\u0900-\u097F]/.test(text) ? "hi" : "en";
  if (source === target) return text;
  const url =
    "https://api.mymemory.translated.net/get" +
    `?q=${encodeURIComponent(text.slice(0, 480))}&langpair=${source}|${target}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`mymemory ${res.status}`);
  const data = (await res.json()) as {
    responseData?: { translatedText?: string };
  };
  const out = data.responseData?.translatedText?.trim() ?? "";
  if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error("mymemory quota");
  return out;
}

async function translateOne(text: string, target: "hi" | "en"): Promise<string> {
  try {
    return await googleTranslate(text, target);
  } catch {
    return myMemoryTranslate(text, target);
  }
}

async function translateLinesHeuristic(
  prompt: string,
): Promise<{ lines: string[] }> {
  const target: "hi" | "en" = /into natural spoken Hindi/i.test(prompt) ? "hi" : "en";
  const censor = /Censor swear words/i.test(prompt);
  const input: string[] = [];
  for (const line of prompt.split("\n")) {
    const m = line.match(/^\s*\d+\.\s+(.*\S)\s*$/);
    if (m) input.push(m[1]!);
  }
  if (input.length === 0) throw new Error("No lines found to translate.");
  const prepared = input.map((l) => (censor ? censorText(l) : l));
  // One batched Google request first (fewer calls = less 429 risk);
  // newline-separated lines usually round-trip 1:1.
  if (input.length > 1) {
    try {
      const joined = await googleTranslate(prepared.join("\n"), target);
      const parts = joined.split("\n").map((s) => s.trim());
      if (parts.length === input.length && parts.every(Boolean))
        return { lines: parts.map((p) => (censor ? censorText(p) : p)) };
    } catch {
      // fall through to per-line chain
    }
  }
  const out: string[] = new Array(input.length).fill("");
  let next = 0;
  const worker = async () => {
    while (next < input.length) {
      const i = next++;
      try {
        out[i] = await translateOne(prepared[i]!, target);
      } catch {
        out[i] = prepared[i]!; // honest fallback: original line, never invented
      }
      if (censor) out[i] = censorText(out[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, input.length) }, worker));
  return { lines: out };
}

function hookAndCaptionHeuristic(prompt: string): { hook: string; caption: string } {
  const title = prompt.match(/Video title:\s*"([^"]*)"/)?.[1]?.trim() ?? "";
  const author = prompt.match(/Creator:\s*(.+)/)?.[1]?.trim() ?? "";
  const userHook = prompt.match(/Hook given by the user:\s*"([^"]*)"/)?.[1]?.trim() ?? "";

  const cleanTitle = title
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/#\S+/g, " ")
    .split(/\s*[|•·]\s*/)[0]!
    .replace(/\s+/g, " ")
    .trim();
  const hookSource = userHook || cleanTitle || "Wait For The End";
  const hook =
    hookSource
      .replace(/[#@]/g, "")
      .split(/\s+/)
      .slice(0, 7)
      .join(" ")
      .replace(/[.!?,;:]+$/, "")
      .trim() || "Wait For The End";

  const words = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 3 &&
        !["this", "that", "with", "from", "video", "full", "part", "live", "watch"].includes(w),
    );
  const tags: string[] = [];
  for (const w of words) {
    const tag = `#${w}`;
    if (!tags.includes(tag)) tags.push(tag);
    if (tags.length >= 3) break;
  }
  for (const tag of ["#shorts", "#viral", "#trending", "#reels", "#clipkaro"]) {
    if (tags.length >= 5) break;
    if (!tags.includes(tag)) tags.push(tag);
  }

  const caption = [
    cleanTitle ? `${cleanTitle.replace(/#/g, "")} 🔥` : `${hook} 🔥`,
    author ? `Best moment from ${author} — watch till the end!` : "Watch till the end!",
    "Did you expect that ending? Comment below 👇",
    tags.slice(0, 5).join(" "),
  ].join("\n");
  return { hook, caption };
}

// Facecam auto-detect heuristic (no vision model on this server):
// decode the frame to 160x90 raw pixels with ffmpeg, find the densest
// skin-tone cluster in a corner/side region, and box it as CAM.
// Falls back (throw) when no clear cluster exists.
async function detectFacecamHeuristic(images: unknown[]): Promise<unknown> {
  const img = images[0] as { dataBase64?: string } | undefined;
  if (!img?.dataBase64) throw new Error("No frame image.");
  const bytes = Buffer.from(img.dataBase64, "base64");
  const W = 160, H = 90;
  const proc = Bun.spawn(
    ["ffmpeg", "-v", "error", "-i", "pipe:0", "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"],
    { stdin: "pipe", stdout: "pipe", stderr: "ignore" },
  );
  proc.stdin.write(bytes);
  await proc.stdin.end();
  const raw = new Uint8Array(await new Response(proc.stdout).arrayBuffer());
  if (raw.length < W * H * 3) throw new Error("Frame decode failed.");
  const skin = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = raw[i * 3]!, g = raw[i * 3 + 1]!, b = raw[i * 3 + 2]!;
    // Classic skin rule (works across Indian skin tones in webcam light)
    skin[i] = r > 60 && g > 30 && b > 15 && r > g && r > b && r - b > 18 && Math.abs(r - g) > 8 ? 1 : 0;
  }
  // Score candidate corner/side windows by skin density.
  const candidates = [
    { x: 0.72, y: 0.02, w: 0.26, h: 0.42 }, { x: 0.02, y: 0.02, w: 0.26, h: 0.42 },
    { x: 0.72, y: 0.54, w: 0.26, h: 0.42 }, { x: 0.02, y: 0.54, w: 0.26, h: 0.42 },
    { x: 0.78, y: 0.02, w: 0.2, h: 0.32 }, { x: 0.02, y: 0.02, w: 0.2, h: 0.32 },
    { x: 0.68, y: 0.0, w: 0.32, h: 0.55 }, { x: 0.0, y: 0.0, w: 0.32, h: 0.55 },
  ];
  let best: { box: typeof candidates[0]; density: number } | null = null;
  for (const c of candidates) {
    let hit = 0, total = 0;
    for (let y = Math.floor(c.y * H); y < (c.y + c.h) * H; y++)
      for (let x = Math.floor(c.x * W); x < (c.x + c.w) * W; x++) {
        total++; hit += skin[y * W + x]!;
      }
    const density = total ? hit / total : 0;
    if (!best || density > best.density) best = { box: c, density };
  }
  if (!best || best.density < 0.045)
    return {
      faceFound: false, camBox: null,
      gameBox: { x: 0, y: 0, w: 1, h: 1 },
      suggestedLayout: "split", confidence: 0.3,
      note: "No clear facecam found in this frame. CAM box placed in the corner — drag it to adjust.",
    };
  const cam = best.box;
  const game = cam.x > 0.5
    ? { x: 0, y: 0, w: Math.max(0.5, cam.x - 0.01), h: 1 }
    : { x: cam.x + cam.w + 0.01, y: 0, w: Math.max(0.5, 1 - cam.x - cam.w - 0.01), h: 1 };
  return {
    faceFound: true, camBox: cam, gameBox: game,
    suggestedLayout: "split",
    confidence: Math.min(0.9, 0.45 + best.density * 2),
    note: `Facecam auto-detected in the ${cam.x > 0.5 ? "right" : "left"} ${cam.y > 0.4 ? "bottom" : "top"} of the frame. Drag boxes to fine-tune.`,
  };
}

async function inferenceComplete(
  promptInput: unknown,
  opts?: { images?: unknown[]; schema?: unknown; timeout_secs?: number },
): Promise<unknown> {
  const prompt = Array.isArray(promptInput)
    ? promptInput.filter(Boolean).join("\n")
    : String(promptInput ?? "");
  // Vision (detectLayout): no model on this server. Throwing makes the
  // caller return its own fallback boxes + "drag them to adjust" note.
  if (opts?.images && opts.images.length > 0)
    return detectFacecamHeuristic(opts.images);
  if (/Translate each numbered spoken line/i.test(prompt))
    return translateLinesHeuristic(prompt);
  if (/punchy hook title/i.test(prompt) || /SEO caption/i.test(prompt))
    return hookAndCaptionHeuristic(prompt);
  throw new Error("Inference is not available on this server for this request.");
}

// ---------- action dispatch ----------

type ActionDef = {
  request: { parse: (v: unknown) => unknown };
  response?: unknown;
  handler: (ctx: unknown, args: unknown) => Promise<unknown>;
};

const actionMap = Actions as unknown as Record<string, ActionDef>;
const handlerMap = handlers as unknown as Record<
  string,
  (args: unknown) => Promise<unknown>
>;

function requestOrigin(req: Request): string {
  if (PUBLIC_BASE_URL) return PUBLIC_BASE_URL;
  // Behind a proxy these can be comma lists ("https, http"); only
  // the first hop is the public origin. Using the raw value built
  // invalid blob URLs, and an http:// origin made the APK's
  // https-only clip auto-save silently reject every clip (the
  // client now also rewrites blob URLs onto the page origin).
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))
    ?.split(",")[0]
    ?.trim();
  let proto = (req.headers.get("x-forwarded-proto") ?? "http")
    .split(",")[0]!
    .trim()
    .toLowerCase();
  if (proto !== "https" && proto !== "http") proto = "http";
  // Render (and most PaaS) terminate TLS at the edge: a public
  // *.onrender.com host is always https even if a hop says http.
  if (host?.endsWith(".onrender.com")) proto = "https";
  if (host) return `${proto}://${host}`;
  return `http://127.0.0.1:${PORT}`;
}

const HEAVY_CONTRACTS = new Set([
  "renderClip", "previewSegment", "layoutFrame", "concatParts",
  "dubVoice", "downloadChunk", "filmstrip", "makeCover",
]);
// Two lanes: ffmpeg-heavy work (render/preview/join/...) stays one
// at a time on the 512MB host, but dubVoice is network-bound TTS
// plus a small audio-only mix, so it runs parallel to a render
// instead of queueing behind it (and vice versa).
const heavyChains = new Map<string, Promise<unknown>>();
function runHeavy<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const lane = name === "dubVoice" ? "dub" : "render";
  const prev = heavyChains.get(lane) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  heavyChains.set(
    lane,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}

function makeCtx(origin: string) {
  return {
    db: () => db,
    blobs: makeBlobs(origin),
    invalidateQueries: () => undefined,
    viewer: { isOwner: false },
    slug: "clipping-tool",
    agent: {
      spawnTask: (message: string, opts?: { expectsAction?: string; dedupeKey?: string }) =>
        spawnTask(message, opts),
    },
    inference: { complete: inferenceComplete },
    executePrivileged: async (
      contract: { name?: string; request?: { parse: (v: unknown) => unknown }; timeoutMs?: number },
      args: unknown,
    ) => {
      const name = contract?.name ?? "";
      const fn = handlerMap[name];
      if (!fn) throw new Error(`Unknown privileged contract: ${name || "(unnamed)"}`);
      const parsed = contract.request ? contract.request.parse(args) : args;
      const timeoutMs = contract.timeoutMs ?? 180_000;
      const runOnce = async () => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            fn(parsed),
            new Promise((_, reject) => {
              timer = setTimeout(
                () => reject(new Error(`Clip engine step timed out (${name}).`)),
                timeoutMs,
              );
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
        }
      };
      // 512MB host: heavy ffmpeg work runs ONE at a time per lane
      // (see runHeavy), whoever asked (client lane, background
      // driver, preview). Parallel renders OOM-restarted the
      // instance mid-job; dub TTS is the network-bound exception.
      if (!HEAVY_CONTRACTS.has(name)) return runOnce();
      return runHeavy(name, runOnce);
    },
  };
}

async function dispatchRaw(
  action: string,
  rawArgs: unknown,
  origin: string,
): Promise<unknown> {
  const def = actionMap[action];
  if (!def) throw Object.assign(new Error(`Unknown action: ${action}`), { status: 404 });
  const args = def.request.parse(rawArgs ?? {});
  return def.handler(makeCtx(origin), args);
}

// Per-job step lock: the client lane and the background driver both
// drive processStep/joinClip for a job. Serializing steps per job
// means they can never render the same part twice, and whichever
// lane is awake chains the next unit immediately — no idle gap
// waiting for a client poll between steps.
const jobStepChains = new Map<number, Promise<unknown>>();
function withJobStepLock<T>(jobId: number, fn: () => Promise<T>): Promise<T> {
  const prev = jobStepChains.get(jobId) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  jobStepChains.set(jobId, tail);
  void tail.then(() => {
    if (jobStepChains.get(jobId) === tail) jobStepChains.delete(jobId);
  });
  return run;
}

async function dispatch(
  action: string,
  rawArgs: unknown,
  origin: string,
): Promise<unknown> {
  const a = (rawArgs ?? {}) as { jobId?: unknown; clipId?: unknown };
  if (action === "processStep" && typeof a.jobId === "number")
    return withJobStepLock(a.jobId, () => dispatchRaw(action, rawArgs, origin));
  if (action === "joinClip" && typeof a.clipId === "number") {
    const [clip] = await db
      .select({ jobId: schema.clips.jobId })
      .from(schema.clips)
      .where(eq(schema.clips.id, a.clipId));
    if (clip)
      return withJobStepLock(clip.jobId, () =>
        dispatchRaw(action, rawArgs, origin),
      );
  }
  return dispatchRaw(action, rawArgs, origin);
}

// ---------- background render driver (ctx.agent.spawnTask) ----------
//
// spawnAgentRenderInternal hands a clip to the "background agent" with a
// prose message + expectsAction "saveClipResult" and dedupeKey
// "render-clip-<clipId>-<ts>". Standalone there is no agent, so we run
// the exact same pipeline the client drives — processStep until the clip
// is ready / needs join, then joinClip with the stored part blobs —
// server-side, in the background, with the job owner's deviceId read
// from the DB (verified against the accessToken in the message).
// Upload jobs fetch their source bytes back via getUploadBase64.

const activeDrivers = new Set<number>();
const driverQueue: (() => Promise<void>)[] = [];
let runningDrivers = 0;
const MAX_DRIVERS = 1; // 512MB host: one render driver at a time
const spawnCounts = new Map<number, number>();

function pumpDrivers() {
  while (runningDrivers < MAX_DRIVERS && driverQueue.length > 0) {
    const job = driverQueue.shift()!;
    runningDrivers += 1;
    job()
      .catch((e) => console.error("[bg-render]", e))
      .finally(() => {
        runningDrivers -= 1;
        pumpDrivers();
      });
  }
}

async function markClipNeedsAttention(clipId: number, note: string) {
  await db
    .update(schema.clips)
    .set({ status: "needs_attention", stage: "Needs attention", statusNote: note, updatedAt: new Date() })
    .where(eq(schema.clips.id, clipId));
}

async function driveClipRender(clipId: number, jobId: number, accessToken: string) {
  const origin = PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`;
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, jobId));
  if (!job || !job.accessToken || job.accessToken !== accessToken) {
    console.error(`[bg-render] clip ${clipId}: job/token mismatch, skipping`);
    return;
  }
  if (!job.deviceId) {
    await markClipNeedsAttention(
      clipId,
      "Background render is not available for this clip on this server. Tap Retry.",
    );
    return;
  }
  const deviceId = job.deviceId;

  // Fresh chances with the hosted yt-dlp setup (POT provider + client
  // retries), but keep attempts >= 1 so the adaptive fast-finish path
  // (480p source) stays available.
  const [clip0] = await db.select().from(schema.clips).where(eq(schema.clips.id, clipId));
  if (clip0 && clip0.attempts >= 6)
    await db
      .update(schema.clips)
      .set({ attempts: 3, updatedAt: new Date() })
      .where(eq(schema.clips.id, clipId));

  const gracedDub = new Set<string>();
  let sourceBase64: string | undefined;
  if (job.platform === "upload") {
    const up = (await dispatch(
      "getUploadBase64",
      { jobId, accessToken },
      origin,
    ).catch(() => null)) as { ok?: boolean; videoBase64?: string | null } | null;
    if (up?.ok && up.videoBase64) sourceBase64 = up.videoBase64;
  }

  for (let stepNo = 0; stepNo < 80; stepNo++) {
    const [clip] = await db.select().from(schema.clips).where(eq(schema.clips.id, clipId));
    if (!clip) return;
    if (clip.status === "ready" && clip.videoBlobKey) break;
    if (clip.status === "needs_attention" || clip.status === "failed") break;
    // processStep refuses to drive a clip whose stage is the background
    // marker (the original agent owned it then); here we are the driver.
    if (clip.stage === "Finishing in background")
      await db
        .update(schema.clips)
        .set({ stage: "Rendering in background", status: "processing", updatedAt: new Date() })
        .where(eq(schema.clips.id, clipId));

    const res = (await dispatch(
      "processStep",
      {
        deviceId,
        jobId,
        clipId,
        heldParts: [{ clipId, count: 99 }],
        ...(sourceBase64 ? { sourceBase64 } : {}),
      },
      origin,
    )) as { ok: boolean; done: boolean; note: string; needsJoin: boolean; clipId: number };

    if (res.needsJoin) {
      await dispatch("joinClip", { deviceId, clipId, partsBase64: [] }, origin);
    }
    const [after] = await db.select().from(schema.clips).where(eq(schema.clips.id, clipId));
    if (after?.status === "ready" && after.videoBlobKey) break;
    if (res.done) {
      // done=true with the clip not ready: either another lane finished,
      // it needs attention, or the analyze path re-spawned background
      // render (spawnTask dedupe kept this driver as the only one).
      if (after && after.status !== "needs_attention" && after.status !== "failed") {
        if (after.stage === "Finishing in background") continue;
      }
      break;
    }
    // No sleep between steps: chain immediately. The only waits are
    // for phone uploads actually landing (segment / dub lines).
    if ((await waitForPhoneSegment(jobId, clipId)) === "giveup") break;
    const fresh = await jobAndClips(jobId);
    if (fresh) await dubPhoneGrace(fresh.job, fresh.clips, gracedDub);
  }

  const [finalClip] = await db.select().from(schema.clips).where(eq(schema.clips.id, clipId));
  if (finalClip?.status === "ready") {
    await dispatch("generateSuggestion", { deviceId, jobId }, origin).catch(() => undefined);
    console.log(`[bg-render] clip ${clipId} ready`);
  } else if (
    finalClip &&
    finalClip.status !== "needs_attention" &&
    finalClip.status !== "failed"
  ) {
    await markClipNeedsAttention(
      clipId,
      "The background render could not finish on this server. Tap Retry to try again, or upload the video from your phone.",
    );
    console.log(`[bg-render] clip ${clipId} gave up after driver loop`);
  }
}

async function spawnTask(
  message: string,
  opts?: { expectsAction?: string; dedupeKey?: string },
): Promise<{ ok: boolean; note: string }> {
  if (opts?.expectsAction === "saveTrending") {
    // Twitch/Kick supplement: no browsing agent standalone. The YouTube
    // live catalog was already saved by refreshTrending; listTrending
    // keeps serving it. Honest no-op.
    console.log("[spawnTask] trending supplement skipped (no agent standalone)");
    return { ok: true, note: "Trending supplement unavailable standalone; YouTube catalog kept." };
  }
  if (opts?.expectsAction === "saveClipResult") {
    const clipId = Number(opts.dedupeKey?.match(/render-clip-(\d+)-/)?.[1] ?? 0);
    const jobId = Number(message.match(/saveClipResult \{jobId: (\d+)/)?.[1] ?? 0);
    const accessToken = message.match(/accessToken: "([^"]+)"/)?.[1] ?? "";
    if (!clipId || !jobId || !accessToken) {
      console.error("[spawnTask] could not parse render message");
      return { ok: false, note: "Background render could not start." };
    }
    if (activeDrivers.has(clipId))
      return { ok: true, note: "Background render already running." };
    const count = (spawnCounts.get(clipId) ?? 0) + 1;
    spawnCounts.set(clipId, count);
    if (count > 4) {
      await markClipNeedsAttention(
        clipId,
        "The background render could not finish on this server. Tap Retry to try again, or upload the video from your phone.",
      ).catch(() => undefined);
      return { ok: false, note: "Background render retries exhausted." };
    }
    activeDrivers.add(clipId);
    driverQueue.push(async () => {
      try {
        await driveClipRender(clipId, jobId, accessToken);
      } finally {
        activeDrivers.delete(clipId);
      }
    });
    pumpDrivers();
    return { ok: true, note: "Background render started." };
  }
  console.log(`[spawnTask] unknown expectsAction=${opts?.expectsAction ?? "?"} ignored`);
  return { ok: true, note: "Ignored standalone." };
}


// ---------- continuous background job driver ----------
//
// The step machine used to advance only when the client lane called
// processStep (HTTP round trip + phone glue between every unit) or
// when a failure handed a clip to driveClipRender above. Now every
// job-creating/stepping action also kicks this driver, which chains
// processStep -> joinClip -> next clip server-side with NO sleep
// between steps. The per-job step lock (dispatch) keeps the client
// lane and this driver from ever doing the same unit twice; heavy
// ffmpeg work still serializes in runHeavy. Upload jobs drive
// here too, from the source bytes stored at createUploadJob.
//
// Two waits are NOT artificial sleeps and stay:
//  - phone segment: rendering before the APK upload lands only
//    fails ("not arrived from your phone"); the driver waits for
//    the covering segment instead of burning steps/attempts, while
//    the client lane (whose glue triggers the extraction) can still
//    step in the meantime — the wait holds no lock.
//  - phone TTS grace: after a dub script is stored, the phone needs
//    a moment to synthesize/upload its lines; a short progress-
//    aware grace keeps the gendered phone voice instead of racing
//    straight to the gTTS fallback. No phone activity = no grace.

const activeJobDrivers = new Set<number>();
const jobDriverQueue: { jobId: number; deviceId: string; focusClipId?: number }[] = [];
let runningJobDrivers = 0;
const MAX_JOB_DRIVERS = 2; // renders serialize in runHeavy anyway

function kickJobDriver(jobId: number, deviceId: string, focusClipId?: number) {
  if (!jobId || !deviceId || activeJobDrivers.has(jobId)) return;
  activeJobDrivers.add(jobId);
  jobDriverQueue.push({ jobId, deviceId, focusClipId });
  pumpJobDrivers();
}

function pumpJobDrivers() {
  while (runningJobDrivers < MAX_JOB_DRIVERS && jobDriverQueue.length > 0) {
    const next = jobDriverQueue.shift()!;
    runningJobDrivers += 1;
    driveJobContinuous(next.jobId, next.deviceId, next.focusClipId)
      .catch((e) => console.error("[job-driver]", e))
      .finally(() => {
        runningJobDrivers -= 1;
        activeJobDrivers.delete(next.jobId);
        pumpJobDrivers();
      });
  }
}

function youtubeIdFromUrl(url: string): string | null {
  return (
    url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/,
    )?.[1] ?? null
  );
}

// Has this device ever uploaded phone-side material? Distinguishes
// the APK (extraction/TTS coming) from a plain browser (never).
function phoneActivity(deviceId: string): boolean {
  try {
    if (readPhoneSegMetas().some((m) => m.deviceId === deviceId)) return true;
  } catch {
    // fall through
  }
  try {
    if (readdirSync(join(PHONE_TTS_DIR, deviceId)).length > 0) return true;
  } catch {
    // no tts dir yet
  }
  try {
    if (
      readdirSync(PHONE_CAPTIONS_DIR).some((n) => n.includes(`.${deviceId}.`))
    )
      return true;
  } catch {
    // no captions dir yet
  }
  return false;
}

type JobRowT = typeof schema.jobs.$inferSelect;
type ClipRowT = typeof schema.clips.$inferSelect;

async function jobAndClips(jobId: number) {
  const [job] = await db.select().from(schema.jobs).where(eq(schema.jobs.id, jobId));
  if (!job) return null;
  const clips = (
    await db.select().from(schema.clips).where(eq(schema.clips.jobId, jobId))
  ).sort((a, b) => a.slotIndex - b.slotIndex);
  return { job, clips };
}

function pendingTarget(clips: ClipRowT[], focusClipId?: number): ClipRowT | null {
  const pending = clips.filter((c) => c.status !== "ready");
  if (focusClipId) return pending.find((c) => c.id === focusClipId) ?? null;
  return (
    pending.find((c) => c.status === "processing" || c.status === "queued") ??
    pending[0] ??
    null
  );
}

// True when the next step would render a YouTube range whose phone
// segment (at render height, with sound) has not landed yet and no
// server stream URL exists to fall back to. A pending dub step is
// allowed through first: voice generation overlaps the extraction.
function phoneSegmentWaitNeeded(
  job: JobRowT,
  clips: ClipRowT[],
  focusClipId?: number,
): boolean {
  if (job.platform !== "youtube" || job.isLive || !job.analyzed) return false;
  let urls: string[] = [];
  try {
    urls = JSON.parse(job.sourceUrls ?? "[]") as string[];
  } catch {
    urls = [];
  }
  if (urls.some((u) => u.startsWith("http"))) return false;
  const target = pendingTarget(clips, focusClipId);
  if (!target || target.status === "needs_attention" || target.status === "failed")
    return false;
  if (target.startSec === null || target.endSec === null || target.endSec <= target.startSec)
    return false;
  const mode = target.audioMode ?? job.audioMode;
  const dubPending =
    mode !== "original" &&
    !target.dubAudioKey &&
    !(target.dubNote ?? "").includes("No speech found");
  if (dubPending) return false;
  const vid = youtubeIdFromUrl(job.sourceUrl);
  if (!vid || !job.deviceId) return false;
  const wantHeight = job.quality === "hd" ? 1080 : 720;
  const ready = readPhoneSegMetas().some(
    (m) =>
      m.videoId === vid &&
      (!m.deviceId || m.deviceId === job.deviceId) &&
      m.segStartSec <= target.startSec! + 0.6 &&
      m.segEndSec >= target.endSec! - 0.6 &&
      (m.height || 0) >= wantHeight &&
      existsSync(join(PHONE_SEG_DIR, m.videoFile!)) &&
      (!!m.muxed || (!!m.audioFile && existsSync(join(PHONE_SEG_DIR, m.audioFile)))),
  );
  if (ready) return false;
  // Only wait when the phone is actually in play: a marker URL or
  // prior phone uploads. Browsers step immediately and fail honestly.
  return urls.some((u) => u.startsWith("phone://")) || phoneActivity(job.deviceId);
}

// Wait (lock-free) for the phone segment; "giveup" after the cap so
// a dead extraction cannot pin a driver slot — the client lane /
// next kick resumes driving.
async function waitForPhoneSegment(
  jobId: number,
  focusClipId?: number,
): Promise<"proceed" | "giveup"> {
  const deadline = Date.now() + 120_000;
  for (;;) {
    const state = await jobAndClips(jobId);
    if (!state) return "giveup";
    if (!phoneSegmentWaitNeeded(state.job, state.clips, focusClipId))
      return "proceed";
    if (Date.now() >= deadline) {
      console.log(`[job-driver] job ${jobId}: phone segment wait timed out`);
      return "giveup";
    }
    await Bun.sleep(300);
  }
}

// Short grace for phone-synthesized dub lines after a script lands.
// Progress-aware: exits as soon as every line is present; if no
// line appears within 3s (or no phone activity at all) the server
// TTS fallbacks take over without further delay.
async function dubPhoneGrace(
  job: JobRowT,
  clips: ClipRowT[],
  graced: Set<string>,
): Promise<void> {
  if (!job.deviceId) return;
  const target = clips.find((c) => {
    const mode = c.audioMode ?? job.audioMode;
    return (
      c.status !== "ready" &&
      mode !== "original" &&
      !c.dubAudioKey &&
      !!c.dubScript &&
      !(c.dubNote ?? "").includes("No speech found")
    );
  });
  if (!target?.dubScript) return;
  const graceKey = `${target.id}|${target.dubScript.length}|${target.dubScript.slice(0, 64)}`;
  if (graced.has(graceKey)) return;
  graced.add(graceKey);
  let lines: { text?: string }[] = [];
  try {
    lines = JSON.parse(target.dubScript) as { text?: string }[];
  } catch {
    return;
  }
  const mode = target.audioMode ?? job.audioMode;
  const lang = mode === "hindi" ? "hi" : "en";
  let gender = "male";
  try {
    const settings = JSON.parse(
      target.audioSettings ?? job.audioSettings ?? "{}",
    ) as { gender?: string };
    if (settings.gender === "female") gender = "female";
  } catch {
    // default male
  }
  const hashes = lines
    .map((l) => (l.text ?? "").replace(/\s+/g, " ").trim().slice(0, 320))
    .filter(Boolean)
    .map((text) =>
      createHash("sha256").update(`${lang}|${gender}|${text}`, "utf8").digest("hex"),
    );
  if (hashes.length === 0) return;
  const haveCount = () =>
    hashes.filter((h) => phoneTtsStatus(job.deviceId!, h).have).length;
  if (haveCount() >= hashes.length) return;
  if (!phoneActivity(job.deviceId)) return;
  const started = Date.now();
  let lastCount = haveCount();
  let lastProgressAt = started;
  while (Date.now() - started < 20_000) {
    await Bun.sleep(250);
    const count = haveCount();
    if (count >= hashes.length) return;
    if (count > lastCount) {
      lastCount = count;
      lastProgressAt = Date.now();
    }
    // Nothing arriving (first line) or progress stalled: proceed
    // to server TTS instead of holding the clip hostage.
    if (lastCount === 0 && Date.now() - started > 3000) return;
    if (lastCount > 0 && Date.now() - lastProgressAt > 6000) return;
  }
}

// Before the analyze step of a captions/dub YouTube job, give the
// phone caption track a brief chance to land so moment picking and
// the source cache see real cues instead of caching an empty track.
async function captionsGrace(
  job: JobRowT,
  state: { done: boolean },
): Promise<void> {
  if (state.done) return;
  state.done = true;
  if (
    job.platform !== "youtube" ||
    job.isLive ||
    job.analyzed ||
    !job.deviceId ||
    (!job.captions && job.audioMode === "original")
  )
    return;
  const vid = youtubeIdFromUrl(job.sourceUrl);
  if (!vid) return;
  if (phoneCaptionsStatus(vid, job.deviceId).have) return;
  if (!phoneActivity(job.deviceId)) return;
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    await Bun.sleep(250);
    if (phoneCaptionsStatus(vid, job.deviceId).have) return;
  }
}

async function driveJobContinuous(
  jobId: number,
  deviceId: string,
  focusClipId?: number,
): Promise<void> {
  const origin = PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`;
  const initial = await jobAndClips(jobId);
  if (!initial) return;
  if (initial.job.deviceId !== deviceId) return;
  // Upload jobs drive here too: the source bytes are stored
  // server-side at createUploadJob, so fetch them once via
  // getUploadBase64 and hand them to every processStep. (This
  // used to return early — "client lane owns uploads" — so an
  // upload job whose app closed / server restarted sat in Making
  // forever, then failed "upload again" despite the stored file.
  // actions.processStep also recovers from the blob as fallback.)
  let uploadSourceBase64: string | undefined;
  if (initial.job.platform === "upload" && initial.job.accessToken) {
    const up = (await dispatch(
      "getUploadBase64",
      { jobId, accessToken: initial.job.accessToken },
      PUBLIC_BASE_URL || `http://127.0.0.1:${PORT}`,
    ).catch(() => null)) as { ok?: boolean; videoBase64?: string | null } | null;
    if (up?.ok && up.videoBase64) uploadSourceBase64 = up.videoBase64;
  }
  const graced = new Set<string>();
  const captionsState = { done: false };
  let focus = focusClipId;
  const startedAt = Date.now();
  for (let stepNo = 0; stepNo < 400; stepNo++) {
    const state = await jobAndClips(jobId);
    if (!state) return;
    const { job, clips } = state;
    if (job.status === "failed" && (job.statusNote ?? "").startsWith("Cancelled"))
      return;
    const pending = clips.filter(
      (c) => c.status === "queued" || c.status === "processing",
    );
    if (pending.length === 0) break;
    await captionsGrace(job, captionsState);
    if ((await waitForPhoneSegment(jobId, focus)) === "giveup") return;
    const fresh = await jobAndClips(jobId);
    if (fresh) await dubPhoneGrace(fresh.job, fresh.clips, graced);
    const res = (await dispatch(
      "processStep",
      {
        deviceId,
        jobId,
        ...(focus ? { clipId: focus, heldParts: [{ clipId: focus, count: 99 }] } : {}),
        ...(uploadSourceBase64 ? { sourceBase64: uploadSourceBase64 } : {}),
      },
      origin,
    ).catch((e) => {
      console.error(`[job-driver] job ${jobId} step failed:`, (e as Error).message);
      return null;
    })) as { done?: boolean; needsJoin?: boolean; clipId?: number; note?: string } | null;
    if (!res) return;
    if (res.needsJoin && res.clipId)
      await dispatch(
        "joinClip",
        { deviceId, clipId: res.clipId, partsBase64: [] },
        origin,
      ).catch(() => undefined);
    if (res.done) {
      // A rerender may have queued new work while we drove; the
      // loop-top pending check decides whether to keep chaining.
      focus = undefined;
      const after = await jobAndClips(jobId);
      const stillPending = after?.clips.some(
        (c) => c.status === "queued" || c.status === "processing",
      );
      if (!stillPending) break;
    }
    if ((res.note ?? "").startsWith("busy:")) await Bun.sleep(1000);
    // No sleep between steps: chain the next unit immediately.
  }
  console.log(
    `[job-driver] job ${jobId} drive finished in ${Math.round((Date.now() - startedAt) / 1000)}s`,
  );
}

// Kick the continuous driver after actions that create/queue/step
// work, so progress never waits on the next client poll.
function maybeKickJobDriver(action: string, rawArgs: unknown, result: unknown) {
  try {
    const a = (rawArgs ?? {}) as {
      jobId?: unknown;
      clipId?: unknown;
      deviceId?: unknown;
    };
    const r = (result ?? {}) as { ok?: unknown; jobId?: unknown; done?: unknown };
    const deviceId = typeof a.deviceId === "string" ? a.deviceId : "";
    if (!deviceId) return;
    if (
      (action === "createJob" ||
        action === "createUploadJob" ||
        action === "duplicateJob") &&
      r.ok === true &&
      typeof r.jobId === "number"
    )
      kickJobDriver(r.jobId, deviceId);
    else if (action === "retryJob" && typeof a.jobId === "number")
      kickJobDriver(a.jobId, deviceId);
    else if (action === "processStep" && typeof a.jobId === "number" && r.done !== true)
      kickJobDriver(
        a.jobId,
        deviceId,
        typeof a.clipId === "number" ? a.clipId : undefined,
      );
    else if (
      typeof a.clipId === "number" &&
      (action === "rerenderClip" ||
        // Phone render fell back / finished: drive any remaining
        // server work now (claimed phone clips are skipped inside
        // processStep). preparePhoneRender deliberately never kicks.
        ((action === "phoneRenderFailed" || action === "markPhoneRendered") &&
          r.ok === true) ||
        (action === "joinClip" && r.done !== true))
    ) {
      const clipId = a.clipId;
      void db
        .select({ jobId: schema.clips.jobId })
        .from(schema.clips)
        .where(eq(schema.clips.id, clipId))
        .then(([clip]) => {
          if (clip) kickJobDriver(clip.jobId, deviceId, clipId);
        })
        .catch(() => undefined);
    }
  } catch {
    // driver kick is best-effort; the client lane still drives
  }
}

// ---------- HTTP server ----------

const STATIC_MIME: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  txt: "text/plain; charset=utf-8",
  map: "application/json",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function serveBlob(req: Request, key: string): Promise<Response> {
  let path: string;
  try {
    path = blobPath(key);
  } catch {
    return json({ error: "Not found." }, 404);
  }
  const file = Bun.file(path);
  if (!(await file.exists())) return json({ error: "Not found." }, 404);
  const size = file.size;
  const type = blobContentType(key, path);
  // ETag/Last-Modified let Android DownloadManager (the APK auto-save
  // fallback) validate a resumed download instead of restarting or
  // failing it; content-disposition gives manual downloads a real
  // filename. ?download=1 forces attachment, plain GET stays inline
  // so the in-app player keeps streaming it.
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(path).mtimeMs;
  } catch {
    // size-only etag still works
  }
  const etag = `"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`;
  const fileName = (key.split("/").pop() ?? "clip.mp4").replace(
    /[^A-Za-z0-9._-]/g,
    "-",
  );
  const wantDownload = new URL(req.url).searchParams.get("download") === "1";
  const baseHeaders: Record<string, string> = {
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "private, max-age=86400",
    etag,
    ...(mtimeMs
      ? { "last-modified": new Date(mtimeMs).toUTCString() }
      : {}),
    "content-disposition": `${wantDownload ? "attachment" : "inline"}; filename="${fileName}"`,
  };
  const ifNoneMatch = req.headers.get("if-none-match");
  if (
    ifNoneMatch &&
    ifNoneMatch
      .split(",")
      .map((v) => v.trim().replace(/^W\//, ""))
      .includes(etag)
  )
    return new Response(null, { status: 304, headers: baseHeaders });
  const range = req.headers.get("range");
  // If-Range: only honour the range when the validator still matches,
  // otherwise send the whole file (a resumed save must never splice
  // bytes from two different renders).
  const ifRange = req.headers.get("if-range");
  const rangeUsable = !ifRange || ifRange.trim().replace(/^W\//, "") === etag;
  if (range && rangeUsable) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      let start = m[1] ? Number(m[1]) : 0;
      let end = m[2] ? Number(m[2]) : size - 1;
      if (!m[1] && m[2]) {
        // suffix range
        start = Math.max(0, size - Number(m[2]));
        end = size - 1;
      }
      end = Math.min(end, size - 1);
      if (start > end || start >= size)
        return new Response(null, {
          status: 416,
          headers: { "content-range": `bytes */${size}`, etag },
        });
      return new Response(req.method === "HEAD" ? null : file.slice(start, end + 1), {
        status: 206,
        headers: {
          ...baseHeaders,
          "content-range": `bytes ${start}-${end}/${size}`,
          "content-length": String(end - start + 1),
        },
      });
    }
  }
  return new Response(req.method === "HEAD" ? null : file, {
    headers: { ...baseHeaders, "content-length": String(size) },
  });
}

async function serveStatic(pathname: string): Promise<Response> {
  const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const path = resolve(join(CLIENT_DIST, rel));
  if (path.startsWith(CLIENT_DIST + sep) || path === CLIENT_DIST) {
    const file = Bun.file(path);
    if (await file.exists()) {
      const ext = path.split(".").pop()?.toLowerCase() ?? "";
      return new Response(file, {
        headers: {
          "content-type": STATIC_MIME[ext] ?? file.type ?? "application/octet-stream",
          // app.js/app.css have unhashed names: immutable caching made
          // phones run a stale client (no phone-bridge glue) forever.
          "cache-control": "no-cache",
        },
      });
    }
  }
  // SPA fallback
  const index = Bun.file(join(CLIENT_DIST, "index.html"));
  if (await index.exists())
    return new Response(index, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
    });
  return json(
    { error: "Client build not found. Run: bun run build:client" },
    503,
  );
}

// ---------- phone-uploaded segments ----------
// The APK extracts the needed YouTube segment on-device (phone IP is
// not bot-blocked like this server's) and uploads video+audio tracks
// here. Stored under <cacheDir>/phone-segments/ with a JSON sidecar
// that privileged.ts findPhoneSegment() reads. Auth is the existing
// per-device ID model; size-capped; segments expire after 24h.

// Shared cache root: actions.ts cacheDir(ctx) is env-overridden to the
// same CLIPKARO_CACHE_DIR, so privileged.ts finds phone-segments/ and
// phone-captions/ under the dir it is handed.
const CACHE_DIR = process.env.CLIPKARO_CACHE_DIR ?? join(DATA_DIR, "cache");
// Pin it for actions.ts cacheDir(ctx), which reads the env var per
// call and otherwise falls back to a different home-cache path:
// without the entrypoint export, phone captions/segments stored
// here were invisible to the render engine (stored POST 200, clips
// caption-less). One cache root, always.
process.env.CLIPKARO_CACHE_DIR ??= CACHE_DIR;
const PHONE_SEG_DIR = join(CACHE_DIR, "phone-segments");
const PHONE_SEG_MAX_BYTES = 60 * 1024 * 1024;
const PHONE_SEG_TTL_MS = 24 * 60 * 60 * 1000;

let lastPhoneSegCleanupAt = 0;
function cleanupPhoneSegments() {
  // Throttled: this used to readdir+stat the whole segment dir on
  // every upload POST.
  if (Date.now() - lastPhoneSegCleanupAt < 60_000) return;
  lastPhoneSegCleanupAt = Date.now();
  try {
    mkdirSync(PHONE_SEG_DIR, { recursive: true });
    const now = Date.now();
    for (const name of readdirSync(PHONE_SEG_DIR)) {
      try {
        const p = join(PHONE_SEG_DIR, name);
        if (now - statSync(p).mtimeMs > PHONE_SEG_TTL_MS) unlinkSync(p);
      } catch {
        // best effort
      }
    }
  } catch {
    // best effort
  }
}

interface PhoneSegMeta {
  videoId: string;
  deviceId: string;
  startSec: number;
  endSec: number;
  segStartSec: number;
  segEndSec: number;
  audioSegStartSec: number;
  height: number;
  videoFile: string | null;
  audioFile: string | null;
  muxed?: boolean;
  createdAt: number;
}

// Dir-mtime validated sidecar cache: have-checks (client glue calls
// them before/after every extraction queue hop) and the job driver
// stop re-reading every sidecar per call. Uploads land via rename
// (dir mtime bumps) with the sidecar written synchronously after,
// so a stale index is never observable.
let phoneSegMetaCache: { mtimeMs: number; metas: PhoneSegMeta[] } | null = null;
function readPhoneSegMetas(): PhoneSegMeta[] {
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(PHONE_SEG_DIR).mtimeMs;
  } catch {
    return [];
  }
  if (phoneSegMetaCache && phoneSegMetaCache.mtimeMs === mtimeMs)
    return phoneSegMetaCache.metas;
  let metas: PhoneSegMeta[] = [];
  try {
    metas = readdirSync(PHONE_SEG_DIR)
      .filter((n) => n.endsWith(".json"))
      .map((n) => {
        try {
          return JSON.parse(
            readFileSync(join(PHONE_SEG_DIR, n), "utf8"),
          ) as PhoneSegMeta;
        } catch {
          return null;
        }
      })
      .filter((m): m is PhoneSegMeta => !!m && !!m.videoFile);
  } catch {
    metas = [];
  }
  phoneSegMetaCache = { mtimeMs, metas };
  return metas;
}

async function handlePhoneSegment(req: Request, url: URL): Promise<Response> {
  const q = url.searchParams;
  if (req.method === "GET") {
    // Status: does a covering segment already exist? (client glue
    // skips re-extracting on the phone when it does)
    const videoId = q.get("videoId") ?? "";
    const start = Number(q.get("start"));
    const end = Number(q.get("end"));
    // Height-aware: a 360p preview segment must NOT satisfy a 720p
    // render request (that reuse made split-layout facecams blurry).
    // No height param (old clients) keeps the previous behaviour.
    const wantHeight = Number(q.get("height") ?? 0);
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !Number.isFinite(start) || !Number.isFinite(end))
      return json({ error: "Bad request." }, 400);
    const segDeviceId = q.get("deviceId") ?? "";
    const have = readPhoneSegMetas().some(
      (m) =>
        m.videoId === videoId &&
        (!segDeviceId || !m.deviceId || m.deviceId === segDeviceId) &&
        m.segStartSec <= start + 0.6 &&
        m.segEndSec >= end - 0.6 &&
        (wantHeight <= 0 || (m.height || 0) >= wantHeight) &&
        existsSync(join(PHONE_SEG_DIR, m.videoFile!)) &&
        // Sound required: a video-only segment must NOT satisfy the
        // check, or the client skips re-extraction and clips render
        // mute (v5 bug). Muxed segments carry audio inside videoFile.
        (!!m.muxed || (!!m.audioFile && existsSync(join(PHONE_SEG_DIR, m.audioFile)))),
    );
    return json({ ok: true, have });
  }
  if (req.method !== "POST") return json({ error: "Not found." }, 404);

  const videoId = q.get("videoId") ?? "";
  const deviceId = q.get("deviceId") ?? "";
  const kind = q.get("kind") ?? "";
  const key = q.get("key") ?? "";
  const startSec = Number(q.get("start"));
  const endSec = Number(q.get("end"));
  const segStartSec = Number(q.get("segStart"));
  const segEndSec = Number(q.get("segEnd"));
  const audioSegStartSec = Number(q.get("audioSegStart") ?? q.get("segStart"));
  const height = Number(q.get("height") ?? 0);
  if (
    !/^[A-Za-z0-9_-]{11}$/.test(videoId) ||
    !/^[A-Za-z0-9-]{8,80}$/.test(deviceId) ||
    (kind !== "video" && kind !== "audio") ||
    !/^[A-Za-z0-9-]{8,64}$/.test(key) ||
    ![startSec, endSec, segStartSec, segEndSec].every(Number.isFinite) ||
    endSec <= startSec ||
    endSec - startSec > 400 ||
    segStartSec > startSec + 1 ||
    segEndSec < endSec - 1
  )
    return json({ error: "Bad segment request." }, 400);

  const capped = await readBodyCapped(req, PHONE_SEG_MAX_BYTES);
  if (capped === null) return json({ error: "Segment is too large." }, 413);
  const bytes = capped;
  if (bytes.length < 1000) return json({ error: "Segment was empty." }, 400);
  if (bytes.length > PHONE_SEG_MAX_BYTES)
    return json({ error: "Segment is too large." }, 413);

  cleanupPhoneSegments();
  mkdirSync(PHONE_SEG_DIR, { recursive: true });
  const fileName = `${key}.${kind === "video" ? "v.mp4" : "a.m4a"}`;
  const tmpPath = join(PHONE_SEG_DIR, `${fileName}.tmp-${Date.now()}`);
  writeFileSync(tmpPath, bytes);
  renameSync(tmpPath, join(PHONE_SEG_DIR, fileName));

  const metaPath = join(PHONE_SEG_DIR, `${key}.json`);
  let meta: PhoneSegMeta | null = null;
  try {
    meta = JSON.parse(readFileSync(metaPath, "utf8")) as PhoneSegMeta;
  } catch {
    meta = null;
  }
  meta = {
    videoId,
    deviceId,
    startSec,
    endSec,
    segStartSec,
    segEndSec,
    audioSegStartSec: Number.isFinite(audioSegStartSec)
      ? audioSegStartSec
      : segStartSec,
    height: Number.isFinite(height) ? height : 0,
    muxed: q.get("muxed") === "1" || meta?.muxed === true,
    videoFile: kind === "video" ? fileName : (meta?.videoFile ?? null),
    audioFile: kind === "audio" ? fileName : (meta?.audioFile ?? null),
    createdAt: Date.now(),
  };
  writeFileSync(metaPath, JSON.stringify(meta));
  console.log(
    `[phone-segment] ${kind} ${videoId} ${startSec}-${endSec}s h=${meta.height} ${bytes.length}B complete=${!!(meta.videoFile && (meta.audioFile || meta.muxed))}`,
  );
  return json({
    ok: true,
    complete: !!(meta.videoFile && (meta.audioFile || meta.muxed)),
    sizeBytes: bytes.length,
  });
}

// ---------- phone-uploaded captions ----------
// The APK races caption tracks on-device (phone IP is not bot-blocked)
// and uploads the winning track here:
//   POST /phone-captions?videoId=<11>&deviceId=<id>&lang=<lang>
//   raw body = caption bytes (cap 5MB)
// The APK asks YouTube for fmt=json3, but some clients' caption
// baseUrls already carry fmt=srv3 and YouTube honours the FIRST fmt,
// so the phone can legitimately upload srv3 XML (the 2026-12-30 phone
// test: 241845 bytes of hi ASR rejected 400 "not valid JSON", so no
// captions/voice ever unlocked). Accept json3, srv3 XML, srv1 XML and
// WebVTT; non-json3 payloads are normalised to json3 events before
// storing. Stored at <cacheDir>/phone-captions/<videoId>.json (atomic
// tmp+rename) for privileged.ts to read; lang/deviceId/bytes/format/
// cue count go in a <videoId>.meta.json sidecar. A payload with zero
// readable cues is rejected WITHOUT overwriting captions already
// stored. GET ?videoId= -> { ok, have, lang?, bytes }.

const PHONE_CAPTIONS_DIR = join(CACHE_DIR, "phone-captions");
const PHONE_CAPTIONS_MAX_BYTES = 5 * 1024 * 1024;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DEVICE_ID_RE = /^[A-Za-z0-9-]{8,80}$/;

function atomicWriteFile(path: string, data: Buffer | string) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  try {
    writeFileSync(tmp, data);
    renameSync(tmp, path);
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {
      // best effort
    }
    throw e;
  }
}

// Read a raw body with a hard cap, aborting as soon as it is exceeded
// (a lying/absent content-length cannot balloon server memory).
async function readBodyCapped(
  req: Request,
  cap: number,
): Promise<Buffer | null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > cap) return null;
  if (!req.body) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = req.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total);
}

interface PhoneCaptionsMeta {
  videoId: string;
  deviceId: string;
  lang: string | null;
  bytes: number;
  format?: string;
  cues?: number;
  updatedAt: number;
}

// ---- caption payload normalisation (json3 / srv3 / srv1 / vtt) ----

interface CaptionEvent {
  tStartMs: number;
  dDurationMs: number;
  segs: { utf8: string }[];
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function captionEventsToJson3(events: CaptionEvent[]): Buffer {
  return Buffer.from(JSON.stringify({ wireMagic: "pb3", events }), "utf8");
}

// srv3: <timedtext format="3"><body><p t="ms" d="ms"><s t="off">w </s>…
// srv1: <transcript><text start="sec" dur="sec">…</text>…
function parseTimedtextXml(raw: string): CaptionEvent[] {
  const events: CaptionEvent[] = [];
  const pRe = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(raw)) !== null) {
    const attrs = m[1]!;
    const t = Number(attrs.match(/\bt="(\d+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(t)) continue;
    const d = Number(attrs.match(/\bd="(\d+)"/)?.[1] ?? 2000);
    const text = decodeXmlEntities(
      m[2]!.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""),
    )
      .replace(/\s+/g, " ")
      .trim();
    if (text)
      events.push({
        tStartMs: t,
        dDurationMs: Math.max(400, Number.isFinite(d) ? d : 2000),
        segs: [{ utf8: text }],
      });
  }
  if (events.length > 0) return events;
  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  while ((m = textRe.exec(raw)) !== null) {
    const attrs = m[1]!;
    const start = Number(attrs.match(/\bstart="([\d.]+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(start)) continue;
    const dur = Number(attrs.match(/\bdur="([\d.]+)"/)?.[1] ?? 2);
    const text = decodeXmlEntities(m[2]!.replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    if (text)
      events.push({
        tStartMs: Math.round(start * 1000),
        dDurationMs: Math.max(400, Math.round((Number.isFinite(dur) ? dur : 2) * 1000)),
        segs: [{ utf8: text }],
      });
  }
  return events;
}

function parseWebVtt(raw: string): CaptionEvent[] {
  const events: CaptionEvent[] = [];
  const timeRe =
    /(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)/;
  for (const block of raw.split(/\n\n+/)) {
    const m = block.match(timeRe);
    if (!m) continue;
    const start =
      Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    const end =
      Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number(m[8]) / 1000;
    const text = decodeXmlEntities(
      block
        .split("\n")
        .filter((line) => !line.includes("-->") && !/^\d+$/.test(line.trim()))
        .join(" ")
        .replace(/<[^>]+>/g, ""),
    )
      .replace(/\s+/g, " ")
      .trim();
    if (text && end > start)
      events.push({
        tStartMs: Math.round(start * 1000),
        dDurationMs: Math.max(400, Math.round((end - start) * 1000)),
        segs: [{ utf8: text }],
      });
  }
  return events;
}

// Returns the bytes to store (original json3 untouched, everything else
// normalised to json3) plus format + cue count, or null when the
// payload carries no readable cues at all.
function normalizeCaptionPayload(
  bytes: Buffer,
): { stored: Buffer; format: string; cues: number } | null {
  const raw = bytes.toString("utf8").replace(/^\uFEFF/, "");
  const head = raw.trimStart();
  if (head.startsWith("{")) {
    try {
      const data = JSON.parse(raw) as {
        events?: { tStartMs?: number; segs?: { utf8?: string }[] }[];
      };
      const cues = (data.events ?? []).filter(
        (ev) =>
          typeof ev.tStartMs === "number" &&
          (ev.segs ?? []).some((s) => (s.utf8 ?? "").trim()),
      ).length;
      return cues > 0 ? { stored: bytes, format: "json3", cues } : null;
    } catch {
      return null;
    }
  }
  if (head.startsWith("<")) {
    const events = parseTimedtextXml(raw);
    if (events.length === 0) return null;
    return {
      stored: captionEventsToJson3(events),
      format: /<transcript[\s>]/.test(raw) ? "srv1" : "srv3",
      cues: events.length,
    };
  }
  if (head.startsWith("WEBVTT")) {
    const events = parseWebVtt(raw);
    if (events.length === 0) return null;
    return { stored: captionEventsToJson3(events), format: "vtt", cues: events.length };
  }
  return null;
}

function phoneCaptionsStatus(
  videoId: string,
  deviceId?: string | null,
): {
  have: boolean;
  lang?: string;
  bytes: number;
} {
  // Per-device isolation: captions live in <videoId>.<deviceId>.json
  // and only that device sees/uses them. Legacy unscoped files count
  // only when no device is given.
  const bases = deviceId ? [`${videoId}.${deviceId}`] : [videoId];
  for (const base of bases)
  for (const ext of ["json", "json3"]) {
    const path = join(PHONE_CAPTIONS_DIR, `${base}.${ext}`);
    try {
      const st = statSync(path);
      if (!st.isFile() || st.size === 0) continue;
      let lang: string | undefined;
      try {
        const meta = JSON.parse(
          readFileSync(join(PHONE_CAPTIONS_DIR, `${base}.meta.json`), "utf8"),
        ) as PhoneCaptionsMeta;
        if (typeof meta.lang === "string" && meta.lang) lang = meta.lang;
      } catch {
        // captions without sidecar: still have them, lang unknown
      }
      return { have: true, ...(lang ? { lang } : {}), bytes: st.size };
    } catch {
      // not present under this extension
    }
  }
  return { have: false, bytes: 0 };
}

async function handlePhoneCaptions(req: Request, url: URL): Promise<Response> {
  const q = url.searchParams;
  const videoId = q.get("videoId") ?? "";
  if (req.method === "GET") {
    const deviceId = q.get("deviceId");
    if (!VIDEO_ID_RE.test(videoId) || (deviceId !== null && !DEVICE_ID_RE.test(deviceId)))
      return json({ error: "Bad request." }, 400);
    return json({ ok: true, ...phoneCaptionsStatus(videoId, deviceId) });
  }
  if (req.method !== "POST") return json({ error: "Not found." }, 404);

  const deviceId = q.get("deviceId") ?? "";
  const langRaw = q.get("lang") ?? "";
  // languageCode can be "hi", "hi-IN", "a.hi" (ASR vssId style),
  // "hi_IN" or a long BCP-47 tag: accept all, it is only a label.
  if (
    !VIDEO_ID_RE.test(videoId) ||
    !DEVICE_ID_RE.test(deviceId) ||
    (langRaw !== "" && !/^[A-Za-z0-9._-]{1,35}$/.test(langRaw))
  )
    return json({ error: "Bad captions request." }, 400);
  const lang = langRaw || null;

  const bytes = await readBodyCapped(req, PHONE_CAPTIONS_MAX_BYTES);
  if (bytes === null) return json({ error: "Captions are too large." }, 413);
  if (bytes.length === 0) return json({ error: "Captions were empty." }, 400);
  // Accept json3 / srv3 / srv1 / vtt (see normalizeCaptionPayload).
  // Zero readable cues -> 400 and, crucially, keep any captions
  // already stored instead of poisoning the cache with an empty file.
  const normalized = normalizeCaptionPayload(bytes);
  if (!normalized)
    return json(
      { error: "Captions had no readable lines (expected json3/srv3/vtt)." },
      400,
    );

  atomicWriteFile(
    join(PHONE_CAPTIONS_DIR, `${videoId}.${deviceId}.json`),
    normalized.stored,
  );
  const meta: PhoneCaptionsMeta = {
    videoId,
    deviceId,
    lang,
    bytes: normalized.stored.length,
    format: normalized.format,
    cues: normalized.cues,
    updatedAt: Date.now(),
  };
  atomicWriteFile(
    join(PHONE_CAPTIONS_DIR, `${videoId}.${deviceId}.meta.json`),
    JSON.stringify(meta),
  );
  console.log(
    `[phone-captions] ${videoId} lang=${lang ?? "?"} format=${normalized.format} cues=${normalized.cues} ${bytes.length}B stored`,
  );
  return json({
    ok: true,
    have: true,
    ...(lang ? { lang } : {}),
    bytes: normalized.stored.length,
    format: normalized.format,
    cues: normalized.cues,
  });
}

// ---------- phone-synthesized TTS ----------
// edge-tts (hi-IN-MadhurNeural) dies with websocket close 1006 from
// Render's datacenter IP, so the APK synthesizes each dub line with
// the phone's own TTS engine and uploads the audio here:
//   POST /phone-tts?deviceId=<id>&lang=hi|en&gender=male|female
//        &hash=<sha256 hex>   raw body = wav or mp3 (cap 5MB)
//   GET  /phone-tts?deviceId=<id>&hash=<sha256 hex> -> { ok, have }
// hash = sha256(`${lang}|${gender}|${text}`) where text is the dub
// line whitespace-collapsed + trimmed (max 320 chars) — the exact
// normalisation privileged.ts dubVoice applies before hashing, so
// the phone and the server agree without exchanging the script.
// Stored device-scoped at <cacheDir>/phone-tts/<deviceId>/<hash>.<ext>
// (atomic tmp+rename, JSON sidecar) for dubVoice to pick up FIRST,
// before its gTTS / edge-tts server fallbacks.

const PHONE_TTS_DIR = join(CACHE_DIR, "phone-tts");
const PHONE_TTS_MAX_BYTES = 5 * 1024 * 1024;
const PHONE_TTS_HASH_RE = /^[a-f0-9]{64}$/;
const PHONE_TTS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// wav: RIFF....WAVE. mp3: ID3 tag or an MPEG frame sync
// (0xFF, top 3 bits of byte 1 set, layer bits non-zero).
function sniffPhoneTtsExt(bytes: Buffer): "wav" | "mp3" | null {
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WAVE"
  )
    return "wav";
  if (bytes.length >= 3 && bytes.toString("ascii", 0, 3) === "ID3")
    return "mp3";
  if (
    bytes.length >= 2 &&
    bytes[0] === 0xff &&
    (bytes[1]! & 0xe0) === 0xe0 &&
    (bytes[1]! & 0x06) !== 0
  )
    return "mp3";
  return null;
}

function phoneTtsStatus(
  deviceId: string,
  hash: string,
): { have: boolean; ext?: string; bytes: number } {
  for (const ext of ["wav", "mp3"]) {
    try {
      const st = statSync(join(PHONE_TTS_DIR, deviceId, `${hash}.${ext}`));
      if (st.isFile() && st.size >= 512)
        return { have: true, ext, bytes: st.size };
    } catch {
      // not present under this extension
    }
  }
  return { have: false, bytes: 0 };
}

async function handlePhoneTts(req: Request, url: URL): Promise<Response> {
  const q = url.searchParams;
  const deviceId = q.get("deviceId") ?? "";
  const hash = q.get("hash") ?? "";
  if (req.method === "GET") {
    // Batch have-check for a whole dub script in one round trip:
    // GET ?deviceId=<id>&hashes=<sha256>,<sha256>,... (max 40)
    // -> { ok, have: boolean[], results: { [hash]: boolean } }
    const hashesParam = q.get("hashes");
    if (hashesParam !== null) {
      const hashes = hashesParam.split(",").map((h) => h.trim()).filter(Boolean);
      if (
        !DEVICE_ID_RE.test(deviceId) ||
        hashes.length === 0 ||
        hashes.length > 40 ||
        !hashes.every((h) => PHONE_TTS_HASH_RE.test(h))
      )
        return json({ error: "Bad request." }, 400);
      const have = hashes.map((h) => phoneTtsStatus(deviceId, h).have);
      const results: Record<string, boolean> = {};
      hashes.forEach((h, i) => {
        results[h] = have[i]!;
      });
      return json({ ok: true, have, results });
    }
    if (!DEVICE_ID_RE.test(deviceId) || !PHONE_TTS_HASH_RE.test(hash))
      return json({ error: "Bad request." }, 400);
    return json({ ok: true, ...phoneTtsStatus(deviceId, hash) });
  }
  if (req.method !== "POST") return json({ error: "Not found." }, 404);

  const lang = q.get("lang") ?? "";
  const gender = q.get("gender") ?? "";
  if (
    !DEVICE_ID_RE.test(deviceId) ||
    !PHONE_TTS_HASH_RE.test(hash) ||
    (lang !== "hi" && lang !== "en") ||
    (gender !== "male" && gender !== "female")
  )
    return json({ error: "Bad phone-tts request." }, 400);

  const bytes = await readBodyCapped(req, PHONE_TTS_MAX_BYTES);
  if (bytes === null) return json({ error: "Voice audio is too large." }, 413);
  if (bytes.length < 512) return json({ error: "Voice audio was empty." }, 400);
  const ext = sniffPhoneTtsExt(bytes);
  if (!ext)
    return json({ error: "Voice audio must be wav or mp3." }, 400);

  const dir = join(PHONE_TTS_DIR, deviceId);
  atomicWriteFile(join(dir, `${hash}.${ext}`), bytes);
  // One canonical file per hash: drop a stale copy under the other
  // extension so dubVoice never picks the older synthesis.
  try {
    unlinkSync(join(dir, `${hash}.${ext === "wav" ? "mp3" : "wav"}`));
  } catch {
    // none stored under the other extension
  }
  atomicWriteFile(
    join(dir, `${hash}.json`),
    JSON.stringify({
      deviceId,
      lang,
      gender,
      hash,
      ext,
      bytes: bytes.length,
      updatedAt: Date.now(),
    }),
  );
  // Best-effort TTL sweep of this device's dir (lines are cheap to
  // re-synthesize on the phone; Render disk is not a vault).
  try {
    const now = Date.now();
    for (const name of readdirSync(dir)) {
      try {
        const p = join(dir, name);
        if (now - statSync(p).mtimeMs > PHONE_TTS_TTL_MS) unlinkSync(p);
      } catch {
        // best effort
      }
    }
  } catch {
    // best effort
  }
  console.log(
    `[phone-tts] ${lang}/${gender} ${hash.slice(0, 12)}… ${ext} ${bytes.length}B stored`,
  );
  return json({ ok: true, have: true, ext, bytes: bytes.length });
}

// Phone extraction diagnostics (no personal data): APK + api.ts glue
// POST attempt results; parent reads GET to see the real phone test.
// Persisted as JSON lines in <cacheDir>/phone-debug.log (rotated to
// the last ~500 entries) so a Render restart does not wipe the log;
// GET merges disk + memory, deduped by entry id.
const PHONE_DEBUG_FILE = join(CACHE_DIR, "phone-debug.log");
const PHONE_DEBUG_MAX_ENTRIES = 500;
let phoneDebugSeq = 0;

function readPhoneDebugDisk(): Record<string, unknown>[] {
  try {
    const entries: Record<string, unknown>[] = [];
    for (const line of readFileSync(PHONE_DEBUG_FILE, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as unknown;
        if (parsed && typeof parsed === "object")
          entries.push(parsed as Record<string, unknown>);
      } catch {
        // skip a torn/partial line
      }
    }
    return entries.slice(-PHONE_DEBUG_MAX_ENTRIES);
  } catch {
    return [];
  }
}

const phoneDebugLog: Record<string, unknown>[] = readPhoneDebugDisk();

function persistPhoneDebugEntry(entry: Record<string, unknown>) {
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    if (phoneDebugLog.length > PHONE_DEBUG_MAX_ENTRIES) {
      // Rotate: rewrite the file with only the newest entries.
      phoneDebugLog.splice(0, phoneDebugLog.length - PHONE_DEBUG_MAX_ENTRIES);
      atomicWriteFile(
        PHONE_DEBUG_FILE,
        phoneDebugLog.map((e) => JSON.stringify(e)).join("\n") + "\n",
      );
    } else {
      appendFileSync(PHONE_DEBUG_FILE, JSON.stringify(entry) + "\n");
    }
  } catch (e) {
    // Diagnostics must never fail the request that reported them.
    console.error("[phone-debug] persist failed:", (e as Error).message);
  }
}

async function handlePhoneDebug(req: Request, url: URL): Promise<Response> {
  if (req.method === "GET") {
    const limitRaw = Number(url.searchParams.get("limit") ?? 200);
    const limit = Number.isFinite(limitRaw)
      ? Math.min(PHONE_DEBUG_MAX_ENTRIES, Math.max(1, Math.floor(limitRaw)))
      : 200;
    const seen = new Set<string>();
    const merged: Record<string, unknown>[] = [];
    for (const entry of [...readPhoneDebugDisk(), ...phoneDebugLog]) {
      const key =
        typeof entry.id === "string" ? entry.id : JSON.stringify(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(entry);
    }
    return json({ ok: true, entries: merged.slice(-limit) });
  }
  if (req.method !== "POST") return json({ error: "Not found." }, 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body))
    return json({ error: "Bad request." }, 400);
  let entry: Record<string, unknown> = {
    ...body,
    at: new Date().toISOString(),
    id: `${Date.now().toString(36)}-${(phoneDebugSeq++).toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,
  };
  // Keep one runaway entry from bloating the persisted log.
  const serialized = JSON.stringify(entry);
  if (serialized.length > 8192)
    entry = {
      at: entry.at,
      id: entry.id,
      source: body.source,
      event: body.event,
      truncated: true,
      preview: serialized.slice(0, 2000),
    };
  phoneDebugLog.push(entry);
  persistPhoneDebugEntry(entry);
  console.log("[phone-debug]", JSON.stringify(entry).slice(0, 600));
  return json({ ok: true });
}

// CORS for the bundled-UI APK (v2.1+): the client ships inside the
// ---------- launch: accounts, OTP, admin, update check ----------
// Account = permanent library identity. On login the client switches
// its effective deviceId to users.account_device_id, so every existing
// job/clip/template/segment scope follows the account across devices
// and updates. Guest data migrates into the account on first login.
const OTP_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
function sha256(s: string): string { return createHash("sha256").update(s).digest("hex"); }
function otpSecret(): string { return process.env.OTP_SECRET || process.env.ADMIN_TOKEN || "clipkaro-dev-secret"; }
function normEmail(v: string): string | null { const e = v.trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null; }
function normPhone(v: string): string | null { let p = v.replace(/[\s()-]/g, ""); if (/^[6-9]\d{9}$/.test(p)) p = "+91" + p; return /^\+[1-9]\d{7,14}$/.test(p) ? p : null; }
// Email OTP provider chain. Order matters: Brevo first (its verified
// sender can mail anyone), then Resend (the onboarding@resend.dev test
// sender can ONLY mail the Resend account owner — everyone else gets
// 403), then raw SMTP. A provider failure falls through to the next
// configured provider instead of failing the login; the user only ever
// sees a friendly retry message, never a raw provider status.
function emailProvidersConfigured(): string[] {
  const list: string[] = [];
  if (process.env.BREVO_API_KEY) list.push("brevo");
  if (process.env.RESEND_API_KEY) list.push("resend");
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) list.push("smtp");
  return list;
}
function otpFromAddress(fallback: string): string {
  const raw = (process.env.OTP_FROM_EMAIL || "").trim();
  if (!raw) return fallback;
  const m = raw.match(/<([^<>]+)>/);
  return (m ? m[1] : raw).trim() || fallback;
}
async function sendEmailOtp(email: string, code: string): Promise<string> {
  const text = `Your clipkaro login code is ${code}. It expires in 10 minutes.`;
  const subject = "Your clipkaro login code";
  const attempts: Array<{ name: string; run: () => Promise<void> }> = [];
  if (process.env.BREVO_API_KEY) attempts.push({ name: "brevo", run: async () => {
    // Sender must be a Brevo verified sender / authenticated domain;
    // set OTP_FROM_EMAIL to that address (name stays "clipkaro").
    const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json" }, body: JSON.stringify({ sender: { email: otpFromAddress("no-reply@clipkaro.app"), name: "clipkaro" }, to: [{ email }], subject, textContent: text }) });
    if (!r.ok) { const e = new Error(`brevo ${r.status}`) as Error & { status?: number }; e.status = r.status; throw e; }
  } });
  if (process.env.RESEND_API_KEY) attempts.push({ name: "resend", run: async () => {
    const from = process.env.OTP_FROM_EMAIL ? `clipkaro <${otpFromAddress("onboarding@resend.dev")}>` : "clipkaro <onboarding@resend.dev>";
    const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ from, to: [email], subject, text }) });
    if (!r.ok) { const e = new Error(`resend ${r.status}`) as Error & { status?: number }; e.status = r.status; throw e; }
  } });
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) attempts.push({ name: "smtp", run: () => smtpSend(email, text) });
  if (!attempts.length) console.error("[otp-email] no email provider configured (set BREVO_API_KEY, RESEND_API_KEY, or SMTP_HOST/SMTP_USER/SMTP_PASS)");
  for (const a of attempts) {
    try { await a.run(); return a.name; }
    catch (e) {
      const err = e as Error & { status?: number };
      // Provider + status only in the log — never the code or any secret.
      console.error(`[otp-email] provider=${a.name} failed${err.status ? ` status=${err.status}` : ` error=${String(err.message || err).slice(0, 120)}`}`);
    }
  }
  throw new Error("Could not send the code right now. Please try again in a minute.");
}
async function smtpSend(to: string, text: string): Promise<void> {
  const host = process.env.SMTP_HOST!, port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER!, pass = process.env.SMTP_PASS!;
  const from = process.env.OTP_FROM_EMAIL || user;
  let buf = ""; let waiter: ((s: string) => void) | null = null;
  const sock: any = await (Bun as any).connect({ hostname: host, port, tls: port === 465, socket: {
    data(_s: any, d: Uint8Array) { buf += new TextDecoder().decode(d); if (waiter && /\r\n$/.test(buf)) { const w = waiter; waiter = null; const out = buf; buf = ""; w(out); } },
    error() { if (waiter) { const w = waiter; waiter = null; w(""); } },
  }});
  const read = () => new Promise<string>((res) => { if (buf) { const o = buf; buf = ""; res(o); } else waiter = res; setTimeout(() => { if (waiter) { waiter = null; res(buf); buf = ""; } }, 10000); });
  const cmd = async (line: string, expect: string) => { sock.write(line + "\r\n"); const r = await read(); if (!r.startsWith(expect)) throw new Error(`SMTP failed: ${r.slice(0, 120)}`); return r; };
  try {
    await read();
    await cmd(`EHLO clipkaro`, "250");
    if (port !== 465) { await cmd("STARTTLS", "220"); if (sock.upgradeTLS) sock.upgradeTLS({ hostname: host }); await cmd(`EHLO clipkaro`, "250"); }
    await cmd("AUTH LOGIN", "334");
    await cmd(Buffer.from(user).toString("base64"), "334");
    await cmd(Buffer.from(pass).toString("base64"), "235");
    await cmd(`MAIL FROM:<${from.replace(/.*<|>.*/g, "")}>`, "250");
    await cmd(`RCPT TO:<${to}>`, "250");
    await cmd("DATA", "354");
    sock.write(`From: clipkaro <${from.replace(/.*<|>.*/g, "")}>\r\nTo: ${to}\r\nSubject: Your clipkaro login code\r\n\r\n${text}\r\n.\r\n`);
    const r = await read(); if (!r.startsWith("250")) throw new Error(`SMTP send failed: ${r.slice(0, 120)}`);
    await cmd("QUIT", "221").catch(() => undefined);
  } finally { try { sock.end(); } catch { /* noop */ } }
}
async function sendSmsOtp(phone: string, code: string): Promise<string> {
  if (process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    const r = await fetch("https://control.msg91.com/api/v5/otp", { method: "POST", headers: { authkey: process.env.MSG91_AUTH_KEY, "content-type": "application/json" }, body: JSON.stringify({ template_id: process.env.MSG91_TEMPLATE_ID, mobile: phone.replace("+", ""), otp: code }) });
    if (!r.ok) throw new Error(`SMS provider failed (${r.status})`); return "msg91";
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: "POST", headers: { authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"), "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM, Body: `Your clipkaro login code is ${code}. It expires in 10 minutes.` }) });
    if (!r.ok) throw new Error(`SMS provider failed (${r.status})`); return "twilio";
  }
  throw new Error("Phone SMS login is not available yet. Please use Email to create your account.");
}
type AuthUser = { id: number; email: string | null; phone: string | null; account_device_id: string; created_at: number; last_login_at: number | null };
function sessionUser(req: Request): AuthUser | null {
  const h = req.headers.get("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const row = sqlite.query("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").get(sha256(token), Date.now()) as AuthUser | null;
  if (row) sqlite.query("UPDATE sessions SET last_seen_at=? WHERE token_hash=?").run(Date.now(), sha256(token));
  return row ?? null;
}
function userStats(user: AuthUser) {
  const q = (sql: string) => (sqlite.query(sql).get(user.account_device_id) as any)?.n ?? 0;
  const jobs = q("SELECT COUNT(*) n FROM jobs WHERE device_id=?");
  const clipsTotal = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=?");
  const clipsReady = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=? AND c.status='ready'");
  const making = q("SELECT COUNT(*) n FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=? AND c.status IN ('queued','processing')");
  const phoneClips = (sqlite.query("SELECT COUNT(*) n FROM clip_history WHERE user_id=?").get(user.id) as any)?.n ?? 0;
  const history = sqlite.query("SELECT file_name,title,size_bytes,duration_sec,created_at FROM clip_history WHERE user_id=? ORDER BY created_at DESC LIMIT 100").all(user.id);
  const recentJobs = sqlite.query("SELECT id,source_title,platform,mode,status,created_at FROM jobs WHERE device_id=? ORDER BY id DESC LIMIT 20").all(user.account_device_id);
  return { jobs, clipsTotal, clipsReady, making, phoneClips, history, recentJobs };
}
function publicUser(u: AuthUser) { return { id: u.id, email: u.email, phone: u.phone, accountDeviceId: u.account_device_id, createdAt: u.created_at, lastLoginAt: u.last_login_at }; }
function ensureFeatureTable(): void {
  // Migration 0012 creates this on boot; this guard keeps the
  // endpoint working even if a deploy misses the migration file.
  // v5.3: login removed, so guest requests need user_id nullable
  // plus device_id/ip for spam rate limiting. Recreate the table
  // once if it still has the old NOT NULL user_id, keeping rows.
  sqlite.exec("CREATE TABLE IF NOT EXISTS feature_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, identifier TEXT, title TEXT NOT NULL, detail TEXT, device_id TEXT, ip TEXT, created_at INTEGER NOT NULL)");
  const cols = sqlite.query("PRAGMA table_info(feature_requests)").all() as any[];
  const userCol = cols.find((c) => c.name === "user_id");
  if (userCol && userCol.notnull === 1) {
    sqlite.exec(`CREATE TABLE feature_requests_v53 (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, identifier TEXT, title TEXT NOT NULL, detail TEXT, device_id TEXT, ip TEXT, created_at INTEGER NOT NULL);
      INSERT INTO feature_requests_v53(id,user_id,identifier,title,detail,created_at) SELECT id,user_id,identifier,title,detail,created_at FROM feature_requests;
      DROP TABLE feature_requests;
      ALTER TABLE feature_requests_v53 RENAME TO feature_requests;`);
  } else {
    if (!cols.some((c) => c.name === "device_id")) sqlite.exec("ALTER TABLE feature_requests ADD COLUMN device_id TEXT");
    if (!cols.some((c) => c.name === "ip")) sqlite.exec("ALTER TABLE feature_requests ADD COLUMN ip TEXT");
  }
}
function httpsUrlOrNull(v: string | undefined): string | null {
  const s = (v || "").trim();
  return /^https:\/\/[^\s]+$/i.test(s) ? s : null;
}
async function handleAuth(req: Request, url: URL): Promise<Response> {
  const path = url.pathname;
  if (path === "/app-config" && req.method === "GET") {
    // Owner-set links (Render env) so the support QR / Instagram
    // can change after deploy without a new APK. Null = not set
    // yet; the app shows an honest placeholder, never a fake QR.
    return json({
      supportQrUrl: httpsUrlOrNull(process.env.SUPPORT_QR_URL),
      instagramUrl: httpsUrlOrNull(process.env.INSTAGRAM_URL),
      supportNote: (process.env.SUPPORT_NOTE || "").trim().slice(0, 300) || null,
    });
  }
  if (path === "/update-check" && req.method === "GET") {
    const current = Number(url.searchParams.get("versionCode") || 0);
    const latest = Number(process.env.LATEST_VERSION_CODE || 23);
    return json({ updateAvailable: latest > current, latestVersionCode: latest, latestVersionName: process.env.LATEST_VERSION_NAME || "5.3", apkUrl: process.env.LATEST_APK_URL || "https://github.com/aditya-ugc/clipkaro-final/releases/tag/v1.0", notes: process.env.LATEST_UPDATE_NOTES || "Simple app: no login, straight to making clips. Support us and Menu inside." });
  }
  if (path === "/admin" && req.method === "GET") return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (path.startsWith("/admin/")) {
    const token = (req.headers.get("x-admin-token") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "")).trim();
    if (!process.env.ADMIN_TOKEN) return json({ error: "ADMIN_TOKEN is not set on the server yet." }, 503);
    if (token !== process.env.ADMIN_TOKEN) return json({ error: "Wrong admin token." }, 401);
    if (path === "/admin/users") {
      const users = sqlite.query(`SELECT u.id,u.email,u.phone,u.created_at,u.last_login_at,
        (SELECT COUNT(*) FROM jobs j WHERE j.device_id=u.account_device_id) jobs,
        (SELECT COUNT(*) FROM clips c JOIN jobs j ON j.id=c.job_id WHERE j.device_id=u.account_device_id AND c.status='ready') clips_ready,
        (SELECT COUNT(*) FROM clip_history h WHERE h.user_id=u.id) phone_clips,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?) active_sessions
        FROM users u ORDER BY u.id DESC LIMIT 500`).all(Date.now());
      const totals = sqlite.query("SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM jobs) jobs,(SELECT COUNT(*) FROM clips WHERE status='ready') clips_ready").get();
      return json({ users, totals });
    }
    if (path === "/admin/logins") return json({ logins: sqlite.query("SELECT identifier,channel,created_at FROM login_events ORDER BY id DESC LIMIT 100").all() });
    if (path === "/admin/feature-requests") {
      ensureFeatureTable();
      return json({ featureRequests: sqlite.query("SELECT f.id,f.title,f.detail,f.created_at,f.device_id,COALESCE(u.email,u.phone,f.identifier) identifier FROM feature_requests f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 200").all() });
    }
    return json({ error: "Not found." }, 404);
  }
  if (path === "/auth/request-otp" && req.method === "POST") {
    const body = await req.json().catch(() => ({})) as any;
    const channel = body.channel === "phone" ? "phone" : "email";
    const identifier = channel === "email" ? normEmail(String(body.identifier || "")) : normPhone(String(body.identifier || ""));
    if (!identifier) return json({ error: channel === "email" ? "Enter a valid email address." : "Enter a valid phone number with country code." }, 400);
    const now = Date.now();
    const recent = sqlite.query("SELECT COUNT(*) n, MAX(created_at) last FROM otp_codes WHERE identifier=? AND created_at>?").get(identifier, now - 15 * 60 * 1000) as any;
    if ((recent?.n ?? 0) >= 3) return json({ error: "Too many codes requested. Wait 15 minutes and try again." }, 429);
    if (recent?.last && now - recent.last < 30_000) return json({ error: "Wait 30 seconds before requesting another code." }, 429);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    let provider = "dev";
    if (process.env.AUTH_DEV_OTP === "1") provider = "dev";
    else {
      try { provider = channel === "email" ? await sendEmailOtp(identifier, code) : await sendSmsOtp(identifier, code); }
      catch (e) { return json({ error: (e as Error).message }, 503); }
    }
    sqlite.query("INSERT INTO otp_codes(identifier,channel,code_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,0,?)").run(identifier, channel, sha256(identifier + ":" + code + ":" + otpSecret()), now + OTP_TTL_MS, now);
    return json({ ok: true, channel, identifier, provider, ...(provider === "dev" ? { devOtp: code, warning: "Dev OTP mode is ON (AUTH_DEV_OTP=1). Turn it off before public launch." } : {}) });
  }
  if (path === "/auth/verify" && req.method === "POST") {
    const body = await req.json().catch(() => ({})) as any;
    const channel = body.channel === "phone" ? "phone" : "email";
    const identifier = channel === "email" ? normEmail(String(body.identifier || "")) : normPhone(String(body.identifier || ""));
    const code = String(body.code || "").trim();
    if (!identifier || !/^\d{6}$/.test(code)) return json({ error: "Enter the 6-digit code." }, 400);
    const row = sqlite.query("SELECT * FROM otp_codes WHERE identifier=? ORDER BY id DESC LIMIT 1").get(identifier) as any;
    if (!row || row.expires_at < Date.now()) return json({ error: "Code expired. Request a new one." }, 400);
    if (row.attempts >= 5) return json({ error: "Too many wrong attempts. Request a new code." }, 429);
    if (row.code_hash !== sha256(identifier + ":" + code + ":" + otpSecret())) {
      sqlite.query("UPDATE otp_codes SET attempts=attempts+1 WHERE id=?").run(row.id);
      return json({ error: "Wrong code. Check and try again." }, 400);
    }
    sqlite.query("DELETE FROM otp_codes WHERE identifier=?").run(identifier);
    const now = Date.now();
    let user = sqlite.query(channel === "email" ? "SELECT * FROM users WHERE email=?" : "SELECT * FROM users WHERE phone=?").get(identifier) as AuthUser | null;
    let isNew = false;
    if (!user) {
      const acct = "acct-" + crypto.randomUUID();
      sqlite.query(channel === "email" ? "INSERT INTO users(email,account_device_id,created_at,last_login_at) VALUES(?,?,?,?)" : "INSERT INTO users(phone,account_device_id,created_at,last_login_at) VALUES(?,?,?,?)").run(identifier, acct, now, now);
      user = sqlite.query("SELECT * FROM users WHERE account_device_id=?").get(acct) as AuthUser;
      isNew = true;
    } else sqlite.query("UPDATE users SET last_login_at=? WHERE id=?").run(now, user.id);
    // Migrate guest library into the account (once per device).
    const guest = typeof body.guestDeviceId === "string" && /^[A-Za-z0-9-]{8,80}$/.test(body.guestDeviceId) ? body.guestDeviceId : null;
    let migratedJobs = 0;
    if (guest && guest !== user.account_device_id) {
      const claimed = sqlite.query("SELECT user_id FROM claimed_devices WHERE device_id=?").get(guest) as any;
      if (!claimed || claimed.user_id === user.id) {
        migratedJobs = (sqlite.query("SELECT COUNT(*) n FROM jobs WHERE device_id=?").get(guest) as any)?.n ?? 0;
        sqlite.query("UPDATE jobs SET device_id=? WHERE device_id=?").run(user.account_device_id, guest);
        sqlite.query("UPDATE templates SET device_id=? WHERE device_id=?").run(user.account_device_id, guest);
        sqlite.query("INSERT OR REPLACE INTO claimed_devices(device_id,user_id,created_at) VALUES(?,?,?)").run(guest, user.id, now);
      }
    }
    const token = crypto.randomUUID() + "." + crypto.randomUUID();
    sqlite.query("INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)").run(sha256(token), user.id, now, now + SESSION_TTL_MS, now);
    sqlite.query("INSERT INTO login_events(user_id,identifier,channel,created_at) VALUES(?,?,?,?)").run(user.id, identifier, channel, now);
    return json({ ok: true, token, isNew, migratedJobs, user: publicUser(user), stats: userStats(user) });
  }
  const user = sessionUser(req);
  if (path === "/auth/me" && req.method === "GET") {
    if (!user) return json({ user: null });
    return json({ user: publicUser(user), stats: userStats(user) });
  }
  if (path === "/auth/logout" && req.method === "POST") {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (token) sqlite.query("DELETE FROM sessions WHERE token_hash=?").run(sha256(token));
    return json({ ok: true });
  }
  if (path === "/auth/sync-clips" && req.method === "POST") {
    if (!user) return json({ error: "Login required." }, 401);
    const body = await req.json().catch(() => ({})) as any;
    const clips = Array.isArray(body.clips) ? body.clips.slice(0, 200) : [];
    let saved = 0;
    for (const c of clips) {
      const name = String(c.fileName || c.name || "").slice(0, 200);
      if (!name) continue;
      sqlite.query("INSERT INTO clip_history(user_id,file_name,title,size_bytes,duration_sec,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,file_name) DO UPDATE SET title=excluded.title,size_bytes=excluded.size_bytes,duration_sec=excluded.duration_sec")
        .run(user.id, name, c.title ? String(c.title).slice(0, 200) : null, Number(c.sizeBytes) || null, Number(c.durationSec) || null, Number(c.createdAt) || Date.now());
      saved++;
    }
    return json({ ok: true, saved, stats: userStats(user) });
  }
  if ((path === "/feature-request" || path === "/auth/feature-request") && req.method === "POST") {
    // v5.3: no login. Anyone can request a feature; the optional
    // email is only for a reply. Spam guard is per device + IP:
    // 1 per minute, 5 per day, whichever hits first.
    const body = await req.json().catch(() => ({})) as any;
    const title = String(body.title || "").trim().slice(0, 120);
    const detail = String(body.detail || "").trim().slice(0, 2000);
    if (title.length < 3) return json({ error: "Write a short title for your request." }, 400);
    const emailRaw = String(body.email || "").trim();
    const email = emailRaw ? normEmail(emailRaw) : null;
    if (emailRaw && !email) return json({ error: "That email does not look right. Fix it or leave it empty." }, 400);
    const deviceId = typeof body.deviceId === "string" && /^[A-Za-z0-9-]{8,80}$/.test(body.deviceId) ? body.deviceId : null;
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 64) || null;
    ensureFeatureTable();
    const now = Date.now();
    const recent = sqlite.query(
      "SELECT COUNT(*) n, MAX(created_at) last FROM feature_requests WHERE created_at>? AND ((? IS NOT NULL AND device_id=?) OR (? IS NOT NULL AND ip=?))",
    ).get(now - 24 * 60 * 60 * 1000, deviceId, deviceId, ip, ip) as any;
    if ((recent?.n ?? 0) >= 5) return json({ error: "You have sent 5 requests today. Please try again tomorrow." }, 429);
    if (recent?.last && now - recent.last < 60_000) return json({ error: "Wait a minute before sending another request." }, 429);
    sqlite.query("INSERT INTO feature_requests(user_id,identifier,title,detail,device_id,ip,created_at) VALUES(?,?,?,?,?,?,?)")
      .run(user?.id ?? null, email || user?.email || user?.phone || null, title, detail || null, deviceId, ip, now);
    return json({ ok: true });
  }
  return json({ error: "Not found." }, 404);
}
const ADMIN_HTML = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>clipkaro admin</title>
<body style="font-family:system-ui;background:#060e11;color:#e6fffa;margin:0;padding:20px">
<h1>clipkaro admin</h1><p>Owner only. Paste your ADMIN_TOKEN.</p>
<input id="t" type="password" placeholder="Admin token" style="padding:12px;border-radius:10px;width:min(420px,90%)">
<button onclick="load()" style="padding:12px 18px;border-radius:10px;background:#2dd4bf;border:0;font-weight:700">Open</button>
<pre id="out" style="white-space:pre-wrap"></pre>
<script>
async function load(){const t=document.getElementById('t').value;localStorage.setItem('ck-admin',t);
const h={'x-admin-token':t};const u=await(await fetch('/admin/users',{headers:h})).json();
const l=await(await fetch('/admin/logins',{headers:h})).json();
const f=await(await fetch('/admin/feature-requests',{headers:h})).json();
document.getElementById('out').textContent=JSON.stringify({totals:u.totals,users:u.users,recentLogins:l.logins,featureRequests:f.featureRequests},null,2);}
document.getElementById('t').value=localStorage.getItem('ck-admin')||'';
</script></body>`;


// APK and runs on the virtual origin https://clipkaro.local/, so
// every API call is cross-origin to this server. Allow any origin
// on the API surface only (auth is the per-device ID in the body /
// query, no cookies), answer preflights, and expose the blob
// streaming headers App.tsx fetchFile / <video> need cross-origin.
function isCorsPath(pathname: string): boolean {
  return (
    pathname === "/actions" ||
    pathname === "/health" ||
    pathname.startsWith("/phone-") ||
    pathname.startsWith("/blobs/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/admin") ||
    pathname === "/update-check" ||
    pathname === "/app-config" ||
    pathname === "/feature-request"
  );
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
  "access-control-allow-headers":
    "content-type, range, if-range, if-none-match, authorization, x-admin-token",
  "access-control-expose-headers":
    "content-range, content-length, accept-ranges, etag, content-disposition",
  "access-control-max-age": "86400",
};

function withCors(req: Request, res: Response): Response {
  const { pathname } = new URL(req.url);
  if (!isCorsPath(pathname)) return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

async function handleRequest(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    // Preflight from the bundled clipkaro.local origin (JSON POSTs
    // and Range blob fetches are not CORS-safelisted).
    if (req.method === "OPTIONS" && isCorsPath(pathname))
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    try {
      if (pathname === "/health")
        return json({
          ok: true,
          service: "clipkaro",
          version: "phone-segment-v18",
          auth: false,
          loginRequired: false,
          adminPanel: true,
          updateCheck: true,
          appConfig: true,
          featureRequests: true,
          supportQrConfigured: !!httpsUrlOrNull(process.env.SUPPORT_QR_URL),
          instagramConfigured: !!httpsUrlOrNull(process.env.INSTAGRAM_URL),
          otpEmailConfigured: emailProvidersConfigured().length > 0,
          emailProviders: emailProvidersConfigured(),
          otpSmsConfigured: !!(process.env.MSG91_AUTH_KEY || process.env.TWILIO_ACCOUNT_SID),
          devOtp: process.env.AUTH_DEV_OTP === "1",
          persistence: process.env.DATABASE_URL ? "external-db-configured" : "sqlite-ephemeral-host",
          phoneLibrary: true,
          phoneCaptions: true,
          phoneTts: true,
          phoneDebugPersist: true,
          cors: true,
          bundledUi: true,
          clipRetention: "no-ttl",
          clipAutoSaveToPhone: "v2-mediastore-retry",
          actions: Object.keys(actionMap).length,
          migrationsApplied,
          uptimeSec: Math.round(process.uptime()),
        });
      if (pathname === "/actions" && req.method === "POST") {
        const body = (await req.json().catch(() => null)) as {
          action?: string;
          args?: unknown;
        } | null;
        if (!body?.action) return json({ error: "Missing action." }, 400);
        const started = Date.now();
        try {
          const result = await dispatch(body.action, body.args ?? {}, requestOrigin(req));
          maybeKickJobDriver(body.action, body.args ?? {}, result);
          const ms = Date.now() - started;
          console.log(`[action] ${body.action} ${ms}ms ok`);
          return json(result ?? null);
        } catch (e) {
          const err = e as Error & { status?: number; issues?: unknown };
          const isZod = Array.isArray(err.issues);
          console.error(`[action] ${body.action} failed:`, err.message);
          return json(
            {
              error: isZod
                ? `Invalid request: ${err.message.slice(0, 300)}`
                : err.message || "Something went wrong. Please try again.",
            },
            err.status ?? (isZod ? 400 : 500),
          );
        }
      }
      if (pathname.startsWith("/auth/") || pathname.startsWith("/admin") || pathname === "/update-check" || pathname === "/app-config" || pathname === "/feature-request") return handleAuth(req, url);
      if (pathname === "/phone-segment")
        return handlePhoneSegment(req, url);
      if (pathname === "/phone-captions")
        return handlePhoneCaptions(req, url);
      if (pathname === "/phone-tts") return handlePhoneTts(req, url);
      if (pathname === "/phone-debug") return handlePhoneDebug(req, url);
      if (pathname.startsWith("/blobs/") ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/admin") ||
    pathname === "/update-check" && (req.method === "GET" || req.method === "HEAD")) {
        const key = pathname
          .slice("/blobs/".length)
          .split("/")
          .map(decodeURIComponent)
          .join("/");
        return serveBlob(req, key);
      }
      if (req.method === "GET" || req.method === "HEAD") return serveStatic(pathname);
      return json({ error: "Not found." }, 404);
    } catch (e) {
      console.error("[http]", e);
      return json({ error: "Server error. Please try again." }, 500);
    }
}

const server = Bun.serve({
  port: PORT,
  hostname: HOST,
  // Renders/uploads are long; the original action budget was ~30s but
  // standalone steps (probe/render part) may legitimately take minutes.
  idleTimeout: 255,
  maxRequestBodySize: 128 * 1024 * 1024,
  fetch: (req) => handleRequest(req).then((res) => withCors(req, res)),
});

// Restart resume: jobs/clips left queued/processing by a restart
// (OOM/deploy/sleep) resume automatically instead of vanishing or
// sitting in Making forever. Sequential, one job at a time; the
// client lane may also drive — processStep driver-claim + the heavy
// mutex keep that safe. Phone segments may need re-upload after a
// disk wipe: the client's job watcher re-extracts on listClips.
async function resumeStuckJobs(): Promise<void> {
  try {
    const stuck = sqlite
      .query(
        "SELECT id, device_id FROM jobs WHERE status IN ('queued','processing') AND device_id IS NOT NULL ORDER BY id",
      )
      .all() as { id: number; device_id: string }[];
    if (stuck.length === 0) return;
    console.log(`[resume] ${stuck.length} stuck job(s) after boot: ${stuck.map((j) => j.id).join(",")}`);
    // The continuous driver chains steps with no poll sleep and
    // waits lock-free for phone uploads; upload jobs resume from
    // their stored source bytes.
    for (const job of stuck) kickJobDriver(job.id, job.device_id);
  } catch (e) {
    console.error("[resume] failed:", (e as Error).message);
  }
}
setTimeout(() => void resumeStuckJobs(), 250);

console.log(
  `clipkaro hosted server on http://${HOST}:${server.port} ` +
    `(data=${DATA_DIR}, client=${CLIENT_DIST}, actions=${Object.keys(actionMap).length}` +
    `${migrationsApplied.length ? `, migrations=${migrationsApplied.join(",")}` : ""})`,
);
