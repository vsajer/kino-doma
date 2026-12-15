FROM debian:bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends kodi kodi-bin xvfb xdotool scrot libgl1-mesa-dri python3-requests python3-websocket ca-certificates fonts-dejavu-core dbus-x11 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY install.py .
RUN python3 install.py && useradd --uid 1100 --home-dir /tmp/khome player && chown -R player /usr/share/kodi/addons/service.sc.helper
COPY server.py index.html ./
USER player
ENV HOME=/tmp/khome DISPLAY=:91 LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=2 XDG_RUNTIME_DIR=/tmp/khome
CMD ["python3","-u","server.py"]
