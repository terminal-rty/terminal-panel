# Restore

Restore is a local administrative action. The web panel does not restore over its live
database. Stop the panel first.

## Steps

1. Stop the panel:
   - Docker Compose: `docker compose stop`
   - Node: press Ctrl+C in the server terminal.
2. Make sure you have the backup file and the matching master key.
3. Run the restore script. It validates the backup before it changes anything:
   ```
   cd panel
   node scripts/restore.mjs /data/backups/terminal-backup-YYYY-MM-DDTHH-MM-SS-sssZ.db --overwrite
   ```
   Default target: `<dataDir>/terminal.db`. Use `--target <db>` for a different path.
   Use `--recovery-dir <dir>` for a different recovery folder (default `<dataDir>/recovery`).
4. The current database is copied to `<dataDir>/recovery/pre-restore-<time>.db` before it is replaced.
5. Start the panel and check login, servers, inbounds and users.
6. Check the active schema version in the dashboard or with the script output. The panel
   applies newer migrations on start if the backup is older.

Options:
```
node scripts/restore.mjs --help
```

## An isolated test restore

To check a backup without touching real data, restore it to a new path:
```
node scripts/restore.mjs <backup-file> --target /tmp/restore-check/terminal.db --overwrite
```
The automated test `panel/test/backup.test.js` does the same with temporary folders.

## Safety rules

- Without `--overwrite`, the script refuses to replace an existing database.
- A backup that fails the integrity check is never restored.
- Never restore a backup from an untrusted source.
- If the master key does not match the backup, login and encrypted credentials will not work.
  Stop and restore the original key; do not create a new database over the old one.
