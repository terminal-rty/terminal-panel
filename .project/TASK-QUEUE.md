# TASK-QUEUE

Statuses: TODO, IN_PROGRESS, BLOCKED, READY_FOR_REVIEW, DONE.
Priority: P0 data loss, P1 essential, P2 install/usability, P3 improvements, P4 optional.

## T-020 — Activity log pagination and filters

- Priority: P1
- Status: DONE (local, backend + API tests; browser test not run here)
- Dependencies: none
- Description: paginate `GET /api/audit`, add category and date filters, show pager, filters, loading/empty/error states on the Logs page.
- Acceptance criteria: bounded page size (1-100), page navigation, category filter, date range filter, clear labels in fa/en, empty and error states, no credentials in logs.
- Verification: `panel/test/audit-backup.test.js` (pagination, filters, legacy list) passes; syntax checks pass.
- Completed work: `panel/lib/audit.js` (`query`, categories), `panel/lib/app.js` `/api/audit`, `panel/public/panel.js` (pager + filters), `panel/public/index.html`, `panel/public/panel.css`, `panel/public/i18n.js`.
- Remaining work: run a browser UI test in an environment with Chromium.
- Related commits: working tree on top of `fed4e97` (uncommitted in this session).

## T-022 — Backup management interface

- Priority: P1
- Status: DONE (local, API tests; browser test not run here)
- Dependencies: T-005
- Description: list backups, create a consistent backup with confirmation, validate integrity, show restore guidance.
- Acceptance criteria: login + CSRF required, backup name validation, no overwrite, no public exposure, integrity check result shown honestly, separate master-key note.
- Verification: `panel/test/audit-backup.test.js` backup API test passes (401/403 guards, create, list, validate, traversal rejected, no overwrite, meta count, audit entries).
- Completed work: `GET/POST /api/backups`, `POST /api/backups/:name/validate`, `panel/lib/backup.js` overwrite guard, `panel/scripts/restore.mjs`, settings backup card UI, i18n, `docs/BACKUP.md`, `docs/RESTORE.md`.
- Remaining work: browser UI check with Chromium; a real restore test on a copy is covered by `panel/test/backup.test.js`.
- Related commits: working tree on top of `fed4e97`.

## T-021 — Real VPS verification

- Priority: P2
- Status: BLOCKED (no real VPS and no owner approval for one)
- Dependencies: owner test server
- Verification: manual checklist. Not started.

## T-023 — Docker image build verification

- Priority: P2
- Status: BLOCKED (Docker is not available in this environment)
- Dependencies: Docker host or CI runner
- Acceptance: `docker build -t terminal-panel .` succeeds and `GET /login.html` returns 200 in the container.
- Remaining work: run the build on a machine with Docker or in GitHub Actions after owner push.
- Verification: build log + health check.

## T-024 — PWA support

- Priority: P3
- Status: TODO (decision D-005: deferred)
- Acceptance: manifest, icons, safe service worker that never caches auth/private API responses, version-aware assets, offline informational page.
- Verification: browser installability check on Android.

## T-025 — Upload remaining backup files (Phase 3)

- Priority: P0 (source preservation)
- Status: BLOCKED (owner action)
- Dependencies: owner GitHub session
- Description: 18 files are missing from `terminal-workspace-backup` (large text + fonts + logo).
- Remaining work: owner uploads them or authorizes a push; then re-verify blob SHAs.
- Verification: blob SHA comparison against local `git hash-object`.

## T-026 — Public release preparation (Phase 10)

- Priority: P2
- Status: READY_FOR_REVIEW (docs only; no push)
- Completed work: `README.md`, `README.fa.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`,
  `KNOWN-ISSUES.md`, `RELEASE-CHECKLIST.md`, `.github/ISSUE_TEMPLATE/*.yml`, `.github/pull_request_template.md`,
  `docs/GITHUB.md` (labels/milestones), `docs/RELEASE.md`.
- Remaining work: choose a LICENSE; review the public repo layout; owner approval to push and to mirror the clean
  standalone panel structure.
- Verification: files exist; no push made; public repo untouched.

## T-027 — Settings About details (Phase 4C)

- Priority: P2
- Status: DONE (local; browser UI test not run here)
- Acceptance: About card shows real app name, version, storage status, device time zone and real date/time format sample; no fake switches.
- Verification: `node --check panel/public/panel.js`; no Chromium available for a browser check.
- Related commits: working tree on top of `fed4e97`.
