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
- Status: DONE (ran with Playwright Chromium 161 on 2026-12-24: ui.test.js 14/14, responsive.test.js pass; GitHub Actions still not run)
- Dependencies: T-010 to T-017
- Acceptance: automated tests for login, setup, dashboard, navigation, mobile drawer, theme, language, RTL/LTR, validation, modals, empty/error states, responsive layout; isolated local fixture; screenshots with fictional data.
- Verification: `node --test test/ui.test.js` 14/14 pass (new Logs/Backup/About subtests); `node --test test/responsive.test.js` passes at 320-1920px; screenshots script unchanged (14 PNGs already in panel/preview/phase2/). GitHub Actions run not executed yet.

## T-020 Logs pagination beyond the latest 50 events
- Priority: P1
- Status: DONE (local; browser UI test passes in ui.test.js)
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
- Status: DONE (local; browser UI test passes in ui.test.js)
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
- Status: BLOCKED (feasibility reviewed in `docs/PWA-REVIEW.md`; not implemented, D-005/D-009)

## T-025 Finish private backup upload
- Priority: P0
- Status: BLOCKED (owner action: upload the 18 missing files and latest changes, or run `PUSH=1 bash scripts/sync-private-backup.sh` with GitHub credentials; dry run staged 135 source files and passed the secret scan)

## T-026 Public release preparation
- Priority: P2
- Status: DONE (LICENSE MIT; branch merged to `main` 2026-12-25)

## T-028 Browser regression, QA and release candidate
- Priority: P1
- Status: DONE (local)
- Details: full panel suite 51/51 pass with Chromium; new `persistence-upgrade.test.js` (restart persistence, rollback with recovery copy, hosting env detection); VPS Hunter browser UI 12/12; `VERSION` = `panel/package.json` = 0.1.0; schema unchanged.
- Verification: `TEST-REPORT.md`, `.project/TEST-STATUS.md`.

## T-029 VPS Hunter website improvements
- Priority: P3
- Status: DONE (source only; `sites-dist/` not rebuilt here)
- Details: Telegram gate focus/inert/restore; chips initial `aria-pressed`; `scripts/test-terminal-ui.cjs` accepts `CHROMIUM_PATH`/`SCREENSHOT_DIR`, falls back to panel Playwright, closes browser on error, adds gate accessibility test.
- Verification: `node scripts/test-sites-worker.mjs` ALL PASSED; `node scripts/test-terminal-ui.cjs` 12/12 pass.

## T-030 Private backup sync helper
- Priority: P0
- Status: DONE (helper; upload itself remains BLOCKED under T-025)
- Details: `scripts/sync-private-backup.sh` dry run staged 135 source files and refused no files; `PUSH=1` commits and pushes to the private backup repo. No push made.

## T-031 Source-only archives (final readiness pass)
- Priority: P0
- Status: DONE locally (external backup T-025 remains BLOCKED)
- Details: `scripts/build-source-archives.sh` builds `exports/terminal-panel-source.zip` (101 files) and `exports/vps-hunter-source.zip` (32 files) with `MANIFEST.sha256`, `.manifest.txt` and `SHA256SUMS.txt`. Integrity (`unzip -t`, per-file SHA-256) verified; no secrets/DBs/keys/logs/archives/node_modules; `exports/` ignored by git.

## T-032 Version consistency
- Priority: P1
- Status: DONE
- Details: Free VPS Hunter root package and lock aligned to `1.4.0` (no downgrade, history kept); TERMINAL Panel `VERSION`/panel package/lock `0.1.0`; rules in `docs/VERSIONING.md`.

## T-033 Standalone package verification
- Priority: P1
- Status: DONE
- Details: `scripts/verify-standalone.sh`: extracted archive, `npm ci`, 51/51 tests pass, static assets, setup, SIGTERM exit 0, permissions 700/600, restart persistence.

## T-034 Docker and CI readiness
- Priority: P2
- Status: IMPLEMENTED_UNVERIFIED (Docker unavailable, workflow not run)
- Details: workflow covers backend, Chromium browser, responsive and Docker build/startup/health/restart/persistence with isolated test data; owner trigger steps in `docs/CI.md`.

## T-035 Installation experience review
- Priority: P2
- Status: DONE (docs); automated installer added later in T-041
- Details: `docs/INSTALLATION.md` expanded; root `install.sh` added in T-041.

## T-036 Cloud dashboard compatibility review
- Priority: P2
- Status: DONE (docs); live hosting UNVERIFIED
- Details: Railway, Render and Lucity official docs verified at the time; `docs/HOSTING.md` and Persian `docs/CLOUD-HOSTING.fa.md` updated. Non-Railway provider listings were removed on 2026-12-27 (T-045). No accounts/purchases/deployments.

## T-037 Final acceptance matrix
- Priority: P1
- Status: DONE
- Details: `docs/ACCEPTANCE-MATRIX.md`, all requirements with honest statuses; project not production-ready while critical verification is incomplete.

## T-038 Android owner guide
- Priority: P2
- Status: DONE
- Details: `docs/ANDROID-OWNER-GUIDE.fa.md` covering preservation, archives, GitHub, Actions, releases, persistence, backups, license, Freebuff continuation and context recovery.

## T-041 Linux VPS one-command installer
- Priority: P0
- Status: IMPLEMENTED_UNVERIFIED (local test-root/fake-Docker checks pass; branch not pushed; real VPS systemd startup and real Docker-mode/CI installer steps not run)
- Details: root `install.sh` with systemd (pinned Node.js 22.13.1 SHA-256, production deps, hardened service, data `/var/lib/terminal-panel`) and Docker (image build, `terminal-panel-data` volume) modes; root-only env with generated master key and token setup, local Xray auto-setup, config/data preservation, ignored-option warning, mode-switch rejection, no firewall changes, key never printed. `scripts/test-install.sh` covers isolated test roots, fake Docker, installed-app smoke and archive extraction; CI steps added (not yet run); docs/README/acceptance/project memory updated and standalone archive includes installer.
- Verification: local `scripts/test-install.sh` pass; full test-root install from live GitHub archive with actual Node download/SHA-256/npm ci pass; auto public-host detection pass; `bash -n` and `git diff --check` pass (`.project/TEST-STATUS.md`).
- Not run: real VPS systemd service startup/health, real Docker-mode install, new CI workflow runs (needs owner-approved push), raw GitHub installer URL (needs merge to `main`), real VPS Xray/SSH traffic (T-021).

## T-042 Oracle Cloud Always Free stack + installer `--setup-mode open`

- Priority: P1
- Status: REMOVED (Oracle stack deleted 2026-12-27 in T-045; `--setup-mode open` retained; historical entry below)
- Description: free 24/7 deployment option beyond Railway using Oracle Cloud Always Free + Resource Manager, and `install.sh --setup-mode token|open` so the fresh cloud deployment can be claimed without a setup code safely.
- Completed:
  - Root Terraform stack `versions.tf`, `variables.tf`, `network.tf`, `compute.tf`, `outputs.tf` and `cloud-init.yaml`; deploy button in READMEs/docs; source archive and standalone verification include the stack files; `.gitignore`/`.dockerignore` exclude Terraform state.
  - `cloud-init.yaml` bootstrap: apt retries with dpkg lock timeout; public IPv4 from OCI metadata + external fallbacks; idempotent host iptables ACCEPT rules for 80/443/24443 persisted with `netfilter-persistent`; existing env IP sync (tested function); `install.sh --mode systemd --bind 127.0.0.1 --public-url https://IP --setup-mode open --xray-port 24443`; Caddy from official Cloudsmith repo; Caddyfile with `default_sni`, direct-IP ACME `shortlived` profile and loopback reverse proxy; loopback `--resolve` health wait; bootstrap log and success marker.
  - `install.sh`/`scripts/test-install.sh`: `--setup-mode token|open` validation, default `token` unchanged, env persistence and re-run preservation, open-mode test-root assertions, installed-app open-mode setup status.
  - Docs: English + Persian Oracle guides (card verification, home region only, one AD/capacity risk, idle reclamation, ephemeral IP, open-setup warning, unverified status), `HOSTING`, `INSTALLATION`, `CONFIGURATION`, `TROUBLESHOOTING`, `ACCEPTANCE-MATRIX`, `CHANGELOG`, `HANDOFF`, `ROADMAP`, project memory.
- Verification: `terraform fmt -check`; `terraform init -backend=false` + `terraform validate` with `oracle/oci` v10.1.0; Caddy v2.11.9 `validate` on the generated Caddyfile; YAML parse of `cloud-init.yaml` + extracted bootstrap `bash -n`; IP-sync function test; `bash scripts/test-install.sh` passed; panel tests run; `git diff --check` clean.
- Not run / remaining: live Oracle Cloud stack apply and cloud-init on OCI; real Caddy service; Let's Encrypt direct-IP certificate issuance/renewal; VLESS traffic on OCI. (Historical: branch was merged via PR #10; `install.sh` is live on `main`.)

## T-043 No-card provider research and documentation

- Priority: P1
- Status: REMOVED (all non-Railway provider docs deleted 2026-12-27 in T-045; historical entry below)
- Details: Selfhost.dev primary ($5 no-card credit, EU 2 GB ≈ $0.46/day ~10–11 days, public TCP, HTTPS URL/domain, auto Local Node env steps; no persistent `/data` volume on single-container GitHub deploy, data lost on recreate/redeploy, hourly billing until project deleted, promo-only zero-balance deletion, Compose volume needs unpublished public image); Natbox.io one-month no-card trial VPS (256 MB RAM/0.5 core/3 GB SSD/100 GB, 5 forwarded IPv4 ports with same-number mapping after first SSH port, IPv6 `/80`, own-domain HTTPS/Caddy, no Docker, private personal VPN only, Telegram slots, not renewed/deleted); Weeny Cloud 7-day full-size no-card trial then free tier (1 vCPU/1 GB/10 GiB/50 GB outbound, sleeps 30 min, closes direct TCP/UDP; direct ports only trial/paid). Oracle labeled card-required/not no-card; KmerHosting not recommended (no direct TCP/REALITY); card/ephemeral/no-TCP/AUP-ban providers ruled out; unverified leads excluded. Updated READMEs, English/Persian hosting guides, installation, acceptance matrix, changelog, handoff, roadmap, project memory.
- Verification: `git diff --check`; docs-only.
- Not run: live Selfhost.dev/Natbox.io/Weeny Cloud panel deployment, billing/expiry behavior, installer and VLESS traffic tests; all remain unverified.

## Phase 2 interaction review summary

- WORKING: navigation (6 pages, hash restore, breadcrumb, aria-current), mobile drawer (open, focus, Escape, backdrop, nav close), desktop sidebar collapse (persisted), account menu (open, Escape, settings, logout), theme cycle dark/light/system + persistence, language toggle fa/en + persistence, login form, setup form, password visibility toggles, mode switch (AUTO/PRO), server form, inbound form + edit/cancel + apply, user search, user create/edit/toggle/reset/delete, QR modal, clipboard copy controls, settings username/password forms, logs refresh, refresh buttons, dashboard retry states, toasts.
- BROKEN and FIXED: inbound protocol select offered VLESS/VMESS/Trojan/Shadowsocks while the backend only creates VLESS REALITY (the value was silently ignored). The fake select was removed and replaced with a read-only "VLESS + REALITY" badge. Mobile drawer was invisible in RTL after opening due to a CSS specificity bug; fixed and covered by tests. `window.confirm` replaced by an accessible in-app confirm dialog.
- INCOMPLETE (recorded, not hidden): logs show the latest 50 events without pagination (T-020); backup status is read-only (T-022).
- NOT_APPLICABLE: pagination on servers/inbounds/users (APIs return full lists, no pagination exists); protocol selection beyond VLESS REALITY (backend limitation).
- UNVERIFIED: real-server actions (T-021); GitHub Actions and Docker build are not executed in this environment.


## T-044 Expanded no-card providers, side-by-side GitHub buttons and UI redesign prompt
- Priority: P1 (provider docs); P3 (UI prompt)
- Status: PARTIAL (UI prompt retained; provider docs/buttons removed 2026-12-27 in T-045; historical entry below)
- Details: Added KmerHosting, Vertex Nodes, MS HOST, Solare and CreateOS to the existing Selfhost.dev/Natbox.io/Weeny Cloud docs with honest PARTIALLY_SUPPORTED/DOCUMENTED statuses and caveats (KmerHosting no extra raw TCP/Local Node limitation; Vertex IPv6-only default; MS HOST free volume/raw-TCP unconfirmed; Solare specs after signup/free not lifetime; CreateOS credits/persistence/TCP unconfirmed and Free Sandbox unsuitable); kept Oracle card-required and excluded from no-card row; recorded vpsfree.io/NeoHeberg/Simafri/ReadyServer AUP exclusions. Added adjacent side-by-side clickable provider badge/button rows to READMEs and hosting docs. Added `docs/UI-REDESIGN-PROMPT.md` (minimal TERMINAL UI, stylish admin login, systematic bug/lag fixes) and linked from `AGENTS.md`. Updated installation/acceptance/changelog/handoff/roadmap/project memory. Replaced stale 404/merge notes with PR #10 merged state.
- Verification: `git diff --check`; provider page/badge-link checks. No code/scripts changed; no live tests.

## T-045 Railway-only hosting cleanup (remove all added providers except Railway)
- Priority: P1
- Status: DONE (local branch `docs/railway-only-hosting`; validated; prepared for PR/merge to `main`)
- Details: Removed Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare, CreateOS and Oracle Cloud docs/buttons/links; deleted Oracle stack files `cloud-init.yaml`, `compute.tf`, `network.tf`, `outputs.tf`, `variables.tf`, `versions.tf`; cleaned archive/verify/ignore references. READMEs, hosting guides, installation, troubleshooting, acceptance matrix, panel README, Dockerfile and project records now list Railway as the only third-party cloud host while keeping self-hosted VPS/Docker, `install.sh` (`--setup-mode token|open`), Railway template and the UI redesign prompt.
- Verification: `git diff --check`; `bash -n` changed scripts; `bash scripts/test-install.sh` including open setup mode; targeted panel tests and full local `cd panel && npm test` with Chromium. No provider account/payment/deployment or live infrastructure change.

## T-046 — Single-port Pterodactyl/KataBump mode (Node.js 26, public port 20275)

- Priority: P0
- Status: DONE locally (code, tests, docs, archive/standalone verification); live KataBump/Node 26 run and GitHub Actions UNVERIFIED
- Description: serve panel HTTPS and all AUTO/PRO VLESS + REALITY configs on one public port (`20275` by default) with root `index.js` for Pterodactyl/KataBump Node.js eggs.
- Completed:
  - Added `index.js` (Node >= 22.13 incl. 26 check, single-port defaults, port from `PORT`/`TERMINAL_PORT`/`SERVER_PORT`/`20275`, writable data dir check, auto `npm ci --omit=dev --ignore-scripts` when `panel/node_modules` is missing).
  - Added `panel/lib/single-port.js` (ClientHello SNI parser, SNI front routing REALITY raw to loopback Xray and TLS panel otherwise), `panel/lib/start.js` (HTTPS/front startup, dynamic route list, graceful shutdown), `panel/lib/tls-cert.js` (self-signed P-256 cert/key with public host/IP SANs, mode 600, reuse).
  - Updated `panel/lib/config.js`, `app.js`, `core.js`, `servers.js`, `users.js`, `xray.js`, `panel/public/panel.js` and `panel/server.js`: loopback-only local inbounds, single-port public links, `inbound_port_reserved`/`inbound_sni_in_use` 409 checks, startup migration of old `0.0.0.0` configs, `/api/meta` singlePort + suggested high inbound port, PRO form default high port.
  - Added `panel/test/single-port.test.js` (11 tests: SNI parsing, self-signed cert/SANs, config, local links/routing/validation, front routing, HTTPS startPanel/open setup/lockouts, signal cleanup, E2E auto-provision + REALITY forwarding, root entrypoint defaults/Node 26/start/stop, dependency install).
  - Updated docs (README EN/FA, installation Option D, hosting/cloud-hosting FA, configuration, troubleshooting, acceptance matrix, panel README, `.env.example`), CI syntax/test lists, source archive file list, standalone verify single-port smoke, `.project/*`, changelog/handoff/roadmap.
- Verification: local Node v24.24.0; `cd panel && npm test` (64 tests: 62 pass, 2 Chromium skips, 0 fail); `NODE_ENV=test node --test panel/test/single-port.test.js` 11/11; `node --check`, `bash -n`, `git diff --check`; archive rebuild and `scripts/verify-standalone.sh` (see `.project/TEST-STATUS.md`).
- Not run: live Katabump server/Node 26 runtime, real Pterodactyl non-root container, GitHub Actions workflow run on this branch, real VLESS traffic on KataBump.
