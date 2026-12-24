# Installation

TERMINAL Panel is an independent Node.js web application. It does not need VPS Hunter.

## Supported runtime

- Node.js 22.13 or newer (the image uses `node:22-bookworm-slim`).
- Linux, macOS or Windows for local use. Android works through a browser only.
- SQLite is built into Node (`node:sqlite`). No database server is needed.

## Option A — Docker (recommended for a server)

1. Copy `.env.example` to `.env` if you want to set values. Leave it empty for defaults.
2. Start the application:
   ```
   docker compose up -d --build
   ```
3. Read the first-run setup code in the logs:
   ```
   docker compose logs terminal-panel
   ```
4. Open `http://127.0.0.1:4100/login.html` and create the owner account. Use your own
   username and password. Do not use admin/admin.

The container stores data in the volume `terminal-data` mounted at `/data`.
Without that volume, the database and the master key are lost when the container is
removed or redeployed.

Inspect the image only if you want to:
```
docker compose exec terminal-panel id
```
The image does not include credentials, real databases or private keys.

## Option B — Local Node.js

```
cd panel
npm ci
node server.js
```

Data goes to `panel/data/` by default. Set `TERMINAL_DATA_DIR` to change it.
Use `TERMINAL_SETUP_TOKEN` to choose a fixed one-time setup code instead of the random one.

## After installation

- Check the dashboard. Missing data shows an unavailable state, not fake values.
- Create a first backup in Settings -> Backup management.
- Keep the master key (`TERMINAL_MASTER_KEY` or `/data/master.key`) separate from backups.
- See `docs/CONFIGURATION.md` for all variables and `docs/BACKUP.md` for backup rules.

## Docker build status

The Dockerfile and compose file are written for a non-root runtime and a persistent `/data`
directory. The image build was **not executed** in the authoring environment because Docker
was not available there. Treat the build as unverified until `docker build` or CI passes.
