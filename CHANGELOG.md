# 0.1.0 release candidate — single-port Pterodactyl/KataBump mode (Node.js 26, port 20275) — 2026-12-28 (local, unreleased)

- Added single public-port deployment for Pterodactyl/KataBump Node.js eggs: root `index.js` sets
  `TERMINAL_SINGLE_PORT=1`, `TERMINAL_HOST=0.0.0.0`, `TERMINAL_SETUP_MODE=open`,
  `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`, defaults the port to
  `PORT`/`TERMINAL_PORT`/`SERVER_PORT`/`20275`, checks Node.js >= 22.13 (including 26), ensures a
  writable data directory and installs missing `panel/` runtime dependencies with
  `npm ci --omit=dev --ignore-scripts`.
- Added `panel/lib/single-port.js` (TLS ClientHello SNI parser and front), `panel/lib/start.js`
  (HTTPS + SNI front startup), `panel/lib/tls-cert.js` (built-in self-signed P-256 certificate with
  SANs for localhost plus detected public host/IP, mode 600, reused across restarts) and config/UI
  support. Matching REALITY SNIs forward raw to loopback Xray (`127.0.0.1:<public port + 1>`, default
  `20276`); all other traffic reaches the panel over HTTPS. All local AUTO and PRO VLESS links use
  the single public port `20275`; duplicate SNI and public-port collisions are rejected with 409.
- Local Xray PRO inbounds bind `127.0.0.1` in single-port mode; existing local configs on `0.0.0.0`
  are migrated on startup; `/api/meta` exposes `singlePort` and a free `suggestedInboundPort` used
  by the PRO form. Remote SSH servers and separate-port VPS/Docker/Railway modes are unchanged.
- Docs/tests/scripts updated: English/Persian READMEs, installation, hosting, cloud-hosting,
  configuration, troubleshooting, acceptance matrix, `panel/README.md`, `.env.example`; new
  `panel/test/single-port.test.js`; CI syntax/test lists; source archive list; standalone script
  now smoke-tests the single-port HTTPS entrypoint, open setup closure and certificate reuse; project
  records updated (T-046, D-023).
- Verification (local, Node v24.24.0; Node 26 not available in sandbox): `cd panel && npm test` ->
  64 tests, 62 passed, 2 skipped (Chromium unavailable), 0 failed; targeted `single-port.test.js`
  11/11; `node --check` and `bash -n`; `git diff --check`; source archive rebuild and
  `scripts/verify-standalone.sh` (results in `.project/TEST-STATUS.md`). Live KataBump/Node 26
  runtime and GitHub Actions run for this branch are unverified.

# 0.1.0 release candidate — Railway-only hosting cleanup — 2026-12-27 (local, unreleased)

- Removed every hosting provider/docs/button added beyond Railway per owner request:
  Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare, CreateOS and
  Oracle Cloud. `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`,
  `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`, `docs/TROUBLESHOOTING.md`,
  `docs/ANDROID-OWNER-GUIDE.fa.md`, `docs/UI-REDESIGN-PROMPT.md`, `docs/CONFIGURATION.md`,
  `panel/README.md` and `Dockerfile` now reference Railway as the only third-party cloud host
  (self-hosted VPS/Docker and installer docs remain).
- Deleted Oracle Cloud root stack files `cloud-init.yaml`, `compute.tf`, `network.tf`,
  `outputs.tf`, `variables.tf` and `versions.tf`, and removed their references from
  `.dockerignore`, `.gitignore`, `scripts/verify-standalone.sh` and
  `scripts/build-source-archives.sh`.
- Preserved provider-independent functionality: `install.sh` (including `--setup-mode token|open`),
  `scripts/test-install.sh` open-mode tests, Railway one-click template, local Xray node, and
  `docs/UI-REDESIGN-PROMPT.md`. Historical provider/Oracle records remain in changelog/project
  memory as history only.
- Verification: `git diff --check`; `bash -n` on changed shell scripts; `bash scripts/test-install.sh`
  all groups (token + open setup modes); targeted panel tests 11/11; `cd panel && npm test` 68/68
  with Chromium (0 skipped); source archives rebuilt cleanly. No provider account, payment,
  deployment or live infrastructure change.

# 0.1.0 release candidate — all no-card providers, GitHub provider buttons and UI redesign prompt — 2026-12-27 (local, unreleased)

- Expanded no-card hosting docs (documentation only; official docs/pricing/terms reviewed
  2026-12-27; no account, payment, deployment or live panel test) to include all usable no-card
  providers regardless of small specs/limits, with honest statuses and caveats:
  - KmerHosting Free VPS (`PARTIALLY_SUPPORTED`): $0 indefinitely, no card, 1 vCPU / 256 MB RAM /
    3 GB disk / 3 GB monthly traffic, France LXC, one per account after approval; only one shared
    IPv4 TCP port (SSH) plus same UDP and own-domain HTTPS/WebSocket via Domains tab; no extra raw
    TCP port, so built-in Local Node VLESS + REALITY cannot be exposed directly (dashboard/remote
    servers); stops after 30 days unused, deleted at 60; AUP bans mining/spam/attacks/phishing/
    illegal use.
  - Vertex Nodes (`DOCUMENTED`): no-card Discord login free Proxmox KVM 4 GB / 2 vCores / 50 GB;
    IPv6-only by default (optional IPv4 costs 2,500 BOLTs; $5+ top-up unlocks upgrades); root
    SSH/systemd/Docker/WireGuard/Tailscale; LA/Chicago/Amsterdam subject to capacity; terms allow
    changes/suspension without notice; no explicit VPN/proxy ban found.
  - MS HOST Free Docker (`PARTIALLY_SUPPORTED`): no-card `Free /1 Month`, 0.2 vCPU / 512 MB RAM /
    5 GB, GitHub Docker deploy with automatic HTTPS/custom domain; Free-tier volume/raw-TCP
    availability unconfirmed; terms ban abuse/mining/DDoS/botnets/malware/phishing/illegal use.
  - Solare (`DOCUMENTED`): signup says free servers no card required; free Dawn KVM VPS root
    access, specs shown only after signup; shared node address with dashboard-assigned ports;
    TOS says free is never lifetime; AUP bans open proxies and VPN exit points for others;
    private-VPN/panel suitability unconfirmed.
  - CreateOS Deploy Free (`DOCUMENTED`): docs claim free tier/no card; pricing lists $0 with 500
    initial credits, up to 1 core / 2 GB RAM / 5 domains / 1 replica; GitHub/Docker/upload/template
    deploy with default subdomain; always-on, persistent volumes, raw TCP and credit expiry
    unconfirmed; separate Free Sandbox is ephemeral HTTPS-only and unsuitable.
  - Existing Selfhost.dev, Natbox.io and Weeny Cloud details kept; Oracle remains card-required and
    excluded from the no-card row. Exclusions recorded for vpsfree.io, NeoHeberg, Simafri,
    ReadyServer (AUP/terms ban VPN/proxy/relay/anonymising services) and other card/ephemeral/
    no-TCP/AUP-ban hosts.
- Added adjacent side-by-side clickable provider badge/button rows (Railway plus eight no-card
  providers, direct provider links, no gaps) to `README.md`, `README.fa.md`, `docs/HOSTING.md` and
  `docs/CLOUD-HOSTING.fa.md`; added/updated provider sections, comparison table, caveats and stale
  404/merge statements (PR #10 merged, `install.sh` live on `main`). Railway remains the only
  live-verified provider; all eight no-card providers are documented-only/unverified live.
- Added `docs/UI-REDESIGN-PROMPT.md`: ready-to-copy Persian prompt for a more minimal TERMINAL UI,
  a more stylish admin login, and systematic bug/lag fixes while preserving features, security,
  RTL/LTR, dark/light themes, self-hosted assets/CSP and tests. Linked from `AGENTS.md`, READMEs
  and project records. No UI code changed in this docs-only task.
- Updated `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`, `HANDOFF.md`, `TASKS.md`,
  `ROADMAP.md`, `.project/*`. Verified with `git diff --check` and provider link/image checks; no
  code/scripts changed, no accounts/payments/deployments/pushes to providers.

# 0.1.0 release candidate — no-card hosting research and documentation — 2026-12-27 (local, unreleased)

- Added no-card hosting guidance (documentation only; no code change) after reviewing official
  docs, pricing pages, APIs and terms on 2026-12-27; no provider account, payment or live
  deployment was created.
- `Selfhost.dev` documented as primary no-card alternative: $5 welcome credit without card (once
  per person, may expire, 18+), EU 2 GB `cpx11` observed at $0.0192/hr ≈ $0.46/day (~10–11 days),
  GitHub Dockerfile app from root `Dockerfile` with container port `4100`, HTTPS platform URL or
  custom domain, public TCP port (e.g. `24443` host→container). Documented critical limitation:
  single-container GitHub deploys have no persistent `/data` volume (SQLite DB, master key, users,
  Xray binary/config, backups lost on recreate/redeploy); Compose volume path needs a public
  prebuilt image not published; project server bills hourly until deleted; promotional-credit-only
  accounts are deleted at zero balance. Status: `PARTIALLY_SUPPORTED`, not live-tested.
- `Natbox.io` documented as no-card one-month trial root VPS (256 MB RAM, 0.5 shared core, 3 GB
  SSD, 100 GB monthly transfer, 5 forwarded IPv4 ports + IPv6 `/80`, EU, no Docker, own-domain HTTPS
  via Domains tab/Caddy, limited Telegram drop-code slots, private personal VPN allowed/public
  proxy banned, not renewed/suspended/deleted schedule); `install.sh --mode systemd` steps added;
  very small/light test only; not live-tested.
- `Weeny Cloud` documented as no-card 7-day full-size trial (4 GB per pricing page, awake, direct
  TCP/UDP) then free 1 vCPU / 1 GB / 10 GiB persistent disk / 50 GB outbound tier that sleeps after
  30 minutes and closes direct TCP/UDP ports; AUP allows authenticated personal VPN/proxy on trial
  and paid plans; custom domains paid; not live-tested.
- Clarified Oracle Cloud Always Free requires card verification and is **not** a no-card option;
  noted KmerHosting free tier lacks a direct TCP/REALITY port and is not recommended; listed ruled
  out card/ephemeral/no-TCP/AUP-ban providers and left unverified leads (MS HOST/CreateOS/
  ReadyServer/vpsfree.io) out of usable options.
- Updated `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md` (Persian
  walkthroughs and comparison table), `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`,
  `HANDOFF.md`, `TASKS.md`, `ROADMAP.md` and `.project/*`.
- Verification: docs-only; `git diff --check` passed. No code, scripts, resources, accounts,
  deployments or push. Live behavior on Selfhost.dev, Natbox.io and Weeny Cloud remains unverified.

# 0.1.0 release candidate — Oracle Cloud Always Free stack + installer open setup mode — 2026-12-27 (local, unreleased)

- Added `install.sh --setup-mode token|open` (default `token`): `open` writes
  `TERMINAL_SETUP_MODE=open` for a fresh one-click/automated deployment where the first visitor can
  create the owner without a setup code; the panel closes open setup permanently once an owner
  exists. Validation rejects unknown modes, existing configs keep their setup mode on re-run with
  the usual ignored-option warning, and `token` behavior is unchanged.
- Updated `scripts/test-install.sh` with invalid `--setup-mode` checks, open-mode test-root install
  assertions (env, summary/warning, no setup code) and an installed-app open-mode setup-status check;
  token-mode coverage remains. No panel application code or schema change.
- Added an Oracle Cloud Always Free root Terraform stack for Oracle Resource Manager:
  `versions.tf` (provider `oracle/oci >= 6.30.0, < 11.0.0`, injected ORM auth + region only),
  `variables.tf` (tenancy/compartment/region, optional `availability_domain`, `ssh_public_key`,
  `ssh_allowed_cidr`, `boot_volume_size_in_gbs` 50–200), `network.tf` (VCN `10.0.0.0/16`, public
  subnet, internet gateway, route table, security list for 22 from CIDR, 80, 443, 24443),
  `compute.tf` (per-AD shape check for `VM.Standard.E2.1.Micro`, pick first AD offering it,
  newest Canonical Ubuntu 24.04 image, instance with ephemeral public IPv4 and 50 GB boot volume),
  `outputs.tf` (`panel_url`, `public_ip`, `xray_endpoint`, `instance_id`, `availability_domain`).
- Added `cloud-init.yaml`: installs prerequisites with apt retries/lock timeout, detects the public
  IPv4 from OCI metadata (IMDSv2 `Authorization: Bearer Oracle`) with external fallbacks, inserts
  idempotent host iptables ACCEPT rules for TCP 80/443/24443 persisted with
  `netfilter-persistent`, runs `install.sh --mode systemd --bind 127.0.0.1 --public-url
  https://PUBLIC_IP --setup-mode open --xray-port 24443`, installs Caddy from the official
  Cloudsmith apt repo, writes a Caddyfile with `default_sni PUBLIC_IP`, direct-IP ACME issuer using
  the `shortlived` profile and loopback reverse proxy to `127.0.0.1:4100`, validates it with
  `caddy validate`, waits for a loopback `--resolve` HTTPS 200 on `/login.html`, and records a
  success marker. Re-running the bootstrap script updates stored IP fields when the ephemeral IP
  changes.
- Updated `.gitignore` (Terraform state/plugins/tfvars), `.dockerignore`, `scripts/build-source-archives.sh`
  (Oracle stack files included in the source archive), `scripts/verify-standalone.sh` (checks all
  stack files, extracts/bootstrap `bash -n`, checks `--setup-mode` help), READMEs
  (`README.md`, `README.fa.md`), `docs/HOSTING.md`, Persian Oracle guide in
  `docs/CLOUD-HOSTING.fa.md`, `docs/INSTALLATION.md`, `docs/CONFIGURATION.md`,
  `docs/TROUBLESHOOTING.md`, `docs/ACCEPTANCE-MATRIX.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`
  and `.project/*`.
- Verification: `bash -n` on scripts; `bash scripts/test-install.sh` passed all groups including
  open-mode; `terraform fmt -check` and `terraform init -backend=false` + `terraform validate`
  (provider v10.1.0) passed; `cloud-init.yaml` parsed as YAML and extracted bootstrap passed
  `bash -n`; generated Caddyfile validated with Caddy v2.11.9 (`Valid configuration`);
  `git diff --check` clean; `cd panel && npm test` run locally (Chromium UI tests skipped locally as
  before). Not verified: live Oracle Cloud deployment, real cloud-init run on OCI, real Caddy service
  and Let's Encrypt direct-IP certificate issuance/renewal, live VLESS traffic on Oracle, and the
  raw `install.sh` URL on `main` (branch not pushed/merged yet). No push, no deployment, and no
  change to the live Railway service or template.

# 0.1.0 release candidate — Linux VPS one-command installer — 2026-12-25 (local, unreleased)

- Added root `install.sh`: safe one-command Linux VPS installer with `--mode auto|systemd|docker`
  (auto prefers systemd, falls back to Docker). systemd mode installs pinned Node.js 22.13.1 with
  SHA-256 verification, production deps from `panel/package-lock.json` with scripts disabled, app
  in `/opt/terminal-panel/app`, data in `/var/lib/terminal-panel` (700, `terminal-panel` service
  user), sandboxed `terminal-panel.service`, and health check. Docker mode builds
  `terminal-panel:local`, mounts `terminal-panel-data` at `/data`, maps panel/Xray ports and checks
  health. First install creates root-only `/etc/terminal-panel/terminal-panel.env` (600) with a
  generated 32-byte base64 master key, `TERMINAL_SETUP_MODE=token`, `TERMINAL_LOCAL_XRAY=1`,
  `TERMINAL_LOCAL_XRAY_AUTO=1` and an auto-detected or supplied `--public-host`. Re-runs update the
  app while preserving config/data (and warn if config options are ignored); mode switching is
  rejected. No default admin, no key printed, no firewall changes.
- Added `scripts/test-install.sh` (isolated test roots, CLI validation, config/key/permission and
  key-redaction checks, re-run preservation, installed-app setup smoke, fake-Docker flow, archive
  extraction). CI runs this test and adds a real Docker-mode installer smoke step (workflow changes
  not yet run on GitHub). Source archive scripts include `install.sh` and the test script; docs,
  READMEs, acceptance matrix and project memory updated. Railway one-click template is unchanged.
- Verification: local installer tests passed; a test-root issue from the live GitHub `main` archive
  with actual Node.js 22.13.1 download/SHA-256/npm ci passed and auto public-host detection passed.
  NOT verified yet: real systemd service startup on a VPS, real Docker-mode install, new CI runs,
  and the raw GitHub install link (available only after merge to `main`). Branch not pushed.
- No application source, dependency or database schema change.

# 0.1.0 release candidate — pushed, CI green — 2026-12-25

- Pushed `feature/phase4-completion` to `terminal-rty/terminal-panel` and opened PR #1 (not merged).
- GitHub Actions CI run `51759877196`: `Test and build check` and `Docker build, startup, health and persistence check` both passed.
- Private backup synced to `terminal-rty/terminal-workspace-backup` (`main` at `78b4611`, 141 source-only files plus the CI workflow file).
- `scripts/sync-private-backup.sh` now skips `.github/workflows/` because the fine-grained token has no `workflow` scope.
- No source code or database schema change in this pass.

# 0.1.0 release candidate — source archives, CI readiness, version alignment and owner guides — 2026-12-24 (local, unreleased)

- Source-only archives built and verified in `exports/` (git-ignored, not committed): `terminal-panel-source.zip` (101 files) and `vps-hunter-source.zip` (32 files); archive SHA-256 values are in `exports/SHA256SUMS.txt`, each with `MANIFEST.sha256` inside, a `.manifest.txt` next to it and `SHA256SUMS.txt`. `scripts/build-source-archives.sh` rebuilds and verifies them and refuses secrets, databases, keys, logs, archives and dependencies. The external private backup repo is still incomplete until the owner uploads or pushes and verifies it.
- Version consistency: Free VPS Hunter root `package.json` and `package-lock.json` are now `1.4.0` (were `1.3.1` / `1.1.0`; the changelog already had `1.4.0`), without downgrading or removing old entries. TERMINAL Panel `VERSION`, `panel/package.json` and `panel/package-lock.json` stay `0.1.0`. Independent versions are documented in `docs/VERSIONING.md`; the old `1.4.0` changelog bullet is now a `## 1.4.0 (preview)` section.
- Reproducible standalone package verified: `scripts/verify-standalone.sh` extracts `terminal-panel-source.zip` to a temp folder, runs `npm ci`, 51/51 tests pass (incl. Chromium UI and responsive), checks static assets, first-run setup, SIGTERM graceful exit (0), data dir mode 700, `master.key` mode 600 and owner persistence after restart.
- CI workflow: added explicit backend, Chromium browser and responsive test steps and a Docker job (non-root check, isolated compose startup with test-only setup code, `/login.html` health, test owner creation, restart persistence check, cleanup); added `workflow_dispatch`. Status stays UNVERIFIED (Docker not installed here; workflow not run on GitHub). Owner steps: `docs/CI.md`.
- Installation experience: reviewed; the repository has **no automated installer script and no one-command installer**, only documentation, Dockerfile, compose and manual commands. `docs/INSTALLATION.md` expanded with environments, prerequisites, configuration, first-run, storage, permissions, restart/shutdown, backup, update, recovery and troubleshooting.
- Cloud compatibility: Lucity identity verified (`lucity.cloud`, EU provider); `docs/HOSTING.md` updated with official Railway/Render/Lucity docs and limits; new Persian beginner guide `docs/CLOUD-HOSTING.fa.md`. No accounts, purchases or deployments were made; live hosting remains unverified.
- New docs: `docs/ACCEPTANCE-MATRIX.md` (every requirement with an honest status), `docs/ANDROID-OWNER-GUIDE.fa.md`; updated `docs/GITHUB.md`, `docs/RELEASE.md`, `docs/VPS-HUNTER.md`, `README.md`, `README.fa.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`, `.project/*`.

---

# 0.1.0 release candidate — QA, browser regression and recovery verification — 2026-12-24 (local, unreleased)

- Full browser regression suite now runs with Chromium: `panel/test/ui.test.js` 14/14 pass and `panel/test/responsive.test.js` passes (320-1920px, fa/en, dark/light). Full `cd panel && npm test`: 51 passed, 0 failed, 0 skipped.
- New UI coverage: Logs pagination, page navigation, category/date filters, empty filter state and reset; backup list, integrity validation, create with confirmation; About card real fields; English mode on Logs and Settings cards (no Persian text remains).
- Added `panel/test/persistence-upgrade.test.js`: restart persistence with the file master key (setup, server, backup, login), rollback/restore with recovery copy and post-backup data removed, hosting env detection (`PORT`, `RAILWAY_PUBLIC_DOMAIN`, `RENDER_EXTERNAL_URL`, `TERMINAL_SECURE_COOKIES`).
- VPS Hunter: Telegram gate moves focus into the dialog, marks the page behind `inert`/`aria-hidden` and returns focus to the search button on confirm; filter chips have initial `aria-pressed` states. `scripts/test-terminal-ui.cjs` now accepts `CHROMIUM_PATH`/`SCREENSHOT_DIR`, falls back to the panel Playwright install, and passes 12 checks with Chromium; Worker tests: ALL PASSED.
- Added `docs/PWA-REVIEW.md` (PWA feasibility review; not implemented, decision D-005).
- Added `scripts/sync-private-backup.sh`: dry-run source-only staging with a hard secret/sensitive-file scan; `PUSH=1` commits and pushes to the private backup repository. Dry run staged 135 files. No push was made here.
- Release candidate files: `VERSION` and `panel/package.json` are both `0.1.0`; schema unchanged (versions 1-3).
- Not verified: Docker build/compose (no Docker in this environment), live provider hosting, real VPS (T-021).
- Requires owner approval: separate `vps-hunter` repo. LICENSE is MIT (`LICENSE`, 2026-12-25); public branch is merged to `main`.

---

# Phase 4 — Application completion, packaging and recovery docs — 2026-12-24 (local, unreleased)

- Logs page: pagination with bounded page size (25/50/100, max 100), category filter, date range filter, pager info, empty state for filters. `GET /api/audit` stays backward compatible (`logs` array) and adds `total`, `page`, `pageSize`, `totalPages`, `hasMore`. Filters: `category`, `from`, `to`. No schema change.
- Backup management: new `GET /api/backups`, `POST /api/backups` and `POST /api/backups/:name/validate` (login + CSRF). Strict backup filenames, no overwrite of an existing backup, no public download. Settings page shows backups, creates a backup after confirmation and validates integrity with real results.
- Local restore script `panel/scripts/restore.mjs`: panel stopped, integrity check first, recovery copy of the current database before replace. Web restore is intentionally not offered.
- `TERMINAL_BACKUP_DIR` is now part of the loaded config and `panel/.env.example`.
- Graceful shutdown: the server forces exit after 10 seconds if a connection blocks shutdown.
- Packaging: `compose.yaml` (named volume, health check, init, localhost port), non-root `USER node` in the `Dockerfile`, new docs in `docs/` (installation, Docker, configuration, troubleshooting, backup, restore, recovery, upgrade, rollback, hosting, VPS Hunter, release).
- Project memory in `.project/` (master plan, state, decisions, task queue, known issues, test status, release checklist, next action). `AGENTS.md` now requires reading it first.
- Added `panel/test/audit-backup.test.js` (audit pagination/filters and backup API guards). Backend tests: 15 passed in the changed test set.
- Database schema: unchanged (versions 1-3). No migration added.
- Not verified here: Docker build, GitHub Actions, Playwright UI/responsive tests (no Chromium/Docker in the environment), real VPS.

---

# Phase 2 — UI/UX and product polish — 2026-12-23 (local branch dev/phase2-ui-ux)

- New design system in `panel/public/panel.css`: centralized tokens (colors, spacing, radius, typography, shadows, motion, breakpoints), dark (green/black), light (green/white) and system themes with persisted preference and no wrong-theme flash.
- Reworked application shell: sticky topbar, collapsible desktop sidebar (persisted), accessible off-canvas mobile drawer with focus trap and Escape handling, active page indicator, breadcrumbs, account menu, skip link and consistent focus-visible styles.
- Dashboard now shows only real API data: server status, host gauges, network traffic chart, user statistics, storage diagnostics (`/api/storage`), backup status and app version (`/api/meta`), recent activity and admin warnings (storage problems, unsafe legacy default admin). Unavailable data shows an explicit unavailable state.
- Removed the fake protocol selector in the inbound form; the backend only creates VLESS + REALITY. A read-only badge now shows the real protocol and an explicit hint explains that manual apply is PRO-only.
- Replaced `window.confirm` with an accessible in-app confirm dialog for deleting inbounds/users and resetting user traffic.
- New toast notification region with success/error/warning/info styles, dismiss control, automatic dismissal and screen-reader roles.
- Forms: required markers, field hints, password visibility toggles, autocomplete attributes, aria-invalid states, translated validation messages, duplicate-submit guards and loading button states.
- Loading skeletons, empty states and error states with retry controls for dashboard cards, servers, inbounds, users and logs.
- Full Persian/English dictionary update in `panel/public/i18n.js`; RTL/LTR handling for layout, icons, modals, toasts and mixed technical values.
- Self-hosted fonts (Vazirmatn, Space Grotesk, Space Mono — SIL OFL) in `panel/public/fonts`; Google Fonts links removed and CSP tightened to `font-src 'self'`.
- Added `GET /api/meta` (version, backup summary, unsafe legacy admin flag).
- Added Playwright UI tests (`panel/test/ui.test.js`), rewritten responsive test covering 320-1920px, both languages and themes, an isolated fixture (`panel/test/helpers/ui-fixture.js`) and a screenshot script (`panel/scripts/screenshots.mjs`) with 14 real preview screenshots in `panel/preview/phase2/`.
- CI workflow now checks public scripts and installs Playwright Chromium before running tests.
- Documentation updated: TASKS.md (Phase 2 tasks and interaction review), ROADMAP.md, HANDOFF.md, DEVELOPMENT.md, CHANGELOG.md, panel/README.md.

---

# Phase 1 — Foundation, preservation and reliability — 2026-12-23

- Preserved current work on a dedicated local branch.
- Improved .gitignore and .dockerignore to protect secrets, databases, keys, logs and archives.
- Removed automatic admin/admin account creation; first-run setup now requires a setup code and owner-chosen password.
- Added concurrency protection for setup requests.
- Improved master-key lifecycle: no silent replacement when a database exists; directory accessibility checks; storage diagnostics.
- Added safe backup/restore foundation using VACUUM INTO with integrity validation and metadata.
- Added GitHub Actions CI workflow for the terminal-panel project.
- Added AGENTS.md, ROADMAP.md, TASKS.md, DEVELOPMENT.md.

---

# TERMINAL update — 2026-12-21

- Rebranded the existing interface and incorporated the supplied logo as an optimized responsive background; retained the existing tutorial and Sites deployment path.
- Replaced simulated search counts with unique-provider counts; zero, loading, filtering, cancellation and fallback use actual data.
- Replaced large cards with compact independently expandable details; explicitly marked unverified information and unknown verification dates.
- Broadened rotating English/Persian queries, increased the configurable provider ceiling, tightened deduplication and separated trial from credit-only classifications.
- Kept the existing API, starters, cache, rate limits, timeouts and secret bindings. Prevented upstream HTTP error bodies from being relayed into errors.
- Added provider and optional browser regression tests. This release does not independently verify offers or guarantee discovery of every provider.

---

# Changelog

TERMINAL Panel (0.1.0) and Free VPS Hunter (1.4.0) are independent products with independent versions. See `docs/VERSIONING.md`.

## 1.4.0 (preview)

- Stronger search on preview: persistent D1 storage, growing offer list, credit guard (~900/month cap), quality scoring, batched queries (8 per refresh), unverified/lastChecked badges, load-more pagination, expanded starter list, listicle filtering.

## 1.3.1 — 2026-12-21

- Added a Telegram membership gate: on first visit the page shows a modal asking the
  visitor to join the Telegram channel (https://t.me/vpshunter_fa) before using
  the site. "I joined" stores the choice in localStorage and unlocks the page.
  Includes a language toggle inside the gate (Persian/English).
- Backend, Worker, /api/search, caching and rate limiting untouched.

## 1.3.0 — 2026-12-21

- Redesigned the front end as a classic hacker/terminal look: pure black background,
  terminal green text, amber warnings, red errors, thin green borders, scanlines,
  blinking cursor and a typing animation (respects prefers-reduced-motion).
  Removed glassmorphism, purple/blue glow and neon gradients.
- Added a Persian/English language toggle at the top of the page (persisted in
  localStorage). All static UI text, loading steps, alerts, toasts and the security
  warning switch with it. Document lang/dir update on toggle.
- Found-server descriptions are now fully Persian: starters store both Persian
  (summary, label) and English (summaryEn, labelEn) text; live Tavily summaries
  are translated with a rule-based dictionary plus a free MyMemory fallback
  (cached in memory and localStorage). Untranslatable text is shown as-is.
- Badges are translated to Persian in Persian mode (exact map + regex patterns).
  Filter search is digit-insensitive (Persian and English digits match).
- Added Telegram channel (https://t.me/vpshunter_fa) and GitHub
  (https://github.com/terminal-rty) links to the top bar and footer.
- Cards render badge/summary with dir="auto"; summary uses text-align: start.
- Backend, Worker, /api/search, caching, rate limiting and security untouched.
- Rebuilt (npm run build:sites) and redeployed to preview then production.

## 1.2.0 — 2026-12-21

- Now hosted on Freebuff Sites: Cloudflare Worker (`sites/worker.js`) plus static files.
  The Worker runs the same `api/search.js` + `lib/*` code, serves the site files, and
  keeps good live answers in the Cloudflare edge cache for 30 minutes.
- Public link: https://free-vps-hunter-kesqv9.freebuff.site (preview link also live).
- The Tavily key is stored only in Freebuff Sites Secrets as `TAVILY_API_KEY`
  (preview and production) and passed to the Worker as `env`. Never in files or the bundle.
- Added `scripts/build-sites.js` (`npm run build:sites`) and `deploy.json`; build output
  goes to `sites-dist/` (Worker bundle + 4 public files).
- Added Worker tests: `scripts/test-sites-worker.mjs` and fake Tavily `scripts/mock-tavily.js`.
- Edge cache key is versioned (`?v=2`) to force a fresh live call after a change.
- `HANDOFF.md` updated for the Sites version, with a design-only starter prompt for the next AI.

## 1.1.0 — 2026-12-21

- Server cache for search results (30 minutes). Cached users never call the web search API.
- Request coalescing: 100 users at the same time share ONE running search.
- Rate limit per IP: 10 searches per minute, with a friendly Persian message (HTTP 429).
- Timeouts on every web search call and a deadline for the whole search.
- Fallback chain: fresh cache → old cache → built-in starter list. Never a blank page.
- Static files now use gzip / brotli, ETag (304) and Cache-Control headers.
- Front end: debounced filter box, lighter blur on phones, animations use only
  transform and opacity, fetch timeout (15 s), friendly rate-limit message.
- Backend split into small modules under `lib/`. Added `scripts/load-test.js`
  (`npm run load-test`) with 100 simultaneous users.
- Added `HANDOFF.md`, expanded `.env.example`, added this changelog.

## 1.0.0 — 2026-12-21

- First version: Persian RTL page, glass cards, hero button, filters, card search,
  copy list, warning box, built-in starter list, Tavily web search, local server,
  Vercel-ready `api/search.js`.
