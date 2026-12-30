---
title: clipkaro
emoji: ✂️
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# clipkaro — standalone

Mobile-first 9:16 clipping app: paste a YouTube/Twitch/Kick link (or upload
from phone), pick the moment on a timeline, choose a layout with draggable
GAME/CAM boxes, style captions + hook, pick Original/Hindi/English audio,
and download a ready MP4. Per-device clip library, fix-captions editor,
trending live streams.

## Run locally
```bash
pip install -r requirements.txt   # needs ffmpeg on PATH
python server.py                  # http://localhost:7860
```

## Deploy
One Docker container, binds `$PORT` (default 7860). Works on Render
(`render.yaml` included) and Hugging Face Spaces (Docker SDK).
See `DEPLOY-GUIDE.md` (Hinglish, phone-first steps + honest free-tier limits).

## Notes
- Data (clips/cache) lives in `CLIPKARO_DATA` (default `./data`) — ephemeral
  on free hosting; clips should be saved to the phone.
- yt-dlp is pinned in `requirements.txt`; bump it when extractors break.
