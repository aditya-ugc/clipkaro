// Bundle the hosted server runtime into dist-server/server.js.
// Aliases: @space/privileged -> server/src/privileged.ts (contracts +
// handlers in-process; the client bundle keeps its own contract stub),
// @hatch/space-sdk -> shim/space-sdk/index.ts.
import { resolve } from "node:path";

const root = import.meta.dir;
const alias = {
  "@space/privileged": resolve(root, "server/src/privileged.ts"),
  "@hatch/space-sdk": resolve(root, "shim/space-sdk/index.ts"),
};

const result = await Bun.build({
  entrypoints: [resolve(root, "server-main.ts")],
  outdir: resolve(root, "dist-server"),
  naming: "server.js",
  target: "bun",
  format: "esm",
  minify: false,
  plugins: [
    {
      name: "clipkaro-alias",
      setup(build) {
        build.onResolve({ filter: /^@space\/privileged$/ }, () => ({
          path: alias["@space/privileged"],
        }));
        build.onResolve({ filter: /^@hatch\/space-sdk$/ }, () => ({
          path: alias["@hatch/space-sdk"],
        }));
      },
    },
  ],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log("dist-server/server.js built");
