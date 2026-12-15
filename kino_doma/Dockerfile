FROM python:3.12-alpine3.22
RUN apk add --no-cache nodejs ca-certificates
RUN python3 -m pip install --no-cache-dir --disable-pip-version-check requests==2.34.2 && python3 -I -c "import requests"
WORKDIR /app
COPY . .
USER root
RUN python3 -I -B /app/sc_client.py prepare
CMD ["node","server.mjs"]
