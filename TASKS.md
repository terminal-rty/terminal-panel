# TASKS — Structured Task Queue

Statuses: TODO, IN_PROGRESS, BLOCKED, READY_FOR_REVIEW, DONE, UNVERIFIED

## Phase 1 — Foundation, preservation and reliability

## T-001 Preserve current work
- Priority: High
- Status: DONE
- Dependencies: none
- Acceptance: dedicated local branch created; only reviewed source files staged; no secrets staged.
- Verification: git status, git diff --cached.

## T-002 File protection
- Priority: High
- Status: DONE
- Dependencies: T-001
- Acceptance: .gitignore and .dockerignore protect sensitive files; safe examples kept; git check-ignore verified.
- Verification: git check-ignore test paths.

## T-003 Secure first-run setup
- Priority: High
- Status: DONE
- Dependencies: T-002
- Acceptance: no admin/admin auto-creation; setup requires code + owner password; concurrency-safe; rate limits and CSRF preserved; migration warning for legacy default admin.
- Verification: panel tests pass (setup.test.js).

## T-004 Data persistence and key safety
- Priority: High
- Status: DONE
- Dependencies: T-002
- Acceptance: missing key with existing db fails safely; directory checks; storage diagnostics endpoint; migrations preserved.
- Verification: tests + node --check.

## T-005 Safe backup and restore foundation
- Priority: Medium
- Status: DONE (foundation)
- Dependencies: T-004
- Acceptance: VACUUM INTO backup, integrity validation, metadata, restore with recovery point and overwrite guard.
- Verification: panel/test/backup.test.js.

## T-006 Automated testing (CI)
- Priority: Medium
- Status: DONE (workflow file; executed locally, not on GitHub Actions yet)
- Dependencies: T-001
- Acceptance: GitHub Actions workflow with Node 22, npm ci, tests, syntax check, Docker build.
- Verification: workflow file updated in Phase 2 to install Chromium and check public scripts; local run only.

## T-007 Project management documentation
- Priority: Medium
- Status: DONE
- Dependencies: none
- Acceptance: AGENTS.md, ROADMAP.md, TASKS.md, DEVELOPMENT.md, CHANGELOG.md, HANDOFF.md updated.
- Verification: files present.

## T-008 Storage diagnostics tests
- Priority: Medium
- Status: DONE (Phase 1 code, confirmed in Phase 2)
- Dependencies: T-004
- Acceptance: tests for restart, existing db, missing key, invalid storage in temp dirs.
- Verification: panel/test/storage.test.js passes in `npm test` (2 tests).

## T-009 Backup tests
- Priority: Medium
- Status: DONE (Phase 1 code, confirmed in Phase 2)
- Dependencies: T-005
- Acceptance: tests for backup creation, integrity validation, restore into temp dir.
- Verification: panel/test/backup.test.js passes in `npm test` (3 tests).

## Phase 2 — Complete UI/UX and product polish (branch: dev/phase2-ui-ux)

## T-010 Design system and themes
- Priority: High
- Status: DONE
- Dependencies: none
- Acceptance: centralized CSS variables for colors, spacing, radius, typography, shadows, motion and breakpoints; dark, light and system themes; persisted theme; no wrong-theme flash.
- Verification: theme subtest in panel/test/ui.test.js; screenshots in panel/preview/phase2.

## T-011 Main layout: topbar, sidebar, mobile drawer, account menu
- Priority: High
- Status: DONE
- Dependencies: T-010
- Acceptance: collapsible desktop sidebar (persisted), accessible off-canvas drawer under 1024px, active page indicator (aria-current), breadcrumbs, page titles, theme/language controls, account menu, logout, skip link, focus-visible styles.
- Verification: navigation, drawer and accessibility subtests in ui.test.js.

## T-012 Dashboard with real data only
- Priority: High
- Status: DONE
- Dependencies: T-010
- Acceptance: cards for server status, host resources, user statistics, storage diagnostics, backup status, app version, recent activity and admin warnings; all based on real API data or shown as unavailable.
- Verification: dashboard subtest in ui.test.js; /api/meta tests through fixture.

## T-013 Mobile-first responsive review
- Priority: High
- Status: DONE
- Dependencies: T-010, T-011
- Acceptance: no horizontal page scroll at 320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1920; touch targets >= 44px on coarse pointers; tables turn into labeled cards on phones; dialogs adapt to small screens; safe-area insets; no hover-only essential controls.
- Verification: panel/test/responsive.test.js (all target widths, fa/en, dark/light); touch target assertions in ui.test.js.

## T-014 Persian and English localization
- Priority: High
- Status: DONE
- Dependencies: T-010
- Acceptance: fa/en dictionaries centralized in panel/public/i18n.js; RTL/LTR layout and icons; technical values LTR; no untranslated Persian UI text in English mode; natural Persian; technical names kept.
- Verification: language and setup subtests in ui.test.js assert zero Persian characters in English mode; responsive test runs fa and en at every width.

## T-015 Login and first-run setup redesign
- Priority: High
- Status: DONE
- Dependencies: T-010, T-014
- Acceptance: responsive auth card, labels, password visibility toggle, autocomplete attributes, validation messages, password guidance, loading states, setup instructions, fa/en, Phase 1 protections unchanged.
- Verification: login and first-run setup subtests in ui.test.js.

## T-016 Forms, tables, notifications, loading/empty/error states
- Priority: High
- Status: DONE
- Dependencies: T-010
- Acceptance: labeled fields, required markers, aria-invalid, duplicate-submit guards, in-app confirm dialogs for destructive actions, toast notifications with dismiss and aria-live, skeleton loading, empty states, error states with retry, safe error text.
- Verification: users, forms, error-state subtests in ui.test.js. No `window.confirm` remains in panel.js.

## T-017 Accessibility
- Priority: High
- Status: DONE
- Dependencies: T-011, T-015, T-016
- Acceptance: semantic landmarks, label-for associations, dialog focus trap and focus restore, Escape handling, aria-live announcements, focus-visible outlines, touch targets, reduced motion, status not by color alone (dot + text badge).
- Verification: accessibility subtest in ui.test.js; manual review of markup. Contrast ratios calculated for theme tokens (see HANDOFF.md).

## T-018 Local fonts and stricter CSP
- Priority: Medium
- Status: DONE
- Dependencies: none
- Acceptance: Vazirmatn, Space Grotesk and Space Mono served locally; Google Fonts removed from HTML and CSP; fonts have license notes.
- Verification: panel/public/fonts/README.md; screenshots show local fonts; CSP header updated in panel/lib/app.js.

## T-019 Playwright UI tests, responsive tests and screenshots
- Priority: High
- Status: READY_FOR_REVIEW (runs locally with Chromium system libraries installed; skipped automatically when Chromium cannot start)
- Dependencies: T-010 to T-017
- Acceptance: automated tests for login, setup, dashboard, navigation, mobile drawer, theme, language, RTL/LTR, validation, modals, empty/error states, responsive layout; isolated local fixture; screenshots with fictional data.
- Verification: `node --test test/ui.test.js` 12/12 pass; `node --test test/responsive.test.js` passes; `node scripts/screenshots.mjs` writes 14 PNG files in panel/preview/phase2/. GitHub Actions run not executed yet.

## T-020 Logs pagination beyond the latest 50 events
- Priority: P1
- Status: DONE (local; browser UI test not run here)
- Dependencies: none
- Acceptance: add API pagination and filters to GET /api/audit, then add pager, category, date and page-size controls on the Logs page.
- Verification: `panel/test/audit-backup.test.js` (pagination, categories, date range, legacy list) passes; `ui.test.js` not run here (no Chromium).
- Details: `GET /api/audit` accepts `limit` (1-100, default 25), `page`, `category` (auth, server, xray, inbound, user, backup, setting), `from` and `to` (ISO time). Response keeps `logs` and adds `total`, `page`, `pageSize`, `totalPages`, `hasMore`. Logs page has category/date/page-size filters, pager, empty and error states. No credentials are logged.

## T-021 Real VPS verification of server actions
- Priority: P2
- Status: BLOCKED (no real VPS in this environment)
- Dependencies: owner approval and a test server
- Acceptance: manual check of connection test, AUTO setup and config apply from the redesigned UI against a real Xray host.
- Verification: manual checklist. Do not change VPN/networking behavior in UI phases.

## T-022 Backup management UI (create/validate from panel)
- Priority: P1
- Status: DONE (local; browser UI test not run here)
- Dependencies: T-005
- Acceptance: list backups, create a consistent backup with confirmation, validate integrity, protect access, prevent overwriting, show restore guidance.
- Verification: `panel/test/audit-backup.test.js` backup API test passes.
- Details: `GET /api/backups`, `POST /api/backups`, `POST /api/backups/:name/validate` (login + CSRF). Strict backup filenames, no overwrite, no public download. Restore is a documented local administrative action: `panel/scripts/restore.mjs` (panel stopped, integrity check first, recovery copy of the current database).

## T-023 Docker build verification
- Priority: P2
- Status: BLOCKED (Docker is not available in this environment)
- Acceptance: `docker build -t terminal-panel .` succeeds and `/login.html` returns 200.

## T-024 PWA support
- Priority: P3
- Status: TODO (deferred; see `.project/DECISIONS.md` D-005)

## T-025 Finish private backup upload
- Priority: P0
- Status: BLOCKED (owner action: upload the 18 missing files or authorize a push)

## T-026 Public release preparation
- Priority: P2
- Status: READY_FOR_REVIEW (docs only; no push)

## Phase 2 interaction review summary

- WORKING: navigation (6 pages, hash restore, breadcrumb, aria-current), mobile drawer (open, focus, Escape, backdrop, nav close), desktop sidebar collapse (persisted), account menu (open, Escape, settings, logout), theme cycle dark/light/system + persistence, language toggle fa/en + persistence, login form, setup form, password visibility toggles, mode switch (AUTO/PRO), server form, inbound form + edit/cancel + apply, user search, user create/edit/toggle/reset/delete, QR modal, clipboard copy controls, settings username/password forms, logs refresh, refresh buttons, dashboard retry states, toasts.
- BROKEN and FIXED: inbound protocol select offered VLESS/VMESS/Trojan/Shadowsocks while the backend only creates VLESS REALITY (the value was silently ignored). The fake select was removed and replaced with a read-only "VLESS + REALITY" badge. Mobile drawer was invisible in RTL after opening due to a CSS specificity bug; fixed and covered by tests. `window.confirm` replaced by an accessible in-app confirm dialog.
- INCOMPLETE (recorded, not hidden): logs show the latest 50 events without pagination (T-020); backup status is read-only (T-022).
- NOT_APPLICABLE: pagination on servers/inbounds/users (APIs return full lists, no pagination exists); protocol selection beyond VLESS REALITY (backend limitation).
- UNVERIFIED: real-server actions (T-021); GitHub Actions and Docker build are not executed in this environment.
