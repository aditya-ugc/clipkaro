FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core fonts-dejavu-extra curl unzip && rm -rf /var/lib/apt/lists/*
# Deno JS runtime: lets yt-dlp-ejs solve YouTube n/signature challenges.
ARG DENO_VERSION=v2.9.10
RUN curl -fsSL "https://github.com/denoland/deno/releases/download/${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" -o /tmp/deno.zip \
 && unzip -q /tmp/deno.zip -d /usr/local/bin && rm /tmp/deno.zip && deno --version
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
COPY static ./static
RUN mkdir -p /app/data && chmod -R 777 /app/data
ENV PORT=7860 CLIPKARO_DATA=/app/data
EXPOSE 7860
CMD ["python","server.py"]
