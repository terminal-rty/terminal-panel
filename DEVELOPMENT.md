# DEVELOPMENT — Local Development Guide

## Setup

VPS Hunter:
```
npm install
npm start                 # localhost:3000
npm run build:sites       # build Worker
node scripts/test-sites-worker.mjs
```

TERMINAL panel:
```
cd panel
npm install
node server.js            # localhost:4100
node --test test/*.test.js
```

## Environment

- Copy `panel/.env.example` to `panel/.env` for local overrides.
- `TERMINAL_MASTER_KEY`: base64 of 32 bytes. Optional; otherwise a key is created in `data/master.key`.
- `TERMINAL_SETUP_TOKEN`: optional one-time setup code. If empty, a random code is printed on start.
- `TERMINAL_DATA_DIR`: data directory (default `panel/data`).

## Persistence

- Mount a persistent volume at `/data` for container deployments.
- Without a volume, database and master key are lost on redeploy.
- The master key must be preserved separately from backups.

## Backup

```
cd panel
node scripts/backup.mjs
```
Backups use SQLite `VACUUM INTO` and include integrity checks and metadata.

## Testing

- Panel: `cd panel && npm test`
- Worker: `node scripts/test-sites-worker.mjs`
- Syntax: `node --check panel/server.js`

## CI

- Workflow: `.github/workflows/terminal-panel-ci.yml`
- Runs on Node 22, uses `npm ci`, tests, syntax checks and Docker build.