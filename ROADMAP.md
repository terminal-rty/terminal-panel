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
- Installation docs completed; at that time no automated installer existed. Cloud hosting docs completed for Railway/Render/Lucity (Persian guide), no live deploy. Acceptance matrix and Android owner guide added.
- Remaining: real VPS (T-021), live hosting, external backup archive upload, separate VPS Hunter repo. CI, LICENSE and public merge are done.

## PHASE 8 — Linux VPS one-command installer — LOCAL IMPLEMENTATION 2026-12-25

- Added root `install.sh` (systemd or Docker mode, pinned Node.js 22.13.1, root-only env/master key, local Xray auto-setup, config/data preservation, no firewall changes) and `scripts/test-install.sh`.
- Local checks pass: test-root systemd install and re-run, installed-app health/setup status, fake-Docker mode, full test-root install from live GitHub source archive with real Node download/SHA-256/npm ci, auto public-host detection, archive extraction; docs and acceptance matrix updated.
- CI workflow gains installer tests and a real Docker-mode installer smoke step; standalone archive scripts include installer/test.
- Not verified yet: real systemd service on a VPS, real Docker-mode installer, new CI runs (branch unpushed), raw GitHub installer URL after merge to `main`, real VPS Xray/SSH traffic (T-021).

## PHASE 9 — Oracle Cloud Always Free stack + installer open setup mode — LOCAL IMPLEMENTATION 2026-12-27

- Added `install.sh --setup-mode token|open` (default `token`; open closes permanently after the first owner) and updated `scripts/test-install.sh` with CLI, open-mode install and setup-status checks; token mode unchanged.
- Added root Terraform stack (`versions.tf`, `variables.tf`, `network.tf`, `compute.tf`, `outputs.tf`) + `cloud-init.yaml` for Oracle Resource Manager: Always Free `VM.Standard.E2.1.Micro` on Ubuntu 24.04 in home region, VCN/subnet/security list (22/80/443/24443), host iptables, systemd `install.sh` with `open` setup and loopback binding, Caddy direct-IP Let's Encrypt HTTPS (`shortlived` profile), bootstrap log and IP-change sync.
- Local validation passed: `terraform fmt -check`, `terraform validate` (OCI provider 10.1.0), Caddy v2.11.9 `validate`, YAML parse, `bash -n`, IP-sync test, installer tests and panel tests.
- Docs updated: Oracle deploy button and Persian walkthrough with card verification, home-region, single-AD capacity, idle-reclamation, ephemeral-IP and open-setup warnings; `.gitignore`/`.dockerignore`, source archive and standalone verification include the stack files.
- Not verified yet: live Oracle Cloud deployment, real cloud-init/Caddy/systemd services on OCI, Let's Encrypt direct-IP issuance/renewal, VLESS traffic on OCI, and the raw `install.sh` URL on `main` (branch not pushed/merged). No push or deploy.

## PHASE 10 — No-card hosting research and documentation — 2026-12-27

- Researched no-card free-credit/trial providers from official docs, pricing APIs and terms; no account, payment or deployment created.
- Documented Selfhost.dev as primary no-card option: $5 welcome credit no card, EU 2 GB ≈ $0.46/day (~10–11 days), GitHub Dockerfile deploy, HTTPS URL/domain and public TCP port; critical limitation: single-container GitHub deploys have no persistent `/data` volume, so data is lost on container recreate/redeploy (Compose named volume needs a public prebuilt image not yet published); hourly project billing until deletion; promo-only accounts deleted at zero balance. Status `PARTIALLY_SUPPORTED`.
- Documented Natbox.io one-month no-card trial root VPS (256 MB RAM/0.5 core/3 GB SSD/100 GB, forwarded ports + IPv6, own-domain HTTPS/Caddy, private personal VPN only, Telegram slots; very light use) and Weeny Cloud no-card 7-day full-size trial then free tier that sleeps after 30 minutes and closes direct TCP/UDP ports (direct ports only on trial/paid). Status `DOCUMENTED`.
- Clarified Oracle requires card verification and is excluded from the no-card list; noted KmerHosting lacks direct TCP/REALITY; recorded ruled-out providers and unverified leads.
- Updated English/Persian hosting guides, READMEs, installation docs, acceptance matrix, changelog, handoff, tasks and project memory. Docs-only; `git diff --check` clean; live provider runs remain unverified.


## PHASE 11 — All no-card providers side-by-side + UI redesign prompt — DOCS DONE 2026-12-27

- Added every usable no-card provider with caveats: KmerHosting Free VPS (LXC, no extra raw TCP/REALITY port, own-domain HTTPS dashboard only), Vertex Nodes (free KVM, IPv6-only default), MS HOST Free Docker (one-month free, volume/raw-TCP unconfirmed), Solare (free Dawn, specs/ports after signup, not lifetime), CreateOS Deploy Free (credit-based, persistence/TCP unconfirmed) alongside Selfhost.dev, Natbox.io and Weeny Cloud. Oracle stays card-required/separate; AUP-banned vpsfree.io/NeoHeberg/Simafri/ReadyServer excluded.
- Added adjacent side-by-side clickable provider button/badge rows (Railway + 8 no-card providers, direct links) in both READMEs and hosting docs. Railway remains the only live-verified provider; all no-card options are official-docs-only and unverified live.
- Added ready-to-copy Persian prompt `docs/UI-REDESIGN-PROMPT.md` for more minimal TERMINAL UI, more stylish admin login, and systematic bug/lag fixes, linked from `AGENTS.md` and project docs. Not executed yet; no UI code changed.

## PHASE 12 — Railway-only hosting cleanup — DONE 2026-12-27

- Removed all non-Railway hosting provider listings, buttons, links, comparison entries and caveats added on 2026-12-27 (Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare, CreateOS) and removed the Oracle Cloud Always Free Terraform/cloud-init stack and its docs/troubleshooting/archive/ignore references.
- Kept Railway as the only third-party cloud host (live-verified 2026-12-25; one-click template) plus self-hosted Linux VPS/Docker docs, `install.sh` (including `--setup-mode token|open`), `scripts/test-install.sh`, Local Node Xray and `docs/UI-REDESIGN-PROMPT.md`.
- Updated READMEs, hosting/installation/troubleshooting/acceptance/configuration docs, panel README, Dockerfile, changelog, handoff, tasks, roadmap and `.project/*`; historical provider entries remain as history only.
- Verification: `git diff --check`; `bash -n` changed scripts; installer tests including open mode; targeted and full panel tests. No provider account, payment, deployment or live infrastructure change.

## PHASE 13 — Single-port Pterodactyl/KataBump mode (2026-12-28)

- Added root `index.js` entrypoint for Pterodactyl/KataBump Node.js eggs (Node >= 22.13 incl. 26): one public port (default `20275`), single-port defaults, open first-run setup, auto local Xray provisioning, missing dependency install.
- Added SNI front (`panel/lib/single-port.js`), HTTPS startup (`panel/lib/start.js`) and built-in self-signed TLS certificate (`panel/lib/tls-cert.js`); panel HTTPS and all AUTO/PRO VLESS + REALITY links share the one public port while local Xray binds loopback (`127.0.0.1:<public+1>`).
- Added single-port config/DB/API/UI behavior (public port links, loopback inbounds, unique SNI/public-port validation, suggested high PRO port, startup migration), tests (`panel/test/single-port.test.js`), docs, CI/archive/standalone smoke updates.
- Verified locally on Node v24.24.0 (full panel suite 62 passed, 2 Chromium skipped, 0 failed; targeted 11/11; archive/standalone smoke); NOT verified live on KataBump/Node 26 or in GitHub Actions for this branch.
