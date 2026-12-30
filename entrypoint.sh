#!/bin/sh
# clipkaro container entrypoint: bgutil PO-token provider (localhost only)
# alongside the FastAPI app. Render free tier = 512MB RAM, keep node lean.
set -u
BGUTIL_DIR="${BGUTIL_DIR:-/app/bgutil}"
POT_PORT="${POT_PORT:-4416}"
if [ "${POT_MODE:-server}" = "script" ]; then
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
exec python server.py
