// Shim for "@hatch/space-sdk/build" — standalone hosting.
//
// client/build.mjs (unchanged from the space source) does:
//   import { buildClient } from "@hatch/space-sdk/build";
//   await buildClient();
//
// This implementation produces, with no client source changes:
//   client/dist/index.html        (client/index.html with the module script
//                                  pointed at ./assets/app.js and a
//                                  stylesheet link to ./assets/app.css)
//   client/dist/assets/app.js     (Bun.build bundle of client/src/main.tsx,
//                                  production, minified)
//   client/dist/assets/app.css    (Tailwind v4 CLI over client/src/theme.css)
//
// Served with client/dist at / , the page is at / and the action client's
// relative POST to ./actions resolves to /actions.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Locate the hosted root (the dir containing client/src/App.tsx).
// NOTE: bun copies `file:` deps into node_modules, so import.meta.dir may
// be <root>/node_modules/@hatch/space-sdk rather than <root>/shim/space-sdk;
// walk up from both cwd and this file's dir instead of assuming a layout.
function findRoot(): string {
  for (const start of [process.cwd(), import.meta.dir]) {
    let dir = start;
    for (let i = 0; i < 8; i++) {
      if (existsSync(join(dir, "client", "src", "App.tsx"))) return dir;
      const parent = join(dir, "..");
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error(
    "buildClient: could not find hosted root (no client/src/App.tsx above cwd or shim dir). " +
      "Run from the hosted root: bun run build:client",
  );
}
const ROOT = findRoot();
const CLIENT = join(ROOT, "client");
const DIST = join(CLIENT, "dist");
const ASSETS = join(DIST, "assets");

/**
 * fields.ts is a Bun macro returning a plain object; if App.tsx ever
 * spreads a FIELDS.<action>.<field> that isn't in that table, the spread
 * would throw at runtime. Fail the build instead.
 */
async function checkFieldsCoverage(): Promise<void> {
  const app = readFileSync(join(CLIENT, "src", "App.tsx"), "utf8");
  const { actionFields } = await import("./fields.ts");
  const fields = actionFields();
  const missing: string[] = [];
  for (const m of app.matchAll(/FIELDS\.(\w+)\.(\w+)/g)) {
    if (!fields[m[1]]?.[m[2]]) missing.push(`${m[1]}.${m[2]}`);
  }
  if (missing.length > 0) {
    throw new Error(
      `shim/space-sdk/fields.ts is missing FIELDS entries used by App.tsx: ${missing.join(", ")}. ` +
        `Add them to the FIELDS table in fields.ts.`,
    );
  }
}

export async function buildClient(): Promise<void> {
  await checkFieldsCoverage();

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(ASSETS, { recursive: true });

  // 1) Tailwind v4: theme.css (@import "tailwindcss" +
  //    "tailwindcss-safe-area" + @theme + custom CSS) -> app.css.
  //    A temp entry adds an explicit @source so utility scanning covers
  //    client/src regardless of cwd/gitignore heuristics.
  const twEntry = join(CLIENT, ".tailwind-entry.css");
  writeFileSync(twEntry, '@import "./src/theme.css";\n@source "./src";\n');
  try {
    const tailwindBin = join(ROOT, "node_modules", ".bin", "tailwindcss");
    if (!existsSync(tailwindBin)) {
      throw new Error(
        `Tailwind CLI not found at ${tailwindBin}. Run \`bun install\` in ${ROOT} first ` +
          `(@tailwindcss/cli is a devDependency).`,
      );
    }
    const tw = Bun.spawnSync(
      [tailwindBin, "-i", twEntry, "-o", join(ASSETS, "app.css"), "--minify"],
      { cwd: ROOT, stdout: "inherit", stderr: "inherit" },
    );
    if (tw.exitCode !== 0) {
      throw new Error(`tailwindcss CLI failed with exit code ${tw.exitCode}`);
    }
  } finally {
    rmSync(twEntry, { force: true });
  }

  // 2) JS bundle. main.tsx imports "./theme.css" — already compiled above,
  //    so stub that import out of the JS bundle (no source change).
  const result = await Bun.build({
    entrypoints: [join(CLIENT, "src", "main.tsx")],
    outdir: ASSETS,
    naming: { entry: "app.js" },
    target: "browser",
    format: "esm",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "stub-theme-css",
        setup(build) {
          build.onLoad({ filter: /theme\.css$/ }, () => ({
            contents: "",
            loader: "js",
          }));
        },
      },
    ],
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("Bun.build failed for client bundle");
  }

  // 3) index.html: same file, script -> built bundle, add stylesheet.
  //    Relative paths so ./actions resolves against the page URL.
  const html = readFileSync(join(CLIENT, "index.html"), "utf8");
  const out = html
    .replace(
      /<script src="\.\/src\/main\.tsx" type="module"><\/script>/,
      '<link rel="stylesheet" href="./assets/app.css" />\n    <script src="./assets/app.js" type="module"></script>',
    );
  if (out === html) {
    throw new Error(
      'client/index.html: expected <script src="./src/main.tsx" type="module"></script> to replace; not found.',
    );
  }
  writeFileSync(join(DIST, "index.html"), out);

  for (const output of result.outputs) {
    console.log(`built ${output.path} (${(output.size / 1024).toFixed(1)} KiB)`);
  }
  console.log(`built ${join(ASSETS, "app.css")}`);
  console.log(`built ${join(DIST, "index.html")}`);
}

export default buildClient;
