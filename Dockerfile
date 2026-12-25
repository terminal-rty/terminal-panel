# TERMINAL panel container for Railway, Render, Fly.io and any Docker host.
# Build from the repository root: docker build -t terminal-panel .

FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    TERMINAL_HOST=0.0.0.0 \
    TERMINAL_DATA_DIR=/data

WORKDIR /app

# Install only the runtime dependency (ssh2).
COPY panel/package.json panel/package-lock.json ./panel/
RUN cd panel && npm ci --omit=dev

# Copy the panel and the logo it serves at /assets/terminal-logo.webp.
COPY panel/ ./panel/
COPY terminal-logo.webp ./terminal-logo.webp

# SQLite database, master key and local files live here.
# Mount a persistent volume on /data or the data is lost on redeploy.
RUN mkdir -p /data && chmod 700 /data && chown -R node:node /data /app
# Railway rejects the Dockerfile VOLUME instruction (it fails validation).
# Attach a Railway Volume with mount path /data in the service settings.

# Run as the non-root user from the base image.
USER node

EXPOSE 4100

CMD ["node", "panel/server.js"]
