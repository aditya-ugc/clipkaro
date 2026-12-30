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

import type { Actions } from "../../server/src/actions";
import { createActionClient } from "@hatch/space-sdk/client";

const DEVICE_KEY = "clipkaro-device-id";

const sessionDeviceId = `dev-${Date.now().toString(36)}-${Math.random()
  .toString(36)
  .slice(2, 14)}`;

export function getDeviceId(): string {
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
  extractSegment: (
    url: string,
    startSec: number,
    endSec: number,
    height: number,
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
const extractCache = new Map<string, Promise<boolean>>();
const extractFailedAt = new Map<string, number>();
let extractChain: Promise<unknown> = Promise.resolve();

async function serverHasSegment(
  videoId: string,
  startSec: number,
  endSec: number,
): Promise<boolean> {
  try {
    const res = await fetch(
      `./phone-segment?videoId=${videoId}&start=${Math.floor(startSec)}&end=${Math.ceil(endSec)}`,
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
): Promise<boolean> {
  const bridge = nativeBridge();
  const videoId = youtubeId(url);
  reportDebug({ event: "extract-request", bridge: !!bridge, videoId, startSec, endSec, height });
  if (!bridge || !videoId || endSec <= startSec) return Promise.resolve(false);
  const start = Math.max(0, Math.floor(startSec));
  const end = Math.ceil(endSec);
  const key = `${videoId}|${start}|${end}|${height}`;
  const cached = extractCache.get(key);
  if (cached) return cached;
  const failedAt = extractFailedAt.get(key) ?? 0;
  if (Date.now() - failedAt < 60_000) return Promise.resolve(false);

  const job = extractChain.then(async (): Promise<boolean> => {
    if (await serverHasSegment(videoId, start, end)) return true;
    return new Promise<boolean>((resolve) => {
      const callbackId = `cb-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
      const timer = setTimeout(() => {
        delete window.__clipkaroNativeCb?.[callbackId];
        resolve(false);
      }, 240_000);
      window.__clipkaroNativeCb = window.__clipkaroNativeCb ?? {};
      window.__clipkaroNativeCb[callbackId] = (ok, error) => {
        reportDebug({ event: "extract-result", videoId, start, end, height, ok, error: String(error ?? "").slice(0, 300) });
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
  });
  const tracked = job.then(
    (ok) => {
      if (!ok) {
        extractFailedAt.set(key, Date.now());
        extractCache.delete(key);
      }
      return ok;
    },
    () => {
      extractFailedAt.set(key, Date.now());
      extractCache.delete(key);
      return false;
    },
  );
  extractCache.set(key, tracked);
  extractChain = tracked.catch(() => undefined);
  return tracked;
}

function heightForQuality(quality: unknown): number {
  return quality === "hd" ? 1080 : quality === "data" ? 480 : 720;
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
    const clips = (data.clips ?? []).filter(
      (c) =>
        c.platform === "youtube" &&
        c.status !== "ready" &&
        c.startSec !== null &&
        c.endSec !== null &&
        c.endSec > c.startSec &&
        youtubeId(c.sourceUrl),
    );
    // Focus clip first, then the rest in background order.
    clips.sort((a, b) =>
      a.id === clipId ? -1 : b.id === clipId ? 1 : a.id - b.id,
    );
    for (const clip of clips) {
      const ok = await extractOnPhone(
        clip.sourceUrl,
        clip.startSec!,
        clip.endSec!,
        heightForQuality(clip.quality),
      );
      // Focus clip failed: let the server step run anyway (it returns
      // the honest error / retry state). Others keep extracting.
      if (!ok && clip.id === clipId) return;
    }
  } catch {
    // Glue must never break the step machine.
  }
}

// Report bridge presence once on load so a phone test is visible
// server-side even if extraction is never reached.
try {
  setTimeout(() => reportDebug({ event: "bridge-check", bridge: !!nativeBridge(), ua: navigator.userAgent.slice(0, 120) }), 1500);
} catch { /* diagnostics only */ }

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
      try {
        if (nativeBridge()) {
          if (action === "getPreviewSegment") {
            const start = Number(args.startSec ?? 0);
            const end = Math.min(Number(args.endSec ?? start + 15), start + 15);
            await extractOnPhone(String(args.url ?? ""), start, end, 480);
          } else if (action === "getLayoutFrame") {
            const at = Number(args.atSec ?? 0);
            await extractOnPhone(String(args.url ?? ""), at, at + 6, 480);
          } else if (action === "createJob") {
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
          } else if (action === "processStep") {
            await ensureJobSegments(callRaw, args.jobId, args.clipId);
          }
        }
      } catch {
        // Phone extraction is best-effort glue; the server action still
        // runs and reports its own honest result.
      }
      return fn({ deviceId: getDeviceId(), ...args });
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
