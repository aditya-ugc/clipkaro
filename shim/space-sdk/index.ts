// Shim for "@hatch/space-sdk" (root export) — standalone hosting.
//
// Server-side surface used by server/src/actions.ts and
// server/src/privileged.ts:
//   import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
//   import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";
//
// This file only defines shapes + identity helpers. The hosted server
// runtime (separate agent) constructs a `Ctx`, looks up
// Actions[actionName], validates args with action.request (zod), calls
// action.handler(ctx, args), and returns the handler result as JSON
// (see wire contract in ./client.ts). Privileged contracts are descriptors
// { name, request, response }; ctx.executePrivileged(descriptor, args)
// should dispatch to the matching handler from definePrivilegedHandlers.

import { z } from "zod";

export { z };

// ---- context ---------------------------------------------------------------

export interface CtxViewer {
  isOwner?: boolean;
  // Present when someone/a delegate acts on the owner's behalf.
  delegate?: unknown;
  [key: string]: unknown;
}

export interface CtxBlobs {
  put(
    key: string,
    bytes: Uint8Array,
    opts?: { contentType?: string; public?: boolean },
  ): Promise<unknown>;
  getUrl(key: string): Promise<string>;
  head(key: string): Promise<unknown>;
  delete(key: string): Promise<unknown>;
  // Server runtime may add get()/list() etc.; actions.ts only uses the
  // four above (plus .catch() on getUrl).
  [key: string]: unknown;
}

export interface Ctx {
  /** Drizzle db handle: `const db = ctx.db<typeof schema>()`. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db<T = unknown>(): any;
  blobs: CtxBlobs;
  /** Notify clients to refetch queries. No-op is acceptable standalone
   *  (client polls/refetches on focus); keep the method present. */
  invalidateQueries(...args: unknown[]): void | Promise<void>;
  viewer?: CtxViewer | null;
  /** Space slug; actions.ts uses it only for a cache-dir path. */
  slug: string;
  agent: {
    spawnTask(...args: unknown[]): Promise<unknown>;
    [key: string]: unknown;
  };
  inference: {
    // actions.ts: ctx.inference.complete([...promptLines], {...opts})
    // and reads a string-ish result; keep loose for the server runtime.
    complete(...args: unknown[]): Promise<unknown>;
    [key: string]: unknown;
  };
  /** Run a privileged contract handler (see below). */
  executePrivileged<TReq extends z.ZodType, TRes extends z.ZodType>(
    contract: PrivilegedContract<TReq, TRes>,
    args: z.infer<TReq>,
  ): Promise<z.infer<TRes>>;
  [key: string]: unknown;
}

// ---- actions ---------------------------------------------------------------

export interface ActionDefinition<TReq extends z.ZodType, TRes extends z.ZodType> {
  description?: string;
  request: TReq;
  response: TRes;
  handler: (ctx: Ctx, args: z.infer<TReq>) => Promise<z.infer<TRes>> | z.infer<TRes>;
}

/** Identity helper preserving request/response schema types so the client
 *  can derive ApiRequest/ApiResponse from `typeof Actions`. */
export function defineAction<TReq extends z.ZodType, TRes extends z.ZodType>(
  def: ActionDefinition<TReq, TRes>,
): ActionDefinition<TReq, TRes> {
  return def;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionsModule = Record<string, ActionDefinition<any, any>>;

// ---- privileged contracts ----------------------------------------------------

export interface PrivilegedContract<TReq extends z.ZodType, TRes extends z.ZodType> {
  /** Contract name (the key in the contracts object), filled in by
   *  definePrivilegedContracts so the server runtime can dispatch. */
  name: string;
  request: TReq;
  response: TRes;
}

export type PrivilegedContracts = Record<
  string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PrivilegedContract<any, any>
>;

/**
 * Takes { analyzeSource: { request, response }, ... } and returns the same
 * descriptors with `name` set to their key. Actions import the result
 * (clipEngine) and pass e.g. clipEngine.analyzeSource to
 * ctx.executePrivileged.
 */
export function definePrivilegedContracts<
  T extends Record<string, { request: z.ZodType; response: z.ZodType }>,
>(
  contracts: T,
): { [K in keyof T]: PrivilegedContract<T[K]["request"], T[K]["response"]> } {
  const out: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(contracts)) {
    out[name] = { ...def, name };
  }
  return out as { [K in keyof T]: PrivilegedContract<T[K]["request"], T[K]["response"]> };
}

export type PrivilegedHandlers<T extends PrivilegedContracts> = {
  [K in keyof T]: (
    args: z.infer<T[K]["request"]>,
  ) => Promise<z.infer<T[K]["response"]>> | z.infer<T[K]["response"]>;
};

/** Identity helper pairing handlers with their contracts (type-checks the
 *  handler arg/return shapes against the contract schemas). */
export function definePrivilegedHandlers<T extends PrivilegedContracts>(
  _contracts: T,
  handlers: PrivilegedHandlers<T>,
): PrivilegedHandlers<T> {
  return handlers;
}
