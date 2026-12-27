# Installation

TERMINAL Panel is an independent Node.js web application. It does not need VPS Hunter.

## Installer status (read this first)

- **`install.sh` at the repository root is the Linux VPS installer.** It works on systemd hosts
  (installs a pinned Node.js runtime and a `terminal-panel.service`) or Docker hosts (builds the
  root `Dockerfile` and runs a container with a persistent volume).
- **Cloud paths:** the one-click Railway template, the no-card Selfhost.dev, Natbox.io, Weeny Cloud,
  KmerHosting, Vertex Nodes, MS HOST, Solare and CreateOS paths, and the Oracle Cloud Always Free
  Terraform stack (all in Option C below). The Oracle stack reuses `install.sh --mode systemd` with
  Caddy HTTPS and requires card verification at signup; it is not a no-card option.
- The installer is idempotent: re-running updates the app while preserving the existing
  configuration and data. It never changes firewall rules, never creates a default admin account
  and never prints the generated master key.
- Run the installer as root. Review it first when possible:
  ```
  curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
  less install.sh
  sudo bash install.sh --public-host YOUR_SERVER_IP
  ```
  Or use the one-command form:
  ```
  curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh | sudo bash -s -- --public-host YOUR_SERVER_IP
  ```
  The raw `install.sh` URL is live on `main` (merged via PR #10).

## Supported environments

| Environment | Status | Notes |
| --- | --- | --- |
| Linux VPS with systemd or Docker (`install.sh`) | Implemented; local test-root checks pass, live VPS run not yet verified | Root required; installs/uses Node 22.13+ or Docker; `--setup-mode token` (default) or `open`; see "One-command VPS install" below. |
| Oracle Cloud Always Free (root Terraform stack + Resource Manager) | Implemented; local Terraform/Caddy/script validation only, no live Oracle deployment | Creates an Always Free AMD Micro VM with Ubuntu 24.04, Caddy direct-IP HTTPS, host/cloud firewall rules and `install.sh --setup-mode open`; **card verification required at signup, not a no-card option**; see `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md`. |
| Selfhost.dev (GitHub Dockerfile app + public TCP port) | PARTIALLY_SUPPORTED; official docs/API reviewed, not deployed live | $5 welcome credit without a card (EU 2 GB server ≈ $0.46/day, ~10–11 days); HTTPS platform URL or custom domain; public TCP port e.g. `24443`; **single-container GitHub deploys have no persistent `/data` volume** and lose data on recreate/redeploy; billing continues hourly until the project is deleted. See `docs/HOSTING.md`. |
| Natbox.io one-month free trial VPS | DOCUMENTED; terms/docs reviewed, no trial claimed or live run | Root SSH VPS with 256 MB RAM / 0.5 core / 3 GB SSD / 100 GB transfer, EU, 5 forwarded IPv4 ports (first maps to internal SSH 22; others keep the same port number) plus IPv6 `/80`; own-domain HTTPS via Domains tab and Caddy; run `install.sh --mode systemd`; private personal VPN allowed, public/open proxy banned; limited slots via Telegram; light/test use only. See `docs/HOSTING.md`. |
| Weeny Cloud trial/free tier | DOCUMENTED; docs/AUP reviewed, no account or deployment | No card: 7-day full-size trial then free 1 vCPU / 1 GB / 10 GiB / 50 GB outbound; root SSH and persistent disk; trial stays awake and supports direct TCP/UDP ports; free tier sleeps after 30 quiet minutes and closes direct TCP/UDP ports. See `docs/HOSTING.md`. |
| KmerHosting Free VPS | PARTIALLY_SUPPORTED; official docs reviewed, no request/deployment | No card, $0 indefinitely: 1 vCPU / 256 MB RAM / 3 GB disk / 3 GB monthly traffic, France LXC, one per account after approval. Only one shared TCP port (SSH) plus UDP; own-domain HTTPS via Domains tab; no extra raw TCP port, so built-in Local Node VLESS + REALITY cannot be exposed directly. Dashboard/remote-server use only. See `docs/HOSTING.md`. |
| Vertex Nodes free Proxmox KVM | DOCUMENTED; official docs/terms reviewed, no account/deployment | No card, Discord login: 4 GB RAM / 2 vCores / 50 GB disk, **IPv6-only by default** (IPv4 costs 2,500 BOLTs; $5+ top-up for upgrades), LA/Chicago/Amsterdam subject to capacity; root SSH/systemd/Docker/WireGuard/Tailscale; no explicit VPN/proxy ban found. See `docs/HOSTING.md`. |
| MS HOST Free Docker tier | PARTIALLY_SUPPORTED; docs/FAQ reviewed, no deployment | No card; `Free /1 Month`, 1 project, 0.2 vCPU / 512 MB RAM / 5 GB, GitHub Docker deploy with automatic HTTPS/custom domain; Free-tier volume/raw-TCP availability unconfirmed; data outside volumes may be lost on redeploy. See `docs/HOSTING.md`. |
| Solare free Dawn plan | DOCUMENTED; site/TOS reviewed, no account/deployment | Signup says no card required; KVM VPS with root access, specs shown only after signup; shared node address with dashboard-assigned ports; TOS says free is never lifetime and may be reduced/suspended/deleted; AUP bans open proxies and VPN exit points for others; private-VPN/panel suitability unconfirmed. See `docs/HOSTING.md`. |
| CreateOS Deploy Free tier | DOCUMENTED; official docs/llms.txt reviewed, no deployment | Docs claim no-card self-serve Free tier: $0 with 500 initial credits, up to 1 core / 2 GB RAM / 5 domains / 1 replica; GitHub/Docker/upload/template deploy with default subdomain; always-on, persistent volumes, raw TCP and credit expiry unconfirmed. Separate Free Sandbox is ephemeral/HTTPS-only and unsuitable. See `docs/HOSTING.md`. |
| Linux or macOS with Node.js 22.13+ | Supported; verified locally with Node 24.22.1 | Easiest for testing. |
| Windows with Node.js 22.13+ | Supported by Node.js; not tested here | Use the same commands in PowerShell or a terminal. |
| Docker / Docker Compose (Linux host, VPS, cloud) | Verified in GitHub Actions CI and Railway | Build and compose startup passed in CI; Docker is not installed in the authoring sandbox. |
| Cloud dashboard hosts (Railway, Selfhost.dev, Render, Lucity, MS HOST, CreateOS) and free VPS trials (Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, Solare) | Railway VERIFIED (panel + local Xray node + one-click template); all no-card providers documented from official sources only (Selfhost.dev/KmerHosting/MS HOST partially supported; Natbox.io/Weeny Cloud/Vertex Nodes/Solare/CreateOS documented); Render/Lucity documented only | See `docs/CLOUD-HOSTING.fa.md` and `docs/HOSTING.md`. |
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
- `TERMINAL_SETUP_MODE` — default `token` (setup code required); `open` lets the first visitor
  create the owner on a fresh deployment without a code and closes permanently afterward. The
  installer sets this with `--setup-mode token|open`.
- `PORT` / `TERMINAL_PORT` — HTTP port. Default `4100`.
- `TERMINAL_HOST` — listen address. Default `127.0.0.1`; Docker sets `0.0.0.0`.
- `TERMINAL_PUBLIC_URL` — public HTTPS base URL for subscription links.

Never commit `panel/.env`, `.env`, `panel/data/`, databases, keys or logs.

## One-command VPS install (`install.sh`)

Target environment: Ubuntu/Debian-like Linux with `systemd` (installer adds missing base packages
through `apt-get`, `dnf` or `yum`); other systemd Linux distributions should work too. Docker mode
needs a working Docker Engine and daemon. The installer must run as root and needs outbound HTTPS
for the GitHub source archive, Node.js (`nodejs.org`, checksum verified) and npm packages; the panel
later downloads the pinned Xray release when it starts the Local Node. Real systemd service startup
and real Docker-mode execution were not run in the authoring sandbox (see the verification note
below).

Quick install (reviewing first is recommended):

```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --public-host YOUR_SERVER_IP
```

One-command form:

```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh \
  | sudo bash -s -- --public-host YOUR_SERVER_IP
```

`--public-host` is the server public IPv4 or domain used in VPN links. It can be omitted when the
installer can detect the public IPv4 automatically; pass it explicitly if auto-detection fails or
the server is behind NAT/a domain is preferred. The command `install.sh` is available after this
branch is merged to `main`; until then use `--source-dir` from a local checkout.

What the installer does:

1. Selects `systemd` mode when systemd is running, otherwise uses Docker if its daemon is reachable
   (`--mode systemd` or `--mode docker` overrides auto-selection).
2. Downloads the source archive from GitHub over HTTPS and extracts only the panel/support files.
3. In systemd mode: installs production dependencies from `panel/package-lock.json` with scripts
   disabled, downloads pinned Node.js `22.13.1` (or reuses an installed runtime at
   `/opt/terminal-panel/runtime/node`) with SHA-256 verification, creates the `terminal-panel`
   system user, installs the app in `/opt/terminal-panel/app`, data in
   `/var/lib/terminal-panel` (mode 700), creates `/etc/systemd/system/terminal-panel.service` with
   sandboxing, enables and starts it, and checks `GET /login.html` returns 200.
4. In Docker mode: builds `terminal-panel:local` from the root `Dockerfile` (production dependencies
   are installed inside the image), mounts the named volume `terminal-panel-data` at `/data`,
   publishes the panel and Xray TCP ports, and waits for the health check.
5. On first install writes `/etc/terminal-panel/terminal-panel.env` (root-only mode 600) with a
   random 32-byte base64 `TERMINAL_MASTER_KEY`, `NODE_ENV=production`,
   `TERMINAL_SETUP_MODE=token` (or `open` when `--setup-mode open` is passed), `TERMINAL_LOCAL_XRAY=1`,
   `TERMINAL_LOCAL_XRAY_AUTO=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_PUBLIC_HOST` and
   `TERMINAL_LOCAL_PUBLIC_PORT`. It never prints the master key and never creates an admin account.
6. Prints the panel URL, ports, configuration/data paths, the log command for the one-time setup
   code, and a reminder that firewall rules were not changed.

Options:

| Option | Default | Purpose |
| --- | --- | --- |
| `--public-host HOST` | auto-detected public IPv4 | Public IPv4 or domain for the local VLESS + REALITY node and links. |
| `--panel-port PORT` | `4100` | Panel HTTP port (1024-65535; must differ from Xray ports and 10085). |
| `--xray-port PORT` | `24443` | Xray VLESS + REALITY TCP listener inside the host/container. |
| `--xray-public-port PORT` | same as `--xray-port` | Public port for links when a provider/NAT maps a different external port. |
| `--bind ADDRESS` | `0.0.0.0` | Panel bind address. Use `127.0.0.1` together with a reverse proxy. |
| `--public-url URL` | empty | Public base URL such as `https://panel.example.com` (no path or query; a trailing slash is trimmed). Enables secure cookies when it starts with `https://`. |
| `--setup-mode MODE` | `token` | `token` requires the one-time setup code; `open` allows the first visitor to create the owner on a fresh deployment without a code. Open closes permanently after the first owner exists; use it only for automated fresh deployments and create the owner immediately. Re-runs preserve the existing setup mode. |
| `--mode MODE` | `auto` | `auto`, `systemd` or `docker`. On re-run, `auto` keeps the existing config's mode. |
| `--source-dir DIR` | empty | Install from a local checkout instead of downloading GitHub. |
| `--source-url URL` | GitHub `main` archive | Advanced: HTTPS archive URL/mirror. |
| `-h`, `--help` | | Show all options. |

First run and login:

```
# systemd mode
journalctl -u terminal-panel -n 100 --no-pager | grep -F "First-run setup code"

# Docker mode
docker logs terminal-panel 2>&1 | grep -F "First-run setup code"
```

Open `http://YOUR_SERVER_IP:4100/login.html` (or the reverse-proxy URL), enter the one-time setup
code, choose your own owner username and strong password, and sign in. Wait until **Servers**
shows **Local Node** online; it is created automatically and AUTO setup installs Xray, builds the
VLESS + REALITY inbound and default user. Then open **Users** and copy the default VLESS link or
QR code. If the panel already has an owner, the setup code is not printed; sign in normally.

Security and firewall:

- The installer does **not** modify `ufw`, `firewalld`, `iptables`, nftables or cloud security
  groups. Open TCP `4100` (panel) and TCP `24443` (VLESS + REALITY) in your VPS firewall and
  provider security group, or change the ports with the options above.
- The panel listens over plain HTTP by default. For internet-facing use, put HTTPS in front with
  Caddy/Nginx, set `--bind 127.0.0.1 --public-url https://panel.example.com` (and proxy to
  `127.0.0.1:4100`), or access it through an SSH tunnel. Plain HTTP sends the login password
  without transport encryption.
- The default `TERMINAL_SETUP_MODE=token` requires the setup code from the service logs; it stops
  working after the owner exists. Passing `--setup-mode open` removes the code for a fresh
  automated deployment (the Oracle stack does this), but the first visitor can claim the panel, so
  create the owner immediately; it returns `409` permanently once an owner exists. There is no
  default admin/admin account.
- The master key is stored only in the root-only environment file. Back it up separately from
  panel backups; without it, encrypted server credentials in backups cannot be decrypted.
- The local Xray node and its configs/logs live under the data directory (`/var/lib/terminal-panel`
  in systemd mode or `/data` in the Docker volume).

Updates and removal:

- Re-run the installer to update the application. Existing `/etc/terminal-panel/terminal-panel.env`
  and all panel data are preserved; port/bind/public-host/public-url/setup-mode options passed on
  that re-run are ignored with a warning. To change settings, edit the env file: in systemd mode edit
  `PORT`/`TERMINAL_HOST`/other values and run `systemctl restart terminal-panel`; in Docker mode
  edit the env file and re-run the installer (the panel container always listens internally on
  `4100`, so change the host panel port or bind through the `# TERMINAL_INSTALL_PANEL_PORT=` /
  `# TERMINAL_INSTALL_PANEL_BIND=` lines in the env file). `--mode auto` on a re-run keeps the
  existing config's mode. Do not switch mode on an existing config; back up data and remove
  `/etc/terminal-panel` first if you really want to switch modes.
- Systemd removal: `sudo systemctl disable --now terminal-panel`, remove
  `/etc/systemd/system/terminal-panel.service`, `/opt/terminal-panel` and
  `/etc/terminal-panel` after backing up. Keep `/var/lib/terminal-panel` if you may restore data.
- Docker removal: `docker rm -f terminal-panel && docker image rm terminal-panel:local`;
  `docker volume rm terminal-panel-data` permanently deletes the database, master key and backups,
  so only run it after a verified backup.
- The installer was checked locally with isolated test roots, CLI validation, configuration
  preservation, permissions, an installed-app startup/no-Xray smoke test, a full systemd-mode
  test-root install (GitHub source archive + Node 22.13.1 runtime checksum + dependency install)
  and a Docker-mode flow with a fake Docker CLI (`scripts/test-install.sh`). A live VPS systemd
  run and a real Docker-mode install are not verified in the authoring environment; they should
  be run once on a disposable VPS (and the CI Docker-installer step) before relying on them for
  production.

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

For a Linux VPS, the root `install.sh` automates this flow (systemd or Docker, local Xray node
and token setup included); see `docs/INSTALLATION.md`. Manual methods remain available below.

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

For a no-card account with free credit, Selfhost.dev gives a **$5 welcome credit at signup without a
card** during its launch offer. Create a project with the smallest 2 GB server in an EU region
(observed 2026-12-27: `cpx11` ≈ $0.0192/hr ≈ $0.46/day, so $5 lasts about 10–11 days; the console
price is authoritative), add a GitHub repository app for `terminal-rty/terminal-panel` branch
`main` with build pack `Dockerfile`, Dockerfile path `Dockerfile` and port `4100`, set the env vars
`PORT=4100`, `TERMINAL_SECURE_COOKIES=1`, `TERMINAL_LOCAL_XRAY=1`,
`TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_XRAY_AUTO=1`,
`TERMINAL_LOCAL_PUBLIC_HOST=<project server public IP>`, `TERMINAL_LOCAL_PUBLIC_PORT=24443` and
optionally `TERMINAL_SETUP_MODE=open` **before the first deploy**, and add a public TCP port host
`24443` → container `24443`. Open the generated HTTPS URL at `/login.html` and wait for Local Node
and AUTO. **Important:** single-container GitHub deploys on Selfhost.dev have no persistent `/data`
volume; the database, master key, users, Xray files and backups are lost on any container
recreation/redeploy (including env/build changes). Project servers bill hourly until the project is
deleted; promotional-credit-only accounts are deleted at zero balance. This path was documented from
official docs/API only and not live-tested. Full steps and caveats are in `docs/HOSTING.md` and
`docs/CLOUD-HOSTING.fa.md`.

For a no-card trial VPS with root SSH, Natbox.io offers a one-month trial (256 MB RAM, 3 GB disk,
limited slots via Telegram) and Weeny Cloud offers a 7-day full-size trial before a free tier that
sleeps and closes direct TCP ports. Use `install.sh --mode systemd` with Caddy for Natbox.io; see
`docs/HOSTING.md` for exact limits and the Natbox forward-port/AUP rules.

More no-card options (all documented only, official docs/terms reviewed 2026-12-27; none live-tested):
- **KmerHosting Free VPS**: $0 indefinitely, 1 vCPU / 256 MB RAM / 3 GB disk, France LXC, one per
  account after approval. Own-domain HTTPS via Domains tab can proxy to the internal panel port, but
  Free has no extra raw TCP port; built-in Local Node VLESS + REALITY cannot be exposed directly
  (dashboard/remote-server use only; manual WireGuard on the UDP port is not panel-managed).
- **Vertex Nodes**: Discord login, free Proxmox KVM 4 GB / 2 vCores / 50 GB, root SSH/systemd/
  Docker/WireGuard/Tailscale; **IPv6-only by default** (own AAAA domain/Caddy or buy IPv4 with
  BOLTs), subject to capacity; no explicit VPN/proxy ban found.
- **MS HOST Free Docker**: Free /1 Month, 0.2 vCPU / 512 MB RAM / 5 GB; GitHub Dockerfile deploy
  with automatic HTTPS; Free-tier volume and public raw TCP availability are unconfirmed.
- **Solare**: free Dawn KVM VPS with no card at signup; specs and assigned ports shown only in the
  dashboard, free is never lifetime, and AUP bans open proxies/VPN exit points for others.
- **CreateOS Deploy Free**: $0 with 500 initial credits per docs, up to 1 core / 2 GB RAM, 5
  domains; persistence, always-on, raw TCP and credit expiry are unconfirmed (the separate Free
  Sandbox is ephemeral/HTTPS-only and unsuitable).

Always verify current limits, persistence, ports and terms in the provider dashboard before relying
on them; see `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md`.

For a free 24/7 VM that does not sleep, the repository root is an Oracle Cloud Always Free
Terraform stack for Oracle Resource Manager (**card verification required at signup**):

[![Deploy to Oracle Cloud](https://oci-resourcemanager-plugin.plugins.oci.oraclecloud.com/latest/deploy-to-oracle-cloud.svg)](https://cloud.oracle.com/resourcemanager/stacks/create?zipUrl=https%3A%2F%2Fgithub.com%2Fterminal-rty%2Fterminal-panel%2Farchive%2Frefs%2Fheads%2Fmain.zip)

It creates an Always Free AMD Micro instance in your home region, opens the needed cloud/host
firewall ports, runs `install.sh --mode systemd --bind 127.0.0.1 --public-url https://IP
--setup-mode open`, and serves HTTPS through Caddy with a Let's Encrypt direct-IP certificate. See
`docs/HOSTING.md` and the Persian walkthrough `docs/CLOUD-HOSTING.fa.md` for signup/home-region,
card-verification, capacity, idle-reclamation and IP-change caveats. The stack was validated
locally only; it was not deployed to a live Oracle account and Let's Encrypt IP certificate issuance
was not live-tested. It downloads `install.sh` from `main`, where the installer is now live (PR #10).

For other providers, use the root `Dockerfile` on a host that runs containers and provides a
persistent disk or volume mounted at `/data`. Read `docs/CLOUD-HOSTING.fa.md` (Persian) and
`docs/HOSTING.md` before you choose; Render, Lucity, Fly.io, Selfhost.dev, Natbox.io, Weeny Cloud,
KmerHosting, Vertex Nodes, MS HOST, Solare and CreateOS were not tested live with this panel.

## First-run setup

1. Start the application and read the setup code from the logs (or use `TERMINAL_SETUP_TOKEN`).
   With the opt-in `TERMINAL_SETUP_MODE=open` / `--setup-mode open` on a fresh deployment, the
   setup code field is hidden; this only works before the first owner exists.
2. Open `/login.html` and enter the setup code (not needed in open mode).
3. Choose your own username and a strong password. There is no default `admin/admin` account.
4. The setup code and open setup stop working after the first owner account is created.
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
backup, copy backup and master key to safe places, replace the source or re-run `install.sh`
(which updates `/opt/terminal-panel/app` or rebuilds the Docker image while keeping
`/etc/terminal-panel/terminal-panel.env` and data), check the dashboard version and create a new
backup. Version numbers: TERMINAL Panel uses `VERSION` and `panel/package.json` (`0.1.0` now);
Free VPS Hunter has its own version (`1.4.0`), see `docs/VERSIONING.md`.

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
| Installer checks | `sudo bash scripts/test-install.sh` runs syntax, argument, permission, idempotency and installed-app smoke checks in temporary roots without touching the host. |
| Installer did not detect public IP | Re-run with `--public-host YOUR_SERVER_IP`. |
| Panel health check failed after install | Inspect `journalctl -u terminal-panel -n 100 --no-pager` or `docker logs terminal-panel`; check ports and that `/login.html` returns 200. |
| Local Node stays offline | Wait for the Xray download; check service logs and that outbound HTTPS to GitHub releases works. Open the Xray TCP port in the firewall. |
