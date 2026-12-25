# Upgrade

## Versioning

The application follows semantic versioning. The version appears in:
- `VERSION` (project root)
- `panel/package.json`
- Dashboard and Settings -> About (from `GET /api/meta`)
- `CHANGELOG.md` entries

## Before you upgrade

1. Read the release notes in `CHANGELOG.md` for the new version.
2. Check the "Database schema" note in the release entry.
3. Create a backup: Settings -> Backup management -> Create backup, or `node panel/scripts/backup.mjs`.
4. Copy the backup and the master key to separate safe places.
5. Note the current version and schema version from the dashboard.

## Upgrade

VPS installed with `install.sh`:
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh
```
Create a backup first. Re-running keeps `/etc/terminal-panel/terminal-panel.env` and all data,
replaces `/opt/terminal-panel/app` (systemd) or rebuilds the container (Docker), and restarts the
service. Do not pass different ports/host flags expecting them to update the existing config; edit
`/etc/terminal-panel/terminal-panel.env` instead (`systemctl restart terminal-panel` in systemd
mode, or re-run the installer to recreate the Docker container; in Docker mode the panel container
listens internally on 4100, so change the host panel port/bind through the env file's
`TERMINAL_INSTALL_PANEL_PORT` / `TERMINAL_INSTALL_PANEL_BIND` metadata lines). Re-running with
`--mode auto` keeps the existing mode.

Docker Compose:
```
# get the new source first (git pull or a new release archive)
docker compose build
docker compose up -d
```

Node.js:
```
cd panel
npm ci
node server.js
```

Data in `/data` (or `panel/data`) is kept. Migrations run automatically on start only for
versions newer than the stored `schema_migrations`. Migrations are additive; they do not drop
tables or columns.

## After you upgrade

1. Sign in and check the dashboard version.
2. Check storage diagnostics, servers, inbounds and users.
3. Create a new backup.

## Database schema compatibility

- Schema writes are versioned in `schema_migrations` (currently versions 1-3).
- A backup records its schema version in `<name>.db.json`.
- Upgrading the application may migrate the database. Downgrading the application does not
  reverse a migration. An older application may refuse or misread a newer schema.
- To go back to an older version, restore the pre-upgrade backup; see `docs/ROLLBACK.md`.

## Update notifications

There is no automatic update download or remote code execution. Check releases yourself.
Never run remote install scripts from an untrusted source.
