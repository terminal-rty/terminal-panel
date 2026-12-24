# Troubleshooting

## The server will not start: "TERMINAL_MASTER_KEY is missing but an existing database was found"

The database needs its original key. Provide the same `TERMINAL_MASTER_KEY` value or restore
`<dataDir>/master.key` from your secure copy. Do not create a new key for an old database:
encrypted server credentials would become unreadable.

## First-run setup code is unknown

Look at the server start logs. The random code is printed there. If you set
`TERMINAL_SETUP_TOKEN`, use that value. The setup code only works until the first owner exists.

## Port already in use

Set `PORT` or `TERMINAL_PORT` to another port, or stop the process that uses 4100.

## Data disappears after redeploy

The database and the master key are in the data directory. On Docker/Railway/Render, mount a
persistent volume at `/data`. Without one, the data is lost on redeploy.

## Backups are missing after redeploy

Backups live in `<dataDir>/backups` (or `TERMINAL_BACKUP_DIR`). They must be on the same
persistent volume, or copied to separate storage.

## "Backup integrity check failed"

The backup file is unreadable or truncated. Do not restore it. Use another backup and check
disk space. The panel shows the real result from `PRAGMA integrity_check`.

## Restore fails with "Target database already exists"

Stop the panel and pass `--overwrite` to `panel/scripts/restore.mjs`. The current database is
copied to the recovery folder first.

## Login loop or expired session

Sessions expire after `TERMINAL_SESSION_TTL_MS` (default 12 hours). Sign in again. Behind an
HTTPS proxy, set `TERMINAL_PUBLIC_URL=https://...` or `TERMINAL_SECURE_COOKIES=1` so cookies
are marked Secure correctly.

## SSH test says the target is blocked

Private, loopback, link-local, CGNAT and metadata addresses are blocked by design.
Only add a trusted host to `TERMINAL_SSH_ALLOWED_HOSTS` when you really need it.

## UI tests skip

The Playwright browser is not installed. Run `cd panel && npx playwright install chromium`
(or `--with-deps chromium` on Linux) to run `ui.test.js` and `responsive.test.js`.

## Docker build unverified

Run `docker build -t terminal-panel .` and check the output. This environment had no Docker.
