# clipkaro hosted — final app (client + actions + privileged engine)
# in one container: Bun server, ffmpeg, yt-dlp + bgutil PO-token
# provider + deno (YouTube bot-block countermeasures), edge-tts voices.

# ---- bgutil PO-token provider build (pinned) ----
FROM node:22-bookworm-slim AS bgutil-build
ARG BGUTIL_VERSION=2.0.2
WORKDIR /build
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL "https://codeload.github.com/Brainicism/bgutil-ytdlp-pot-provider/tar.gz/refs/tags/${BGUTIL_VERSION}" -o /tmp/bgutil.tar.gz \
 && mkdir -p /build/src-tree && tar xzf /tmp/bgutil.tar.gz -C /build/src-tree --strip-components=1 \
 && cp -r /build/src-tree/server/* /build/ && rm -rf /build/src-tree /tmp/bgutil.tar.gz
RUN npm ci --no-audit --no-fund && npx tsc && npm prune --omit=dev --no-audit --no-fund

# ---- client + server bundle build ----
FROM oven/bun:1.4.4 AS app-build
WORKDIR /app
COPY package.json bun.lock* ./
COPY shim ./shim
RUN bun install --frozen-lockfile || bun install
COPY client ./client
COPY server ./server
COPY server-main.ts build-server.mjs tsconfig.base.json ./
# Client build (shim buildClient). If client/dist was prebuilt and
# copied in, this regenerates it identically.
RUN bun run build:client
RUN bun ./build-server.mjs

# ---- runtime ----
FROM oven/bun:1.4.4
# Fonts must cover every ASS Fontname in privileged.ts buildAss:
# DejaVu Sans/Serif/Sans Mono (fonts-dejavu-core), Liberation
# Sans/Mono (fonts-liberation), Noto Sans + Noto Sans Devanagari
# Bold/Regular (fonts-noto-core). Without liberation/noto, caption
# styles silently fell back and Devanagari captions/hook drawtext
# had no glyphs (or failed the render on a missing fontfile).
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg fonts-dejavu-core fonts-dejavu-extra \
      fonts-liberation fonts-noto-core fontconfig \
      fonts-crosextra-carlito fonts-crosextra-caladea fonts-urw-base35 \
      curl unzip \
      python3 python3-pip ca-certificates \
 && fc-cache -f >/dev/null 2>&1 || true \
 && rm -rf /var/lib/apt/lists/*
# Deno JS runtime: lets yt-dlp-ejs solve YouTube n/signature challenges.
ARG DENO_VERSION=v2.9.10
RUN curl -fsSL "https://github.com/denoland/deno/releases/download/${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" -o /tmp/deno.zip \
 && unzip -q /tmp/deno.zip -d /usr/local/bin && rm /tmp/deno.zip && deno --version
# Node runtime (for bgutil POT server) copied from the build stage.
COPY --from=bgutil-build /usr/local/bin/node /usr/local/bin/node
# Pinned Python tools: yt-dlp + EJS challenge solver + bgutil POT
# plugin + edge-tts (dub voices) + curl-cffi (Kick/Twitch
# impersonation; without it yt-dlp warns and Kick truncates).
ARG YTDLP_VERSION=2026.12.12
RUN pip3 install --no-cache-dir --break-system-packages \
      "yt-dlp==${YTDLP_VERSION}" \
      "yt-dlp-ejs==0.9.0" \
      "bgutil-ytdlp-pot-provider==2.0.2" \
      "edge-tts==7.4.3" \
      "curl-cffi==0.13.0" \
 && yt-dlp --version
WORKDIR /app
COPY --from=bgutil-build /build/build /app/bgutil/build
COPY --from=bgutil-build /build/node_modules /app/bgutil/node_modules
COPY --from=bgutil-build /build/package.json /app/bgutil/package.json
COPY --from=app-build /app/client/dist ./client/dist
COPY --from=app-build /app/dist-server ./dist-server
COPY drizzle ./drizzle
COPY icon.webp ./icon.webp
COPY tts-wrapper.py entrypoint.sh ./
# privileged.ts calls /opt/hatch/bin/tts; install the edge-tts wrapper
# at exactly that path (CLIPKARO_TTS_BIN also points here).
RUN mkdir -p /opt/hatch/bin /app/data \
 && cp tts-wrapper.py /opt/hatch/bin/tts && chmod +x /opt/hatch/bin/tts entrypoint.sh \
 && chmod -R 777 /app/data
ENV PORT=7860 \
    DATA_DIR=/app/data \
    CLIPKARO_HOSTED=1 \
    CLIPKARO_TTS_BIN=/opt/hatch/bin/tts \
    POT_MODE=off \
    POT_PROVIDER_URL=http://127.0.0.1:4416 \
    POT_SERVER_HOME=/app/bgutil
EXPOSE 7860
CMD ["sh", "entrypoint.sh"]
