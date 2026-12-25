# TERMINAL Panel

Independent web panel for managing VPS servers and VPN access. Built with Node.js, SQLite
and plain JavaScript, HTML and CSS. No framework.

[فارسی](README.fa.md)

## Features

- Mobile-first design: green/black dark theme, green/white light theme and system default.
- Persian RTL and English LTR with local fonts (Vazirmatn, Space Grotesk, Space Mono).
- Secure first-run setup with a one-time code and an owner-chosen password. No default admin account.
- Server registry with SSH connection tests, AUTO Xray setup and PRO VLESS + REALITY inbounds.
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
root is a separate product with its own version (`1.4.0`). There is no automated installer and no
one-command install; `docs/INSTALLATION.md` lists the supported methods.

## Limits

- Xray install and apply are tested with a local simulator only, not on a real VPS.
- The Docker image build was not executed in the authoring environment. Run `docker build` before real use.
- The web UI does not restore backups. Use `panel/scripts/restore.mjs` with the panel stopped.
- VPS Hunter is a separate product and is not part of this panel release.

## License

Project code is licensed under the MIT License; see `LICENSE`. Local fonts are under SIL OFL 1.1 and keep their own terms; see `panel/public/fonts/README.md`.
