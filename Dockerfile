FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core fonts-dejavu-extra curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
COPY static ./static
RUN mkdir -p /app/data && chmod -R 777 /app/data
ENV PORT=7860 CLIPKARO_DATA=/app/data
EXPOSE 7860
CMD ["python","server.py"]
