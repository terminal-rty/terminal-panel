# TERMINAL Panel

Independent web panel for managing VPS servers and VPN access. Built with Node.js, SQLite
and plain JavaScript, HTML and CSS. No framework.

[فارسی](README.fa.md)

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

## Features

- Mobile-first design: green/black dark theme, green/white light theme and system default.
- Persian RTL and English LTR with local fonts (Vazirmatn, Space Grotesk, Space Mono).
- Secure first-run setup with a one-time code and an owner-chosen password; optional one-click open
  setup for fresh cloud deployments. No default admin account.
- Server registry with SSH connection tests, AUTO Xray setup and PRO VLESS + REALITY inbounds.
- Built-in local Xray node on the panel host (Railway one-click template or Docker) without SSH/systemd.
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
- [Hosting compatibility](docs/HOSTING.md) · [Cloud hosting (Persian)](docs/CLOUD-HOSTING.fa.md) · [Versioning](docs/VERSIONING.md) · [Acceptance matrix](docs/ACCEPTANCE-MATRIX.md) · [Panel details](panel/README.md)

## Version

TERMINAL Panel version: `0.1.0` (`VERSION`, `panel/package.json`). Free VPS Hunter in the workspace
root is a separate product with its own version (`1.4.0`). There is no local shell installer script
(`docs/INSTALLATION.md` lists local methods); the Railway deploy button above is the one-click cloud path.

## Limits

- The local Xray node and full one-click Railway template flow are verified live on Railway; remote
  VPS Xray install/apply over SSH is tested with a local simulator, not on a real VPS.
- Docker build and compose startup are verified in GitHub Actions CI and a Railway deployment; Docker
  is not installed in the authoring sandbox.
- Render, Lucity and Fly.io are documented but were not tested live.
- The web UI does not restore backups. Use `panel/scripts/restore.mjs` with the panel stopped.
- VPS Hunter is a separate product and is not part of this panel release.

## License

Project code is licensed under the MIT License; see `LICENSE`. Local fonts are under SIL OFL 1.1 and keep their own terms; see `panel/public/fonts/README.md`.
