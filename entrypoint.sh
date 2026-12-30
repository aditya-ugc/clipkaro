#!/bin/sh
# clipkaro hosted entrypoint: bgutil PO-token provider (localhost only)
# alongside the Bun server. Render free tier = 512MB RAM, keep node lean.
# POT_MODE=script -> on-demand PO token generation, no node server
# (lower peak memory; set it if server mode OOMs on free tier).
set -u

export DATA_DIR="${DATA_DIR:-/app/data}"
export HOME="${HOME:-$DATA_DIR/home}"
export CLIPKARO_CACHE_DIR="${CLIPKARO_CACHE_DIR:-$DATA_DIR/cache}"
export CLIPKARO_HOSTED="${CLIPKARO_HOSTED:-1}"
export CLIPKARO_TTS_BIN="${CLIPKARO_TTS_BIN:-/opt/hatch/bin/tts}"
mkdir -p "$DATA_DIR/blobs" "$CLIPKARO_CACHE_DIR" "$HOME" 2>/dev/null || true
# actions.ts cacheDir() is env-overridden, but keep the original
# /home/hatch/.cache path working too if anything else references it.
if mkdir -p /home/hatch/.cache 2>/dev/null; then
  ln -sfn "$CLIPKARO_CACHE_DIR" /home/hatch/.cache/clipkaro-clipping-tool 2>/dev/null || true
fi

BGUTIL_DIR="${BGUTIL_DIR:-/app/bgutil}"
POT_PORT="${POT_PORT:-4416}"
export POT_PROVIDER_URL="${POT_PROVIDER_URL:-http://127.0.0.1:${POT_PORT}}"
export POT_SERVER_HOME="${POT_SERVER_HOME:-$BGUTIL_DIR}"

if [ "${POT_MODE:-server}" = "off" ]; then
  echo "POT_MODE=off: no PO-token provider (fast fallbacks carry the load)"
elif [ "${POT_MODE:-server}" = "script" ]; then
  echo "POT_MODE=script: on-demand PO token generation, no node server"
elif [ -f "$BGUTIL_DIR/build/main.js" ] && command -v node >/dev/null 2>&1; then
  (
    while true; do
      node --max-old-space-size=96 "$BGUTIL_DIR/build/main.js" \
        --port "$POT_PORT" --host 127.0.0.1 || true
      echo "bgutil POT provider exited, restarting in 3s" >&2
      sleep 3
    done
  ) &
  i=0
  while [ $i -lt 20 ]; do
    if curl -fsS --max-time 2 "http://127.0.0.1:${POT_PORT}/ping" >/dev/null 2>&1; then
      echo "bgutil POT provider up on 127.0.0.1:${POT_PORT}"
      break
    fi
    i=$((i+1)); sleep 1
  done
else
  echo "WARNING: bgutil POT provider not found, starting without it" >&2
fi

# Bundled server if present (Docker), else run the TS source directly.
if [ -f ./dist-server/server.js ]; then
  exec bun ./dist-server/server.js
elif [ -f /app/dist-server/server.js ]; then
  exec bun /app/dist-server/server.js
else
  exec bun ./server-main.ts
fi
