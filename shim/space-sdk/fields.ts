// Shim for "@hatch/space-sdk/fields".
//
// App.tsx imports this with `{ type: "macro" }`, so Bun executes
// actionFields() at build time and inlines the return value as a literal.
// The return value must therefore be a plain serializable object (a Proxy
// would not survive macro inlining). We return, for every field the client
// spreads onto an <input>/<textarea>, harmless props: just the `name`
// attribute. The original SDK macro derived name/maxLength/etc. from the
// action's zod request schema; `name` alone does not change rendering,
// validation (the inputs are controlled and validated in app/server code),
// or layout.
//
// If a new FIELDS.<action>.<field> spread is added to App.tsx, add it here
// too — spreading `undefined` would throw at runtime. The build script
// (client/build.mjs) greps App.tsx for FIELDS usages and fails loudly if
// one is missing from this table, so this cannot silently drift.

export type FieldProps = { name: string };
export type ActionFields = Record<string, Record<string, FieldProps>>;

const FIELDS: ActionFields = {
  renameTemplate: { name: { name: "name" } },
  saveTemplate: { name: { name: "name" } },
  createJob: {
    url: { name: "url" },
    hookTitle: { name: "hookTitle" },
    watermark: { name: "watermark" },
  },
  rerenderClip: {
    captionText: { name: "captionText" },
    hook: { name: "hook" },
    watermark: { name: "watermark" },
  },
  updateClipCaption: { seoCaption: { name: "seoCaption" } },
};

/**
 * Macro entry point: `const FIELDS = actionFields<typeof Actions>()`.
 * The type argument is erased; the plain object above is inlined.
 * Also works if imported without the macro attribute at runtime.
 */
export function actionFields<T = unknown>(): ActionFields {
  return FIELDS;
}

export default actionFields;
