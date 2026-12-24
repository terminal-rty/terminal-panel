# Rollback

An application rollback does not reverse database migrations. Treat rollback as:
code back + database back to the matching backup.

## Rollback steps

1. Stop the panel.
2. Restore the pre-upgrade backup:
   ```
   cd panel
   node scripts/restore.mjs <pre-upgrade-backup.db> --overwrite
   ```
   This validates the backup and copies the current database to `<dataDir>/recovery/` first.
3. Start the previous application version:
   - Docker: check out the previous release source, then `docker compose build && docker compose up -d`.
   - Node: `cd panel && npm ci && node server.js` on the previous source.
4. Sign in and check the version on the dashboard.
5. Keep the failed database copy in `recovery/` until you no longer need it.

## When a database restore is not needed

If the release notes say "no schema change", code rollback alone is usually enough.
The dashboard already shows that guards are preserved. When in doubt, restore the backup.

## Limits

- Data written after the backup is lost when you restore it. Export what you need first
  (servers and users are visible in the panel; certificates or notes are not stored elsewhere).
- Never use `docker compose down -v` for a rollback; it deletes the data volume.
