# Backup

## What a backup contains

A backup is one consistent SQLite file made with `VACUUM INTO`. It contains the owner
account, servers, encrypted server credentials, inbounds, VPN users and settings.
It also has a sidecar `<name>.db.json` with creation time, schema version and app version.

A backup does **not** contain the master key. Encrypted credentials in the backup can only be
read with the same master key that was used when the backup was made.

## Create a backup

From the web panel: Settings -> Backup management -> Create backup. The panel asks for
confirmation, runs the backup and records a `backup.create` audit event.

From the command line (panel does not need to be stopped for this script):
```
cd panel
node scripts/backup.mjs
```

Default folder: `<dataDir>/backups` (Docker: `/data/backups`). Set `TERMINAL_BACKUP_DIR`
to change it.

## What the panel shows

- Backup count and the latest backup name, time and size (Dashboard and `/api/meta`).
- Full list in Settings -> Backup management, with time, size, app version and schema version.
- "Validate" runs `PRAGMA integrity_check` on the chosen backup and shows the real result.

Backups have no public download route. Only an authenticated owner session can list and
validate them.

## Rules that protect backups

- Backup names must match `terminal-backup-*.db`. Other names are rejected.
- A new backup never overwrites an existing file.
- The backup folder is created with mode 0700.
- Backups are never restored automatically by the web UI.

## Keep the master key separately

Store the master key (`TERMINAL_MASTER_KEY` or `/data/master.key`) in a separate secure place
from the backup files. Without the key, encrypted SSH credentials cannot be recovered. With
both, anyone can read the credentials.

## Recommended practice

- Create a backup before every upgrade.
- Copy backups off the server periodically.
- Test a restore on a copy before you need it (see `docs/RESTORE.md`).
