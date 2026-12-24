# DECISIONS

## D-001 Keep the single existing SQLite database and migrations (2026-12-24)

Audit pagination and backup metadata need no schema change. No new migration was added.

## D-002 Audit API stays backward compatible

`GET /api/audit` still returns `logs` as an array. It now also returns `total`, `page`,
`pageSize`, `totalPages` and `hasMore`. `limit` defaults to 25 and is clamped to 100.
Filters: `category` (fixed list), `from`, `to` (ISO time). Unknown values are ignored.
`AuditService.list(n)` keeps returning an array for existing callers (`/api/dashboard`).

## D-003 Backup management is create + list + validate only

The panel never restores over its live database from the web UI. Restoration is a
local administrative action with the panel stopped: `panel/scripts/restore.mjs`.
Reasons: an in-process overwrite of an open SQLite connection risks data loss and
needs a safe restart flow. Backup names are strictly validated (`terminal-backup-*.db`),
new backups never overwrite an existing file, and no public download route exists.

## D-004 No fake settings

Only settings with real behavior are shown: work mode, language, theme, username,
password, version, storage, backup. Time zone follows the device; no fake time-zone
or date-format switch was added.

## D-005 PWA support deferred

A service worker could cache authenticated responses and stale assets. The directive
forbids caching auth/private API data and requires version-aware updates. Not enough
value for the risk now; recorded as TODO in TASK-QUEUE.

## D-006 VPS Hunter stays in place

No files were moved. `docs/VPS-HUNTER.md` lists the source-only file set for a future
independent `vps-hunter` repo. Creating that repo needs owner approval.

## D-007 No deployment buttons or hosting claims without verification

Provider compatibility is documented in `docs/HOSTING.md` with honest statuses.
Nothing was deployed. Docker build is UNVERIFIED (Docker is not available).
