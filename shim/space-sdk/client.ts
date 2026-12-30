// Shim for "@hatch/space-sdk/client" — standalone hosting.
//
// Wire contract with the hosted server (server agent: implement exactly
// this):
//   POST ./actions          (page served at /, so this resolves to /actions)
//   Content-Type: application/json
//   Body: { "action": "<actionName>", "args": { ... } }
//   200 response body: the action's response object as JSON, directly
//     (e.g. { "jobs": [...] } or { "ok": false, "error": "..." }).
//     An envelope { "result": <response> } is also accepted and unwrapped.
//   Non-2xx response body: { "error": "<message>" } — the client throws
//     an Error with that message (react-query surfaces it as query/mutation
//     error, same as the original SDK transport failures).
//
// IMPORTANT: a 200 body containing an `error` field is NOT thrown — many
// clipkaro actions return { ok: false, error: "..." } as their normal,
// typed response and the UI renders that message itself. Only transport /
// envelope errors throw. The one exception: a 200 body whose ONLY key is a
// string `error` is treated as an envelope error and thrown, since no
// clipkaro action response has that shape.

import { QueryClient } from "@tanstack/react-query";
import { createElement, type CSSProperties, type ReactElement } from "react";
import type { z } from "zod";

// ---- typed action client ---------------------------------------------------

type ActionDef = {
  request: z.ZodType;
  response: z.ZodType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (ctx: any, args: any) => Promise<unknown> | unknown;
};

export type ApiRequest<
  Api,
  K extends keyof Api,
> = Api[K] extends ActionDef ? z.infer<Api[K]["request"]> : never;

export type ApiResponse<
  Api,
  K extends keyof Api,
> = Api[K] extends ActionDef ? z.infer<Api[K]["response"]> : never;

export type ActionClient<Api> = {
  [K in keyof Api]: Api[K] extends ActionDef
    ? (args: z.infer<Api[K]["request"]>) => Promise<z.infer<Api[K]["response"]>>
    : never;
};

async function callAction(action: string, args: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch("./actions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args: args ?? {} }),
    });
  } catch (e) {
    throw new Error(
      e instanceof Error ? e.message : "Network error. Check your connection and try again.",
    );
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
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : `Request failed (${res.status}). Please try again.`;
    throw new Error(msg);
  }
  if (body && typeof body === "object") {
    const keys = Object.keys(body as Record<string, unknown>);
    // Envelope unwrap: { result: <response> }
    if (keys.length === 1 && keys[0] === "result") {
      return (body as { result: unknown }).result;
    }
    // Envelope error: { error: "<message>" } and nothing else.
    if (
      keys.length === 1 &&
      keys[0] === "error" &&
      typeof (body as { error: unknown }).error === "string"
    ) {
      throw new Error((body as { error: string }).error);
    }
  }
  return body;
}

/**
 * Returns a proxy where `client.<actionName>(args)` POSTs
 * `{ action: actionName, args }` to `./actions` and resolves with the
 * parsed JSON response (see wire contract at top of file).
 */
export function createActionClient<Api>(): ActionClient<Api> {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        // Avoid being treated as a thenable / inspected oddly.
        if (prop === "then") return undefined;
        return (args: unknown = {}) => callAction(prop, args);
      },
    },
  ) as ActionClient<Api>;
}

// ---- react-query -----------------------------------------------------------

/**
 * Shared QueryClient (main.tsx wraps the app in
 * <QueryClientProvider client={spaceQueryClient}>).
 * Defaults chosen to match a polling-heavy mobile UI: data is considered
 * fresh briefly, failed queries retry a couple of times (mutations don't
 * auto-retry — clipkaro mutations start renders/uploads and must not be
 * silently replayed), and window-focus refetch stays on so returning to
 * the tab refreshes job/clip lists.
 */
export const spaceQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: 2,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

// ---- safe-area scrim -------------------------------------------------------

/**
 * Fixed strip covering the top safe-area inset (notch / status bar),
 * painted with `backgroundColor` so scrolled content doesn't show through
 * behind the status bar. Height is env(safe-area-inset-top), i.e. 0 on
 * devices/browsers without a notch — no layout change there.
 * pointerEvents none so it never blocks taps.
 */
export function SafeAreaTopScrim(props: {
  backgroundColor?: string;
  className?: string;
  style?: CSSProperties;
}): ReactElement {
  return createElement("div", {
    "aria-hidden": true,
    className: props.className,
    style: {
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      height: "env(safe-area-inset-top, 0px)",
      backgroundColor: props.backgroundColor ?? "transparent",
      pointerEvents: "none",
      zIndex: 50,
      ...props.style,
    } satisfies CSSProperties,
  });
}

// ---- base64 helpers --------------------------------------------------------

/** Uint8Array -> base64 string (chunked; safe for multi-MB video bytes). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** File/Blob -> { dataBase64, mimeType } for action args. */
export async function fileToBase64(
  file: File,
): Promise<{ dataBase64: string; mimeType: string }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  return {
    dataBase64: bytesToBase64(buf),
    mimeType: file.type || "application/octet-stream",
  };
}
