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

## PHASE 3 — Application packaging

- Docker Compose, documented installation.
- Cloud platform compatibility review.
- Persistent storage and release management.

## PHASE 4 — Public documentation

- Screenshots, licensing, versioned releases, contributor documentation.

## PHASE 5 — Project management integrations

- GitHub Issues workflow, automated quality checks.
- Supported external project-management integrations.
