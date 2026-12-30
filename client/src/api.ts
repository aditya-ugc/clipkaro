// Typed RPC client. Types come straight from `server/src/actions.ts` — no
// codegen. `createActionClient` returns a proxy that POSTs `{action, args}`
// to `./actions` and returns the typed response.
//
// Per-device isolation (public APK / shared link): every phone or browser
// gets one permanent random ID in localStorage, sent with every action.
// The server scopes jobs, clips and templates to that ID, so each user
// only ever sees their own clips. Clearing app data starts a fresh library.
//
// Phone-segment glue (APK only, UI unchanged): YouTube bot-blocks video
// download from the server's datacenter IP, but not from the phone. When
// the native bridge (window.ClipkaroNative, injected by the APK) exists,
// this glue asks the phone to extract the needed YouTube segment
// on-device and upload it to the server BEFORE preview / layout-frame /
// job-render actions that need those bytes. In a plain browser there is
// no bridge and every call behaves exactly as before.
//
// Phone-TTS glue (APK v1.9+, UI unchanged): the server's edge-tts is
// blocked from Render, so Hindi/English dub lines are synthesized by
// the phone's own TTS engine and uploaded as WAVs (POST /phone-tts)
// before preview/render actions that need them; the server dub uses
// phone files first. Older APKs lack bridge.synthesize and every
// hook below is a no-op. See ensurePhoneTts.
//
// Auto-save glue (APK v1.6+, v1.7 retry/trigger fixes, UI unchanged): listClips results are
// scanned and every Ready clip is copied to the phone gallery once
// per clip version via the native DownloadManager bridge, because
// the hosted server's ephemeral disk can wipe its library on
// restart. See autoSaveReadyClips below.

import type { Actions } from "../../server/src/actions";
import { createActionClient } from "@hatch/space-sdk/client";

const DEVICE_KEY = "clipkaro-device-id";

const sessionDeviceId = `dev-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 14)}`;

let nativeDeviceId: string | null = null;

export function getDeviceId(): string {
  // APK: stable ID from native SharedPreferences (survives WebView
  // storage clears). adoptDeviceId seeds it with the existing
  // localStorage ID on first use so the current library is kept.
  try {
    if (nativeDeviceId) return nativeDeviceId;
    const bridge =
      typeof window !== "undefined" ? window.ClipkaroNative : undefined;
    if (bridge && (bridge.adoptDeviceId || bridge.getDeviceId)) {
      let existing = "";
      try {
        existing = localStorage.getItem(DEVICE_KEY) ?? "";
      } catch { /* ignore */ }
      const id = bridge.adoptDeviceId
        ? bridge.adoptDeviceId(existing)
        : bridge.getDeviceId!();
      if (id && /^[A-Za-z0-9-]{8,80}$/.test(id)) {
        nativeDeviceId = id;
        try {
          localStorage.setItem(DEVICE_KEY, id);
        } catch { /* ignore */ }
        return id;
      }
    }
  } catch { /* fall through to localStorage ID */ }
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing && /^[A-Za-z0-9-]{8,80}$/.test(existing)) return existing;
    const fresh =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(DEVICE_KEY, fresh);
    return fresh;
  } catch {
    // Storage blocked (rare WebView setting): keep one ID for this session
    // so the flow still works end to end.
    return sessionDeviceId;
  }
}

const rawApi = createActionClient<typeof Actions>();

type AnyAction = (args: Record<string, unknown>) => Promise<unknown>;

// ---------- native phone-segment bridge ----------

interface ClipkaroNative {
  getDeviceId?: () => string;
  adoptDeviceId?: (existing: string) => string;
  // APK v1.6+: auto-save a Ready clip to the phone gallery, once per
  // clip version (dedupe durable in native SharedPreferences).
  saveClipToPhone?: (url: string, fileName: string, clipKey: string) => string;
  isClipSavedOnPhone?: (clipKey: string) => boolean;
  // APK v1.7+: "saved" | "queued" (live copy) | "unknown" (retry).
  getClipSaveStatus?: (clipKey: string) => string;
  extractSegment: (
    url: string,
    startSec: number,
    endSec: number,
    height: number,
    deviceId: string,
    uploadBase: string,
    callbackId: string,
  ) => void;
  // APK v1.9+: synthesize one dub line with the phone TTS engine and
  // upload the WAV to POST {uploadBase}/phone-tts?deviceId&lang&gender&hash
  // (hash = sha256 hex of `${lang}|${gender}|${normalizedText}`).
  // Completion via window.__clipkaroNativeCb[callbackId](ok, error),
  // same pattern as extractSegment. Absent on older APKs.
  synthesize?: (
    text: string,
    lang: string,
    gender: string,
    deviceId: string,
    uploadBase: string,
    callbackId: string,
  ) => void;
}

declare global {
  interface Window {
    ClipkaroNative?: ClipkaroNative;
    __clipkaroNativeCb?: Record<
      string,
      (ok: boolean, error: string) => void
    >;
  }
}

function reportDebug(data: Record<string, unknown>): void {
  try {
    void fetch("./phone-debug", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: "api", ...data }),
      keepalive: true,
    }).catch(() => undefined);
  } catch { /* diagnostics only */ }
}

function nativeBridge(): ClipkaroNative | null {
  try {
    return typeof window !== "undefined" && window.ClipkaroNative
      ? window.ClipkaroNative
      : null;
  } catch {
    return null;
  }
}

function youtubeId(url: unknown): string | null {
  if (typeof url !== "string") return null;
  return (
    url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/|v\/))([A-Za-z0-9_-]{11})/,
    )?.[1] ?? null
  );
}

// One extraction at a time on the phone (slow net + radio), deduped by
// video+range+height. Failures are remembered briefly so a blocked
// extraction does not stall every retry of the step machine.
//
// Priority: real requests (preview/layout/createJob/processStep) jump
// ahead of any queued prefetch; a prefetch only runs when the phone is
// completely idle, otherwise it is skipped outright (never cached,
// never marked failed) so it can never delay a real extraction. An
// already-running prefetch cannot be cancelled through the bridge, but
// it is a small 360p/15s segment and a real request for the same range
// dedupes onto that very promise.
const extractCache = new Map<string, Promise<boolean>>();
// Clips already force-re-extracted once for missing sound (per session).
const forceExtractedClips = new Set<number>();
const extractFailedAt = new Map<string, number>();
const extractVerifiedAt = new Map<string, number>();
let extractRunning = false;
const extractQueue: {
  prefetch: boolean;
  run: () => Promise<boolean>;
  resolve: (ok: boolean) => void;
}[] = [];

function extractBusy(): boolean {
  return extractRunning || extractQueue.length > 0;
}

function pumpExtractQueue(): void {
  if (extractRunning) return;
  const task = extractQueue.shift();
  if (!task) return;
  extractRunning = true;
  task
    .run()
    .then(task.resolve, () => task.resolve(false))
    .finally(() => {
      extractRunning = false;
      pumpExtractQueue();
    });
}

function enqueueExtract(
  prefetch: boolean,
  run: () => Promise<boolean>,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const task = { prefetch, run, resolve };
    if (prefetch) {
      extractQueue.push(task);
    } else {
      // Real request: insert ahead of queued prefetches.
      const firstPrefetch = extractQueue.findIndex((t) => t.prefetch);
      if (firstPrefetch === -1) extractQueue.push(task);
      else extractQueue.splice(firstPrefetch, 0, task);
    }
    pumpExtractQueue();
  });
}

async function serverHasSegment(
  videoId: string,
  startSec: number,
  endSec: number,
  height: number,
): Promise<boolean> {
  try {
    const res = await fetch(
      `./phone-segment?videoId=${videoId}&start=${Math.floor(startSec)}&end=${Math.ceil(endSec)}&height=${height}&deviceId=${encodeURIComponent(getDeviceId())}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { have?: boolean };
    return data.have === true;
  } catch {
    return false;
  }
}

function extractOnPhone(
  url: string,
  startSec: number,
  endSec: number,
  height: number,
  opts?: { prefetch?: boolean; force?: boolean },
): Promise<boolean> {
  const prefetch = opts?.prefetch === true;
  // Force: the server holds a VIDEO-ONLY segment for this range (its
  // status check cannot tell — it only sees the video file), so the
  // usual "already have it" shortcut must be skipped and the phone
  // must extract again, this time uploading the sound track too.
  const force = opts?.force === true;
  const bridge = nativeBridge();
  const videoId = youtubeId(url);
  reportDebug({ event: "extract-request", bridge: !!bridge, videoId, startSec, endSec, height, prefetch });
  if (!bridge || !videoId || endSec <= startSec) return Promise.resolve(false);
  const start = Math.max(0, Math.floor(startSec));
  const end = Math.ceil(endSec);
  const key = `${videoId}|${start}|${end}|${height}`;
  if (force) {
    extractCache.delete(key);
    extractFailedAt.delete(key);
  }
  const cached = extractCache.get(key);
  if (cached) {
    // A cached success is only true while the server still holds the
    // segment. Render restarts wipe its disk: without re-checking,
    // preview/render glue believed the segment was uploaded forever
    // and the server fell back to its bot-blocked download (the
    // 2026-12-30 20:05 auto-preview failure). Re-verify stale
    // successes against the server; missing -> extract again.
    if (Date.now() - (extractVerifiedAt.get(key) ?? 0) < 20_000) return cached;
    return cached.then(async (ok) => {
      if (!ok) return ok;
      if (await serverHasSegment(videoId, start, end, height)) {
        extractVerifiedAt.set(key, Date.now());
        return true;
      }
      reportDebug({ event: "extract-cache-stale", videoId, start, end, height });
      extractCache.delete(key);
      extractVerifiedAt.delete(key);
      return extractOnPhone(url, start, end, height, { force: true });
    });
  }
  const failedAt = extractFailedAt.get(key) ?? 0;
  if (!force && Date.now() - failedAt < 60_000) return Promise.resolve(false);
  // Prefetch is opportunistic: only when the phone is idle. Skipping
  // leaves no cache/failure trace, so a later real request for this
  // range still extracts normally.
  if (prefetch && extractBusy()) {
    reportDebug({ event: "prefetch-skip-busy", videoId, start, end, height });
    return Promise.resolve(false);
  }

  const nativeRun = (): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
      const timer = setTimeout(() => {
        delete window.__clipkaroNativeCb?.[callbackId];
        resolve(false);
      }, 240_000);
      window.__clipkaroNativeCb = window.__clipkaroNativeCb ?? {};
      window.__clipkaroNativeCb[callbackId] = (ok, error) => {
        reportDebug({ event: "extract-result", videoId, start, end, height, prefetch, ok, error: String(error ?? "").slice(0, 300) });
        clearTimeout(timer);
        delete window.__clipkaroNativeCb?.[callbackId];
        resolve(ok === true);
      };
      try {
        bridge.extractSegment(
          url,
          start,
          end,
          height,
          getDeviceId(),
          window.location.origin,
          callbackId,
        );
      } catch {
        clearTimeout(timer);
        resolve(false);
      }
    });

  const job = (async (): Promise<boolean> => {
    // Already on the server (e.g. an earlier prefetch covered this
    // range): answer without queueing behind an unrelated extraction.
    if (!force && (await serverHasSegment(videoId, start, end, height))) {
      extractVerifiedAt.set(key, Date.now());
      return true;
    }
    // A real request may have started while we checked: prefetch yields.
    if (prefetch && extractBusy()) {
      reportDebug({ event: "prefetch-skip-busy", videoId, start, end, height });
      return false;
    }
    return enqueueExtract(prefetch, async () => {
      // Re-check at the front of the queue: a covering segment may
      // have landed while this task waited. (Skipped when forced:
      // the covering segment is exactly the sound-less one.)
      if (!force && (await serverHasSegment(videoId, start, end, height))) {
        extractVerifiedAt.set(key, Date.now());
        return true;
      }
      return nativeRun();
    });
  })();
  const tracked = job.then(
    (ok) => {
      if (ok) extractVerifiedAt.set(key, Date.now());
      if (!ok) {
        // A failed/skipped prefetch must not poison the 60s failure
        // window for a later real request on the same range.
        if (!prefetch) extractFailedAt.set(key, Date.now());
        extractCache.delete(key);
      }
      return ok;
    },
    () => {
      if (!prefetch) extractFailedAt.set(key, Date.now());
      extractCache.delete(key);
      return false;
    },
  );
  extractCache.set(key, tracked);
  return tracked;
}

// ---------- native phone-TTS bridge (APK v1.9+) ----------
//
// Dub lines the client already knows (previewDub `lines`, createJob /
// rerenderClip `dubScript`, a clip's stored dubScript from listClips,
// the fixed voiceSample texts) are synthesized on the phone and
// uploaded BEFORE the server action that renders/previews the voice,
// because edge-tts is blocked from the server. Lines only the server
// knows (auto clips: script translated during render) are picked up
// afterwards by the listClips scan / job watcher / next processStep,
// so the server's retry finds the phone WAVs and succeeds.
//
// Best-effort throughout: failures are logged to phone-debug
// (phone-tts-*) and never throw or block the clip — the server action
// still runs and reports its own honest result. One line at a time
// (single phone TTS engine), deduped in-flight by line hash, failed
// lines cool down 60s, and a server "have it" answer is trusted for
// 20s only (Render restarts wipe its disk, same as segments).

type TtsLang = "hi" | "en";
type TtsGender = "male" | "female";

const ttsInFlight = new Map<string, Promise<boolean>>();
const ttsFailedAt = new Map<string, number>();
const ttsVerifiedAt = new Map<string, number>();
let ttsChain: Promise<unknown> = Promise.resolve();

function enqueueTts(run: () => Promise<boolean>): Promise<boolean> {
  const result = ttsChain.then(run, run);
  ttsChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function normalizeTtsText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

async function ttsLineHash(
  lang: TtsLang,
  gender: TtsGender,
  normalizedText: string,
): Promise<string | null> {
  try {
    if (!crypto?.subtle) return null;
    const bytes = new TextEncoder().encode(
      `${lang}|${gender}|${normalizedText}`,
    );
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

async function serverHasPhoneTts(hash: string): Promise<boolean> {
  try {
    const res = await fetch(
      `./phone-tts?deviceId=${encodeURIComponent(getDeviceId())}&hash=${hash}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { have?: boolean };
    return data.have === true;
  } catch {
    return false;
  }
}

function synthesizeOnPhone(
  bridge: ClipkaroNative,
  text: string,
  lang: TtsLang,
  gender: TtsGender,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    const timer = setTimeout(() => {
      delete window.__clipkaroNativeCb?.[callbackId];
      reportDebug({ event: "phone-tts-failed", lang, gender, error: "timeout" });
      resolve(false);
    }, 120_000);
    window.__clipkaroNativeCb = window.__clipkaroNativeCb ?? {};
    window.__clipkaroNativeCb[callbackId] = (ok, error) => {
      clearTimeout(timer);
      delete window.__clipkaroNativeCb?.[callbackId];
      if (ok !== true)
        reportDebug({
          event: "phone-tts-failed",
          lang,
          gender,
          error: String(error ?? "").slice(0, 300),
        });
      resolve(ok === true);
    };
    try {
      bridge.synthesize!(
        text,
        lang,
        gender,
        getDeviceId(),
        window.location.origin,
        callbackId,
      );
    } catch (e) {
      clearTimeout(timer);
      delete window.__clipkaroNativeCb?.[callbackId];
      reportDebug({
        event: "phone-tts-failed",
        lang,
        gender,
        error: String(e instanceof Error ? e.message : e).slice(0, 300),
      });
      resolve(false);
    }
  });
}

async function ensurePhoneTtsLine(
  bridge: ClipkaroNative,
  rawText: string,
  lang: TtsLang,
  gender: TtsGender,
): Promise<boolean> {
  const text = normalizeTtsText(rawText);
  if (!text) return true;
  const hash = await ttsLineHash(lang, gender, text);
  // No crypto.subtle (non-secure context): the native side still
  // hashes for its upload, so synthesize blind; dedupe/cooldown key
  // on the line itself and only the have-check is skipped.
  const key = hash ?? `${lang}|${gender}|${text}`;
  if (Date.now() - (ttsVerifiedAt.get(key) ?? 0) < 20_000) return true;
  const inFlight = ttsInFlight.get(key);
  if (inFlight) return inFlight;
  if (Date.now() - (ttsFailedAt.get(key) ?? 0) < 60_000) return false;
  const job = enqueueTts(async () => {
    if (hash && (await serverHasPhoneTts(hash))) {
      ttsVerifiedAt.set(key, Date.now());
      return true;
    }
    const ok = await synthesizeOnPhone(bridge, text, lang, gender);
    if (ok) {
      ttsVerifiedAt.set(key, Date.now());
      ttsFailedAt.delete(key);
    } else {
      ttsFailedAt.set(key, Date.now());
    }
    return ok;
  });
  ttsInFlight.set(key, job);
  try {
    return await job;
  } catch {
    ttsFailedAt.set(key, Date.now());
    return false;
  } finally {
    if (ttsInFlight.get(key) === job) ttsInFlight.delete(key);
  }
}

/**
 * Make sure every dub line exists on the server as a phone-synthesized
 * WAV. Sequential, deduped, best-effort: resolves true only if every
 * line is confirmed present; never rejects. No-op (false) when the
 * bridge lacks synthesize (plain browser / APK older than v1.9).
 */
export async function ensurePhoneTts(
  lines: readonly (string | { text?: unknown })[],
  lang: TtsLang,
  gender: TtsGender,
): Promise<boolean> {
  try {
    const bridge = nativeBridge();
    if (!bridge?.synthesize) return false;
    const texts = lines
      .map((l) => (typeof l === "string" ? l : String(l?.text ?? "")))
      .map(normalizeTtsText)
      .filter(Boolean)
      .slice(0, 40);
    if (texts.length === 0) return true;
    reportDebug({ event: "phone-tts-start", lang, gender, lines: texts.length });
    let okCount = 0;
    for (const text of texts) {
      if (await ensurePhoneTtsLine(bridge, text, lang, gender)) okCount += 1;
    }
    reportDebug({
      event: "phone-tts-done",
      lang,
      gender,
      lines: texts.length,
      ok: okCount,
    });
    return okCount === texts.length;
  } catch (e) {
    reportDebug({
      event: "phone-tts-failed",
      lang,
      gender,
      error: String(e instanceof Error ? e.message : e).slice(0, 300),
    });
    return false;
  }
}

// --- dub argument/clip parsing helpers ---

function ttsLangForMode(mode: unknown): TtsLang | null {
  return mode === "hindi" ? "hi" : mode === "english" ? "en" : null;
}

function ttsGenderFromSettings(audioSettings: unknown): TtsGender {
  try {
    const parsed =
      typeof audioSettings === "string"
        ? (JSON.parse(audioSettings) as { gender?: unknown })
        : (audioSettings as { gender?: unknown } | null);
    return parsed?.gender === "female" ? "female" : "male";
  } catch {
    return "male";
  }
}

// dubScript is JSON.stringify([{start,end,text}, ...]) (server
// parseDubScript); accept that or a bare array, nothing else — a
// non-JSON script is ignored server-side too, so don't speak it.
function ttsLinesFromDubScript(
  raw: unknown,
): { text: string }[] {
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (c): c is { text: string } =>
          !!c && typeof c.text === "string" && c.text.trim().length > 0,
      )
      .map((c) => ({ text: c.text.trim().slice(0, 320) }))
      .slice(0, 40);
  } catch {
    return [];
  }
}

interface DubClipLike {
  id: number;
  status: string;
  audioMode?: string | null;
  audioSettings?: string | null;
  dubScript?: string | null;
}

// Pre-generate phone TTS for the dub clips in a listClips result.
// The focus clip (the one this step renders) is awaited; the rest run
// in the background behind it on the sequential TTS queue.
async function ensureClipsPhoneTts(
  clips: readonly DubClipLike[],
  focusClipId?: unknown,
  statuses: readonly string[] = ["queued", "processing"],
  maxClips = 6,
): Promise<void> {
  try {
    if (!nativeBridge()?.synthesize) return;
    const dubClips = clips.filter(
      (c) =>
        statuses.includes(c.status) &&
        ttsLangForMode(c.audioMode) !== null &&
        ttsLinesFromDubScript(c.dubScript).length > 0,
    );
    dubClips.sort((a, b) =>
      a.id === focusClipId ? -1 : b.id === focusClipId ? 1 : a.id - b.id,
    );
    dubClips.splice(maxClips);
    const [focus, ...rest] = dubClips;
    for (const clip of rest) {
      void ensurePhoneTts(
        ttsLinesFromDubScript(clip.dubScript),
        ttsLangForMode(clip.audioMode)!,
        ttsGenderFromSettings(clip.audioSettings),
      ).catch(() => undefined);
    }
    if (focus) {
      await ensurePhoneTts(
        ttsLinesFromDubScript(focus.dubScript),
        ttsLangForMode(focus.audioMode)!,
        ttsGenderFromSettings(focus.audioSettings),
      );
    }
  } catch { /* glue must never break the step machine */ }
}

// Background-only variant for listClips scans / job watcher polls:
// fire and forget (dedupe + have-check + cooldown make polls cheap).
function scanClipsPhoneTts(clips: readonly DubClipLike[]): void {
  try {
    if (!nativeBridge()?.synthesize) return;
    void ensureClipsPhoneTts(clips).catch(() => undefined);
  } catch { /* glue only */ }
}

// Fixed voiceSample texts (server actions.ts voiceSample) — known
// client-side, so the sample can be phone-synthesized up front too.
const VOICE_SAMPLE_TEXT: Record<TtsLang, string> = {
  hi: "हैलो! मैं आपकी क्लिप की हिंदी आवाज़ हूँ।",
  en: "Hello! I am the English voice for your clip.",
};

// Default-moment prefetch: as soon as a probe succeeds, start pulling
// the likely first preview segment (360p, 15s) on the phone in the
// background so the preview step finds it already on the server.
// Fire-and-forget: never blocks or fails the probe response.
function urlStartSec(url: string): number {
  // youtu.be/<id>?t=90 | watch?v=<id>&t=1m30s | #t=45
  const m = url.match(/[?&#]t=([0-9hms]+)/);
  if (!m) return 0;
  const raw = m[1]!;
  if (/^\d+$/.test(raw)) return Number(raw);
  const parts = raw.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
  if (!parts) return 0;
  return (
    Number(parts[1] ?? 0) * 3600 +
    Number(parts[2] ?? 0) * 60 +
    Number(parts[3] ?? 0)
  );
}

function prefetchDefaultMoment(
  args: Record<string, unknown>,
  result: unknown,
): void {
  try {
    if (!nativeBridge()) return;
    const url = String(args.url ?? "");
    if (!youtubeId(url)) return;
    const res =
      result && typeof result === "object"
        ? (result as Record<string, unknown>)
        : null;
    if (!res || res.ok !== true) return;
    if (res.isLive === true) return; // live edge is not second 0
    const argStart = Number(args.startSec ?? args.start ?? NaN);
    const start =
      Number.isFinite(argStart) && argStart >= 0 ? argStart : urlStartSec(url);
    let end = start + 15;
    const duration = Number(res.durationSec ?? NaN);
    if (Number.isFinite(duration) && duration > 0) {
      if (duration <= start) return;
      end = Math.min(end, duration);
    }
    reportDebug({ event: "prefetch-probe", videoId: youtubeId(url), start, end, height: 360 });
    void extractOnPhone(url, start, end, 360, { prefetch: true }).catch(
      () => undefined,
    );
  } catch {
    // Prefetch is best-effort glue only.
  }
}

function heightForQuality(quality: unknown): number {
  // Final render source is always at least 720p: a small facecam
  // crop from a 360/480p source upscaled into the split layout is
  // visibly blurry. Preview/layout extraction stays 360p (fast);
  // only createJob/processStep extraction pays for 720p, and the
  // height-aware server check above stops a 360p preview segment
  // from being reused for the render.
  return quality === "hd" ? 1080 : 720;
}

interface ClipRowLike {
  id: number;
  jobId: number;
  startSec: number | null;
  endSec: number | null;
  status: string;
  platform: string;
  sourceUrl: string;
  quality: string;
  audioMode?: string | null;
  audioSettings?: string | null;
  dubScript?: string | null;
}

// Before a render step, make sure the phone segment for every pending
// clip of this job is on the server (auto moments are only known after
// analyze assigned ranges, so this runs per processStep; dedupe +
// server status check make repeat calls cheap).
async function ensureJobSegments(
  callRaw: (action: string, args: Record<string, unknown>) => Promise<unknown>,
  jobId: unknown,
  clipId: unknown,
): Promise<void> {
  if (!nativeBridge() || typeof jobId !== "number") return;
  try {
    const data = (await callRaw("listClips", { jobId })) as {
      clips?: ClipRowLike[];
    };
    // Phone TTS for this job's dub clips first (short lines; the
    // focus clip awaited, the rest background). Includes
    // needs_attention/failed so a retryJob finds the WAVs ready.
    // No-op without bridge.synthesize.
    await ensureClipsPhoneTts(data.clips ?? [], clipId, [
      "queued",
      "processing",
      "needs_attention",
      "failed",
    ]);
    const clips = (data.clips ?? []).filter(
      (c) =>
        c.platform === "youtube" &&
        c.status !== "ready" &&
        c.startSec !== null &&
        c.endSec !== null &&
        c.endSec > c.startSec &&
        youtubeId(c.sourceUrl),
    );
    // Only the clip this step will render is awaited. Awaiting ALL
    // auto clips (3 x 45s at 720p) before the first render step
    // starved the step machine and the server then hit the YouTube
    // block error. The rest extract in the background (deduped).
    clips.sort((a, b) =>
      a.id === clipId ? -1 : b.id === clipId ? 1 : a.id - b.id,
    );
    const focus = clips[0];
    reportDebug({ event: "job-ranges-known", jobId, clipId: clipId ?? null, ranges: clips.map((c) => ({ clipId: c.id, start: c.startSec, end: c.endSec, status: c.status })) });
    if (!focus) { reportDebug({ event: "job-ensure-skip", jobId, reason: "no-ranged-youtube-clips" }); return; }
    for (const clip of clips.slice(1)) {
      void extractOnPhone(
        clip.sourceUrl,
        clip.startSec!,
        clip.endSec!,
        heightForQuality(clip.quality),
      ).catch(() => undefined);
    }
    await extractOnPhone(
      focus.sourceUrl,
      focus.startSec!,
      focus.endSec!,
      heightForQuality(focus.quality),
    );
  } catch {
    // Glue must never break the step machine.
  }
}


// Decisive auto-job glue: ranges are only known after analyze, and the
// App lane can die (timeout/navigation) before its next processStep.
// So extraction is ALSO driven from here: watch a fresh job until its
// ranges appear, and scan every listClips (My clips polls it) for
// pending YouTube clips with ranges. extractOnPhone dedupes + checks
// the server first, so repeat scans are cheap.
const watchedJobs = new Set<number>();
function watchJobRanges(
  callRaw: (action: string, args: Record<string, unknown>) => Promise<unknown>,
  jobId: unknown,
): void {
  if (!nativeBridge() || typeof jobId !== "number" || watchedJobs.has(jobId)) return;
  watchedJobs.add(jobId);
  reportDebug({ event: "job-watch-start", jobId });
  void (async () => {
    try {
      for (let i = 0; i < 100; i++) {
        const data = (await callRaw("listClips", { jobId }).catch(() => null)) as { clips?: ClipRowLike[] } | null;
        // Dub script may have just been stored server-side (auto
        // clips): phone-synthesize its lines so the render/retry
        // finds WAVs instead of hitting blocked edge-tts.
        scanClipsPhoneTts(data?.clips ?? []);
        const clips = (data?.clips ?? []).filter((c) => c.platform === "youtube" && c.status !== "ready" && c.startSec !== null && c.endSec !== null && c.endSec > c.startSec);
        if (clips.length > 0) {
          reportDebug({ event: "job-ranges-known", jobId, via: "watch", ranges: clips.map((c) => ({ clipId: c.id, start: c.startSec, end: c.endSec, status: c.status })) });
          for (const clip of clips) {
            const ok = await extractOnPhone(clip.sourceUrl, clip.startSec!, clip.endSec!, heightForQuality(clip.quality));
            reportDebug({ event: "job-extract-result", jobId, clipId: clip.id, start: clip.startSec, end: clip.endSec, height: heightForQuality(clip.quality), ok });
          }
          return;
        }
        const all = data?.clips ?? [];
        if (all.length > 0 && all.every((c) => c.status === "ready")) return;
        await new Promise((r) => setTimeout(r, 3000));
      }
      reportDebug({ event: "job-watch-timeout", jobId });
    } finally { watchedJobs.delete(jobId); }
  })();
}
function scanPendingClips(result: unknown): void {
  try {
    if (!nativeBridge()) return;
    // Making clips with a Hindi/English dub script: upload phone
    // TTS in the background so the server step/retry succeeds.
    scanClipsPhoneTts(
      (result as { clips?: ClipRowLike[] } | null)?.clips ?? [],
    );
    const clips = ((result as { clips?: ClipRowLike[] } | null)?.clips ?? []).filter(
      (c) => c.platform === "youtube" && (c.status === "processing" || c.status === "queued") && c.startSec !== null && c.endSec !== null && c.endSec > c.startSec && youtubeId(c.sourceUrl),
    );
    for (const clip of clips.slice(0, 3)) {
      void extractOnPhone(clip.sourceUrl, clip.startSec!, clip.endSec!, heightForQuality(clip.quality)).catch(() => undefined);
    }
  } catch { /* glue only */ }
}

// Report bridge presence once on load so a phone test is visible
// server-side even if extraction is never reached.
try {
  setTimeout(() => reportDebug({ event: "bridge-check", bridge: !!nativeBridge(), synthesize: !!nativeBridge()?.synthesize, ua: navigator.userAgent.slice(0, 120) }), 1500);
} catch { /* diagnostics only */ }

// Wake the free-tier server early (it sleeps when idle; cold wake
// ~50s). The APK also pings /health on app open. This only starts
// the wake sooner -- free-tier sleep itself remains.
function pingHealth(timeoutMs = 90_000): Promise<boolean> {
  try {
    return fetch("./health", { signal: AbortSignal.timeout(timeoutMs) })
      .then((r) => r.ok)
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}
try {
  void pingHealth();
} catch { /* best effort */ }

// Last YouTube URL the user probed/previewed, for moment-typing
// prefetch below (no App.tsx change needed).
let lastVideoUrl = "";
function rememberUrl(args: Record<string, unknown>): void {
  const url = String(args.url ?? "");
  if (youtubeId(url)) lastVideoUrl = url;
}

// Moment-time typing prefetch: when the user types a timestamp
// (m:ss / h:mm:ss) into any input, debounce, then idle-prefetch
// that 15s 360p preview segment on the phone so tapping preview
// finds it already extracted. Prefetch is idle-only + deduped, so
// it can never delay a real extraction.
try {
  let typingTimer: ReturnType<typeof setTimeout> | null = null;
  document.addEventListener(
    "input",
    (ev) => {
      try {
        if (!nativeBridge() || !lastVideoUrl) return;
        const el = ev.target as HTMLInputElement | null;
        if (!el || el.tagName !== "INPUT") return;
        const value = String(el.value ?? "").trim();
        const m = value.match(/^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)$/);
        if (!m) return;
        const start =
          Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        if (typingTimer) clearTimeout(typingTimer);
        const url = lastVideoUrl;
        typingTimer = setTimeout(() => {
          reportDebug({ event: "prefetch-typing", videoId: youtubeId(url), start, end: start + 15, height: 360 });
          void extractOnPhone(url, start, start + 15, 360, {
            prefetch: true,
          }).catch(() => undefined);
        }, 1500);
      } catch { /* glue only */ }
    },
    true,
  );
} catch { /* glue only */ }

// After a preview lands, idle-prefetch the next 15s so scrubbing
// forward / extending the moment is instant. Idle-only + deduped.
function prefetchAdjacent(url: string, endSec: number): void {
  try {
    if (!nativeBridge() || !youtubeId(url)) return;
    void extractOnPhone(url, endSec, endSec + 15, 360, {
      prefetch: true,
    }).catch(() => undefined);
  } catch { /* glue only */ }
}

// ---------- auto-save Ready clips to the phone (APK only) ----------
// The hosted server's disk is ephemeral: a restart/deploy can wipe
// its DB and clip files, so "My clips" on the server alone is not a
// permanent library. The phone copy is. Every listClips result is
// scanned here (the app polls it every ~2.5s while a job runs and
// loads it on open), and each Ready clip is handed to the native
// save bridge exactly once per clip version:
//   - clipKey = clip id + hash of the video URL, so a re-render /
//     export (new URL) auto-saves again as a new file and the older
//     phone copy is kept;
//   - dedupe is durable in native SharedPreferences (saved/queued),
//     and native only marks saved after verified bytes land in the
//     gallery (v1.7: direct MediaStore copy, DownloadManager only
//     as fallback);
//   - on app open this backfills every Ready clip still on the
//     server that is not on the phone yet (oldest first, lightly
//     staggered so a big library does not burst the radio);
//   - each clip row is annotated `savedOnPhone` for the UI (true
//     only after the native copy completed OK).
//
// v1.7 retry/trigger fixes (a clip silently never saved in v1.6):
//   - the blob URL is rewritten onto the page origin before the
//     native call, so an http:// or proxy-host videoUrl can no
//     longer be silently "rejected" by the native host check;
//   - unsaved clips stay in a pending map with a retry timer, so
//     one transient failure retries even after listClips polling
//     stops (polling ends once nothing is queued/processing, which
//     previously made a single failed save permanent until reopen);
//   - joinClip / processStep-done / rerenderClip also trigger a
//     scan, as do focus / visibility / online, so a clip that
//     becomes Ready without a following listClips poll still saves.
// In a plain browser / older APK there is no bridge method and this
// is a no-op: manual download/share in the UI still works there.

interface ReadyClipLike {
  id: number;
  status: string;
  videoUrl: string | null;
  title?: string | null;
  hook?: string | null;
  savedOnPhone?: boolean;
}

function clipVersionKey(clip: ReadyClipLike): string {
  // FNV-1a over the video URL path (blob key carries a UUID, so it
  // changes on every re-render and is stable across polls/restarts
  // of the client).
  const url = clip.videoUrl ?? "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < url.length; i++) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `clip-${clip.id}-${(hash >>> 0).toString(36)}`;
}

function clipAutoSaveFileName(clip: ReadyClipLike, clipKey: string): string {
  const slug = String(clip.hook || clip.title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug
    ? `clipkaro-${clip.id}-${slug}-${clipKey.split("-").pop()}.mp4`
    : `clipkaro-${clip.id}-${clipKey.split("-").pop()}.mp4`;
}

// The native bridge only accepts https URLs on the app host. The
// server builds videoUrl from the request origin, which behind a
// proxy can come back http:// or with a different host than the
// page actually loaded from — every such save was silently
// rejected. Blob paths are same-server by construction, so pin
// them to the page origin (the host the WebView really reached).
function normalizeClipUrl(url: string): string {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.pathname.startsWith("/blobs/"))
      return `${window.location.origin}${parsed.pathname}${parsed.search}`;
    return parsed.toString();
  } catch {
    return url;
  }
}

interface PendingSave {
  clipId: number;
  url: string;
  fileName: string;
  attempts: number;
  nextRetryAt: number;
}

const autoSaveKnownSaved = new Set<string>();
const autoSavePending = new Map<string, PendingSave>();
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

function nativeSaveStatus(
  bridge: ClipkaroNative,
  key: string,
): string {
  try {
    if (bridge.getClipSaveStatus) return bridge.getClipSaveStatus(key);
    return bridge.isClipSavedOnPhone?.(key) === true ? "saved" : "unknown";
  } catch {
    return "unknown";
  }
}

function scheduleAutoSaveTimer(): void {
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  if (autoSavePending.size === 0) return;
  let earliest = Infinity;
  for (const entry of autoSavePending.values())
    earliest = Math.min(earliest, entry.nextRetryAt);
  const delay = Math.min(60_000, Math.max(1_000, earliest - Date.now()));
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    attemptDueAutoSaves();
  }, delay);
}

function attemptAutoSave(key: string, entry: PendingSave): void {
  const bridge = nativeBridge();
  if (!bridge?.saveClipToPhone) return;
  entry.attempts += 1;
  let status = "failed";
  try {
    status = bridge.saveClipToPhone(entry.url, entry.fileName, key);
  } catch {
    status = "failed";
  }
  let urlHost = "";
  let urlScheme = "";
  try {
    const parsed = new URL(entry.url);
    urlHost = parsed.host;
    urlScheme = parsed.protocol;
  } catch { /* diagnostics only */ }
  reportDebug({
    event: "auto-save",
    clipId: entry.clipId,
    status,
    attempt: entry.attempts,
    urlHost,
    urlScheme,
    pageHost: window.location.host,
  });
  if (status === "saved") {
    autoSaveKnownSaved.add(key);
    autoSavePending.delete(key);
  } else if (status === "started" || status === "queued") {
    // Copy in flight natively. Re-check in 45s: if it landed, the
    // next call returns "saved"; if the native copy died with the
    // process, the next call restarts it (stale-queued recovery).
    entry.nextRetryAt = Date.now() + 45_000;
  } else {
    // failed / rejected: retry with backoff, but do not hammer a
    // dead blob forever (server restart wipes it; the clip row
    // then disappears from listClips too). Focus/online re-arms.
    const backoff = Math.min(60_000, 10_000 * entry.attempts);
    entry.nextRetryAt =
      entry.attempts >= 8 ? Date.now() + 600_000 : Date.now() + backoff;
  }
  scheduleAutoSaveTimer();
}

function attemptDueAutoSaves(): void {
  const now = Date.now();
  for (const [key, entry] of [...autoSavePending.entries()]) {
    if (entry.nextRetryAt <= now) attemptAutoSave(key, entry);
  }
  scheduleAutoSaveTimer();
}

function autoSaveReadyClips(result: unknown): void {
  try {
    const bridge = nativeBridge();
    if (!bridge?.saveClipToPhone) return;
    const clips = (result as { clips?: ReadyClipLike[] } | null)?.clips;
    if (!Array.isArray(clips)) return;
    const ready = clips.filter(
      (c) => c && c.status === "ready" && typeof c.videoUrl === "string" && c.videoUrl,
    );
    // Annotate saved state first (cheap native check, no download).
    for (const clip of ready) {
      const key = clipVersionKey(clip);
      try {
        clip.savedOnPhone =
          autoSaveKnownSaved.has(key) ||
          nativeSaveStatus(bridge, key) === "saved";
        if (clip.savedOnPhone) {
          autoSaveKnownSaved.add(key);
          autoSavePending.delete(key);
        }
      } catch { /* annotation is best-effort */ }
    }
    // Oldest first for backfill; listClips arrives newest first.
    const pending = ready
      .filter((c) => !c.savedOnPhone)
      .sort((a, b) => a.id - b.id);
    let staggerIndex = 0;
    for (const clip of pending) {
      const key = clipVersionKey(clip);
      if (!autoSavePending.has(key)) {
        autoSavePending.set(key, {
          clipId: clip.id,
          url: normalizeClipUrl(clip.videoUrl!),
          fileName: clipAutoSaveFileName(clip, key),
          attempts: 0,
          // A single new clip saves immediately; a backfill burst
          // is staggered by at most ~7s total.
          nextRetryAt:
            Date.now() +
            (pending.length > 1 ? Math.min(staggerIndex * 700, 7_000) : 0),
        });
        staggerIndex += 1;
      }
    }
    attemptDueAutoSaves();
  } catch { /* glue must never break the API result */ }
}

// Scan trigger for moments listClips polling may miss (clip became
// Ready via join/export, app refocused, network came back).
let autoSaveScanInFlight = false;
function refreshAutoSaveScan(): void {
  try {
    const bridge = nativeBridge();
    if ((!bridge?.saveClipToPhone && !bridge?.synthesize) || autoSaveScanInFlight) return;
    autoSaveScanInFlight = true;
    const listClips = (
      rawApi as unknown as Record<string, AnyAction>
    ).listClips!;
    void listClips({ deviceId: getDeviceId() })
      .then((result) => {
        autoSaveReadyClips(result);
        scanPendingClips(result);
      })
      .catch(() => undefined)
      .finally(() => {
        autoSaveScanInFlight = false;
      });
  } catch { /* glue only */ }
}

try {
  const rearm = () => {
    // User came back / network returned: retry pending saves now
    // and rescan the library for anything newly Ready.
    for (const entry of autoSavePending.values()) {
      entry.nextRetryAt = Math.min(entry.nextRetryAt, Date.now());
      if (entry.attempts >= 8) entry.attempts = 4;
    }
    attemptDueAutoSaves();
    refreshAutoSaveScan();
  };
  window.addEventListener("focus", rearm);
  window.addEventListener("online", rearm);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") rearm();
  });
  // Existing "Direct download" anchors are a dead end in the WebView
  // (blob/object URLs) or a bare DownloadManager grab. Route MP4
  // blob links through the native save instead — no UI change.
  document.addEventListener(
    "click",
    (ev) => {
      try {
        const bridge = nativeBridge();
        if (!bridge?.saveClipToPhone) return;
        const anchor = (ev.target as Element | null)?.closest?.(
          "a[href]",
        ) as HTMLAnchorElement | null;
        if (!anchor) return;
        const parsed = new URL(anchor.href, window.location.origin);
        const downloadName = anchor.getAttribute("download") ?? "";
        const isMp4 =
          parsed.pathname.toLowerCase().endsWith(".mp4") ||
          downloadName.toLowerCase().endsWith(".mp4");
        if (!parsed.pathname.startsWith("/blobs/") || !isMp4) return;
        ev.preventDefault();
        const url = normalizeClipUrl(anchor.href);
        let hash = 0x811c9dc5;
        for (let i = 0; i < url.length; i++) {
          hash ^= url.charCodeAt(i);
          hash = Math.imul(hash, 0x01000193);
        }
        const key = `dl-${(hash >>> 0).toString(36)}`;
        const fileName =
          downloadName && downloadName.toLowerCase().endsWith(".mp4")
            ? downloadName
            : parsed.pathname.split("/").pop() || "clipkaro-clip.mp4";
        const status = bridge.saveClipToPhone(url, fileName, key);
        reportDebug({ event: "manual-save", status });
      } catch { /* let the browser handle it */ }
    },
    true,
  );
} catch { /* glue only */ }

/**
 * Explicit save for a UI Save button (parent UI): native gallery
 * copy first. Returns the bridge status, or "unavailable" in a
 * plain browser / older APK (caller falls back to share/download).
 */
export function saveClipToPhoneNow(clip: {
  id: number;
  videoUrl: string | null;
  title?: string | null;
  hook?: string | null;
}): string {
  const bridge = nativeBridge();
  if (!bridge?.saveClipToPhone || !clip.videoUrl) return "unavailable";
  const ready: ReadyClipLike = { ...clip, status: "ready" };
  const key = clipVersionKey(ready);
  const status = bridge.saveClipToPhone(
    normalizeClipUrl(clip.videoUrl),
    clipAutoSaveFileName(ready, key),
    key,
  );
  reportDebug({ event: "manual-save", clipId: clip.id, status });
  if (status === "saved") autoSaveKnownSaved.add(key);
  else if (status !== "rejected")
    autoSavePending.set(key, {
      clipId: clip.id,
      url: normalizeClipUrl(clip.videoUrl),
      fileName: clipAutoSaveFileName(ready, key),
      attempts: 1,
      nextRetryAt: Date.now() + 45_000,
    });
  scheduleAutoSaveTimer();
  return status;
}

export function isClipSavedOnPhone(clip: {
  id: number;
  videoUrl: string | null;
}): boolean {
  const bridge = nativeBridge();
  if (!bridge || !clip.videoUrl) return false;
  const key = clipVersionKey({ ...clip, status: "ready" });
  return (
    autoSaveKnownSaved.has(key) || nativeSaveStatus(bridge, key) === "saved"
  );
}

// Last-good library snapshot: a server restart / wake must never
// turn My clips into an error screen or an empty Welcome page.
// listClips/listJobs results are snapshotted per device; on network
// failure after retries the snapshot is served (the next successful
// poll replaces it). Only stored when non-empty, so a genuinely
// fresh library still starts empty.
function snapshotKey(action: string): string {
  return `clipkaro-snapshot-${action}-${getDeviceId()}`;
}
function saveSnapshot(action: string, result: unknown): void {
  try {
    const rows = (result as Record<string, unknown> | null)?.[
      action === "listClips" ? "clips" : "jobs"
    ];
    if (!Array.isArray(rows) || rows.length === 0) return;
    localStorage.setItem(
      snapshotKey(action),
      JSON.stringify({ at: Date.now(), result }),
    );
  } catch { /* snapshot is best-effort */ }
}
function loadSnapshot(action: string): unknown | null {
  try {
    const raw = localStorage.getItem(snapshotKey(action));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; result?: unknown };
    if (!parsed.result || Date.now() - (parsed.at ?? 0) > 7 * 24 * 3600_000)
      return null;
    return parsed.result;
  } catch {
    return null;
  }
}

// Inject deviceId into every call so no call site can forget it.
export const api = new Proxy(rawApi, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver) as unknown;
    if (typeof value !== "function") return value;
    const fn = value as AnyAction;
    const action = String(prop);
    const callRaw = (name: string, args: Record<string, unknown>) => {
      const f = Reflect.get(target, name, receiver) as AnyAction;
      return f({ deviceId: getDeviceId(), ...args });
    };
    return async (args: Record<string, unknown> = {}) => {
      rememberUrl(args);
      try {
        if (nativeBridge()) {
          if (action === "getPreviewSegment") {
            const start = Number(args.startSec ?? 0);
            const end = Math.min(Number(args.endSec ?? start + 15), start + 15);
            const vid = youtubeId(String(args.url ?? ""));
            if (vid) extractFailedAt.delete(`${vid}|${Math.floor(start)}|${Math.ceil(end)}|360`);
            // 360p preview: roughly half the bytes of 480p on slow
            // nets; the render still uses the clip's real quality.
            await extractOnPhone(String(args.url ?? ""), start, end, 360);
          } else if (action === "getLayoutFrame") {
            const at = Number(args.atSec ?? 0);
            const vid = youtubeId(String(args.url ?? ""));
            if (vid) extractFailedAt.delete(`${vid}|${Math.floor(at)}|${Math.ceil(at + 6)}|360`);
            await extractOnPhone(String(args.url ?? ""), at, at + 6, 360);
          } else if (action === "createJob" || action === "createUploadJob") {
            if (action === "createJob") {
              const ranges = Array.isArray(args.ranges)
                ? (args.ranges as { startSec: number; endSec: number }[])
                : [];
              for (const r of ranges) {
                await extractOnPhone(
                  String(args.url ?? ""),
                  r.startSec,
                  r.endSec,
                  heightForQuality(args.quality),
                );
              }
            }
            // Edited dub script known up front: phone-synthesize it
            // before the job renders. Auto scripts are caught later
            // by the watcher/listClips scan/processStep glue.
            const lang = ttsLangForMode(args.audioMode);
            if (lang)
              await ensurePhoneTts(
                ttsLinesFromDubScript(args.dubScript),
                lang,
                ttsGenderFromSettings(args.audioSettings),
              );
          } else if (action === "previewDub") {
            const lang = ttsLangForMode(args.mode);
            if (lang) {
              const gender = ttsGenderFromSettings(args.audioSettings);
              const lines = Array.isArray(args.lines)
                ? (args.lines as { text?: unknown }[])
                : [];
              if (lines.length > 0) {
                await ensurePhoneTts(lines, lang, gender);
              } else if (
                typeof args.clipId === "number" &&
                !(Array.isArray(args.sourceCues) && args.sourceCues.length > 0)
              ) {
                // Regenerate with the stored script: pre-generate it
                // when it is already in the requested language. A
                // mode switch re-derives the script server-side; that
                // script is captured from the result below instead.
                const data = (await callRaw("listClips", {}).catch(
                  () => null,
                )) as { clips?: ClipRowLike[] } | null;
                const clip = (data?.clips ?? []).find(
                  (c) => c.id === args.clipId,
                );
                if (clip && clip.audioMode === args.mode)
                  await ensurePhoneTts(
                    ttsLinesFromDubScript(clip.dubScript),
                    lang,
                    gender,
                  );
              }
            }
          } else if (action === "voiceSample") {
            const lang = ttsLangForMode(args.lang);
            if (lang)
              await ensurePhoneTts(
                [VOICE_SAMPLE_TEXT[lang]],
                lang,
                args.gender === "female" ? "female" : "male",
              );
          } else if (action === "rerenderClip") {
            const argLang = ttsLangForMode(args.audioMode);
            const argLines = ttsLinesFromDubScript(args.dubScript);
            if (argLang && argLines.length > 0) {
              await ensurePhoneTts(
                argLines,
                argLang,
                ttsGenderFromSettings(args.audioSettings),
              );
            } else if (args.audioMode !== "original") {
              // Script/mode inherited from the stored clip: look it
              // up and pre-generate the effective dub lines. A mode
              // switch without fresh lines invalidates the stored
              // script server-side, so only reuse it when the mode
              // is unchanged (or inherited).
              const data = (await callRaw("listClips", {}).catch(
                () => null,
              )) as { clips?: ClipRowLike[] } | null;
              const clip = (data?.clips ?? []).find(
                (c) => c.id === args.clipId,
              );
              const lang = argLang ?? ttsLangForMode(clip?.audioMode);
              if (clip && lang && (!argLang || clip.audioMode === args.audioMode))
                await ensurePhoneTts(
                  ttsLinesFromDubScript(clip.dubScript),
                  lang,
                  ttsGenderFromSettings(
                    args.audioSettings ?? clip.audioSettings,
                  ),
                );
            }
          } else if (action === "processStep" || action === "retryJob") {
            if (action === "retryJob") {
              extractFailedAt.clear();
              ttsFailedAt.clear();
            }
            await ensureJobSegments(callRaw, args.jobId, args.clipId);
          }
        }
      } catch {
        // Phone extraction is best-effort glue; the server action still
        // runs and reports its own honest result.
      }
      let result: unknown;
      try {
        result = await fn({ deviceId: getDeviceId(), ...args });
      } catch (err) {
        // Network failure is usually the free-tier server still
        // waking, restarting (OOM/deploy), or a proxy 502 during
        // wake: ping /health to finish the wake, retry with
        // backoff. createJob is excluded (non-idempotent: a lost
        // response could double-create). Library reads fall back
        // to the last-good snapshot instead of an error screen.
        if (action === "createJob") throw err;
        let lastErr: unknown = err;
        let recovered = false;
        for (let attempt = 0; attempt < 3 && !recovered; attempt++) {
          reportDebug({ event: "api-retry-wake", action, attempt });
          await pingHealth(45_000);
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          try {
            result = await fn({ deviceId: getDeviceId(), ...args });
            recovered = true;
          } catch (e) {
            lastErr = e;
          }
        }
        if (!recovered) {
          if (action === "listClips" || action === "listJobs") {
            const snap = loadSnapshot(action);
            if (snap) {
              reportDebug({ event: "library-snapshot-served", action });
              result = snap;
            } else throw lastErr;
          } else throw lastErr;
        }
      }
      if (action === "listClips" || action === "listJobs")
        saveSnapshot(action, result);
      // Mute-clip guard: the render refused a video-only phone
      // segment ("sound track has not arrived..."). Force ONE fresh
      // phone extraction for that clip's range so the next step
      // renders with sound instead of looping on the silent segment.
      if (action === "processStep" && nativeBridge()) {
        const res = result as { note?: unknown; clipId?: unknown } | null;
        const note = typeof res?.note === "string" ? res.note : "";
        if (/sound track|came out silent/i.test(note)) {
          reportDebug({ event: "audio-missing-force-extract", note: note.slice(0, 200) });
          try {
            const data = (await callRaw("listClips", {
              jobId: args.jobId,
            })) as { clips?: ClipRowLike[] };
            const clip = (data.clips ?? []).find(
              (c) =>
                (typeof res?.clipId !== "number" || c.id === res.clipId) &&
                c.platform === "youtube" &&
                c.startSec !== null &&
                c.endSec !== null &&
                c.endSec > c.startSec,
            );
            if (clip && !forceExtractedClips.has(clip.id)) {
              forceExtractedClips.add(clip.id);
              await extractOnPhone(
                clip.sourceUrl,
                clip.startSec!,
                clip.endSec!,
                heightForQuality(clip.quality),
                { force: true },
              );
            }
          } catch { /* next step still retries server-side */ }
        }
      }
      // Probe succeeded: warm the default-moment segment on the phone
      // in the background (deduped across probeMetaFast+probeSource,
      // skipped if the phone is busy). Never blocks this response.
      if (action === "probeMetaFast" || action === "probeSource")
        prefetchDefaultMoment(args, result);
      if (action === "getPreviewSegment") {
        const start = Number(args.startSec ?? 0);
        const end = Math.min(Number(args.endSec ?? start + 15), start + 15);
        prefetchAdjacent(String(args.url ?? ""), end);
      }
      // A clip just became Ready (or the library just loaded):
      // copy every Ready clip to the phone gallery, once each.
      if (action === "listClips") { autoSaveReadyClips(result); scanPendingClips(result); }
      if (action === "previewDub") {
        // Script was derived server-side (translation/captions) and
        // is only known now: phone-synthesize it in the background
        // so the following createJob/rerender/processStep render
        // finds WAVs. (On preview failure the server returns no
        // script, so there is nothing to synthesize yet.)
        const lang = ttsLangForMode(args.mode);
        const script = (result as { script?: { text?: unknown }[] } | null)
          ?.script;
        if (lang && Array.isArray(script) && script.length > 0)
          void ensurePhoneTts(
            script,
            lang,
            ttsGenderFromSettings(args.audioSettings),
          ).catch(() => undefined);
      }
      if (
        action === "createJob" ||
        action === "createUploadJob" ||
        action === "duplicateJob" ||
        action === "retryJob" ||
        action === "rerenderClip"
      ) {
        const res = result as { ok?: unknown; jobId?: unknown } | null;
        reportDebug({ event: action === "createJob" ? "createJob-auto-glue" : action === "retryJob" ? "retryJob-glue" : `${action}-glue`, mode: args.mode ?? null, jobId: res?.jobId ?? args.jobId ?? null, ok: res?.ok ?? null, bridge: !!nativeBridge() });
        watchJobRanges(callRaw, action === "retryJob" ? args.jobId : res?.jobId);
      }
      if (action === "processStep") {
        // Analyze may have just assigned auto ranges in this very step:
        // extract now instead of waiting for a next step that may
        // never come if the lane dies.
        void ensureJobSegments(callRaw, args.jobId, args.clipId);
      }
      // A clip can become Ready through join/export without a
      // following listClips poll (polling stops once nothing is
      // processing): scan then too, so its save is not missed.
      if (
        action === "joinClip" ||
        action === "joinClipChunk" ||
        action === "rerenderClip" ||
        (action === "processStep" &&
          (result as { done?: unknown } | null)?.done === true)
      )
        refreshAutoSaveScan();
      return result;
    };
  },
}) as typeof rawApi;

// Re-exported for convenience so client code can do
//
//     import { api, type ApiResponse } from "./api";
//     type Article = ApiResponse<typeof api, "listArticles">["articles"][number];
//
// They are also available directly from "@hatch/space-sdk/client".
export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
