// Typed RPC client. Types come straight from `server/src/actions.ts` — no
// codegen. `createActionClient` returns a proxy that POSTs `{action, args}`
// to `./actions` and returns the typed response.
//
// Per-device isolation (public APK / shared link): every phone or browser
// gets one permanent random ID in localStorage, sent with every action.
// The server scopes jobs, clips and templates to that ID, so each user
// only ever sees their own clips. Clearing app data starts a fresh library.
//
// Bundled-UI glue (APK v2.1+): the APK ships this client in its
// assets and serves it from the virtual origin https://clipkaro.local/
// (MainActivity.shouldInterceptRequest), injecting
// window.__CLIPKARO_API__ = the hosted server origin into index.html
// before any page script runs. The Render wake page can therefore
// never be the app's first screen; only API calls wait for the wake.
// API_BASE is "" in a plain browser (same-origin relative fetches,
// exactly as before) and the server origin in the bundled APK, where
// every fetch/upload/blob URL below is pinned to it (server CORS
// allows the clipkaro.local origin).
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
// Phone-render glue (new APK only, UI stage text only): when the
// native bridge exposes renderOnPhone + localSegment, a clip is
// rendered on the phone first (segment already extracted on-device,
// spec built from the clip row + preparePhoneRender), and only a
// failure falls back to the normal server processStep render.
// processStep for a job is deferred while its phone render runs, so
// the server never renders the same clip at the same time. Older
// APKs / plain browser lack the bridge methods and every path below
// is a no-op: the server path is unchanged. See the phone-render
// section after scanPendingClips.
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

function getDeviceIdRaw(): string {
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


export function getDeviceId(): string {
  // Logged in: account is the permanent library identity (all devices).
  try { const raw = localStorage.getItem("clipkaro-auth-v1"); if (raw) { const a = JSON.parse(raw); if (a?.user?.accountDeviceId) return a.user.accountDeviceId; } } catch { /* guest */ }
  return getDeviceIdRaw();
}

declare global {
  interface Window {
    // Injected by the APK into the bundled index.html (see header).
    __CLIPKARO_API__?: string;
  }
}

export const API_BASE: string = (
  typeof window !== "undefined" ? window.__CLIPKARO_API__ ?? "" : ""
).replace(/\/+$/, "");

/** "./health" same-origin in a browser; "<API_BASE>/health" bundled. */
function apiUrl(path: string): string {
  const clean = path.replace(/^\.?\//, "");
  return API_BASE ? `${API_BASE}/${clean}` : `./${clean}`;
}

/** Origin native uploads (phone-segment/phone-tts) must POST to. */
function uploadBase(): string {
  return API_BASE || window.location.origin;
}

// Server blob URLs are built from the request origin, so bundled
// they already point at the API host; pin any /blobs/ URL in an
// action result to API_BASE anyway (proxy http:// origins, relative
// paths, snapshots saved under an older origin) so <video> playback,
// App.tsx fetchFile downloads and the native auto-save host check
// all see the one real server origin, never clipkaro.local.
function rewriteServerUrls(value: unknown, depth = 0): unknown {
  if (!API_BASE || depth > 8 || value === null) return value;
  if (typeof value === "string") {
    const m = value.match(
      /^(?:https?:\/\/[^/]+)?\.?\/(blobs\/[^\s]*)$/,
    );
    return m ? `${API_BASE}/${m[1]}` : value;
  }
  if (Array.isArray(value))
    return value.map((v) => rewriteServerUrls(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>))
      out[k] = rewriteServerUrls(v, depth + 1);
    return out;
  }
  return value;
}

// Action transport. Same wire contract as the space-sdk shim
// (POST {action,args} JSON; 200 body is the response, {result}
// envelope unwrapped, lone {error} thrown, non-2xx throws its
// error message) but addressed through apiUrl() so the bundled
// APK posts cross-origin to the hosted server instead of
// clipkaro.local/actions. One code path for browser + bundled.
async function callActionTransport(
  action: string,
  args: unknown,
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(apiUrl("actions"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args: args ?? {} }),
    });
  } catch (e) {
    const err = new Error(
      e instanceof Error
        ? e.message
        : "Network error. Check your connection and try again.",
    ) as Error & { status?: number; network?: boolean };
    err.network = true;
    throw err;
  }
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!res.ok) {
    const msg =
      body &&
      typeof body === "object" &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : `Request failed (${res.status}). Please try again.`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  if (body && typeof body === "object") {
    const keys = Object.keys(body as Record<string, unknown>);
    if (keys.length === 1 && keys[0] === "result")
      return rewriteServerUrls((body as { result: unknown }).result);
    if (
      keys.length === 1 &&
      keys[0] === "error" &&
      typeof (body as { error: unknown }).error === "string"
    ) {
      // Business/validation error from a healthy server: mark it
      // non-retryable so the wake-retry below never replays it.
      const err = new Error((body as { error: string }).error) as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }
  }
  return rewriteServerUrls(body);
}

const rawApi = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== "string" || prop === "then") return undefined;
      return (args: unknown = {}) => callActionTransport(prop, args);
    },
  },
) as ReturnType<typeof createActionClient<typeof Actions>>;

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
  // APK (phone library): list clips already saved in the phone
  // gallery (Movies/clipkaro) so My clips can merge them with the
  // server library — the phone copies survive a server wipe.
  // Completion via the SAME window.__clipkaroNativeCb[callbackId]
  // pattern as extractSegment/synthesize: (ok, payloadJson) where
  // payloadJson is a JSON string of entries
  // {name,size,durationMs,dateAdded,contentUri,thumbnailDataUrl,
  // metadata}. Absent on older APKs / plain browser.
  listSavedClips?: (callbackId: string) => void;
  playSavedClip?: (contentUri: string) => void;
  shareSavedClip?: (contentUri: string) => void;
  // Completion via window.__clipkaroNativeCb[callbackId](ok, error).
  deleteSavedClip?: (contentUri: string, callbackId: string) => void;
  // Persist per-clip metadata (JSON string) natively, keyed by the
  // saved file name, so listSavedClips can return it later.
  saveClipMetadata?: (jsonString: string) => void;
  // Phone render (new APK): render one clip on-device from the
  // locally extracted segment. specJson is the JSON spec built in
  // the phone-render section below; completion via the SAME
  // window.__clipkaroNativeCb[callbackId](ok, payload) pattern as
  // extractSegment — payload is a JSON string
  // {fileName,sizeBytes,durationSec} on success, an error string on
  // failure. Progress via
  // window.__clipkaroRenderProgress(callbackId, pct, stage).
  // Absent on older APKs.
  renderOnPhone?: (specJson: string, callbackId: string) => void;
  // Synchronous lookup of the segment files extractSegment left on
  // the phone: JSON string {videoPath,audioPath,muxed} or null when
  // no local segment for that range/height exists.
  localSegment?: (
    videoId: string,
    startSec: number,
    endSec: number,
    height: number,
  ) => string | null;
}

declare global {
  interface Window {
    ClipkaroNative?: ClipkaroNative;
    __clipkaroNativeCb?: Record<
      string,
      // (ok, error) for extract/synthesize/delete; (ok, payloadJson)
      // for listSavedClips. Extra args tolerated for bridge variants.
      (ok: boolean, error: string, ...rest: unknown[]) => void
    >;
    // Singular dispatcher alias, installed by ensureNativeCallback
    // below in case a bridge build calls
    // window.__clipkaroNativeCallback(callbackId, ok, payload).
    __clipkaroNativeCallback?: (
      callbackId: string,
      ok: boolean,
      payload?: unknown,
    ) => void;
    // Installed by the phone-render glue; the native renderer calls
    // it with the renderOnPhone callbackId, 0-100 pct and a stage.
    __clipkaroRenderProgress?: (
      callbackId: string,
      pct: number,
      stage: string,
    ) => void;
  }
}

function reportDebug(data: Record<string, unknown>): void {
  try {
    void fetch(apiUrl("phone-debug"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ source: "api", ...data }),
      keepalive: true,
    }).catch(() => undefined);
  } catch { /* diagnostics only */ }
}

// ---------- glue dedupe policy (loop-spam fix) ----------
//
// listClips now polls every 1s while a clip is making, and the same
// pending clips are re-scanned by that poll, the job watcher,
// processStep glue (before AND after each step) and focus/online
// rescans. All of those paths funnel into extractOnPhone /
// ensurePhoneTts, so dedupe lives there, keyed by extract range /
// TTS line hash:
//
//   * in-flight promise maps: concurrent scans for the same
//     range/hash (or a range covered by an in-flight larger/higher
//     extraction) share ONE promise — no second bridge call, no
//     second have-check fetch;
//   * session success cache: a range/hash verified present on the
//     server is trusted for the whole session by BACKGROUND scans
//     (listClips scan, watcher, post-step glue, prefetch) — they
//     never re-check, re-extract or re-synthesize it. FOREGROUND
//     calls (preview/layout/createJob/processStep focus/rerender/
//     previewDub/voiceSample) re-verify against the server at most
//     once per SUCCESS_RECHECK_MS, because a Render restart wipes
//     the server disk and the foreground step is about to depend on
//     those bytes;
//   * have-checks are tri-state: true / false (definitive) /
//     "unknown" (network error, timeout, non-OK). Unknown NEVER
//     triggers a re-extract/re-synth of something already verified
//     — the old code treated every have-check hiccup as "missing"
//     and re-uploaded the whole segment / every dub line, looping
//     whenever the busy server answered slowly. A definitive false
//     for a previously verified item means the disk was wiped, so
//     all session successes are dropped and re-checked (have-check
//     first — present items cost one fetch, not a re-upload);
//   * failure cooldown (FAILURE_COOLDOWN_MS) is respected by every
//     path — preview/layout no longer delete it, retryJob clears
//     only its own job's clips. Prefetch that actually attempted
//     and failed cools down too; prefetch skipped for busyness
//     leaves no trace;
//   * phone-debug is only posted for actual work (native bridge
//     call, result, failure) or throttled per key — deduped scans
//     post nothing.
const SUCCESS_RECHECK_MS = 60_000;
const FAILURE_COOLDOWN_MS = 60_000;
const HAVE_UNKNOWN_RETRY_MS = 30_000;
const HAVE_FALSE_CACHE_MS = 5_000;
const SCAN_SIGNATURE_TTL_MS = 20_000;

type HaveState = boolean | "unknown";

// At most 4 have-check fetches at once (a foreground dub re-verify
// touches up to 40 lines; the busy server does not need the burst).
let haveCheckRunning = 0;
const haveCheckQueue: (() => void)[] = [];
async function limitHaveCheck<T>(run: () => Promise<T>): Promise<T> {
  if (haveCheckRunning >= 4)
    await new Promise<void>((resolve) => haveCheckQueue.push(resolve));
  haveCheckRunning += 1;
  try {
    return await run();
  } finally {
    haveCheckRunning -= 1;
    haveCheckQueue.shift()?.();
  }
}

const debugThrottledAt = new Map<string, number>();
function reportDebugThrottled(
  key: string,
  data: Record<string, unknown>,
  ttlMs = 300_000,
): void {
  const now = Date.now();
  if (now - (debugThrottledAt.get(key) ?? 0) < ttlMs) return;
  debugThrottledAt.set(key, now);
  if (debugThrottledAt.size > 200) debugThrottledAt.clear();
  reportDebug(data);
}

// Cheap stable signature for scan dedupe (clip sets / dub scripts).
function fnvHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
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
// video+range+height — see the glue dedupe policy above. A verified
// covering segment (same video, range covering the request, height
// >= requested, e.g. the 360p preview segment for a layout frame, or
// a 720p render segment for a preview inside it) satisfies the
// request with no bridge call: the server's own segment lookup is
// covering+height-aware the same way.
//
// Priority: real requests (preview/layout/createJob/processStep) jump
// ahead of any queued prefetch; a prefetch only runs when the phone is
// completely idle, otherwise it is skipped outright (never cached,
// never marked failed) so it can never delay a real extraction. An
// already-running prefetch cannot be cancelled through the bridge, but
// it is a small 360p/15s segment and a real request for the same range
// dedupes onto that very promise.
interface ExtractRange {
  videoId: string;
  start: number;
  end: number;
  height: number;
}
const extractInFlight = new Map<
  string,
  { promise: Promise<boolean>; range: ExtractRange; force: boolean }
>();
// Session successes, keyed like extractInFlight; `at` = last time the
// server confirmed (have-check) or the phone uploaded this range.
const extractVerifiedRanges = new Map<string, ExtractRange & { at: number }>();
// Clips already force-re-extracted once for missing sound (per session).
const forceExtractedClips = new Set<number>();
const extractFailedAt = new Map<string, number>();
// Prefetch-attempted failures cool down background/prefetch retries,
// but one foreground request may still try immediately (the user
// tapping preview should not wait out a speculative prefetch's
// failure); if that attempt fails it becomes a full cooldown.
const extractPrefetchFailedAt = new Map<string, number>();
const extractHaveInFlight = new Map<string, Promise<HaveState>>();
const extractHaveFalseAt = new Map<string, number>();
const extractHaveRetryAt = new Map<string, number>();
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

function extractKey(r: ExtractRange): string {
  return `${r.videoId}|${r.start}|${r.end}|${r.height}`;
}

function rangeCovers(big: ExtractRange, small: ExtractRange): boolean {
  return (
    big.videoId === small.videoId &&
    big.start <= small.start &&
    big.end >= small.end &&
    big.height >= small.height
  );
}

function coveringVerifiedRange(
  want: ExtractRange,
): (ExtractRange & { at: number }) | null {
  for (const verified of extractVerifiedRanges.values())
    if (rangeCovers(verified, want)) return verified;
  return null;
}

function markExtractVerified(range: ExtractRange): void {
  extractVerifiedRanges.set(extractKey(range), { ...range, at: Date.now() });
  if (extractVerifiedRanges.size > 200) {
    // Drop oldest successes; they re-verify via have-check if needed.
    const oldest = [...extractVerifiedRanges.entries()]
      .sort((a, b) => a[1].at - b[1].at)
      .slice(0, 50);
    for (const [key] of oldest) extractVerifiedRanges.delete(key);
  }
}

// Tri-state server check, deduped in-flight per range and with a
// short definitive-false cache (queue-front re-checks). Errors are
// "unknown", never "missing".
function serverHasSegment(range: ExtractRange): Promise<HaveState> {
  const key = extractKey(range);
  const inFlight = extractHaveInFlight.get(key);
  if (inFlight) return inFlight;
  if (Date.now() - (extractHaveFalseAt.get(key) ?? 0) < HAVE_FALSE_CACHE_MS)
    return Promise.resolve(false);
  const job = limitHaveCheck(async (): Promise<HaveState> => {
    try {
      const res = await fetch(
        `${apiUrl("phone-segment")}?videoId=${range.videoId}&start=${range.start}&end=${range.end}&height=${range.height}&deviceId=${encodeURIComponent(getDeviceId())}`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) return "unknown";
      const data = (await res.json()) as { have?: unknown };
      if (data.have === true) {
        extractHaveFalseAt.delete(key);
        return true;
      }
      if (data.have === false) {
        extractHaveFalseAt.set(key, Date.now());
        return false;
      }
      return "unknown";
    } catch {
      return "unknown";
    }
  });
  extractHaveInFlight.set(key, job);
  void job.finally(() => {
    if (extractHaveInFlight.get(key) === job) extractHaveInFlight.delete(key);
  });
  return job;
}

function extractOnPhone(
  url: string,
  startSec: number,
  endSec: number,
  height: number,
  opts?: { prefetch?: boolean; force?: boolean; background?: boolean },
): Promise<boolean> {
  const prefetch = opts?.prefetch === true;
  // Background scans trust session successes; foreground re-verifies
  // a stale success at most once per SUCCESS_RECHECK_MS.
  const background = prefetch || opts?.background === true;
  // Force: the server holds a VIDEO-ONLY segment for this range (its
  // status check cannot tell — it only sees the video file), so the
  // usual "already have it" shortcut must be skipped and the phone
  // must extract again, this time uploading the sound track too.
  // Only the mute-clip guard uses it, once per clip per session.
  const force = opts?.force === true;
  const bridge = nativeBridge();
  const videoId = youtubeId(url);
  if (!bridge || !videoId || endSec <= startSec) return Promise.resolve(false);
  const range: ExtractRange = {
    videoId,
    start: Math.max(0, Math.floor(startSec)),
    end: Math.ceil(endSec),
    height,
  };
  const key = extractKey(range);

  if (force) {
    const existing = extractInFlight.get(key);
    if (existing?.force) return existing.promise;
    if (existing)
      return existing.promise.then(() =>
        extractOnPhone(url, range.start, range.end, height, { force: true }),
      );
  } else {
    // In-flight dedupe: exact range, or a covering extraction already
    // running/queued (preview segment reused for a layout frame etc).
    for (const entry of extractInFlight.values())
      if (rangeCovers(entry.range, range)) return entry.promise;
    const covering = coveringVerifiedRange(range);
    if (covering) {
      if (background || Date.now() - covering.at < SUCCESS_RECHECK_MS)
        return Promise.resolve(true);
      if (Date.now() < (extractHaveRetryAt.get(key) ?? 0))
        return Promise.resolve(true); // have-check recently errored; trust cache
      // Foreground + stale success: fall through to ONE deduped
      // have-check below; only a definitive "missing" re-extracts.
    }
    if (Date.now() - (extractFailedAt.get(key) ?? 0) < FAILURE_COOLDOWN_MS)
      return Promise.resolve(false);
    if (
      background &&
      Date.now() - (extractPrefetchFailedAt.get(key) ?? 0) < FAILURE_COOLDOWN_MS
    )
      return Promise.resolve(false);
    // Prefetch is opportunistic: only when the phone is idle. Skipping
    // leaves no cache/failure trace, so a later real request for this
    // range still extracts normally.
    if (prefetch && extractBusy()) {
      reportDebugThrottled(`prefetch-skip:${key}`, {
        event: "prefetch-skip-busy",
        ...range,
      });
      return Promise.resolve(false);
    }
  }

  if (force) {
    // The covering segment is the soundless one: forget it so later
    // ensures re-extract (after cooldown if this attempt fails)
    // instead of trusting it as a session success.
    for (const [verifiedKey, verified] of extractVerifiedRanges)
      if (rangeCovers(verified, range)) extractVerifiedRanges.delete(verifiedKey);
  }
  extractPrefetchFailedAt.delete(key);
  const priorVerified = force ? null : coveringVerifiedRange(range);
  let attemptedNative = false;
  let skippedPrefetch = false;

  const nativeRun = (): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
      const timer = setTimeout(() => {
        delete window.__clipkaroNativeCb?.[callbackId];
        reportDebug({ event: "extract-result", ...range, prefetch, ok: false, error: "timeout" });
        resolve(false);
      }, 240_000);
      window.__clipkaroNativeCb = window.__clipkaroNativeCb ?? {};
      window.__clipkaroNativeCb[callbackId] = (ok, error) => {
        reportDebug({ event: "extract-result", ...range, prefetch, ok, error: String(error ?? "").slice(0, 300) });
        clearTimeout(timer);
        delete window.__clipkaroNativeCb?.[callbackId];
        resolve(ok === true);
      };
      try {
        bridge.extractSegment(
          url,
          range.start,
          range.end,
          height,
          getDeviceId(),
          uploadBase(),
          callbackId,
        );
      } catch {
        clearTimeout(timer);
        resolve(false);
      }
    });

  const job = (async (): Promise<boolean> => {
    if (!force) {
      // Already on the server (earlier session/prefetch): answer
      // without queueing behind an unrelated extraction.
      const have = await serverHasSegment(range);
      if (have === true) {
        markExtractVerified(range);
        return true;
      }
      if (have === "unknown" && priorVerified) {
        // Server unreachable/busy is not proof the segment is gone:
        // trust the session success, re-check after a pause.
        extractHaveRetryAt.set(key, Date.now() + HAVE_UNKNOWN_RETRY_MS);
        return true;
      }
      if (have === false && priorVerified) {
        // Definitive miss for a verified range = server disk wiped.
        // Drop every session success so background scans re-check
        // (have-check first) instead of trusting ghosts.
        reportDebugThrottled(`extract-stale:${key}`, {
          event: "extract-cache-stale",
          ...range,
        });
        extractVerifiedRanges.clear();
        ttsVerifiedAt.clear();
      }
      // A real request may have started while we checked: prefetch yields.
      if (prefetch && extractBusy()) {
        skippedPrefetch = true;
        return false;
      }
    }
    const queuedAt = Date.now();
    return enqueueExtract(prefetch, async () => {
      if (!force) {
        // A covering segment may have landed while this task waited.
        if (coveringVerifiedRange(range)) return true;
        if (Date.now() - queuedAt >= HAVE_FALSE_CACHE_MS) {
          const have = await serverHasSegment(range);
          if (have === true) {
            markExtractVerified(range);
            return true;
          }
          if (have === "unknown" && priorVerified) return true;
        }
      }
      attemptedNative = true;
      // Only actual bridge work is logged — deduped scans stay silent.
      reportDebug({ event: "extract-request", ...range, prefetch, force });
      return nativeRun();
    });
  })();
  const tracked = job.then(
    (ok) => {
      if (ok) {
        markExtractVerified(range);
        extractFailedAt.delete(key);
        extractPrefetchFailedAt.delete(key);
      } else if (attemptedNative) {
        // Attempted and failed: cool down so no scan/preview loop
        // retries the bridge for a minute (prefetch-origin failures
        // still allow one foreground attempt, see above).
        if (prefetch) extractPrefetchFailedAt.set(key, Date.now());
        else extractFailedAt.set(key, Date.now());
      } else if (!skippedPrefetch && !prefetch) {
        extractFailedAt.set(key, Date.now());
      }
      return ok;
    },
    () => {
      if (!skippedPrefetch) extractFailedAt.set(key, Date.now());
      return false;
    },
  );
  const entry = { promise: tracked, range, force };
  extractInFlight.set(key, entry);
  void tracked.finally(() => {
    if (extractInFlight.get(key) === entry) extractInFlight.delete(key);
  });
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
// (single phone TTS engine). Dedupe follows the glue policy above:
// in-flight by line hash, session success trusted by background
// scans, foreground re-verify at most once a minute, have-check
// errors never re-synthesize a verified line, failures cool down
// 60s on every path.

type TtsLang = "hi" | "en";
type TtsGender = "male" | "female";

const ttsInFlight = new Map<string, Promise<boolean>>();
const ttsFailedAt = new Map<string, number>();
const ttsVerifiedAt = new Map<string, number>();
const ttsHaveInFlight = new Map<string, Promise<HaveState>>();
const ttsHaveFalseAt = new Map<string, number>();
const ttsHaveRetryAt = new Map<string, number>();
// Line hashes are stable: cache them so a 1s scan does not re-run
// SHA-256 over every dub line just to discover it is deduped.
const ttsHashCache = new Map<string, Promise<string | null>>();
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

function ttsLineHash(
  lang: TtsLang,
  gender: TtsGender,
  normalizedText: string,
): Promise<string | null> {
  const cacheKey = `${lang}|${gender}|${normalizedText}`;
  const cached = ttsHashCache.get(cacheKey);
  if (cached) return cached;
  const job = (async (): Promise<string | null> => {
    try {
      if (!crypto?.subtle) return null;
      const bytes = new TextEncoder().encode(cacheKey);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return [...new Uint8Array(digest)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      return null;
    }
  })();
  if (ttsHashCache.size > 500) ttsHashCache.clear();
  ttsHashCache.set(cacheKey, job);
  return job;
}

function serverHasPhoneTts(hash: string): Promise<HaveState> {
  const inFlight = ttsHaveInFlight.get(hash);
  if (inFlight) return inFlight;
  if (Date.now() - (ttsHaveFalseAt.get(hash) ?? 0) < HAVE_FALSE_CACHE_MS)
    return Promise.resolve(false);
  const job = limitHaveCheck(async (): Promise<HaveState> => {
    try {
      const res = await fetch(
        `${apiUrl("phone-tts")}?deviceId=${encodeURIComponent(getDeviceId())}&hash=${hash}`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) return "unknown";
      const data = (await res.json()) as { have?: unknown };
      if (data.have === true) {
        ttsHaveFalseAt.delete(hash);
        return true;
      }
      if (data.have === false) {
        ttsHaveFalseAt.set(hash, Date.now());
        return false;
      }
      return "unknown";
    } catch {
      return "unknown";
    }
  });
  ttsHaveInFlight.set(hash, job);
  void job.finally(() => {
    if (ttsHaveInFlight.get(hash) === job) ttsHaveInFlight.delete(hash);
  });
  return job;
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
        uploadBase(),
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
  background: boolean,
): Promise<{ ok: boolean; worked: boolean }> {
  const text = normalizeTtsText(rawText);
  if (!text) return { ok: true, worked: false };
  const hash = await ttsLineHash(lang, gender, text);
  // No crypto.subtle (non-secure context): the native side still
  // hashes for its upload, so synthesize blind; dedupe/cooldown key
  // on the line itself and only the have-check is skipped. A blind
  // success is session-trusted (it cannot be re-verified, and
  // re-synthesizing on a timer is exactly the loop being fixed).
  const key = hash ?? `${lang}|${gender}|${text}`;
  const verifiedAt = ttsVerifiedAt.get(key);
  const priorVerified = verifiedAt !== undefined;
  if (
    priorVerified &&
    (background || !hash || Date.now() - verifiedAt < SUCCESS_RECHECK_MS)
  )
    return { ok: true, worked: false };
  const inFlight = ttsInFlight.get(key);
  if (inFlight) return { ok: await inFlight, worked: false };
  if (Date.now() - (ttsFailedAt.get(key) ?? 0) < FAILURE_COOLDOWN_MS)
    return { ok: false, worked: false };
  if (priorVerified && Date.now() < (ttsHaveRetryAt.get(key) ?? 0))
    return { ok: true, worked: false };
  // Have-check runs outside the synth queue (limiter-capped, deduped
  // by hash); only actual synthesis serializes on the phone engine.
  // Check-and-set of ttsInFlight is synchronous after the hash await,
  // so concurrent scans for this line share this one job.
  const job = (async (): Promise<boolean> => {
    if (hash) {
      const have = await serverHasPhoneTts(hash);
      if (have === true) {
        ttsVerifiedAt.set(key, Date.now());
        ttsFailedAt.delete(key);
        return true;
      }
      if (have === "unknown" && priorVerified) {
        ttsHaveRetryAt.set(key, Date.now() + HAVE_UNKNOWN_RETRY_MS);
        return true;
      }
      if (have === false && priorVerified) {
        // Definitive miss for a verified line = server disk wiped.
        reportDebugThrottled(`tts-stale:${key}`, {
          event: "phone-tts-cache-stale",
          lang,
          gender,
        });
        ttsVerifiedAt.clear();
        extractVerifiedRanges.clear();
      }
    }
    return enqueueTts(async () => {
      const ok = await synthesizeOnPhone(bridge, text, lang, gender);
      if (ok) {
        ttsVerifiedAt.set(key, Date.now());
        ttsFailedAt.delete(key);
      } else {
        ttsFailedAt.set(key, Date.now());
      }
      return ok;
    });
  })();
  ttsInFlight.set(key, job);
  try {
    return { ok: await job, worked: true };
  } catch {
    ttsFailedAt.set(key, Date.now());
    return { ok: false, worked: true };
  } finally {
    if (ttsInFlight.get(key) === job) ttsInFlight.delete(key);
  }
}

/**
 * Make sure every dub line exists on the server as a phone-synthesized
 * WAV. Deduped by line hash (in-flight + session success + failure
 * cooldown), best-effort: resolves true only if every line is
 * confirmed present; never rejects. No-op (false) when the bridge
 * lacks synthesize (plain browser / APK older than v1.9).
 * `background` (listClips scans / watcher / post-step glue) trusts
 * session successes outright; foreground calls re-verify a stale
 * success against the server at most once per minute.
 */
export async function ensurePhoneTts(
  lines: readonly (string | { text?: unknown })[],
  lang: TtsLang,
  gender: TtsGender,
  opts?: { background?: boolean },
): Promise<boolean> {
  try {
    const bridge = nativeBridge();
    if (!bridge?.synthesize) return false;
    const background = opts?.background === true;
    const texts = [
      ...new Set(
        lines
          .map((l) => (typeof l === "string" ? l : String(l?.text ?? "")))
          .map(normalizeTtsText)
          .filter(Boolean),
      ),
    ].slice(0, 40);
    if (texts.length === 0) return true;
    // Lines check in parallel (have-check limiter caps fetches);
    // synthesis still serializes inside ensurePhoneTtsLine.
    const results = await Promise.all(
      texts.map((text) => ensurePhoneTtsLine(bridge, text, lang, gender, background)),
    );
    const okCount = results.filter((r) => r.ok).length;
    const worked = results.filter((r) => r.worked).length;
    // Deduped scans post nothing to phone-debug.
    if (worked > 0)
      reportDebug({
        event: "phone-tts-done",
        lang,
        gender,
        lines: texts.length,
        ok: okCount,
        worked,
        background,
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
// The focus clip (the one this step renders) is awaited foreground;
// the rest run background behind it on the sequential TTS queue.
async function ensureClipsPhoneTts(
  clips: readonly DubClipLike[],
  focusClipId?: unknown,
  statuses: readonly string[] = ["queued", "processing"],
  maxClips = 6,
  background = false,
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
        { background: true },
      ).catch(() => undefined);
    }
    if (focus) {
      await ensurePhoneTts(
        ttsLinesFromDubScript(focus.dubScript),
        ttsLangForMode(focus.audioMode)!,
        ttsGenderFromSettings(focus.audioSettings),
        { background },
      );
    }
  } catch { /* glue must never break the step machine */ }
}

// Background-only variant for listClips scans / job watcher polls:
// fire and forget. An unchanged dub-clip set is re-scanned at most
// once per SCAN_SIGNATURE_TTL_MS, so the 1s poll + 3s watcher +
// post-step glue together cost one signature string per poll.
let lastTtsScanSig = "";
let lastTtsScanAt = 0;
function scanClipsPhoneTts(clips: readonly DubClipLike[]): void {
  try {
    if (!nativeBridge()?.synthesize) return;
    const sig = clips
      .filter((c) => c.status === "queued" || c.status === "processing")
      .map(
        (c) =>
          `${c.id}:${c.status}:${c.audioMode ?? ""}:${fnvHash(c.dubScript ?? "")}`,
      )
      .join(",");
    if (!sig) return;
    const now = Date.now();
    if (sig === lastTtsScanSig && now - lastTtsScanAt < SCAN_SIGNATURE_TTL_MS)
      return;
    lastTtsScanSig = sig;
    lastTtsScanAt = now;
    void ensureClipsPhoneTts(clips, undefined, ["queued", "processing"], 6, true).catch(
      () => undefined,
    );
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
    reportDebugThrottled(`prefetch-probe:${youtubeId(url)}:${start}`, { event: "prefetch-probe", videoId: youtubeId(url), start, end, height: 360 });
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
  slotIndex?: number;
  title?: string | null;
  hook?: string | null;
  hookStyle?: string | null;
  hookTemplate?: string | null;
  hookSettings?: string | null;
  startSec: number | null;
  endSec: number | null;
  status: string;
  stage?: string | null;
  videoUrl?: string | null;
  platform: string;
  sourceTitle?: string | null;
  sourceUrl: string;
  quality: string;
  captions?: boolean;
  captionLang?: string | null;
  captionText?: string | null;
  captionCues?: string | null;
  captionTemplate?: string | null;
  captionSettings?: string | null;
  layout?: string | null;
  layoutSettings?: string | null;
  normalizeAudio?: boolean;
  progressBar?: boolean;
  punchZoom?: boolean;
  watermark?: string | null;
  audioMode?: string | null;
  audioSettings?: string | null;
  dubScript?: string | null;
  createdAt?: string | null;
}

// Before a render step, make sure the phone segment for every pending
// clip of this job is on the server (auto moments are only known after
// analyze assigned ranges, so this runs per processStep). Repeat
// calls are deduped three ways: concurrent calls for the same job
// share one promise; a background call (post-step glue) with an
// unchanged clip signature inside SCAN_SIGNATURE_TTL_MS is skipped
// entirely (no extra listClips fetch); and extract/TTS themselves
// dedupe by range/hash (session success + cooldown + in-flight).
const ensureJobInFlight = new Map<string, Promise<void>>();
const ensureJobLastSig = new Map<number, { sig: string; at: number }>();
// Latest clips seen per job (from any listClips scan), so background
// ensure can skip its own fetch while the 1s poll is feeding it.
const jobClipsCache = new Map<number, { at: number; clips: ClipRowLike[] }>();

function clipsSignature(clips: readonly ClipRowLike[]): string {
  return clips
    .map(
      (c) =>
        `${c.id}:${c.status}:${c.startSec ?? ""}-${c.endSec ?? ""}:${c.quality}:${c.audioMode ?? ""}:${fnvHash(c.dubScript ?? "")}`,
    )
    .join(",");
}

function rememberJobClips(clips: readonly ClipRowLike[]): void {
  const byJob = new Map<number, ClipRowLike[]>();
  for (const clip of clips) {
    const rows = byJob.get(clip.jobId) ?? [];
    rows.push(clip);
    byJob.set(clip.jobId, rows);
  }
  for (const [jobId, rows] of byJob)
    jobClipsCache.set(jobId, { at: Date.now(), clips: rows });
}

async function ensureJobSegmentsInner(
  callRaw: (action: string, args: Record<string, unknown>) => Promise<unknown>,
  jobId: number,
  clipId: unknown,
  opts: { background: boolean; explicitRetry: boolean },
): Promise<void> {
  try {
    let rows: ClipRowLike[] | null = null;
    if (opts.background && !opts.explicitRetry) {
      const cached = jobClipsCache.get(jobId);
      if (cached && Date.now() - cached.at < SCAN_SIGNATURE_TTL_MS)
        rows = cached.clips;
    }
    if (!rows) {
      const data = (await callRaw("listClips", { jobId })) as {
        clips?: ClipRowLike[];
      };
      rows = data.clips ?? [];
      jobClipsCache.set(jobId, { at: Date.now(), clips: rows });
    }
    const sig = clipsSignature(rows);
    const last = ensureJobLastSig.get(jobId);
    if (
      opts.background &&
      !opts.explicitRetry &&
      last?.sig === sig &&
      Date.now() - last.at < SCAN_SIGNATURE_TTL_MS
    )
      return; // identical pending set just ensured; scans stay silent
    ensureJobLastSig.set(jobId, { sig, at: Date.now() });

    if (opts.explicitRetry) {
      // User tapped Retry for THIS job: clear failure cooldowns for
      // its clips only (never globally — unrelated ranges/lines keep
      // their cooldown, and no scan path clears anything).
      for (const clip of rows) {
        const videoId = youtubeId(clip.sourceUrl);
        if (videoId && clip.startSec !== null && clip.endSec !== null)
          extractFailedAt.delete(
            extractKey({
              videoId,
              start: Math.max(0, Math.floor(clip.startSec)),
              end: Math.ceil(clip.endSec),
              height: heightForQuality(clip.quality),
            }),
          );
        const lang = ttsLangForMode(clip.audioMode);
        if (lang) {
          const gender = ttsGenderFromSettings(clip.audioSettings);
          for (const line of ttsLinesFromDubScript(clip.dubScript)) {
            const text = normalizeTtsText(line.text);
            const hash = await ttsLineHash(lang, gender, text);
            ttsFailedAt.delete(hash ?? `${lang}|${gender}|${text}`);
          }
        }
      }
    }

    // Phone TTS for this job's dub clips first (short lines; the
    // focus clip awaited, the rest background). Includes
    // needs_attention/failed so a retryJob finds the WAVs ready.
    // No-op without bridge.synthesize.
    await ensureClipsPhoneTts(
      rows,
      clipId,
      ["queued", "processing", "needs_attention", "failed"],
      6,
      opts.background,
    );
    const clips = rows.filter(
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
    reportDebugThrottled(`job-ranges:${jobId}:${fnvHash(sig)}`, {
      event: "job-ranges-known",
      jobId,
      clipId: clipId ?? null,
      ranges: clips.map((c) => ({ clipId: c.id, start: c.startSec, end: c.endSec, status: c.status })),
    });
    if (!focus) {
      reportDebugThrottled(`job-ensure-skip:${jobId}`, {
        event: "job-ensure-skip",
        jobId,
        reason: "no-ranged-youtube-clips",
      });
      return;
    }
    for (const clip of clips.slice(1)) {
      void extractOnPhone(
        clip.sourceUrl,
        clip.startSec!,
        clip.endSec!,
        heightForQuality(clip.quality),
        { background: true },
      ).catch(() => undefined);
    }
    await Promise.race([
      extractOnPhone(focus.sourceUrl, focus.startSec!, focus.endSec!, heightForQuality(focus.quality), { background: opts.background }),
      new Promise((r) => setTimeout(r, 90_000)),
    ]);
  } catch {
    // Glue must never break the step machine.
  }
}

function ensureJobSegments(
  callRaw: (action: string, args: Record<string, unknown>) => Promise<unknown>,
  jobId: unknown,
  clipId: unknown,
  opts?: { background?: boolean; explicitRetry?: boolean },
): Promise<void> {
  if (!nativeBridge() || typeof jobId !== "number") return Promise.resolve();
  const background = opts?.background === true;
  const explicitRetry = opts?.explicitRetry === true;
  // Foreground and background calls dedupe separately: a background
  // scan must not swallow the foreground step's stale-success
  // re-verify, and vice versa a foreground call covers background.
  const key = `${jobId}|${typeof clipId === "number" ? clipId : ""}|${background && !explicitRetry ? "bg" : "fg"}`;
  const inFlight = ensureJobInFlight.get(key);
  if (inFlight) return inFlight;
  const job = ensureJobSegmentsInner(callRaw, jobId, clipId, {
    background,
    explicitRetry,
  });
  ensureJobInFlight.set(key, job);
  void job.finally(() => {
    if (ensureJobInFlight.get(key) === job) ensureJobInFlight.delete(key);
  });
  return job;
}

// Decisive auto-job glue: ranges are only known after analyze, and the
// App lane can die (timeout/navigation) before its next processStep.
// So extraction is ALSO driven from here: watch a fresh job until its
// ranges appear, and scan every listClips (My clips polls it every 1s
// while making) for pending YouTube clips with ranges. Both paths are
// background + signature-deduped, so repeat scans do no bridge work,
// no have-check fetches and no phone-debug posts.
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
      let extractRounds = 0;
      for (let i = 0; i < 100; i++) {
        const data = (await callRaw("listClips", { jobId }).catch(() => null)) as { clips?: ClipRowLike[] } | null;
        const rows = data?.clips ?? [];
        if (rows.length > 0) jobClipsCache.set(jobId, { at: Date.now(), clips: rows });
        // Dub script may have just been stored server-side (auto
        // clips): phone-synthesize its lines so the render/retry
        // finds WAVs instead of hitting blocked edge-tts.
        scanClipsPhoneTts(rows);
        // Auto ranges just appeared: phone-render them (sequential,
        // deduped; processStep defers while this runs). No-op on
        // older APKs without renderOnPhone/localSegment.
        void maybePhoneRenderJob(callRaw, jobId, rows).catch(
          () => undefined,
        );
        const terminal =
          rows.length > 0 &&
          rows.every((c) =>
            ["ready", "failed", "needs_attention"].includes(c.status),
          );
        const clips = rows.filter((c) => c.platform === "youtube" && c.status !== "ready" && c.startSec !== null && c.endSec !== null && c.endSec > c.startSec);
        if (clips.length > 0) {
          reportDebugThrottled(`job-ranges:${jobId}:${fnvHash(clipsSignature(rows))}`, {
            event: "job-ranges-known",
            jobId,
            via: "watch",
            ranges: clips.map((c) => ({ clipId: c.id, start: c.startSec, end: c.endSec, status: c.status })),
          });
          extractRounds += 1;
          let allOk = true;
          for (const clip of clips) {
            const ok = await extractOnPhone(clip.sourceUrl, clip.startSec!, clip.endSec!, heightForQuality(clip.quality), { background: true });
            if (!ok) {
              allOk = false;
              reportDebugThrottled(`job-extract-failed:${clip.id}`, { event: "job-extract-result", jobId, clipId: clip.id, start: clip.startSec, end: clip.endSec, height: heightForQuality(clip.quality), ok });
            }
          }
          // Success, terminal job, or 3 bounded rounds: stop. A
          // failed extraction retries after its 60s cooldown
          // instead of the watcher giving up on the first failure.
          if (allOk || terminal || extractRounds >= 3) return;
          await new Promise((r) => setTimeout(r, 65_000));
          continue;
        }
        if (terminal) return;
        await new Promise((r) => setTimeout(r, 3000));
      }
      reportDebug({ event: "job-watch-timeout", jobId });
    } finally { watchedJobs.delete(jobId); }
  })();
}

let lastExtractScanSig = "";
let lastExtractScanAt = 0;
function scanPendingClips(result: unknown): void {
  try {
    if (!nativeBridge()) return;
    const rows = (result as { clips?: ClipRowLike[] } | null)?.clips ?? [];
    rememberJobClips(rows);
    // Making clips with a Hindi/English dub script: upload phone
    // TTS in the background so the server step/retry succeeds.
    scanClipsPhoneTts(rows);
    // Phone render for jobs registered this session (create /
    // duplicate / retry / rerender): the 1s listClips poll is how
    // auto clips are first seen with ranges. Deduped inside
    // (in-flight / attempted / defer pause), no-op without the
    // renderOnPhone bridge.
    if (phoneRenderBridge()) {
      const callRaw: CallRaw = (name, a) =>
        (rawApi as unknown as Record<string, AnyAction>)[name]!({
          deviceId: getDeviceId(),
          ...a,
        });
      for (const jobId of new Set(rows.map((c) => c.jobId))) {
        if (!phoneJobs.has(jobId)) continue;
        void maybePhoneRenderJob(
          callRaw,
          jobId,
          rows.filter((c) => c.jobId === jobId),
        ).catch(() => undefined);
      }
    }
    const clips = rows.filter(
      (c) => c.platform === "youtube" && (c.status === "processing" || c.status === "queued") && c.startSec !== null && c.endSec !== null && c.endSec > c.startSec && youtubeId(c.sourceUrl),
    );
    if (clips.length === 0) return;
    const sig = clipsSignature(clips);
    const now = Date.now();
    if (sig === lastExtractScanSig && now - lastExtractScanAt < SCAN_SIGNATURE_TTL_MS)
      return;
    lastExtractScanSig = sig;
    lastExtractScanAt = now;
    for (const clip of clips.slice(0, 3)) {
      void extractOnPhone(clip.sourceUrl, clip.startSec!, clip.endSec!, heightForQuality(clip.quality), { background: true }).catch(() => undefined);
    }
  } catch { /* glue only */ }
}

// ---------- phone render (renderOnPhone bridge, new APK only) ----------
//
// Contract:
//   native  renderOnPhone(specJson, callbackId)
//           -> window.__clipkaroNativeCb[callbackId](ok, payload)
//              (same pattern as extractSegment; payload JSON string
//              {fileName,sizeBytes,durationSec} or an error string)
//           progress: window.__clipkaroRenderProgress(callbackId,
//              pct, stage), re-emitted to the UI as the CustomEvent
//              "clipkaro-phone-render" {clipId,jobId,pct,stage,
//              elapsed,done,failed}
//   native  localSegment(videoId,start,end,height)
//           -> JSON string {videoPath,audioPath,muxed} or null
//   server  preparePhoneRender({clipId})   (may return spec fields:
//              cues/dubLines/hook/fileName/... flat, under `spec`,
//              or under `clip`; all are merged over the clip row)
//           markPhoneRendered({clipId,fileName,sizeBytes,
//              durationSec})
//           phoneRenderFailed({clipId,reason})
// These server actions are called through the existing raw action
// mechanism (callRaw -> POST {action,args} with deviceId injected),
// not the typed Actions proxy, so the client builds whether or not
// the server contract table has caught up; a missing/failed action
// is just a phone-render failure and the server render proceeds.
//
// Flow: registered on createJob/duplicateJob/retryJob/rerenderClip
// success, driven by the listClips watcher/scan (auto ranges appear
// there) and by processStep itself. processStep awaits an in-flight
// phone render for its job (deferred, bounded ~3min/clip) before
// the server step runs, so server and phone never render the same
// clip at once; after a phone success the server step simply sees
// the clip Ready, after a failure it renders normally. A clip whose
// captions/dub are not known yet and whose job has not had a server
// step (analyze) this session is DEFERRED, not failed: prepare gets
// one probe, and if it cannot supply cues yet the analyze step runs
// first and the next processStep retries the phone render. Terminal
// failures are attempted once per clip per session (Retry clears).

type CallRaw = (
  action: string,
  args: Record<string, unknown>,
) => Promise<unknown>;

const PHONE_RENDER_ACTIONS = {
  prepare: "preparePhoneRender",
  mark: "markPhoneRendered",
  failed: "phoneRenderFailed",
} as const;

const PHONE_RENDER_BUDGET_MS = 180_000;

export interface PhoneRenderProgress {
  clipId: number;
  jobId: number;
  pct: number;
  stage: string;
  /** Seconds since this clip's phone attempt started. */
  elapsed: number;
  done?: boolean;
  failed?: boolean;
}

const phoneRenderProgressByClip = new Map<number, PhoneRenderProgress>();
const renderProgressByCallback = new Map<
  string,
  { clipId: number; jobId: number; startedAt: number; pct: number; stage: string }
>();

/** Snapshot for UI components mounting mid-render. */
export function getPhoneRenderProgress(): PhoneRenderProgress[] {
  return [...phoneRenderProgressByClip.values()];
}

function emitPhoneRenderProgress(p: PhoneRenderProgress): void {
  try {
    if (p.done || p.failed) phoneRenderProgressByClip.delete(p.clipId);
    else phoneRenderProgressByClip.set(p.clipId, p);
    window.dispatchEvent(
      new CustomEvent<PhoneRenderProgress>("clipkaro-phone-render", {
        detail: p,
      }),
    );
  } catch { /* UI progress is best-effort */ }
}

try {
  window.__clipkaroRenderProgress = (callbackId, pct, stage) => {
    const entry = renderProgressByCallback.get(callbackId);
    if (!entry) return;
    const cleanPct = Number.isFinite(pct)
      ? Math.min(100, Math.max(0, Math.round(pct)))
      : entry.pct;
    entry.pct = cleanPct;
    if (typeof stage === "string" && stage) entry.stage = stage;
    emitPhoneRenderProgress({
      clipId: entry.clipId,
      jobId: entry.jobId,
      pct: entry.pct,
      stage: entry.stage,
      elapsed: Math.max(0, Math.round((Date.now() - entry.startedAt) / 1000)),
    });
  };
} catch { /* glue only */ }

function phoneRenderBridge(): ClipkaroNative | null {
  const bridge = nativeBridge();
  return bridge?.renderOnPhone && bridge?.localSegment ? bridge : null;
}

// Clips this phone rendered itself: the MP4 is already in the
// gallery, so auto-save must not download a second copy of the
// server version under a different name. Session set + the metadata
// mirror (clipId recorded at render time) cover restarts.
const phoneRenderedClipIds = new Set<number>();
let phoneRenderedMirrorCache: { at: number; ids: Set<number> } | null = null;
function isPhoneRenderedClip(clipId: number): boolean {
  if (phoneRenderedClipIds.has(clipId)) return true;
  try {
    // 1s listClips polls ask this per Ready clip: cache the mirror
    // parse for a few seconds instead of re-reading localStorage.
    if (
      !phoneRenderedMirrorCache ||
      Date.now() - phoneRenderedMirrorCache.at > 5_000
    ) {
      const ids = new Set<number>();
      for (const m of Object.values(loadMetadataMirror())) {
        const id = (m as { clipId?: unknown }).clipId;
        if (typeof id === "number") ids.add(id);
      }
      phoneRenderedMirrorCache = { at: Date.now(), ids };
    }
    return phoneRenderedMirrorCache.ids.has(clipId);
  } catch {
    return false;
  }
}

interface PhoneJobState {
  overrides: Record<string, unknown>;
  focusClipId?: number;
  attempted: Set<number>;
  inFlight: Promise<PhoneRenderOutcome> | null;
}
interface PhoneRenderOutcome {
  attempted: boolean;
  allReady: boolean;
  deferred: boolean;
}
const phoneJobs = new Map<number, PhoneJobState>();
// Jobs that already had a server processStep this session (analyze
// had its chance to fill ranges/cues).
const serverSteppedJobs = new Set<number>();
const phoneDeferUntil = new Map<number, number>();
const rerenderOverridesByClip = new Map<number, Record<string, unknown>>();

function registerPhoneJob(
  jobId: number,
  overrides: Record<string, unknown>,
  focusClipId?: number,
  clearAttempted = false,
): PhoneJobState {
  let state = phoneJobs.get(jobId);
  if (!state) {
    state = { overrides: {}, attempted: new Set(), inFlight: null };
    phoneJobs.set(jobId, state);
  }
  state.overrides = { ...state.overrides, ...overrides };
  if (focusClipId !== undefined) state.focusClipId = focusClipId;
  if (clearAttempted) state.attempted.clear();
  return state;
}

function parseJsonMaybe(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function settingsObject(raw: unknown): unknown {
  const parsed = parseJsonMaybe(raw);
  return parsed && typeof parsed === "object" ? parsed : null;
}

interface TimedLine {
  start: number;
  end: number;
  text: string;
}

function parseTimedLines(raw: unknown): TimedLine[] {
  const data = parseJsonMaybe(raw);
  if (!Array.isArray(data)) return [];
  const out: TimedLine[] = [];
  for (const c of data) {
    if (!c || typeof c !== "object") continue;
    const row = c as Record<string, unknown>;
    const text = typeof row.text === "string" ? row.text.trim() : "";
    const start = Number(row.start ?? row.startSec);
    const end = Number(row.end ?? row.endSec);
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      continue;
    out.push({ start, end, text });
  }
  out.sort((a, b) => a.start - b.start);
  for (let i = 0; i + 1 < out.length; i++)
    if (out[i]!.end > out[i + 1]!.start) out[i]!.end = out[i + 1]!.start;
  return out.filter((c) => c.end > c.start + 0.05);
}

// Mirror of the server's clipCues: timed cues stay synced unless the
// user edited the caption text, in which case edited lines spread
// evenly over the clip.
function cuesForSpec(
  captionCues: unknown,
  captionText: unknown,
  durationSec: number,
): TimedLine[] {
  const timed = parseTimedLines(captionCues);
  const text = typeof captionText === "string" ? captionText : "";
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length > 0) {
    const generated = timed.map((c) => c.text.trim()).join("\n");
    if (timed.length === 0 || lines.join("\n") !== generated)
      return lines.map((line, i) => ({
        start: (durationSec * i) / lines.length,
        end: (durationSec * (i + 1)) / lines.length,
        text: line,
      }));
  }
  return timed;
}

// Fields preparePhoneRender may supply, flat / under `spec` / under
// `clip`. Anything else in its response is ignored.
const PREPARE_FIELDS = [
  "fileName", "title", "hook", "hookStyle", "hookTemplate",
  "hookSettings", "layout", "layoutSettings", "captionsOn",
  "captions", "captionTemplate", "captionSettings", "captionLang",
  "captionCues", "captionText", "cues", "watermark", "progressBar",
  "normalizeAudio", "punchZoom", "audioMode", "audioSettings",
  "dubScript", "dubLines", "dubLang", "dubGender", "width",
  "height", "startSec", "endSec", "quality",
] as const;

function prepareFields(result: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!result || typeof result !== "object") return out;
  const sources: Record<string, unknown>[] = [
    result as Record<string, unknown>,
  ];
  for (const key of ["spec", "clip"] as const) {
    const nested = (result as Record<string, unknown>)[key];
    if (nested && typeof nested === "object")
      sources.push(nested as Record<string, unknown>);
  }
  for (const source of sources)
    for (const field of PREPARE_FIELDS)
      if (source[field] !== undefined && source[field] !== null)
        out[field] = source[field];
  return out;
}

function phoneRenderFileName(clip: ClipRowLike): string {
  const slug = String(clip.hook || clip.title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  const stamp = Date.now().toString(36);
  return slug
    ? `clipkaro-${clip.id}-${slug}-${stamp}.mp4`
    : `clipkaro-${clip.id}-${stamp}.mp4`;
}

class PhoneRenderDeferred extends Error {}

interface NativeRenderResult {
  fileName?: string;
  sizeBytes?: number;
  durationSec?: number;
}

function renderOnPhoneBridge(
  bridge: ClipkaroNative,
  spec: Record<string, unknown>,
  clip: ClipRowLike,
  startedAt: number,
  deadline: number,
): Promise<NativeRenderResult> {
  return new Promise<NativeRenderResult>((resolve, reject) => {
    const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    const entry = {
      clipId: clip.id,
      jobId: clip.jobId,
      startedAt,
      pct: 0,
      stage: "Making clip on your phone",
    };
    renderProgressByCallback.set(callbackId, entry);
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(tick);
      renderProgressByCallback.delete(callbackId);
      delete window.__clipkaroNativeCb?.[callbackId];
      fn();
    };
    const timer = setTimeout(
      () =>
        finish(() =>
          reject(new Error("phone render timed out (3 minute limit)")),
        ),
      Math.max(1_000, deadline - Date.now()),
    );
    // 1s elapsed tick so the UI stage ("Making clip on your phone ·
    // Ns") stays live even when native progress is sparse.
    const tick = setInterval(() => {
      emitPhoneRenderProgress({
        clipId: clip.id,
        jobId: clip.jobId,
        pct: entry.pct,
        stage: entry.stage,
        elapsed: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      });
    }, 1000);
    ensureNativeCallback();
    window.__clipkaroNativeCb![callbackId] = (ok, payload) => {
      if (ok !== true) {
        finish(() =>
          reject(
            new Error(
              String(payload ?? "phone render failed").slice(0, 300),
            ),
          ),
        );
        return;
      }
      const data = parseJsonMaybe(payload);
      const row =
        data && typeof data === "object"
          ? (data as Record<string, unknown>)
          : {};
      finish(() =>
        resolve({
          fileName:
            typeof row.fileName === "string" && row.fileName
              ? row.fileName
              : undefined,
          sizeBytes:
            typeof row.sizeBytes === "number" && row.sizeBytes > 0
              ? row.sizeBytes
              : typeof row.size === "number" && row.size > 0
                ? row.size
                : undefined,
          durationSec:
            typeof row.durationSec === "number" && row.durationSec > 0
              ? row.durationSec
              : typeof row.durationMs === "number" && row.durationMs > 0
                ? row.durationMs / 1000
                : undefined,
        }),
      );
    };
    try {
      bridge.renderOnPhone!(JSON.stringify(spec), callbackId);
    } catch (e) {
      finish(() =>
        reject(e instanceof Error ? e : new Error(String(e))),
      );
    }
  });
}

async function attemptPhoneRenderClip(
  callRaw: CallRaw,
  state: PhoneJobState,
  clip: ClipRowLike,
): Promise<"ready" | "failed" | "deferred"> {
  const bridge = phoneRenderBridge();
  const videoId = youtubeId(clip.sourceUrl);
  if (!bridge || !videoId || clip.startSec === null || clip.endSec === null)
    return "failed";
  const startedAt = Date.now();
  const deadline = startedAt + PHONE_RENDER_BUDGET_MS;
  const remaining = () => Math.max(0, deadline - Date.now());
  const serverStepped = serverSteppedJobs.has(clip.jobId);
  emitPhoneRenderProgress({
    clipId: clip.id,
    jobId: clip.jobId,
    pct: 0,
    stage: "Making clip on your phone",
    elapsed: 0,
  });
  try {
    const height = heightForQuality(clip.quality);
    // Rerender/Fix-captions trim wins over a possibly stale clip
    // row, for extraction, localSegment and the spec alike.
    const rerenderArgs = rerenderOverridesByClip.get(clip.id) ?? {};
    const effStart =
      typeof rerenderArgs.startSec === "number"
        ? rerenderArgs.startSec
        : clip.startSec;
    const effEnd =
      typeof rerenderArgs.endSec === "number"
        ? rerenderArgs.endSec
        : clip.endSec;
    const segStart = Math.max(0, Math.floor(effStart));
    const segEnd = Math.ceil(effEnd);
    // 1. Segment on the phone at render quality (deduped with the
    //    existing extraction glue; best-effort — localSegment below
    //    is the real gate, a segment from an earlier session counts).
    const extractOk = await withGlueTimeout(
      extractOnPhone(clip.sourceUrl, effStart, effEnd, height),
      Math.min(75_000, remaining()),
    );
    // 2. Server prep (cues in the chosen language, dub script, hook).
    let prepared: Record<string, unknown> = {};
    try {
      const res = await withGlueTimeout(
        callRaw(PHONE_RENDER_ACTIONS.prepare, { clipId: clip.id }),
        Math.min(30_000, remaining()),
      );
      if (res === null) throw new Error("preparePhoneRender timed out");
      const row = res as { ok?: unknown; error?: unknown; note?: unknown };
      if (row?.ok === false)
        throw new Error(
          String(row.error ?? row.note ?? "preparePhoneRender refused"),
        );
      prepared = prepareFields(res);
    } catch (e) {
      // No server step yet: analyze may be what prepare needs.
      // Defer (no failure recorded) and let processStep run it.
      if (!serverStepped) throw new PhoneRenderDeferred();
      throw e;
    }
    // 3. Local segment paths.
    let local: { videoPath: string; audioPath: string | null; muxed: boolean } | null =
      null;
    try {
      const raw = bridge.localSegment!(videoId, segStart, segEnd, height);
      const data = parseJsonMaybe(raw);
      if (data && typeof data === "object") {
        const row = data as Record<string, unknown>;
        if (typeof row.videoPath === "string" && row.videoPath)
          local = {
            videoPath: row.videoPath,
            audioPath:
              typeof row.audioPath === "string" && row.audioPath
                ? row.audioPath
                : null,
            muxed: row.muxed === true,
          };
      }
    } catch { /* treated as missing below */ }
    if (!local) {
      if (!extractOk && !serverStepped) throw new PhoneRenderDeferred();
      throw new Error("local segment is not on the phone");
    }
    // Merge spec sources: create/rerender args < clip row < prepare.
    const createMapped: Record<string, unknown> = { ...state.overrides };
    if (createMapped.hook === undefined && createMapped.hookTitle)
      createMapped.hook = createMapped.hookTitle;
    const merged: Record<string, unknown> = {
      ...createMapped,
      ...(clip as unknown as Record<string, unknown>),
      ...(rerenderOverridesByClip.get(clip.id) ?? {}),
      ...prepared,
    };
    const startSec = Number(prepared.startSec ?? effStart);
    const endSec = Number(prepared.endSec ?? effEnd);
    const durationSec = Math.max(0, endSec - startSec);
    const captionsOn =
      typeof merged.captionsOn === "boolean"
        ? merged.captionsOn
        : typeof merged.captions === "boolean"
          ? merged.captions
          : true;
    const cues = captionsOn
      ? parseTimedLines(merged.cues).length > 0
        ? parseTimedLines(merged.cues)
        : cuesForSpec(merged.captionCues, merged.captionText, durationSec)
      : [];
    const captionsCleared =
      merged.captionCues === "[]" ||
      (Array.isArray(merged.cues) && merged.cues.length === 0 && serverStepped);
    if (captionsOn && cues.length === 0 && !captionsCleared) {
      // Never burn a captionless clip the user asked captions for:
      // defer to analyze once, then hand it to the server render
      // (which fetches the caption track itself).
      if (!serverStepped) throw new PhoneRenderDeferred();
      throw new Error("caption cues are not ready");
    }
    const audioMode =
      typeof merged.audioMode === "string" ? merged.audioMode : "original";
    const dubLang = ttsLangForMode(audioMode);
    const dubGender = ttsGenderFromSettings(merged.audioSettings);
    let dubLines: TimedLine[] = [];
    if (dubLang) {
      dubLines =
        parseTimedLines(merged.dubLines).length > 0
          ? parseTimedLines(merged.dubLines)
          : parseTimedLines(merged.dubScript);
      if (dubLines.length === 0)
        throw new Error("dub lines are not ready");
      // 4. Phone TTS lines uploaded as before (server dub fallback
      //    finds the WAVs); the spec also carries dubLines because
      //    the uploaded files' local paths are unknown here, so the
      //    native renderer may synthesize/read its own cache.
      await withGlueTimeout(
        ensurePhoneTts(dubLines, dubLang, dubGender),
        Math.min(45_000, remaining()),
      );
    }
    const quality =
      typeof merged.quality === "string" ? merged.quality : clip.quality;
    const outWidth =
      typeof merged.width === "number" && merged.width > 0
        ? merged.width
        : quality === "hd"
          ? 1080
          : 720;
    const outHeight =
      typeof merged.height === "number" && merged.height > 0
        ? merged.height
        : quality === "hd"
          ? 1920
          : 1280;
    const fileName =
      typeof merged.fileName === "string" && merged.fileName.endsWith(".mp4")
        ? merged.fileName
        : phoneRenderFileName(clip);
    const spec: Record<string, unknown> = {
      version: 1,
      fileName,
      title:
        (typeof merged.title === "string" && merged.title) ||
        (typeof merged.hook === "string" && merged.hook) ||
        clip.sourceTitle ||
        null,
      videoPath: local.videoPath,
      audioPath: local.audioPath,
      muxed: local.muxed,
      // Local path of the dubbed audio is unknown (phone TTS files
      // are uploaded); dubLines/dubLang/dubGender carry the script.
      dubAudioPath: null,
      dubLines,
      dubLang: dubLang ?? null,
      dubGender: dubLang ? dubGender : null,
      startSec,
      endSec,
      segmentStartSec: segStart,
      segmentEndSec: segEnd,
      trimStartSec: Math.max(0, startSec - segStart),
      width: outWidth,
      height: outHeight,
      fps: 30,
      layout: typeof merged.layout === "string" ? merged.layout : "face",
      layoutSettings: settingsObject(merged.layoutSettings),
      captionsOn,
      captionTemplate:
        typeof merged.captionTemplate === "string"
          ? merged.captionTemplate
          : "bold-yellow",
      captionSettings: settingsObject(merged.captionSettings),
      captionLang:
        typeof merged.captionLang === "string" ? merged.captionLang : "auto",
      cues,
      hook: typeof merged.hook === "string" && merged.hook ? merged.hook : null,
      hookStyle:
        typeof merged.hookStyle === "string" ? merged.hookStyle : "banner",
      hookTemplate:
        typeof merged.hookTemplate === "string" ? merged.hookTemplate : null,
      hookSettings: settingsObject(merged.hookSettings),
      watermark:
        typeof merged.watermark === "string" && merged.watermark
          ? merged.watermark
          : null,
      progressBar: merged.progressBar === true,
      normalizeAudio: merged.normalizeAudio !== false,
      punchZoom: merged.punchZoom === true,
      audioMode,
      audioSettings: settingsObject(merged.audioSettings),
      clipId: clip.id,
      jobId: clip.jobId,
      quality,
      sourceUrl: clip.sourceUrl,
      videoId,
      deviceId: getDeviceId(),
      uploadBase: uploadBase(),
    };
    reportDebug({
      event: "phone-render-start",
      clipId: clip.id,
      jobId: clip.jobId,
      fileName,
      audioMode,
      cues: cues.length,
      dubLines: dubLines.length,
      width: outWidth,
      height: outHeight,
    });
    // 5. Render on the phone (progress -> UI event, 3min budget).
    const rendered = await renderOnPhoneBridge(
      bridge,
      spec,
      clip,
      startedAt,
      deadline,
    );
    const finalName = rendered.fileName ?? fileName;
    let sizeBytes = rendered.sizeBytes ?? 0;
    let renderedDuration = rendered.durationSec ?? durationSec;
    if (!sizeBytes) {
      // Native did not report a size: read it back from the gallery
      // listing so markPhoneRendered gets real numbers.
      const phoneClips = await listPhoneClips({ force: true }).catch(
        () => [] as PhoneClip[],
      );
      const found = phoneClips.find(
        (p) =>
          p.name.toLowerCase().replace(/\s*\(\d+\)(?=\.mp4$)/, "") ===
          finalName.toLowerCase(),
      );
      if (found) {
        sizeBytes = found.size;
        if (found.durationMs > 0) renderedDuration = found.durationMs / 1000;
      }
    }
    // 6. Tell the server, persist metadata, refresh My clips.
    const mark = await withGlueTimeout(
      callRaw(PHONE_RENDER_ACTIONS.mark, {
        clipId: clip.id,
        fileName: finalName,
        sizeBytes,
        durationSec: Math.round(renderedDuration * 10) / 10,
      }),
      30_000,
    );
    if (mark === null) throw new Error("markPhoneRendered timed out");
    const markRow = mark as { ok?: unknown; error?: unknown; note?: unknown };
    if (markRow?.ok === false)
      throw new Error(
        String(markRow.error ?? markRow.note ?? "markPhoneRendered refused"),
      );
    phoneRenderedClipIds.add(clip.id);
    const meta: PhoneClipMetadata = {
      name: finalName,
      title: (spec.title as string | null) ?? null,
      range: { startSec, endSec },
      layout: spec.layout as string,
      captionStyle: spec.captionTemplate as string,
      audio: audioMode,
      createdAt: new Date().toISOString(),
      clipId: clip.id,
      jobId: clip.jobId,
      phoneRendered: true,
    };
    try {
      mirrorClipMetadata(meta);
      bridge.saveClipMetadata?.(JSON.stringify(meta));
    } catch { /* metadata is best-effort */ }
    invalidatePhoneClipsCache();
    void listPhoneClips({ force: true }).catch(() => undefined);
    reportDebug({
      event: "phone-render-done",
      clipId: clip.id,
      jobId: clip.jobId,
      fileName: finalName,
      sizeBytes,
      durationSec: renderedDuration,
      elapsedMs: Date.now() - startedAt,
    });
    emitPhoneRenderProgress({
      clipId: clip.id,
      jobId: clip.jobId,
      pct: 100,
      stage: "Making clip on your phone",
      elapsed: Math.round((Date.now() - startedAt) / 1000),
      done: true,
    });
    return "ready";
  } catch (e) {
    if (e instanceof PhoneRenderDeferred) {
      emitPhoneRenderProgress({
        clipId: clip.id,
        jobId: clip.jobId,
        pct: 0,
        stage: "",
        elapsed: Math.round((Date.now() - startedAt) / 1000),
        failed: true,
      });
      return "deferred";
    }
    const reason = (e instanceof Error ? e.message : String(e)).slice(0, 300);
    reportDebug({
      event: "phone-render-failed",
      clipId: clip.id,
      jobId: clip.jobId,
      reason,
      elapsedMs: Date.now() - startedAt,
    });
    // Server fallback proceeds regardless; this only clears any
    // phone-rendering state prepare may have set. Awaited briefly
    // so the fallback step does not race the clear.
    await withGlueTimeout(
      callRaw(PHONE_RENDER_ACTIONS.failed, { clipId: clip.id, reason }),
      5_000,
    ).catch(() => undefined);
    emitPhoneRenderProgress({
      clipId: clip.id,
      jobId: clip.jobId,
      pct: 0,
      stage: "",
      elapsed: Math.round((Date.now() - startedAt) / 1000),
      failed: true,
    });
    return "failed";
  }
}

function maybePhoneRenderJob(
  callRaw: CallRaw,
  jobId: number,
  rows?: ClipRowLike[],
  opts?: { fromProcessStep?: boolean; focusClipId?: number },
): Promise<PhoneRenderOutcome> {
  const idle: PhoneRenderOutcome = {
    attempted: false,
    allReady: false,
    deferred: false,
  };
  if (!phoneRenderBridge() || typeof jobId !== "number")
    return Promise.resolve(idle);
  const state = registerPhoneJob(jobId, {}, opts?.focusClipId);
  if (state.inFlight) return state.inFlight;
  // A rerender focus that already had its attempt must not block
  // phone render for the job's other pending clips forever.
  if (
    state.focusClipId !== undefined &&
    opts?.focusClipId === undefined &&
    state.attempted.has(state.focusClipId)
  )
    state.focusClipId = undefined;
  const run = (async (): Promise<PhoneRenderOutcome> => {
    let clips = rows;
    if (!clips) {
      const data = (await callRaw("listClips", { jobId }).catch(
        () => null,
      )) as { clips?: ClipRowLike[] } | null;
      clips = data?.clips ?? [];
      if (clips.length > 0)
        jobClipsCache.set(jobId, { at: Date.now(), clips });
    }
    const candidates = clips
      .filter(
        (c) =>
          c.jobId === jobId &&
          c.platform === "youtube" &&
          (c.status === "queued" || c.status === "processing") &&
          c.startSec !== null &&
          c.endSec !== null &&
          c.endSec > c.startSec &&
          youtubeId(c.sourceUrl) &&
          !state.attempted.has(c.id) &&
          (state.focusClipId === undefined || c.id === state.focusClipId) &&
          (opts?.fromProcessStep === true ||
            Date.now() >= (phoneDeferUntil.get(c.id) ?? 0)),
      )
      .sort(
        (a, b) =>
          (a.slotIndex ?? a.id) - (b.slotIndex ?? b.id) || a.id - b.id,
      );
    if (candidates.length === 0)
      return {
        attempted: false,
        deferred: false,
        allReady:
          clips.length > 0 && clips.every((c) => c.status === "ready"),
      };
    let attempted = false;
    for (const clip of candidates) {
      const outcome = await attemptPhoneRenderClip(callRaw, state, clip);
      if (outcome === "deferred") {
        // Analyze first; watcher/scan retries after a pause, the
        // next processStep retries immediately.
        phoneDeferUntil.set(clip.id, Date.now() + 12_000);
        return { attempted, allReady: false, deferred: true };
      }
      state.attempted.add(clip.id);
      attempted = true;
      // Terminal outcome: stale rerender overrides must not leak
      // into a later retry's spec.
      rerenderOverridesByClip.delete(clip.id);
    }
    const data = (await callRaw("listClips", { jobId }).catch(
      () => null,
    )) as { clips?: ClipRowLike[] } | null;
    const fresh = data?.clips ?? [];
    if (fresh.length > 0)
      jobClipsCache.set(jobId, { at: Date.now(), clips: fresh });
    return {
      attempted,
      deferred: false,
      allReady:
        fresh.length > 0 && fresh.every((c) => c.status === "ready"),
    };
  })();
  state.inFlight = run;
  void run
    .catch(() => undefined)
    .finally(() => {
      if (state.inFlight === run) state.inFlight = null;
    });
  return run;
}

// processStep gate: phone attempt first, server step deferred while
// it runs. Returns null when phone render does not apply (old APK /
// browser), so the caller keeps the exact old path.
function phoneRenderBeforeStep(
  callRaw: CallRaw,
  jobId: unknown,
  clipId: unknown,
): Promise<PhoneRenderOutcome> | null {
  if (!phoneRenderBridge() || typeof jobId !== "number") return null;
  return maybePhoneRenderJob(callRaw, jobId, undefined, {
    fromProcessStep: true,
    focusClipId: typeof clipId === "number" ? clipId : undefined,
  }).catch(() => ({ attempted: false, allReady: false, deferred: false }));
}

// Report bridge presence once on load so a phone test is visible
// server-side even if extraction is never reached.
try {
  setTimeout(() => reportDebug({ event: "bridge-check", bridge: !!nativeBridge(), synthesize: !!nativeBridge()?.synthesize, phoneRender: !!phoneRenderBridge(), ua: navigator.userAgent.slice(0, 120) }), 1500);
} catch { /* diagnostics only */ }

// Wake the free-tier server early (it sleeps when idle; cold wake
// ~50s). The APK also pings /health on app open. This only starts
// the wake sooner -- free-tier sleep itself remains.
let pingInFlight: Promise<boolean> | null = null;
function pingHealth(timeoutMs = 90_000): Promise<boolean> {
  if (pingInFlight) return pingInFlight;
  try {
    pingInFlight = fetch(apiUrl("health"), {
      signal: AbortSignal.timeout(timeoutMs),
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        pingInFlight = null;
      });
    return pingInFlight;
  } catch {
    pingInFlight = null;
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
          reportDebugThrottled(`prefetch-typing:${youtubeId(url)}:${start}`, { event: "prefetch-typing", videoId: youtubeId(url), start, end: start + 15, height: 360 });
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
  // For phone-library metadata (all optional: older callers omit).
  startSec?: number | null;
  endSec?: number | null;
  layout?: string | null;
  captionTemplate?: string | null;
  audioMode?: string | null;
  sourceTitle?: string | null;
  createdAt?: string | null;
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
// them to the API origin (the host the WebView really reached).
function normalizeClipUrl(url: string): string {
  try {
    // Bundled APK: pin to API_BASE, never the clipkaro.local page
    // origin (the native save host check would reject it).
    const base = uploadBase();
    const parsed = new URL(url, `${base}/`);
    if (parsed.pathname.startsWith("/blobs/"))
      return `${base}${parsed.pathname}${parsed.search}`;
    return parsed.toString();
  } catch {
    return url;
  }
}

// ---------- phone-library metadata (saved with the auto-save) ----------
// When a Ready clip is auto-saved to the gallery, also persist what
// the file is (title/range/layout/caption style/audio) natively via
// saveClipMetadata and mirror it in localStorage, so a phone-only
// card in My clips still shows a real title after the server copy
// is gone. Keyed by the saved file name (the merge/dedupe key).

export interface PhoneClipMetadata {
  name: string;
  title: string | null;
  range: { startSec: number | null; endSec: number | null } | string | null;
  layout: string | null;
  captionStyle: string | null;
  audio: string | null;
  createdAt: string;
  [key: string]: unknown;
}

const CLIP_METADATA_KEY = "clipkaro-clip-metadata-v1";
const metadataSavedKeys = new Set<string>();

function loadMetadataMirror(): Record<string, PhoneClipMetadata> {
  try {
    const raw = localStorage.getItem(CLIP_METADATA_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, PhoneClipMetadata>)
      : {};
  } catch {
    return {};
  }
}

function mirrorClipMetadata(meta: PhoneClipMetadata): void {
  try {
    const all = loadMetadataMirror();
    all[meta.name] = meta;
    // Keep the mirror bounded (newest 300 by createdAt).
    const names = Object.keys(all);
    if (names.length > 300) {
      names
        .sort((a, b) =>
          String(all[a]?.createdAt ?? "").localeCompare(
            String(all[b]?.createdAt ?? ""),
          ),
        )
        .slice(0, names.length - 300)
        .forEach((n) => delete all[n]);
    }
    localStorage.setItem(CLIP_METADATA_KEY, JSON.stringify(all));
  } catch { /* mirror is best-effort */ }
}

/** The gallery file name a server clip auto-saves under (merge key). */
export function clipPhoneFileName(clip: {
  id: number;
  videoUrl: string | null;
  title?: string | null;
  hook?: string | null;
}): string {
  const ready: ReadyClipLike = { ...clip, status: "ready" };
  return clipAutoSaveFileName(ready, clipVersionKey(ready));
}

function saveReadyClipMetadata(clip: ReadyClipLike, fileName: string): void {
  try {
    const key = clipVersionKey(clip);
    if (metadataSavedKeys.has(key)) return;
    metadataSavedKeys.add(key);
    // Already mirrored in an earlier session: native got it then too.
    if (loadMetadataMirror()[fileName]) return;
    const meta: PhoneClipMetadata = {
      name: fileName,
      title: clip.title ?? clip.hook ?? clip.sourceTitle ?? null,
      range:
        clip.startSec != null || clip.endSec != null
          ? { startSec: clip.startSec ?? null, endSec: clip.endSec ?? null }
          : null,
      layout: clip.layout ?? null,
      captionStyle: clip.captionTemplate ?? null,
      audio: clip.audioMode ?? null,
      createdAt: clip.createdAt ?? new Date().toISOString(),
    };
    mirrorClipMetadata(meta);
    nativeBridge()?.saveClipMetadata?.(JSON.stringify(meta));
  } catch { /* metadata must never break auto-save */ }
}

interface PendingSave {
  clipId: number;
  url: string;
  fileName: string;
  attempts: number;
  nextRetryAt: number;
}

const autoSaveKnownSaved = new Set<string>();
const autoSaveStatusCheckedAt = new Map<string, number>();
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
    invalidatePhoneClipsCache();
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
      // Rendered on this phone: the gallery file already exists;
      // never download a second copy under the auto-save name.
      if (isPhoneRenderedClip(clip.id)) {
        clip.savedOnPhone = true;
        autoSaveKnownSaved.add(key);
        autoSavePending.delete(key);
        continue;
      }
      try {
        // 1s polls: ask the native bridge about an unsaved clip at
        // most every 10s (saved clips short-circuit on the set).
        const statusDue =
          Date.now() - (autoSaveStatusCheckedAt.get(key) ?? 0) >= 10_000;
        if (statusDue) autoSaveStatusCheckedAt.set(key, Date.now());
        clip.savedOnPhone =
          autoSaveKnownSaved.has(key) ||
          (statusDue && nativeSaveStatus(bridge, key) === "saved");
        if (clip.savedOnPhone) {
          autoSaveKnownSaved.add(key);
          autoSavePending.delete(key);
        }
      } catch { /* annotation is best-effort */ }
    }
    // Persist metadata for every Ready clip (once per version),
    // including ones saved in earlier sessions before metadata
    // existed, so phone-only cards keep their title/range/layout.
    for (const clip of ready) {
      if (isPhoneRenderedClip(clip.id)) continue;
      saveReadyClipMetadata(clip, clipAutoSaveFileName(clip, clipVersionKey(clip)));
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
        const parsed = new URL(anchor.href, `${uploadBase()}/`);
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
  startSec?: number | null;
  endSec?: number | null;
  layout?: string | null;
  captionTemplate?: string | null;
  audioMode?: string | null;
  sourceTitle?: string | null;
  createdAt?: string | null;
}): string {
  // Already rendered into the gallery on this phone.
  if (isPhoneRenderedClip(clip.id)) return "saved";
  const bridge = nativeBridge();
  if (!bridge?.saveClipToPhone || !clip.videoUrl) return "unavailable";
  const ready: ReadyClipLike = { ...clip, status: "ready" };
  const key = clipVersionKey(ready);
  saveReadyClipMetadata(ready, clipAutoSaveFileName(ready, key));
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
  if (isPhoneRenderedClip(clip.id)) return true;
  const bridge = nativeBridge();
  if (!bridge || !clip.videoUrl) return false;
  const key = clipVersionKey({ ...clip, status: "ready" });
  return (
    autoSaveKnownSaved.has(key) || nativeSaveStatus(bridge, key) === "saved"
  );
}

/**
 * Cancel pending auto-save for a clip being deleted, so a queued
 * copy cannot resurrect it in the gallery after deletion.
 */
export function forgetClipPhoneSave(clip: {
  id: number;
  videoUrl: string | null;
}): void {
  try {
    const key = clipVersionKey({ ...clip, status: "ready" });
    autoSavePending.delete(key);
    autoSaveKnownSaved.delete(key);
    scheduleAutoSaveTimer();
  } catch { /* best-effort */ }
}

// ---------- phone library (gallery clips merged into My clips) ----------
// listSavedClips returns the MP4s already in Movies/clipkaro. Those
// copies are the durable library (server disk is ephemeral), so the
// UI shows them instantly from cache/snapshot while listClips is
// still waking the server, and keeps phone-only clips visible after
// a server wipe. Never rejects: no bridge / old APK / timeout all
// resolve to the last known list (possibly empty).

export interface PhoneClip {
  name: string;
  size: number;
  durationMs: number;
  /** Epoch milliseconds (normalized; bridge may send seconds). */
  dateAdded: number;
  contentUri: string;
  thumbnailDataUrl: string | null;
  metadata: PhoneClipMetadata | null;
}

const PHONE_CLIPS_SNAPSHOT_KEY = "clipkaro-phone-clips-v1";
const PHONE_CLIPS_CACHE_MS = 30_000;
let phoneClipsCache: PhoneClip[] | null = null;
let phoneClipsCacheAt = 0;
let phoneClipsInFlight: Promise<PhoneClip[]> | null = null;

function invalidatePhoneClipsCache(): void {
  phoneClipsCacheAt = 0;
}

/** Install the singular dispatcher alias once (see Window type). */
function ensureNativeCallback(): void {
  try {
    window.__clipkaroNativeCb = window.__clipkaroNativeCb ?? {};
    if (!window.__clipkaroNativeCallback) {
      window.__clipkaroNativeCallback = (callbackId, ok, payload) => {
        window.__clipkaroNativeCb?.[callbackId]?.(
          ok,
          typeof payload === "string" ? payload : JSON.stringify(payload ?? ""),
        );
      };
    }
  } catch { /* glue only */ }
}

function parsePhoneClipMetadata(raw: unknown): PhoneClipMetadata | null {
  try {
    const obj =
      typeof raw === "string" && raw.trim()
        ? (JSON.parse(raw) as unknown)
        : raw;
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    const m = obj as Record<string, unknown>;
    return {
      ...m,
      name: typeof m.name === "string" ? m.name : "",
      title: typeof m.title === "string" ? m.title : null,
      range:
        m.range && typeof m.range === "object"
          ? {
              startSec:
                typeof (m.range as Record<string, unknown>).startSec === "number"
                  ? ((m.range as Record<string, unknown>).startSec as number)
                  : null,
              endSec:
                typeof (m.range as Record<string, unknown>).endSec === "number"
                  ? ((m.range as Record<string, unknown>).endSec as number)
                  : null,
            }
          : typeof m.range === "string"
            ? m.range
            : null,
      layout: typeof m.layout === "string" ? m.layout : null,
      captionStyle:
        typeof m.captionStyle === "string"
          ? m.captionStyle
          : typeof m.captionTemplate === "string"
            ? m.captionTemplate
            : null,
      audio:
        typeof m.audio === "string"
          ? m.audio
          : typeof m.audioMode === "string"
            ? m.audioMode
            : null,
      createdAt: typeof m.createdAt === "string" ? m.createdAt : "",
    };
  } catch {
    return null;
  }
}

function normalizePhoneClips(raw: unknown): PhoneClip[] {
  let list: unknown = raw;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list) as unknown;
    } catch {
      return [];
    }
  }
  if (list && typeof list === "object" && !Array.isArray(list)) {
    const obj = list as Record<string, unknown>;
    list = obj.clips ?? obj.entries ?? obj.items ?? [];
  }
  if (!Array.isArray(list)) return [];
  const mirror = loadMetadataMirror();
  const seen = new Set<string>();
  const out: PhoneClip[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name : "";
    const contentUri =
      typeof e.contentUri === "string"
        ? e.contentUri
        : typeof e.uri === "string"
          ? e.uri
          : "";
    if (!name && !contentUri) continue;
    const dedupeKey = (contentUri || name).toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const rawDate =
      typeof e.dateAdded === "number"
        ? e.dateAdded
        : typeof e.dateAdded === "string"
          ? Date.parse(e.dateAdded) || 0
          : 0;
    const metadata =
      parsePhoneClipMetadata(e.metadata) ?? mirror[name] ?? null;
    out.push({
      name: name || metadata?.name || "clip.mp4",
      size:
        typeof e.size === "number"
          ? e.size
          : typeof e.sizeBytes === "number"
            ? e.sizeBytes
            : 0,
      durationMs:
        typeof e.durationMs === "number"
          ? e.durationMs
          : typeof e.duration === "number"
            ? e.duration
            : 0,
      // MediaStore DATE_ADDED is seconds; normalize to ms.
      dateAdded: rawDate > 0 && rawDate < 1e11 ? rawDate * 1000 : rawDate,
      contentUri,
      thumbnailDataUrl:
        typeof e.thumbnailDataUrl === "string" && e.thumbnailDataUrl
          ? e.thumbnailDataUrl
          : typeof e.thumbnail === "string" && e.thumbnail
            ? e.thumbnail
            : null,
      metadata,
    });
  }
  return out.sort((a, b) => b.dateAdded - a.dateAdded);
}

function savePhoneClipsSnapshot(clips: PhoneClip[]): void {
  try {
    localStorage.setItem(PHONE_CLIPS_SNAPSHOT_KEY, JSON.stringify(clips));
  } catch {
    try {
      // Thumbnails can blow the quota: snapshot without them.
      localStorage.setItem(
        PHONE_CLIPS_SNAPSHOT_KEY,
        JSON.stringify(clips.map((c) => ({ ...c, thumbnailDataUrl: null }))),
      );
    } catch { /* snapshot is best-effort */ }
  }
}

/** Synchronous last-known phone clips (memory, else snapshot). */
export function getCachedPhoneClips(): PhoneClip[] {
  if (phoneClipsCache) return phoneClipsCache;
  try {
    const raw = localStorage.getItem(PHONE_CLIPS_SNAPSHOT_KEY);
    if (raw) {
      phoneClipsCache = normalizePhoneClips(JSON.parse(raw) as unknown);
      return phoneClipsCache;
    }
  } catch { /* fall through */ }
  return [];
}

export function listPhoneClips(opts?: {
  force?: boolean;
}): Promise<PhoneClip[]> {
  const bridge = nativeBridge();
  if (!bridge?.listSavedClips) return Promise.resolve(getCachedPhoneClips());
  if (
    !opts?.force &&
    phoneClipsCache &&
    Date.now() - phoneClipsCacheAt < PHONE_CLIPS_CACHE_MS
  )
    return Promise.resolve(phoneClipsCache);
  if (phoneClipsInFlight) return phoneClipsInFlight;
  phoneClipsInFlight = new Promise<PhoneClip[]>((resolve) => {
    const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    let settled = false;
    const finish = (clips: PhoneClip[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete window.__clipkaroNativeCb?.[callbackId];
      phoneClipsInFlight = null;
      resolve(clips);
    };
    const timer = setTimeout(
      () => finish(getCachedPhoneClips()),
      15_000,
    );
    ensureNativeCallback();
    window.__clipkaroNativeCb![callbackId] = (ok, payload, ...rest) => {
      // Tolerate (ok, json), (json), (true, "", json) bridge shapes.
      const data =
        rest.length > 0 && rest[0] != null && rest[0] !== ""
          ? rest[0]
          : typeof (ok as unknown) === "string"
            ? (ok as unknown)
            : payload;
      if (ok === false && typeof payload === "string" && payload && !payload.trim().startsWith("[") && !payload.trim().startsWith("{")) {
        finish(getCachedPhoneClips());
        return;
      }
      const clips = normalizePhoneClips(data);
      phoneClipsCache = clips;
      phoneClipsCacheAt = Date.now();
      savePhoneClipsSnapshot(clips);
      finish(clips);
    };
    try {
      bridge.listSavedClips!(callbackId);
    } catch {
      finish(getCachedPhoneClips());
    }
  });
  return phoneClipsInFlight;
}

export function playPhoneClip(contentUri: string): boolean {
  try {
    const bridge = nativeBridge();
    if (!bridge?.playSavedClip || !contentUri) return false;
    bridge.playSavedClip(contentUri);
    return true;
  } catch {
    return false;
  }
}

export function sharePhoneClip(contentUri: string): boolean {
  try {
    const bridge = nativeBridge();
    if (!bridge?.shareSavedClip || !contentUri) return false;
    bridge.shareSavedClip(contentUri);
    return true;
  } catch {
    return false;
  }
}

export function deletePhoneClip(contentUri: string): Promise<boolean> {
  const bridge = nativeBridge();
  if (!bridge?.deleteSavedClip || !contentUri) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      delete window.__clipkaroNativeCb?.[callbackId];
      if (ok) {
        const removed = (phoneClipsCache ?? []).find(
          (c) => c.contentUri === contentUri,
        );
        if (removed) {
          try {
            const all = loadMetadataMirror();
            delete all[removed.name];
            localStorage.setItem(CLIP_METADATA_KEY, JSON.stringify(all));
          } catch { /* best-effort */ }
        }
        phoneClipsCache = (phoneClipsCache ?? []).filter(
          (c) => c.contentUri !== contentUri,
        );
        phoneClipsCacheAt = Date.now();
        savePhoneClipsSnapshot(phoneClipsCache);
      }
      resolve(ok);
    };
    // MediaStore delete may show a system consent dialog: wait long.
    const timer = setTimeout(() => finish(false), 120_000);
    ensureNativeCallback();
    window.__clipkaroNativeCb![callbackId] = (ok) => finish(ok === true);
    try {
      bridge.deleteSavedClip!(contentUri, callbackId);
    } catch {
      finish(false);
    }
  });
}

/** Ping /health to wake the sleeping free-tier server (UI banner). */
export function pingServerHealth(): Promise<boolean> {
  return pingHealth();
}

// ---------- saved templates mirror (survive exit + server wipe) ----------
//
// Saved layouts/caption styles live in TWO places: the server
// (per-device rows) and a localStorage mirror on this phone
// ("clipkaro-templates", same key the UI has always used). The
// hosted server's disk is ephemeral, so the mirror is the durable
// copy and the server is the sync copy:
//   * save is local-first: the template is on the phone before the
//     server call, so saving while the server sleeps/wakes still
//     works (negative temp id until the server confirms);
//   * listTemplates merges server + mirror, and any mirror entry
//     the server no longer has (wipe/restart, or saved offline) is
//     re-uploaded and adopts its new server id;
//   * rename/delete apply to the mirror first and heal on the
//     server at the next list (pending rename via serverName,
//     pending delete via a tombstone list), so local-only entries
//     can always be renamed/deleted and deleted ones never
//     resurrect from a stale server copy;
//   * if the server is unreachable, listTemplates serves the
//     mirror so saved layouts still list and Apply still works.
// Identity for dedupe is kind+name+settings: saving the identical
// template twice keeps one copy instead of stacking duplicates.

type LocalTemplate = {
  id: number;
  name: string;
  kind: "layout" | "caption";
  layout: string | null;
  settings: string;
  createdAt: string;
  // Last name the server is known to hold; differs from `name`
  // while a rename still has to heal on the server.
  serverName?: string;
};
type TemplateTombstone = {
  id: number;
  kind: string;
  name: string;
  settings: string;
  at: number;
};
const TEMPLATES_KEY = "clipkaro-templates";
const TEMPLATES_DELETED_KEY = "clipkaro-templates-deleted";
const TEMPLATES_CAP = 60;

function templateIdentity(t: { kind: string; name: string; settings: string }): string {
  return `${t.kind}\n${t.name}\n${t.settings}`;
}
function normalizeTemplate(raw: unknown): LocalTemplate | null {
  const t = raw as Partial<LocalTemplate> | null;
  if (!t || typeof t !== "object") return null;
  if (typeof t.id !== "number" || typeof t.name !== "string" || !t.name) return null;
  if (t.kind !== "layout" && t.kind !== "caption") return null;
  if (typeof t.settings !== "string") return null;
  return {
    id: t.id,
    name: t.name.slice(0, 60),
    kind: t.kind,
    layout: typeof t.layout === "string" ? t.layout : null,
    settings: t.settings,
    createdAt: typeof t.createdAt === "string" ? t.createdAt : new Date().toISOString(),
    ...(typeof t.serverName === "string" ? { serverName: t.serverName } : {}),
  };
}
function readLocalTemplates(): LocalTemplate[] {
  try {
    const raw = JSON.parse(localStorage.getItem(TEMPLATES_KEY) ?? "[]") as unknown[];
    if (!Array.isArray(raw)) return [];
    const out: LocalTemplate[] = [];
    const seen = new Set<string>();
    for (const item of raw) {
      const t = normalizeTemplate(item);
      if (!t || seen.has(templateIdentity(t))) continue;
      seen.add(templateIdentity(t));
      out.push(t);
    }
    return out;
  } catch {
    return [];
  }
}
function writeLocalTemplates(list: LocalTemplate[]): boolean {
  try {
    // Unsynced (local-only) entries are the only copy that exists,
    // so they win the cap over entries the server also holds.
    const ordered = [
      ...list.filter((t) => t.id <= 0),
      ...list.filter((t) => t.id > 0),
    ];
    const seen = new Set<string>();
    const deduped = ordered.filter((t) => {
      const key = templateIdentity(t);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(deduped.slice(0, TEMPLATES_CAP)));
    return true;
  } catch {
    return false;
  }
}
function readTemplateTombstones(): TemplateTombstone[] {
  try {
    const raw = JSON.parse(localStorage.getItem(TEMPLATES_DELETED_KEY) ?? "[]") as unknown[];
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (t): t is TemplateTombstone =>
        !!t && typeof t === "object" &&
        typeof (t as TemplateTombstone).id === "number" &&
        typeof (t as TemplateTombstone).settings === "string",
    );
  } catch {
    return [];
  }
}
function writeTemplateTombstones(list: TemplateTombstone[]): void {
  try {
    localStorage.setItem(
      TEMPLATES_DELETED_KEY,
      JSON.stringify(list.slice(-TEMPLATES_CAP)),
    );
  } catch { /* mirror delete already applied */ }
}

// Entries the server refused this session (e.g. settings over the
// server's 4000-char cap): keep them local, don't retry every list.
const templateUploadFailed = new Set<string>();
let templateSyncChain: Promise<unknown> = Promise.resolve();

function syncTemplatesWithServer(
  callRaw: (name: string, args: Record<string, unknown>) => Promise<unknown>,
  serverRows: unknown,
): Promise<LocalTemplate[]> {
  const run = async (): Promise<LocalTemplate[]> => {
    const server = (Array.isArray(serverRows) ? serverRows : [])
      .map(normalizeTemplate)
      .filter((t): t is LocalTemplate => !!t);
    const local = readLocalTemplates();
    let tombstones = readTemplateTombstones();
    const consumed = new Set<number>();
    const merged: LocalTemplate[] = [];
    for (const row of server) {
      const tomb = tombstones.find(
        (t) =>
          (t.id > 0 && t.id === row.id) ||
          templateIdentity(t) === templateIdentity(row),
      );
      if (tomb) {
        // Deleted on this phone while the server was away: finish
        // the delete now and never show the stale server copy.
        let deleted = false;
        try {
          const res = (await callRaw("deleteTemplate", { id: row.id })) as { ok?: unknown };
          deleted = res?.ok === true;
        } catch { /* keep tombstone, retry next sync */ }
        if (deleted) tombstones = tombstones.filter((t) => t !== tomb);
        local.forEach((t, i) => {
          if (templateIdentity(t) === templateIdentity(row)) consumed.add(i);
        });
        continue;
      }
      let matchIdx = local.findIndex(
        (t, i) => !consumed.has(i) && t.id > 0 && t.id === row.id,
      );
      if (matchIdx < 0)
        matchIdx = local.findIndex(
          (t, i) => !consumed.has(i) && templateIdentity(t) === templateIdentity(row),
        );
      if (matchIdx < 0)
        matchIdx = local.findIndex(
          (t, i) =>
            !consumed.has(i) &&
            t.kind === row.kind &&
            t.settings === row.settings &&
            t.serverName === row.name,
        );
      if (matchIdx >= 0 && local[matchIdx]) {
        consumed.add(matchIdx);
        const mine = local[matchIdx] as LocalTemplate;
        const entry: LocalTemplate = { ...row, name: mine.name, serverName: row.name };
        if (mine.name !== row.name) {
          // Rename made while the server was down/wiped copy: heal.
          try {
            const res = (await callRaw("renameTemplate", {
              id: row.id,
              name: mine.name,
            })) as { ok?: unknown };
            if (res?.ok === true) entry.serverName = mine.name;
          } catch { /* local name still wins in the list */ }
        }
        merged.push(entry);
      } else {
        merged.push({ ...row, serverName: row.name });
      }
    }
    // Mirror entries the server does not have: server wipe, or
    // saved while it slept. Re-upload so the server copy is back;
    // on failure they stay local-only and still list/apply.
    for (let i = 0; i < local.length; i++) {
      if (consumed.has(i)) continue;
      const entry: LocalTemplate = { ...(local[i] as LocalTemplate) };
      if (
        tombstones.some((t) => templateIdentity(t) === templateIdentity(entry))
      )
        continue;
      const key = templateIdentity(entry);
      if (!templateUploadFailed.has(key)) {
        try {
          const res = (await callRaw("saveTemplate", {
            name: entry.name,
            kind: entry.kind,
            ...(entry.layout ? { layout: entry.layout } : {}),
            settings: entry.settings,
          })) as { ok?: unknown; id?: unknown };
          if (res?.ok === true && typeof res.id === "number") {
            entry.id = res.id;
            entry.serverName = entry.name;
          } else {
            templateUploadFailed.add(key);
          }
        } catch {
          templateUploadFailed.add(key);
        }
      }
      merged.push(entry);
    }
    // Tombstones the server list no longer contains are confirmed
    // gone; only keep ones still waiting on a server delete.
    tombstones = tombstones.filter((t) =>
      server.some(
        (row) =>
          (t.id > 0 && t.id === row.id) ||
          templateIdentity(t) === templateIdentity(row),
      ),
    );
    writeTemplateTombstones(tombstones);
    writeLocalTemplates(merged);
    return merged;
  };
  const result = templateSyncChain.then(run, run);
  templateSyncChain = result.catch(() => undefined);
  return result;
}

function templateLocalFirstSave(args: Record<string, unknown>): {
  entry: LocalTemplate;
  localSaved: boolean;
  existingSynced: boolean;
} | null {
  const kind = args.kind === "caption" ? "caption" : "layout";
  const name =
    String(args.name ?? "").trim().slice(0, 60) ||
    (kind === "layout" ? "My layout" : "My captions");
  args.name = name;
  const settings = String(args.settings ?? "");
  const local = readLocalTemplates();
  const existing = local.find(
    (t) => templateIdentity(t) === templateIdentity({ kind, name, settings }),
  );
  if (existing)
    return { entry: existing, localSaved: true, existingSynced: existing.id > 0 };
  const entry: LocalTemplate = {
    id: -(Date.now() * 1000 + Math.floor(Math.random() * 1000)),
    name,
    kind,
    layout: typeof args.layout === "string" ? args.layout : null,
    settings,
    createdAt: new Date().toISOString(),
  };
  // Re-saving a template the user deleted earlier cancels its
  // tombstone, or the next sync would delete the fresh copy.
  writeTemplateTombstones(
    readTemplateTombstones().filter(
      (t) => templateIdentity(t) !== templateIdentity(entry),
    ),
  );
  const localSaved = writeLocalTemplates([entry, ...local]);
  return { entry, localSaved, existingSynced: false };
}

function templateLocalRename(id: number, name: string): boolean {
  const local = readLocalTemplates();
  const entry = local.find((t) => t.id === id);
  if (!entry) return false;
  entry.name = name;
  writeLocalTemplates(local);
  return true;
}

function templateLocalDelete(id: number): boolean {
  const local = readLocalTemplates();
  const entry = local.find((t) => t.id === id);
  if (entry) writeLocalTemplates(local.filter((t) => t.id !== id));
  const tombstones = readTemplateTombstones();
  tombstones.push({
    id,
    kind: entry?.kind ?? "",
    name: entry?.name ?? "",
    settings: entry?.settings ?? "",
    at: Date.now(),
  });
  writeTemplateTombstones(tombstones);
  return !!entry;
}

function markTemplateSynced(tempId: number, serverId: number, name: string): void {
  const local = readLocalTemplates();
  const entry = local.find((t) => t.id === tempId);
  if (!entry) return;
  entry.id = serverId;
  entry.serverName = name;
  writeLocalTemplates(local);
}

// Heal the server copy in the background when the app opens (or
// comes back online), even if the user never opens Saved layouts:
// a wiped server gets the mirror re-uploaded on its own. Only
// runs when this phone actually has templates/tombstones.
function backgroundTemplateSync(): void {
  try {
    if (readLocalTemplates().length === 0 && readTemplateTombstones().length === 0)
      return;
    const raw = rawApi as unknown as Record<string, AnyAction>;
    const callRaw = (name: string, a: Record<string, unknown>) =>
      (raw[name] as AnyAction)({ deviceId: getDeviceId(), ...a });
    void callRaw("listTemplates", {})
      .then((res) =>
        syncTemplatesWithServer(
          callRaw,
          (res as { templates?: unknown })?.templates,
        ),
      )
      .catch(() => undefined);
  } catch { /* next listTemplates heals instead */ }
}
try {
  setTimeout(backgroundTemplateSync, 3000);
  if (typeof window !== "undefined")
    window.addEventListener("online", backgroundTemplateSync);
} catch { /* best effort */ }

// Last-good library snapshot: a server restart / wake must never
// turn My clips into an error screen or an empty Welcome page.
// listClips/listJobs results are snapshotted per device; on network
// failure after retries the snapshot is served (the next successful
// poll replaces it). Only stored when non-empty, so a genuinely
// fresh library still starts empty.
function snapshotKey(action: string): string {
  return `clipkaro-snapshot-${action}-${getDeviceId()}`;
}
const snapshotSig = new Map<string, string>();
function saveSnapshot(action: string, result: unknown): void {
  try {
    const rows = (result as Record<string, unknown> | null)?.[
      action === "listClips" ? "clips" : "jobs"
    ];
    if (!Array.isArray(rows) || rows.length === 0) return;
    // 1s polls must not rewrite the whole library JSON to
    // localStorage every tick: write only when content changed.
    const body = JSON.stringify(result);
    const sig = `${body.length}:${fnvHash(body)}`;
    if (snapshotSig.get(action) === sig) return;
    snapshotSig.set(action, sig);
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
    return rewriteServerUrls(parsed.result);
  } catch {
    return null;
  }
}

// Cap foreground glue blocking: extraction/TTS keeps running in
// the background (deduped), a hung bridge must not freeze the UI.
function withGlueTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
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
      // Saved templates: mirror first, server second (see the
      // templates mirror above). Local-only entries (negative id)
      // never hit the server rename/delete actions, which require
      // a positive server id; the next list sync heals the server.
      let templateSave: ReturnType<typeof templateLocalFirstSave> = null;
      let templateLocalHandled = false;
      let phoneStepOutcome: PhoneRenderOutcome | null = null;
      // Edited rerender/Fix-captions settings, kept for the phone
      // spec even if a listClips row is briefly stale.
      if (action === "rerenderClip" && typeof args.clipId === "number")
        rerenderOverridesByClip.set(args.clipId, { ...args });
      if (action === "saveTemplate") {
        templateSave = templateLocalFirstSave(args);
        if (templateSave?.existingSynced)
          return { ok: true, id: templateSave.entry.id };
      } else if (action === "renameTemplate") {
        const name = String(args.name ?? "").trim().slice(0, 60);
        args.name = name;
        templateLocalHandled = templateLocalRename(Number(args.id), name);
        if (Number(args.id) <= 0)
          return { ok: true, localOnly: true };
      } else if (action === "deleteTemplate") {
        templateLocalHandled = templateLocalDelete(Number(args.id));
        if (Number(args.id) <= 0)
          return { ok: true, localOnly: true };
      }
      try {
        if (nativeBridge()) {
          if (action === "getPreviewSegment") {
            const start = Number(args.startSec ?? 0);
            const end = Math.min(Number(args.endSec ?? start + 15), start + 15);
            // Failure cooldown is respected here too: auto-preview
            // retries must not hammer the bridge every few seconds.
            // 360p preview: roughly half the bytes of 480p on slow
            // nets; the render still uses the clip's real quality.
            await withGlueTimeout(extractOnPhone(String(args.url ?? ""), start, end, 360), 75_000);
          } else if (action === "getLayoutFrame") {
            const at = Number(args.atSec ?? 0);
            await withGlueTimeout(extractOnPhone(String(args.url ?? ""), at, at + 6, 360), 75_000);
          } else if (action === "createJob" || action === "createUploadJob") {
            if (action === "createJob") {
              const ranges = Array.isArray(args.ranges)
                ? (args.ranges as { startSec: number; endSec: number }[])
                : [];
              for (const r of ranges) {
                await withGlueTimeout(
                  extractOnPhone(String(args.url ?? ""), r.startSec, r.endSec, heightForQuality(args.quality)),
                  90_000,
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
            if (action === "retryJob" && typeof args.jobId === "number")
              registerPhoneJob(args.jobId, {}, undefined, true);
            // Phone render first (new APK): this step is deferred
            // while the phone renders, so the server never renders
            // the same clip at the same time. Null on old APK /
            // browser = the exact old path. After a phone failure
            // or deferral the server step below proceeds normally.
            if (action === "processStep")
              phoneStepOutcome = await phoneRenderBeforeStep(
                callRaw,
                args.jobId,
                args.clipId,
              );
            // retryJob clears failure cooldowns for its own job's
            // clips only (inside ensureJobSegments); no global clear.
            if (!phoneStepOutcome?.allReady)
              await ensureJobSegments(callRaw, args.jobId, args.clipId, {
                explicitRetry: action === "retryJob",
              });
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
        const status = (err as { status?: number })?.status;
        const retryable =
          (err as { network?: boolean })?.network === true ||
          status === 429 ||
          (typeof status === "number" && status >= 500);
        // Non-idempotent actions are never replayed (a lost
        // response could double-create/export), and healthy-server
        // 4xx/business errors are never wake-retried.
        if (
          !retryable ||
          action === "createJob" ||
          action === "createUploadJob" ||
          action === "duplicateJob" ||
          action === "rerenderClip"
        )
          throw err;
        // saveTemplate is non-idempotent too (a lost response
        // would double-save on retry); the mirror already holds
        // it and the next list sync re-uploads/adopts it.
        if (action === "saveTemplate") {
          if (templateSave?.localSaved)
            result = { ok: true, id: templateSave.entry.id, localOnly: true };
          else throw err;
        } else {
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
          } else if (action === "listTemplates") {
            // Server still waking/unreachable: serve the phone
            // mirror so saved layouts list and apply right away.
            const local = readLocalTemplates();
            if (local.length > 0) result = { templates: local };
            else throw lastErr;
          } else if (
            (action === "renameTemplate" || action === "deleteTemplate") &&
            templateLocalHandled
          ) {
            // Already applied to the mirror; heals on next sync.
            result = { ok: true, localOnly: true };
          } else throw lastErr;
        }
        }
      }
      if (action === "listClips" || action === "listJobs")
        saveSnapshot(action, result);
      if (action === "listTemplates") {
        // Merge mirror + server and re-upload anything the server
        // lost (wipe) or never got (saved while it slept).
        try {
          const rows = (result as { templates?: unknown })?.templates;
          result = { templates: await syncTemplatesWithServer(callRaw, rows) };
        } catch { /* server rows still returned as-is */ }
      } else if (action === "saveTemplate" && templateSave) {
        const res = result as { ok?: unknown; id?: unknown } | null;
        if (res?.ok === true && typeof res.id === "number")
          markTemplateSynced(templateSave.entry.id, res.id, templateSave.entry.name);
        else if (templateSave.localSaved)
          result = { ok: true, id: templateSave.entry.id, localOnly: true };
      } else if (
        (action === "renameTemplate" || action === "deleteTemplate") &&
        templateLocalHandled &&
        (result as { ok?: unknown } | null)?.ok === false
      ) {
        // Server row already gone (wipe) or not owned: the mirror
        // change stands and the next sync re-uploads/finishes it.
        result = { ok: true, localOnly: true };
      }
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
            { background: true },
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
        reportDebug({ event: action === "createJob" ? "createJob-auto-glue" : action === "retryJob" ? "retryJob-glue" : `${action}-glue`, mode: args.mode ?? null, jobId: res?.jobId ?? args.jobId ?? null, ok: res?.ok ?? null, bridge: !!nativeBridge(), phoneRender: !!phoneRenderBridge() });
        watchJobRanges(callRaw, action === "retryJob" ? args.jobId : res?.jobId);
        // Phone render registration (new APK only; upload jobs have
        // no YouTube local segment and are skipped by the candidate
        // filter). Manual ranges attempt right away; auto clips are
        // picked up by the watcher/listClips scan once ranges exist;
        // rerender/Fix-captions focuses its one clip. processStep
        // defers behind any in-flight attempt.
        const phoneJobId =
          action === "retryJob"
            ? args.jobId
            : typeof res?.jobId === "number"
              ? res.jobId
              : null;
        if (
          phoneRenderBridge() &&
          action !== "createUploadJob" &&
          res?.ok !== false &&
          typeof phoneJobId === "number"
        ) {
          registerPhoneJob(
            phoneJobId,
            action === "createJob" ? { ...args } : {},
            action === "rerenderClip" && typeof args.clipId === "number"
              ? args.clipId
              : undefined,
            action === "retryJob",
          );
          void maybePhoneRenderJob(callRaw, phoneJobId).catch(
            () => undefined,
          );
        }
      }
      if (
        (action === "cancelJob" || action === "deleteJob") &&
        typeof args.jobId === "number"
      )
        phoneJobs.delete(args.jobId);
      if (action === "processStep") {
        if (typeof args.jobId === "number")
          serverSteppedJobs.add(args.jobId);
        // Analyze may have just assigned auto ranges in this very step:
        // extract now instead of waiting for a next step that may
        // never come if the lane dies. (Phone render for the newly
        // ranged clips starts on the next processStep / watcher /
        // listClips scan, deferred behind nothing server-side.)
        if (!phoneStepOutcome?.allReady)
          void ensureJobSegments(callRaw, args.jobId, args.clipId, {
            background: true,
          });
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

// ---------- launch: account auth + update check ----------
export const APP_VERSION_CODE = 22;
export const APP_VERSION_NAME = "5.2";
const AUTH_KEY = "clipkaro-auth-v1";
export interface AuthUser { id: number; email: string | null; phone: string | null; accountDeviceId: string; createdAt: number; lastLoginAt: number | null }
export interface AuthState { token: string; user: AuthUser }
export function getAuthState(): AuthState | null {
  try { const raw = localStorage.getItem(AUTH_KEY); if (!raw) return null; const p = JSON.parse(raw); return p?.token && p?.user?.accountDeviceId ? p : null; } catch { return null; }
}
function setAuthState(s: AuthState | null) { try { s ? localStorage.setItem(AUTH_KEY, JSON.stringify(s)) : localStorage.removeItem(AUTH_KEY); } catch { /* ignore */ } }
export function getGuestDeviceId(): string { return getDeviceIdRaw(); }
async function authFetch(path: string, init: RequestInit = {}): Promise<any> {
  const auth = getAuthState();
  const r = await fetch(apiUrl(path), { ...init, headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${auth.token}` } : {}), ...(init.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error || `Request failed (${r.status})`);
  return data;
}
export async function requestOtp(channel: "email" | "phone", identifier: string) {
  return authFetch("auth/request-otp", { method: "POST", body: JSON.stringify({ channel, identifier }) });
}
export async function verifyOtp(channel: "email" | "phone", identifier: string, code: string) {
  const data = await authFetch("auth/verify", { method: "POST", body: JSON.stringify({ channel, identifier, code, guestDeviceId: getGuestDeviceId() }) });
  setAuthState({ token: data.token, user: data.user });
  return data;
}
export async function fetchMe() { return authFetch("auth/me"); }
export async function logoutAccount() { try { await authFetch("auth/logout", { method: "POST", body: "{}" }); } finally { setAuthState(null); } }
export async function syncPhoneClipsToAccount() {
  if (!getAuthState()) return null;
  const clips = await listPhoneClips().catch(() => []);
  if (!clips.length) return null;
  return authFetch("auth/sync-clips", { method: "POST", body: JSON.stringify({ clips: clips.map((c: any) => ({ fileName: c.name || c.fileName, title: c.metadata?.title, sizeBytes: c.size, durationSec: c.durationMs ? c.durationMs/1000 : undefined, createdAt: c.dateAdded })) }) }).catch(() => null);
}
export async function checkForUpdate(): Promise<{ updateAvailable: boolean; latestVersionName: string; apkUrl: string; notes?: string } | null> {
  try { return await authFetch(`update-check?versionCode=${APP_VERSION_CODE}`); } catch { return null; }
}

// Owner config served by the server (env SUPPORT_QR_URL /
// INSTAGRAM_URL / SUPPORT_NOTE) so the support QR and Instagram
// link can be set or changed after deploy without a new APK.
// Null = not configured yet; the UI shows an honest placeholder.
export interface AppConfig {
  supportQrUrl: string | null;
  instagramUrl: string | null;
  supportNote: string | null;
}
export async function fetchAppConfig(): Promise<AppConfig> {
  const d = await authFetch("app-config");
  return {
    supportQrUrl: typeof d?.supportQrUrl === "string" && d.supportQrUrl ? d.supportQrUrl : null,
    instagramUrl: typeof d?.instagramUrl === "string" && d.instagramUrl ? d.instagramUrl : null,
    supportNote: typeof d?.supportNote === "string" && d.supportNote ? d.supportNote : null,
  };
}
export async function submitFeatureRequest(title: string, detail: string) {
  return authFetch("auth/feature-request", { method: "POST", body: JSON.stringify({ title, detail }) });
}
