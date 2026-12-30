# clipkaro — hosted (standalone) port

The final clipkaro app (client + `server/src/actions.ts` +
`server/src/privileged.ts`, copied verbatim from the Space) running on
any Docker host (Render free tier target), with no Hatch Space runtime.

## Layout

| Path | What |
| --- | --- |
| `client/` | Final app UI (unchanged). Built to `client/dist` via `bun run build:client` (shim `buildClient`). |
| `shim/space-sdk/` | `@hatch/space-sdk` shim: `defineAction`, contracts, action client, build. |
| `server/src/actions.ts` | All 39 actions (1 glue diff, below). |
| `server/src/privileged.ts` | Clip engine: yt-dlp + ffmpeg + dub voices (glue diffs, below). |
| `server-main.ts` | **Hosted runtime**: Bun.serve — static `client/dist`, `POST /actions`, `GET /blobs/<key>` (Range), `GET /health`; constructs `ctx`. |
| `build-server.mjs` | Bundles `server-main.ts` → `dist-server/server.js` (aliases `@space/privileged`, `@hatch/space-sdk`). |
| `tts-wrapper.py` | `/opt/hatch/bin/tts` replacement (edge-tts). |
| `entrypoint.sh` | bgutil PO-token provider + env + server start. |
| `Dockerfile`, `render.yaml` | Multi-stage image; Render blueprint (free, Docker). |
| `drizzle/*.sql` | Migrations, applied in order on boot (tracked in `__hosted_migrations`). |

## How ctx is implemented (`server-main.ts`)

- **db**: `drizzle-orm/bun-sqlite` over `bun:sqlite` at `$DATA_DIR/app.db`
  (WAL). `ctx.db()` returns it.
- **blobs**: files under `$DATA_DIR/blobs/<key>` (+ `.meta.json` sidecar
  for content type). `put(key, bytes, {contentType, public})`,
  `head(key)` → `{key,size,contentType}` or `null`, `delete(key)`,
  `getUrl(key, {public})` → **absolute** `$ORIGIN/blobs/<key>` (origin
  from `PUBLIC_BASE_URL` or the request Host). Absolute matters:
  actions `fetch()` some blob URLs server-side (`fetchBlobBytes`,
  dub URL, `getUploadBase64`).
- **executePrivileged(contract, args)**: validates args with
  `contract.request`, calls `handlers[contract.name](args)` in-process,
  enforces `contract.timeoutMs`.
- **agent.spawnTask**:
  - `saveClipResult` (background render guarantee): parsed for
    clipId/jobId/accessToken, then a background driver (max 2
    concurrent) runs the same `processStep` → `joinClip` pipeline the
    client drives, with the job owner's deviceId from the DB (token
    verified). Upload jobs fetch source bytes via `getUploadBase64`.
    Capped steps/spawns; on exhaustion the clip is marked
    `needs_attention` with an honest note.
  - `saveTrending` (Twitch/Kick supplement): no-op. The YouTube live
    catalog from `liveCatalog` is already saved by `refreshTrending`.
- **inference.complete** (3 call sites):
  - Hook/SEO: heuristic from title/creator/user hook; caption with
    engagement question + exactly 5 hashtags.
  - Dub translation: Google Translate unofficial endpoint (batched),
    fallback MyMemory free API, fallback original lines (never
    invented). Censor list applied when requested.
  - Vision (`detectLayout`): throws → caller's own fallback boxes +
    "drag them to adjust" note. **Auto facecam detection is stubbed.**
- **viewer**: `{ isOwner: false }` — per-device isolation for everyone;
  legacy null-device rows stay hidden. **slug**: `"clipping-tool"`.
  **invalidateQueries**: no-op (client polls).

## YouTube blocking (datacenter IPs)

Reused from `clipkaro-standalone`: bgutil PO-token provider on
localhost (`entrypoint.sh`, node capped at 96MB heap), deno +
`yt-dlp-ejs` for n/signature challenges, pinned
`yt-dlp==2026.12.12` + `bgutil-ytdlp-pot-provider==2.0.2` +
`edge-tts==7.4.3`. In `privileged.ts`, every yt-dlp invocation gets
hosted args injected centrally in `run()` (js-runtimes, POT extractor
args, optional cookies/PO token), and `slimInfo` /
`resolveStreamUrls` / `slimSubs` / `fetchSegment` retry across
PO-token-friendly clients (`mweb, tv, web_safari, android_vr, ios`)
on failure. `probeSource` additionally falls back to oEmbed
title/duration/thumbnail so the moment picker works when extraction
is blocked (analyze keeps the real error + retry/background logic).
All of it is inert unless `CLIPKARO_HOSTED=1` (set in Docker).

**Render free 512MB**: if bgutil node + ffmpeg OOMs, set
`POT_MODE=script` (on-demand token generation, no node server).

## TTS voices

`privileged.ts` calls `/opt/hatch/bin/tts speak --output --voice
--language --speed --timeout-secs --text`. Docker installs
`tts-wrapper.py` at exactly that path (`CLIPKARO_TTS_BIN` also points
there; the call site reads the env var first). Voice mapping:
Hindi female `hi-IN-SwaraNeural`, Hindi male `hi-IN-MadhurNeural`,
English female `en-IN-NeerjaNeural`, English male
`en-IN-PrabhatNeural`; speed percent → edge-tts rate.

## Env vars

`PORT` (7860), `DATA_DIR` (`/app/data`), `PUBLIC_BASE_URL` (optional),
`POT_MODE` (`server`|`script`), `POT_PROVIDER_URL`,
`POT_SERVER_HOME`, `YTDLP_COOKIES_FILE`, `YTDLP_PO_TOKEN`,
`YTDLP_JS_RUNTIMES`, `CLIPKARO_CACHE_DIR`, `CLIPKARO_TTS_BIN`,
`CLIPKARO_HOSTED`.

> Free Render has no persistent disk: `$DATA_DIR` (DB, blobs, cache)
> resets on deploy/restart. Add a paid disk at `/app/data` to keep
> libraries. Blob URLs are unauthenticated (keys contain ids +
> timestamps), same trust model as the original `public: true` blobs.

## Run / deploy

```sh
bun install
bun run build        # client + server bundle
DATA_DIR=./data bun run start        # or: bun run start:src (TS source)
# Docker:
docker build -t clipkaro . && docker run -p 7860:7860 clipkaro
# Render: New > Blueprint > this repo (render.yaml), or Web Service > Docker.
```

## Diffs to `server/src` (glue only)

`actions.ts` — 1 hunk: `cacheDir()` returns
`process.env.CLIPKARO_CACHE_DIR ?? /home/hatch/.cache/clipkaro-<slug>`.

`privileged.ts` — 6 hunks, all env-gated (`CLIPKARO_HOSTED`):
1. `hostedYtDlpArgs()` + injection in `run()` for every yt-dlp call.
2. `oEmbedInfo()` + `slimInfo(..., {oembedFallback})` + multi-client retry.
3. `resolveStreamUrls`: extra client attempts when hosted.
4. `slimSubs`: one `mweb` retry when hosted.
5. `fetchSegment`: multi-client retry for `-g` resolve when hosted.
6. `probeSource` passes `oembedFallback: true`; dubVoice TTS binary
   from `CLIPKARO_TTS_BIN` (default `/opt/hatch/bin/tts`).

`server/tsconfig.json`: `@space/privileged` path →
`./src/privileged.ts` (was generated contract stub). Root
`package.json`: added `drizzle-orm@0.45.2` + `build:server`/`build`/
`start` scripts. Client and shim untouched by the server work.

## Local test evidence (2026-12-30, this VM)

Bundled server, fresh `DATA_DIR`: all 10 migrations applied,
`/health` ok (39 actions), `listJobs`/`listClips` empty for a fresh
device, other-device isolation empty, unknown action 404.
GTA link `youtu.be/q5_8eTTeXys`: `probeMetaFast` 0.9s (real
title/author/thumbnail), `probeSource` 10.5s (title, Techno Gamerz,
5024s), `getFilmstrip` ok, `getPreviewSegment` ok (blob URL),
`getLayoutFrame` ok. Manual 15s clip: createJob → processStep
(analyze 10.1s, render 12.6s) → **ready MP4 4,206,981 bytes,
720×1280 h264+aac, 15.0s** (ffprobe), blob Range request → 206.
Background path: 30s clip via `spawnAgentRender` → parts+join
server-side → ready (8.7MB). Upload job from MP4 → ready.
`refreshTrending` → real YouTube live rows saved. Templates CRUD,
`voiceSample` (local real tts), `generateSuggestion` heuristic
(hook + 5-hashtag caption), `detectLayout` fallback shape.
Restart: migrations `[]`, jobs persisted. Clean-room build
(`bun install --frozen-lockfile` + `build:client` + server bundle)
passes. No Docker on this VM, so the image itself is unbuilt here.

Known gaps: edge-tts wrapper could not complete locally (this VM's
egress proxy breaks its TLS; voice mapping/CLI verified up to
connect — same edge-tts approach as clipkaro-standalone, expected to
work on Render). Free translate endpoints were quota-blocked (429)
from this VM's shared IP, so dub translation fell back to original
lines locally; chain is Google → MyMemory → original. Vision
auto-detect and Twitch/Kick trending supplement are stubbed as
described above.
