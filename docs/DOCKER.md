# Docker

The root `Dockerfile` packages only TERMINAL Panel (`panel/`). VPS Hunter is not in the image.

## Build and run

```
docker build -t terminal-panel .
docker run -d --name terminal-panel \
  -p 127.0.0.1:4100:4100 \
  -v terminal-data:/data \
  terminal-panel
```

Or with Compose: `docker compose up -d --build` (ports bound to localhost by default).

## Image properties

- Base: `node:22-bookworm-slim`.
- Dependencies: `npm ci --omit=dev` installs only `ssh2`. Playwright is not in the image.
  The image also installs `bash`, `ca-certificates`, `curl` and `unzip` so the opt-in local
  Xray installer (`TERMINAL_LOCAL_XRAY=1`) can download and verify the pinned release as the
  non-root runtime user.
- Runtime user: the image adds a non-root `node` runtime user and switches to it before start.
- Local Xray host: disabled by default; set `TERMINAL_LOCAL_XRAY=1` and optionally
  `TERMINAL_LOCAL_XRAY_PORT` (default `443`). Binary, configs, PID and logs live under
  `/data/xray` on the mounted volume; configured local nodes restart automatically on panel
  startup if the previous container's process is gone. The Xray listener port must be published
  (for example `-p 443:443/tcp`) or exposed through the provider's TCP proxy. If the public port
  differs from the internal listener port, set the optional **Public port** field on the local
  server so generated links use the public port.
- One-click provisioning (used by the Railway template): set `TERMINAL_LOCAL_XRAY_AUTO=1` together
  with `TERMINAL_LOCAL_XRAY=1` and either `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT`
  or Railway's `RAILWAY_TCP_PROXY_DOMAIN`/`RAILWAY_TCP_PROXY_PORT`. On startup the panel creates
  `Local Node` and runs AUTO setup while it has no inbound. `TERMINAL_SETUP_MODE=open` removes the
  setup code for the first owner account and closes after that account exists; create the owner
  immediately on a fresh deployment. See `docs/HOSTING.md`.
- Port: `4100`, configurable through `PORT` or `TERMINAL_PORT` at run time.
- Data directory: `/data` (mode 700), configurable through `TERMINAL_DATA_DIR`.
- No `VOLUME` instruction (Railway rejects it). Attach a volume in the host settings.
- Graceful shutdown: the app stops timers and closes the HTTP server and database on SIGTERM/SIGINT.
  Compose uses `init: true` and a 20 second stop grace period.

## Stop, restart, remove

```
docker compose stop            # stops, keeps container and data
docker compose start           # starts again
docker compose restart         # restart without removing the container
docker compose down            # removes container and network; the volume stays
docker compose down -v         # WARNING: removes the data volume (database, master key, backups)
```

Do not run `down -v` unless you have a verified backup and the master key.

## Health check

`GET /login.html` returns 200 when the panel is up. The compose health check uses Node's
built-in `fetch` because the image has no curl or wget.

## Installer (Docker mode)

On a Linux VPS with a running Docker daemon, the root `install.sh` can build and run the image
automatically:
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --mode docker --public-host YOUR_SERVER_IP
```
It creates the container `terminal-panel` from `terminal-panel:local`, mounts the named volume
`terminal-panel-data` at `/data`, writes `/etc/terminal-panel/terminal-panel.env` (root-only mode
600), publishes the panel port and Xray TCP port, enables the local Xray node and waits for
`/login.html`. Defaults: panel TCP `4100`, Xray TCP `24443`. The installer never changes firewall
rules. Read the setup code with `docker logs terminal-panel`. Local script tests cover the Docker
mode config, port mappings, fake-Docker flow, health check and config preservation; a real Docker
install is covered by a CI step that has not run yet, and the authoring sandbox has no Docker. See
`docs/INSTALLATION.md`.

## Verification status

Verified on GitHub-hosted CI (run `51759877196`, 2026-12-25): image build, non-root runtime user,
`docker compose up -d --build` with test-only data, `GET /login.html` = 200, isolated owner setup,
`docker compose restart`, health after restart, `needsSetup:false`, `/data` mode 700,
`/data/terminal.db` and `/data/master.key` present, then `docker compose down -v`.
The local authoring sandbox has no Docker, so local Docker commands were not run.
