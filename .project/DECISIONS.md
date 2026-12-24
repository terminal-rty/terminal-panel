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

## D-008 Browser QA runs with locally extracted Chromium libraries

Playwright Chromium 161 was installed; the sandbox lacks system libraries and fonts, so the required
Ubuntu 24.04 `.deb` packages and fonts were extracted to `/tmp/syslibs` and loaded through
`LD_LIBRARY_PATH` and `FONTCONFIG_FILE`. Nothing from `/tmp` is committed. On normal hosts and CI
(`npx playwright install --with-deps chromium`) the workaround is not needed. Browser tests now run
for real here (51/51 panel tests pass).

## D-009 PWA stays deferred after feasibility review

`docs/PWA-REVIEW.md` documents the risk (caching authenticated pages/API data, version drift) and a
safe design if implemented later. No manifest or service worker was added.

## D-010 Private backup helper and upload limit

The connected GitHub integration cannot upload large/binary payloads (fonts, logo, long JS/HTML/CSS).
`scripts/sync-private-backup.sh` stages tracked source-only files with a sensitive-file/secret scan;
with `PUSH=1` it commits and pushes from a machine that has GitHub credentials. The script was only
dry-run here (135 files). The backup repo was not modified in this session.

## D-011 VPS Hunter changes stay source-side; no deploy

The Telegram gate accessibility fix and chip `aria-pressed` defaults are in `app.js`/`index.html`.
`sites-dist/` must be rebuilt with `npm run build:sites` before any future deploy. No deploy was made.
