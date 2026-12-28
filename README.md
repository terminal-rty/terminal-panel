# TERMINAL Panel

Independent web panel for managing VPS servers and VPN access. Built with Node.js, SQLite
and plain JavaScript, HTML and CSS. No framework.

[فارسی](README.fa.md)

## Install on a Linux VPS (one command)

Run this on a fresh Ubuntu/Debian (or another systemd Linux) VPS as root. It installs a pinned
Node.js runtime and starts TERMINAL Panel as a systemd service; if Docker is installed and systemd
is not, it uses Docker instead.

Review first (recommended):
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --public-host YOUR_SERVER_IP
```
Or the one-command form after reviewing:
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh | sudo bash -s -- --public-host YOUR_SERVER_IP
```
`--public-host` is optional only when the server public IP can be auto-detected. The installer:
- writes a root-only `/etc/terminal-panel/terminal-panel.env` with a generated master key and
  `TERMINAL_SETUP_MODE=token` (no default password, no open setup);
- installs the app under `/opt/terminal-panel` and keeps data in `/var/lib/terminal-panel`
  (or a Docker volume `terminal-panel-data` at `/data` in Docker mode);
- enables the built-in Local Node (VLESS + REALITY on TCP port `24443` by default);
- never changes firewall rules. Open TCP `4100` (panel) and TCP `24443` (VPN) yourself.

For an internet-facing panel, put HTTPS in front (Caddy/Nginx) or bind the panel to localhost with
`--bind 127.0.0.1 --public-url https://panel.example.com`. Read the setup code from
`journalctl -u terminal-panel -n 100 --no-pager` (or `docker logs terminal-panel`), open
`http://YOUR_SERVER_IP:4100/login.html`, create your own owner account, wait for **Local Node**
and **AUTO** setup, then copy the default VLESS link or QR code from **Users**. Re-run the
installer to update; existing configuration and data are preserved. Full guide and options:
[docs/INSTALLATION.md](docs/INSTALLATION.md).

## One-click deploy on Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)

This template runs the panel and a local VLESS + REALITY Xray node in the same Railway service.
No separate VPS, SSH keys or systemd setup are required.

1. Click **Deploy on Railway** and sign in to Railway.
2. Wait for the deployment to finish. Railway creates the `/data` volume, HTTPS domain and TCP
   Proxy automatically. If no domain is shown, open **Settings → Networking → Generate Domain**
   and keep target port `8080`.
3. Open the panel domain, choose an admin username and password, and create the account. No setup
   code is required in one-click mode.
4. Wait for the first dashboard load while the panel installs Xray and prepares **Local Node**
   automatically.
5. Open **Users** and copy the default user's VLESS link or QR code.

Security and limits: open setup only works before the first owner exists and closes permanently
afterward, so create the admin account immediately after deploying. On the Railway Free plan the
service sleeps when idle and usage credit/volume limits apply. See [Hosting compatibility](docs/HOSTING.md).

## Single-port deploy on Pterodactyl / KataBump (Node.js 26, one public port)

If the server exposes only one TCP port (for example `20275`), start the root entrypoint
`node index.js`. The panel and VLESS + REALITY share that single port: the front reads the TLS
ClientHello SNI, forwards REALITY connections raw to local Xray on `127.0.0.1:<public port + 1>`
(`20276` for `20275`) and serves every other connection with the panel HTTPS server (self-signed
certificate in `data/tls/` on first start).

Upload to `/home/container`:
- `index.js`
- `panel/` (without `panel/node_modules` and `panel/data`; first start runs
  `npm ci --omit=dev --ignore-scripts` inside `panel/`)
- `terminal-logo.webp`

Set the startup command to `node index.js`. Defaults applied by `index.js` are
`TERMINAL_SINGLE_PORT=1`, `TERMINAL_HOST=0.0.0.0`, `TERMINAL_SETUP_MODE=open`,
`TERMINAL_LOCAL_XRAY=1` and `TERMINAL_LOCAL_XRAY_AUTO=1`; the public port comes from `PORT`,
`TERMINAL_PORT` or `SERVER_PORT`, falling back to `20275`. Data lives in `/home/container/data`
(persistent server files); keep it.

Open `https://YOUR_SERVER_IP:20275/login.html`, accept the self-signed certificate warning and create
the owner account immediately (open setup closes permanently after the first owner). Wait for the
first dashboard load while Xray is downloaded and the **Local Node** is provisioned, then copy the
default VLESS link or QR from **Users**. If the public host was not detected (for example
`SERVER_IP=0.0.0.0`), set `TERMINAL_LOCAL_PUBLIC_HOST` to the public IP/domain in the startup
variables, or add a local server manually with public port `20275`. All AUTO and PRO links use the
same public port `20275`; each local PRO inbound needs a unique SNI and a free internal loopback
port (not `20275`). To use your own certificate set `TERMINAL_TLS_CERT` and `TERMINAL_TLS_KEY`
together.

## Features

- Mobile-first design: green/black dark theme, green/white light theme and system default.
- Persian RTL and English LTR with local fonts (Vazirmatn, Space Grotesk, Space Mono).
- Secure first-run setup with a one-time code and an owner-chosen password; optional one-click open
  setup for fresh cloud deployments. No default admin account.
- Server registry with SSH connection tests, AUTO Xray setup and PRO VLESS + REALITY inbounds.
- Built-in local Xray node on the panel host (Linux VPS installer, Railway one-click template or
  Docker) without SSH/systemd.
- VPN users with volume, expiry, subscription links and QR codes; limits enforced on the Xray core.
- Activity log with pagination, category filter and date range.
- Backup management: create consistent SQLite backups, validate integrity, documented local restore.
- Server secrets and Xray configs encrypted at rest with AES-256-GCM.

## Run

```
cd panel
npm ci
node server.js
```

Open `http://127.0.0.1:4100/login.html`, read the setup code in the start logs and create the owner account.

With Docker:

```
docker compose up -d --build
docker compose logs -f terminal-panel
```

Data (database, master key, backups) lives in `/data`. Mount a persistent volume at `/data`.

## Test

```
cd panel && npm test
```

Browser tests skip automatically when Playwright Chromium is not installed.

## Docs

- [Installation](docs/INSTALLATION.md) · [Docker](docs/DOCKER.md) · [CI](docs/CI.md) · [Configuration](docs/CONFIGURATION.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Backup](docs/BACKUP.md) · [Restore](docs/RESTORE.md) · [Recovery](docs/RECOVERY.md) · [Upgrade](docs/UPGRADE.md) · [Rollback](docs/ROLLBACK.md)
- [Hosting compatibility](docs/HOSTING.md) · [Cloud hosting (Persian)](docs/CLOUD-HOSTING.fa.md) · [UI redesign and bug-fix prompt](docs/UI-REDESIGN-PROMPT.md) · [Versioning](docs/VERSIONING.md) · [Acceptance matrix](docs/ACCEPTANCE-MATRIX.md) · [Panel details](panel/README.md)

## Version

TERMINAL Panel version: `0.1.0` (`VERSION`, `panel/package.json`). Free VPS Hunter in the workspace
root is a separate product with its own version (`1.4.0`). For a VPS, use the `install.sh` command
above; local Node/Docker and the Railway one-click cloud path are alternatives.

## Limits

- The VPS `install.sh` script (with `--setup-mode token|open`, default `token`) is checked locally
  with test roots, fake-Docker flow and syntax/argument tests; a live run on a real VPS and its
  Docker path are not yet verified here (`scripts/test-install.sh`).
- The local Xray node and full one-click Railway template flow are verified live on Railway; remote
  VPS Xray install/apply over SSH is tested with a local simulator, not on a real VPS.
- Docker build and compose startup are verified in GitHub Actions CI and a Railway deployment; Docker
  is not installed in the authoring sandbox.
- The web UI does not restore backups. Use `panel/scripts/restore.mjs` with the panel stopped.
- VPS Hunter is a separate product and is not part of this panel release.

## License

Project code is licensed under the MIT License; see `LICENSE`. Local fonts are under SIL OFL 1.1 and keep their own terms; see `panel/public/fonts/README.md`.
