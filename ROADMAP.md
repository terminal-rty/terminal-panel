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

## PHASE 5 — Public release and separate VPS Hunter repo — WAITING FOR OWNER

- Create public release files (README.fa, CONTRIBUTING, templates, LICENSE) and push with owner approval.
- Create the separate `vps-hunter` repository with owner approval.
- Optional PWA support (deferred).
