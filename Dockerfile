# TERMINAL panel container for Railway, Render, Fly.io and any Docker host.
# Build from the repository root: docker build -t terminal-panel .

FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    TERMINAL_HOST=0.0.0.0 \
    TERMINAL_DATA_DIR=/data

WORKDIR /app

# Tools used by the local Xray installer (TERMINAL_LOCAL_XRAY=1). The runtime
# user is non-root, so these must be present in the image before startup.
RUN apt-get update \
    && apt-get install -y --no-install-recommends bash ca-certificates curl unzip \
    && rm -rf /var/lib/apt/lists/*

# Install only the runtime dependency (ssh2).
COPY panel/package.json panel/package-lock.json ./panel/
RUN cd panel && npm ci --omit=dev

# Copy the panel and the logo it serves at /assets/terminal-logo.webp.
COPY panel/ ./panel/
COPY terminal-logo.webp ./terminal-logo.webp

# SQLite database, master key and local files live here.
# Mount a persistent volume on /data or the data is lost on redeploy.
RUN mkdir -p /data && chmod 700 /data
# Railway rejects the Dockerfile VOLUME instruction (it fails validation).
# Attach a Railway Volume with mount path /data in the service settings.

# Fix volume ownership at runtime, then run as the non-root "node" user.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 4100

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "panel/server.js"]
