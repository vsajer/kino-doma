FROM python:3.12-alpine3.22
RUN apk add --no-cache nodejs ca-certificates
WORKDIR /app
COPY . .
USER root
RUN python3 -I -B /app/sc_client.py prepare
CMD ["node","server.mjs"]
