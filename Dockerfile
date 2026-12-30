# ---- bgutil PO-token provider build (pinned) ----
# YouTube bot-blocks datacenter IPs (Render). The bgutil provider mints
# proof-of-origin tokens locally so yt-dlp traffic looks legitimate.
FROM node:22-bookworm-slim AS bgutil-build
ARG BGUTIL_VERSION=2.0.2
WORKDIR /build
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL "https://codeload.github.com/Brainicism/bgutil-ytdlp-pot-provider/tar.gz/refs/tags/${BGUTIL_VERSION}" -o /tmp/bgutil.tar.gz \
 && mkdir -p /build/src-tree && tar xzf /tmp/bgutil.tar.gz -C /build/src-tree --strip-components=1 \
 && cp -r /build/src-tree/server/* /build/ && rm -rf /build/src-tree /tmp/bgutil.tar.gz
RUN npm ci --no-audit --no-fund && npx tsc && npm prune --omit=dev --no-audit --no-fund

# ---- clipkaro app ----
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core fonts-dejavu-extra curl unzip && rm -rf /var/lib/apt/lists/*
# Deno JS runtime: lets yt-dlp-ejs solve YouTube n/signature challenges.
ARG DENO_VERSION=v2.9.10
RUN curl -fsSL "https://github.com/denoland/deno/releases/download/${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" -o /tmp/deno.zip \
 && unzip -q /tmp/deno.zip -d /usr/local/bin && rm /tmp/deno.zip && deno --version
# Node runtime (for bgutil POT server) copied from the build stage.
COPY --from=bgutil-build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=bgutil-build /build/build /app/bgutil/build
COPY --from=bgutil-build /build/node_modules /app/bgutil/node_modules
COPY --from=bgutil-build /build/package.json /app/bgutil/package.json
COPY server.py entrypoint.sh ./
COPY static ./static
RUN mkdir -p /app/data && chmod -R 777 /app/data && chmod +x entrypoint.sh
ENV PORT=7860 CLIPKARO_DATA=/app/data POT_PROVIDER_URL=http://127.0.0.1:4416
EXPOSE 7860
CMD ["sh", "entrypoint.sh"]
