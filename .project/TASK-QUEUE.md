# TASK-QUEUE

Statuses: TODO, IN_PROGRESS, BLOCKED, READY_FOR_REVIEW, DONE.
Priority: P0 data loss, P1 essential, P2 install/usability, P3 improvements, P4 optional.

## T-020 — Activity log pagination and filters

- Priority: P1
- Status: DONE (local; browser UI test added and passing this session)
- Dependencies: none
- Description: paginate `GET /api/audit`, add category and date filters, show pager, filters, loading/empty/error states on the Logs page.
- Acceptance criteria: bounded page size (1-100), page navigation, category filter, date range filter, clear labels in fa/en, empty and error states, no credentials in logs.
- Verification: `panel/test/audit-backup.test.js` (pagination, filters, legacy list) passes; syntax checks pass.
- Completed work: `panel/lib/audit.js` (`query`, categories), `panel/lib/app.js` `/api/audit`, `panel/public/panel.js` (pager + filters), `panel/public/index.html`, `panel/public/panel.css`, `panel/public/i18n.js`.
- Remaining work: none local; browser UI test in `ui.test.js` passes (pager, category filter, empty filter state, reset).
- Related commits: `9f0b1c4`; QA follow-up commit on `feature/phase4-completion`.

## T-022 — Backup management interface

- Priority: P1
- Status: DONE (local; browser UI test added and passing this session)
- Dependencies: T-005
- Description: list backups, create a consistent backup with confirmation, validate integrity, show restore guidance.
- Acceptance criteria: login + CSRF required, backup name validation, no overwrite, no public exposure, integrity check result shown honestly, separate master-key note.
- Verification: `panel/test/audit-backup.test.js` backup API test passes (401/403 guards, create, list, validate, traversal rejected, no overwrite, meta count, audit entries).
- Completed work: `GET/POST /api/backups`, `POST /api/backups/:name/validate`, `panel/lib/backup.js` overwrite guard, `panel/scripts/restore.mjs`, settings backup card UI, i18n, `docs/BACKUP.md`, `docs/RESTORE.md`.
- Remaining work: none local; browser UI test in `ui.test.js` passes (list, validate, create with confirmation, About fields).
- Related commits: `9f0b1c4`; QA follow-up commit.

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
- Status: BLOCKED (feasibility reviewed in `docs/PWA-REVIEW.md`; not implemented, decision D-005: deferred until after a verified release)
- Acceptance: manifest, icons, safe service worker that never caches auth/private API responses, version-aware assets, offline informational page.
- Verification: browser installability check on Android.

## T-025 — Upload remaining backup files (Phase 3)

- Priority: P0 (source preservation)
- Status: BLOCKED (owner action)
- Dependencies: owner GitHub session
- Description: 18 files are missing from `terminal-workspace-backup` (large text + fonts + logo).
- Remaining work: owner uploads them or authorizes a push; then re-verify blob SHAs.
- Verification: blob SHA comparison against local `git hash-object`.

## T-028 — Browser regression, QA and release candidate (this session)

- Priority: P1
- Status: DONE (local)
- Completed work: Chromium-based `ui.test.js` (14/14) and `responsive.test.js` pass; new `persistence-upgrade.test.js` (restart persistence, rollback with recovery copy, hosting env detection); full panel suite 51/51 pass; VPS Hunter browser UI test 12/12 pass with real Chromium; release-candidate docs and memory updated.
- Verification: `TEST-REPORT.md`, `.project/TEST-STATUS.md`.
- Remaining work: Docker build/compose (T-023), real VPS (T-021), home for live hosting checks.

## T-029 — VPS Hunter website improvements (this session)

- Priority: P3
- Status: DONE (local source; `sites-dist/` not rebuilt here)
- Completed work: Telegram gate moves focus into the dialog, sets the page behind `inert`/`aria-hidden`, restores focus to the search button on confirm; filter chips have initial `aria-pressed`. Test script accepts `CHROMIUM_PATH`/`SCREENSHOT_DIR`, falls back to panel Playwright, closes on failure; added gate accessibility assertion.
- Verification: `scripts/test-sites-worker.mjs` ALL PASSED; `scripts/test-terminal-ui.cjs` 12/12 checks pass.
- Remaining work: run `npm run build:sites` before any deploy (no deploy made).

## T-030 — Private backup sync helper (this session)

- Priority: P0 (source preservation)
- Status: DONE (helper) / T-025 still BLOCKED (upload)
- Completed work: `scripts/sync-private-backup.sh` stages tracked source-only files (excludes runtime, build, archives, media), refuses sensitive files and secret-like matches, and with `PUSH=1` commits and pushes to the private backup repo.
- Verification: dry run staged 135 files and passed the scan; no push made.

## T-026 — Public release preparation (Phase 10)

- Priority: P2
- Status: READY_FOR_REVIEW (docs only; no push)
- Completed work: `README.md`, `README.fa.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`,
  `KNOWN-ISSUES.md`, `RELEASE-CHECKLIST.md`, `.github/ISSUE_TEMPLATE/*.yml`, `.github/pull_request_template.md`,
  `docs/GITHUB.md` (labels/milestones), `docs/RELEASE.md`.
- Remaining work: choose a LICENSE; review the public repo layout; owner approval to push and to mirror the clean
  standalone panel structure. `docs/PWA-REVIEW.md` and `scripts/sync-private-backup.sh` added this session.
- Verification: files exist; `VERSION` = `panel/package.json` = 0.1.0; no push made; public repo untouched.

## T-027 — Settings About details (Phase 4C)

- Priority: P2
- Status: DONE (local; browser UI test not run here)
- Acceptance: About card shows real app name, version, storage status, device time zone and real date/time format sample; no fake switches.
- Verification: `node --check panel/public/panel.js`; no Chromium available for a browser check.
- Related commits: working tree on top of `fed4e97`.
