FROM python:3.12-alpine3.22
RUN apk add --no-cache nodejs ca-certificates
WORKDIR /app
COPY . .
USER root
CMD ["node","server.mjs"]
