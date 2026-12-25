# ROADMAP — TERMINAL Panel + Free VPS Hunter

## PHASE 1 — Foundation, preservation and reliability (DONE, local branch dev/phase1-foundation)

- Preserve current work on a dedicated local branch.
- Improve file protection (.gitignore, .dockerignore).
- Secure first-run setup (no default admin/admin).
- Data persistence and master-key safety.
- Safe backup and restore foundation.
- Automated testing (GitHub Actions).
- Project management documentation.

## PHASE 2 — UI/UX completion (DONE local, branch dev/phase2-ui-ux)

- Mobile-first layout at 320-1920px, collapsible sidebar and accessible mobile drawer.
- Design system with dark, light and system themes; local fonts.
- Persian RTL and English LTR localization review; no untranslated UI strings in English mode.
- Dashboard with real data only: host resources, storage diagnostics, backup status, version, user statistics, warnings.
- Login and first-run setup redesign without weakening Phase 1 protections.
- Forms, tables, notifications, confirm dialogs, loading, empty and error states.
- Accessibility improvements (labels, focus management, live regions, touch targets, reduced motion).
- Playwright UI tests, responsive tests and local preview screenshots.
- Remaining: logs pagination (T-020), backup management UI (T-022), real VPS verification (T-021).

## PHASE 3 — Application completion (Phase 4 of the directive) — DONE local 2026-12-24

- Logs pagination, category and date filters (T-020).
- Backup list/create/validate in the panel, local restore script (T-022).
- Project memory in `.project/`.

## PHASE 4 — Packaging, hosting and recovery — DOCS DONE, BUILD UNVERIFIED

- `compose.yaml`, non-root Dockerfile, installation/Docker/config/troubleshooting docs.
- Hosting compatibility table (`docs/HOSTING.md`), release/upgrade/rollback/backup/restore/recovery docs.
- Docker build and GitHub Actions not run in this environment (no Docker).

## PHASE 5 — QA, VPS Hunter polish and release candidate — DONE local 2026-12-24

- Browser regression with Chromium: panel 51/51 tests pass (0 skipped); new persistence/rollback/hosting-env tests.
- VPS Hunter: Telegram gate focus/inert/focus restore and chip `aria-pressed`; browser UI suite 12/12 pass.
- `docs/PWA-REVIEW.md` (deferred), `scripts/sync-private-backup.sh` (dry run ready).
- Release candidate 0.1.0 prepared; schema unchanged (1-3).

## PHASE 6 — Public release and separate VPS Hunter repo — WAITING FOR OWNER

- LICENSE is MIT; public release merged to `main` (2026-12-25).
- Complete private backup upload (T-025) or push with credentials via the sync script.
- Create the separate `vps-hunter` repository with owner approval; run `npm run build:sites` before any deploy.

## PHASE 7 — Final engineering and release readiness — LOCAL WORK DONE 2026-12-24

- Source-only archives with SHA-256 manifests built and verified in `exports/` (not committed); external backup still needs owner upload/push.
- Versions aligned without downgrade: VPS Hunter 1.4.0, TERMINAL Panel 0.1.0 (`docs/VERSIONING.md`).
- Standalone package verified in a temp folder (`scripts/verify-standalone.sh`): install, 51/51 tests, startup, setup, graceful shutdown, permissions, restart persistence.
- CI workflow prepared for backend/Chromium/responsive/Docker build/health/restart/persistence; remains UNVERIFIED until it runs (`docs/CI.md`).
- Installation docs completed; no automated installer exists. Cloud hosting docs completed for Railway/Render/Lucity (Persian guide), no live deploy. Acceptance matrix and Android owner guide added.
- Remaining: real VPS (T-021), live hosting, external backup archive upload, separate VPS Hunter repo. CI, LICENSE and public merge are done.
