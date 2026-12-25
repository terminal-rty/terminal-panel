# Installation

TERMINAL Panel is an independent Node.js web application. It does not need VPS Hunter.

## Installer status (read this first)

- **There is no local shell installer script in this repository.** The one-click Railway template
  (Option C below) is the cloud deploy path; local installs use the commands below.
- The repository contains the application source, a `Dockerfile`, `compose.yaml`,
  `panel/scripts/backup.mjs`, `panel/scripts/restore.mjs`, tests and these documents.
- Installation means: choose an environment, install the prerequisites once, copy configuration
  examples if needed, start the app, and create the owner account on first run.
- No privileged remote installer, firewall change, network change or automatic download of
  remote scripts is included or recommended. Never pipe a remote script into a shell.

## Supported environments

| Environment | Status | Notes |
| --- | --- | --- |
| Linux or macOS with Node.js 22.13+ | Supported; verified locally with Node 24.22.1 | Easiest for testing. |
| Windows with Node.js 22.13+ | Supported by Node.js; not tested here | Use the same commands in PowerShell or a terminal. |
| Docker / Docker Compose (Linux host, VPS, cloud) | Verified in GitHub Actions CI and Railway | Build and compose startup passed in CI; Docker is not installed in the authoring sandbox. |
| Cloud dashboard hosts (Railway, Render, Lucity) | Railway VERIFIED (panel + local Xray node + one-click template); Render/Lucity documented only | See `docs/CLOUD-HOSTING.fa.md` and `docs/HOSTING.md`. |
| Android phone | Browser access to a running panel only | A phone browser can use the panel, but the server must run on a computer or host. This repo has no Android app. |

The panel is not a static site. Static-only hosts (for example Vercel/Netlify/Cloudflare Pages)
cannot run it because it needs a long-lived Node.js server and a writable disk.

## Prerequisites

- Node.js 22.13 or newer (the Docker image uses `node:22-bookworm-slim`). Check with `node --version`.
- `npm` (ships with Node.js). Check with `npm --version`.
- A writable data directory with enough free space for the SQLite database, the master key
  and backups (start with about 1 GB; backups grow with data).
- For Docker: a working Docker Engine and Docker Compose plugin (`docker --version`,
  `docker compose version`). Docker is not installed in the authoring environment.
- No database server is needed: SQLite is built into Node (`node:sqlite`).
- No paid service is required for local use. Hosted platforms may cost money; see the hosting doc.

## Configuration

All variables are optional for a local run. Start from the example, never commit real values.

```
cp panel/.env.example panel/.env      # optional for a local Node run
# Docker Compose reads values from your shell or an untracked root .env
cp .env.example .env                  # optional; this root example is for VPS Hunter only
```

For the panel with Docker, set variables in your shell or in a root `.env` with the panel names
from `compose.yaml` (`TERMINAL_MASTER_KEY`, `TERMINAL_SETUP_TOKEN`, `TERMINAL_PUBLIC_URL`, ...).
The full variable list is in `docs/CONFIGURATION.md`.

Important values:

- `TERMINAL_DATA_DIR` — data directory. Default `panel/data`; Docker uses `/data`.
- `TERMINAL_MASTER_KEY` — base64 of exactly 32 random bytes. If empty, the server creates
  `<dataDir>/master.key` once (mode 600) and reuses it.
- `TERMINAL_SETUP_TOKEN` — optional fixed first-run setup code. If empty, a random code is
  printed once in the start logs.
- `PORT` / `TERMINAL_PORT` — HTTP port. Default `4100`.
- `TERMINAL_HOST` — listen address. Default `127.0.0.1`; Docker sets `0.0.0.0`.
- `TERMINAL_PUBLIC_URL` — public HTTPS base URL for subscription links.

Never commit `panel/.env`, `.env`, `panel/data/`, databases, keys or logs.

## Option A — Local Node.js (verified standalone flow)

1. Get the source: unzip `terminal-panel-source.zip` (or clone the repository when available).
   The archive has the standalone layout: `panel/` plus `terminal-logo.webp` next to it.
2. Install the pinned dependencies from the lockfile:
   ```
   cd panel
   npm ci
   ```
   For a runtime-only install use `npm ci --omit=dev --ignore-scripts` (no tests/browser).
3. Start the app:
   ```
   node server.js
   ```
   The server prints `TERMINAL panel is running at http://127.0.0.1:4100` and, on first run,
   `First-run setup code: ...`.
4. Open `http://127.0.0.1:4100/login.html`.

To use a separate data directory:
```
TERMINAL_DATA_DIR=/var/lib/terminal-panel node server.js
```
Make sure the current user owns that directory. The app creates it with mode 700.

## Option B — Docker (recommended for a server)

1. Optional: copy `.env.example` values into your shell environment. Leave empty for defaults.
2. Build and start:
   ```
   docker compose up -d --build
   ```
3. Read the first-run setup code in the logs:
   ```
   docker compose logs terminal-panel
   ```
4. Open `http://127.0.0.1:4100/login.html` and create the owner account.

The container stores data in the named volume `terminal-data` mounted at `/data`.
Without that volume, the database and master key are lost when the container is removed or
redeployed. In Compose, ports bind to `127.0.0.1` by default; put a reverse proxy with HTTPS in
front before exposing it to the internet.

The image build, non-root runtime user, compose health check, setup and restart persistence pass in
the GitHub Actions `Docker build, startup, health and persistence check` job. Docker is not
installed in the authoring sandbox.

## Option C — Cloud dashboard host

The fastest path on Railway is the one-click template:

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)

It builds the root `Dockerfile`, attaches the `/data` volume, creates the HTTPS domain and TCP
Proxy, enables the local Xray node, and lets the first visitor create the owner account without a
setup code. Wait for the deployment, open the generated domain (or click **Generate Domain** with
target port `8080`), create the admin account immediately, and wait for the first dashboard load
while Xray is installed.

For other providers, use the root `Dockerfile` on a host that runs containers and provides a
persistent disk or volume mounted at `/data`. Read `docs/CLOUD-HOSTING.fa.md` (Persian) and
`docs/HOSTING.md` before you choose; Render, Lucity and Fly.io were not tested live.

## First-run setup

1. Start the application and read the setup code from the logs (or use `TERMINAL_SETUP_TOKEN`).
2. Open `/login.html` and enter the setup code.
3. Choose your own username and a strong password. There is no default `admin/admin` account.
4. The setup code stops working after the first owner account is created.
5. Sign in. The dashboard shows only real data; empty sections show an unavailable state.

## Storage requirements and permissions

- Data directory contains `terminal.db` (SQLite), `master.key` (if no env key), `backups/` and
  `recovery/` (after a restore).
- The data directory is created with mode 700; `master.key` is written with mode 600.
- The process needs read/write access to the data directory and write access to the database
  directory (SQLite WAL files live next to `terminal.db`).
- Keep the master key separate from backups. Without the key, encrypted server credentials in
  a backup cannot be decrypted.
- Persistent storage is required. An ephemeral container filesystem loses data on every
  redeploy or restart. Verified by tests: restart with the same data directory keeps the owner
  account, servers and settings.

## Restart and shutdown behavior

- Stop with `Ctrl+C` (Node) or `docker compose stop` / `docker compose restart` (Docker).
- On SIGINT/SIGTERM the server stops timers, closes the HTTP server and the database. If a
  connection blocks shutdown, it forces exit after 10 seconds.
- Compose uses `init: true` and a 20 second stop grace period.
- After a restart, data in the persistent data directory is kept and schema migrations run only
  when newer migrations exist. If the database exists and the master key is missing, the server
  refuses to start instead of creating a new key.

## Backup requirements

- Create a backup before every upgrade: Settings -> Backup management -> Create backup, or
  `node panel/scripts/backup.mjs` inside `panel/`.
- Backups are SQLite files plus a `.db.json` metadata sidecar in `<dataDir>/backups`.
- Validate a backup with the Validate button (runs `PRAGMA integrity_check`).
- Copy backups off the host regularly and keep the master key in a separate safe place.
- The web UI does not restore backups by design. See `docs/RESTORE.md`.

## Update guidance

See `docs/UPGRADE.md`. Summary: read `CHANGELOG.md` (check the database schema note), create a
backup, copy backup and master key to safe places, replace the source (new release archive or
git pull), run `npm ci` or `docker compose build`, start the app, check the dashboard version
and create a new backup. Version numbers: TERMINAL Panel uses `VERSION` and
`panel/package.json` (`0.1.0` now); Free VPS Hunter has its own version (`1.4.0`), see
`docs/VERSIONING.md`.

## Recovery guidance

See `docs/RECOVERY.md`, `docs/RESTORE.md` and `docs/ROLLBACK.md`.

- Forgotten password: restore a healthy backup locally with `panel/scripts/restore.mjs` (panel stopped).
- Corrupt database: move `terminal.db` and `-wal`/`-shm` aside, restore a validated backup; the
  current database is copied to `recovery/` before replacement.
- Missing master key: restore the original key; a new key cannot decrypt old credentials.
- Failed upgrade: restore the pre-upgrade backup and start the previous version.
- Data lost after redeploy: attach a persistent volume at `/data`, then restore your latest
  off-host backup.

## Troubleshooting

See `docs/TROUBLESHOOTING.md` for details. Quick checks:

| Symptom | Check |
| --- | --- |
| Server does not start, master key missing | Provide the original `TERMINAL_MASTER_KEY` or restore `master.key`; do not delete the database. |
| Setup code unknown | Look at the start logs, or set `TERMINAL_SETUP_TOKEN` before first start. |
| Port 4100 already in use | Set `PORT` or `TERMINAL_PORT` to a free port. |
| Data disappears after redeploy | Mount a persistent volume at `/data`; the host disk was ephemeral. |
| Login loop behind HTTPS proxy | Set `TERMINAL_PUBLIC_URL=https://...` or `TERMINAL_SECURE_COOKIES=1`. |
| Browser tests skip | Run `cd panel && npx playwright install chromium` (add `--with-deps` on Linux). |
| Docker build not checked | Run `docker build -t terminal-panel .` on a machine with Docker or trigger CI (`docs/CI.md`). |
| Local package check | `bash scripts/verify-standalone.sh` extracts `exports/terminal-panel-source.zip` and tests it in a temp folder. |
