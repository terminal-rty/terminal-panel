#!/bin/sh
set -e

# Railway and some other hosts mount persistent volumes as root-owned.
# The app runs as the non-root "node" user, so fix ownership before starting.
if [ -d /data ]; then
  chown -R node:node /data 2>/dev/null || true
  chmod 700 /data 2>/dev/null || true
fi

if command -v runuser >/dev/null 2>&1; then
  exec runuser -u node -- "$@"
else
  exec "$@"
fi
