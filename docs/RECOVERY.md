# Recovery

Use this guide when something goes wrong. Pick the case that matches.

## Case 1 — Lost or forgotten owner password

1. Stop the panel.
2. Restore the latest healthy backup with `panel/scripts/restore.mjs` (see `docs/RESTORE.md`).
3. Start the panel and sign in with the password from the time of the backup.
4. Change the password in Settings.

There is no password reset by email. The owner password only exists as a scrypt hash in the database.

## Case 2 — Corrupt or missing database

1. Stop the panel.
2. Move the broken `terminal.db` (and `-wal`, `-shm` files) out of the data folder.
3. Restore a validated backup. The script checks `PRAGMA integrity_check` first.
4. If the backup is older than your data, check the recovery folder for `pre-restore-*.db`.

## Case 3 — Missing master key

The server refuses to start when a database exists but no key is found. This prevents silent
data loss. Provide the original `TERMINAL_MASTER_KEY` value or restore `master.key` from your
separate secure copy. A new key cannot decrypt old server credentials.

## Case 4 — Failed upgrade

See `docs/ROLLBACK.md`. Restore the pre-upgrade backup if the database changed incompatibly.

## Case 5 — Storage is not persistent on a hosted platform

The dashboard shows a storage warning. Attach a persistent volume at `/data` before you add
real servers. Then restore the last backup you copied elsewhere. Data created without a
volume is gone after redeploy.

## Case 6 — Exposed server or lost server

1. Remove the server from the panel (it deletes the encrypted credentials).
2. Rotate the SSH password or key on the VPS itself.
3. Add the server again with the new credential.

## What this project does not do

- No automatic remote recovery, no remote command execution beyond the fixed panel scripts.
- No recovery of lost master keys. Keep a separate copy.
