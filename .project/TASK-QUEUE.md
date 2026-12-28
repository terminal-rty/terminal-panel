# TASK-QUEUE

Statuses: TODO, IN_PROGRESS, BLOCKED, READY_FOR_REVIEW, DONE.
Priority: P0 data loss, P1 essential, P2 install/usability, P3 improvements, P4 optional.

## T-046 — Single-port Pterodactyl/KataBump mode (Node.js 26, port 20275)

- Priority: P0
- Status: DONE locally (code, tests, docs, archive/standalone); live KataBump/Node 26 run and GitHub Actions UNVERIFIED
- Dependencies: owner Katabump single-port request
- Description: serve panel HTTPS + all AUTO/PRO VLESS + REALITY links on one public port with root `index.js`; built-in self-signed TLS; loopback local Xray; single-port link/API/UI behavior.
- Verification: `panel/test/single-port.test.js` 11/11; full `cd panel && npm test` on Node v24.24 (62 passed, 2 Chromium skipped, 0 failed); archive/standalone verification; see `.project/TEST-STATUS.md`.
- Remaining: push branch to `terminal-rty/terminal-panel` and verify GitHub Actions; live test on KataBump Node 26; set `TERMINAL_LOCAL_PUBLIC_HOST` if `SERVER_IP` is missing/`0.0.0.0`.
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
- Status: DONE (GitHub Actions CI + live Railway Docker deploy; Docker still unavailable in local sandbox)
- Dependencies: Docker host or CI runner
- Acceptance: `docker build -t terminal-panel .` succeeds and `GET /login.html` returns 200 in the container.
- Verification: CI runs `51796279421`, `51799055919`, `51800539352`: Docker build, non-root entrypoint, compose health, setup and restart persistence passed; live Railway deploy of `faaecfc` also succeeded with `/data` volume.
- Remaining work: none for CI/live; local sandbox Docker check remains unavailable (`docs/CI.md`).

## T-024 — PWA support

- Priority: P3
- Status: BLOCKED (feasibility reviewed in `docs/PWA-REVIEW.md`; not implemented, decision D-005: deferred until after a verified release)
- Acceptance: manifest, icons, safe service worker that never caches auth/private API responses, version-aware assets, offline informational page.
- Verification: browser installability check on Android.

## T-025 — Upload remaining backup files (Phase 3)

- Priority: P0 (source preservation)
- Status: BLOCKED (owner action; local source-only archives built and verified)
- Dependencies: owner GitHub session
- Description: remote `terminal-workspace-backup` still lacks large/binary files and latest changes.
- Completed 2026-12-24: `exports/terminal-panel-source.zip` (101 files) and `exports/vps-hunter-source.zip` (32 files) with `MANIFEST.sha256`, `.manifest.txt` and `SHA256SUMS.txt`; internally verified. External upload NOT done.
- Remaining work: owner uploads the archives/files via GitHub web or runs `PUSH=1 bash scripts/sync-private-backup.sh` with GitHub credentials; then verify blob SHAs / archive checksums independently.
- Verification: remote SHA-256 comparison against local files/archives.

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
- Status: READY_FOR_REVIEW (docs only; no push; LICENSE not chosen)
- Added 2026-12-24: `docs/CI.md`, `docs/VERSIONING.md`, `docs/ACCEPTANCE-MATRIX.md`, expanded `docs/INSTALLATION.md`, updated hosting/versioning docs. Public push still NOT approved; no LICENSE.
- Completed work: `README.md`, `README.fa.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`,
  `KNOWN-ISSUES.md`, `RELEASE-CHECKLIST.md`, `.github/ISSUE_TEMPLATE/*.yml`, `.github/pull_request_template.md`,
  `docs/GITHUB.md` (labels/milestones), `docs/RELEASE.md`.
- Remaining work: choose a LICENSE; review the public repo layout; owner approval to push and to mirror the clean
  standalone panel structure. `docs/PWA-REVIEW.md` and `scripts/sync-private-backup.sh` added this session.
- Verification: files exist; `VERSION` = `panel/package.json` = 0.1.0; no push made; public repo untouched.

## T-031 — Source-only archives (final readiness pass)

- Priority: P0
- Status: DONE locally (external backup remains T-025 / BLOCKED)
- Completed: `scripts/build-source-archives.sh` produces `exports/terminal-panel-source.zip` (101 files, about 621K) and `exports/vps-hunter-source.zip` (32 files, about 540K) with manifests and `exports/SHA256SUMS.txt`; `unzip -t` and SHA-256 verification passed; no secrets/DBs/keys/logs/archives/node_modules; `exports/` git-ignored.
- Verification: script output + `exports/SHA256SUMS.txt`.

## T-032 — Version consistency

- Priority: P1
- Status: DONE
- Completed: Free VPS Hunter root `package.json` and `package-lock.json` set to `1.4.0` (were 1.3.1 / 1.1.0; changelog already 1.4.0). TERMINAL Panel `VERSION`, `panel/package.json`, `panel/package-lock.json` = `0.1.0`. Old changelog entries kept; 1.4.0 bullet formatted as `## 1.4.0 (preview)`. Rules in `docs/VERSIONING.md`.
- Verification: node consistency check -> CONSISTENT.

## T-033 — Reproducible standalone package verification

- Priority: P1
- Status: DONE
- Completed: `scripts/verify-standalone.sh` extracts the panel archive to a temp folder, `npm ci` from lockfile, syntax checks, 51/51 tests pass (Chromium UI and responsive included), static assets 200, setup HTTP 201, SIGTERM exit 0, data dir 700, master.key 600, owner persists after restart.
- Verification: `STANDALONE VERIFY PASSED` (see `.project/TEST-STATUS.md`).

## T-034 — Docker and CI readiness

- Priority: P2
- Status: DONE (verified 2026-12-25: CI run `51759877196` green for test and docker jobs)
- Completed: workflow now has explicit backend, Chromium browser and responsive steps and a Docker job (build, non-root check, compose start with test-only setup code, `/login.html` health, test owner setup, restart + persistence check, cleanup); `workflow_dispatch` added. Static review of Dockerfile/compose done. Owner trigger steps in `docs/CI.md`.
- Remaining: none for CI; local sandbox still has no Docker.

## T-035 — Installation experience review

- Priority: P2
- Status: DONE (documentation); automated installer added later in T-041
- Completed: expanded `docs/INSTALLATION.md` with supported environments, prerequisites, configuration, first-run, storage, permissions, restart, backup, update, recovery and troubleshooting; root `install.sh` was later added in T-041 (originally no installer existed).

## T-036 — Cloud dashboard compatibility review

- Priority: P2
- Status: DONE (docs); live hosting UNVERIFIED
- Completed: verified official docs for Railway, Render and Lucity (`lucity.cloud` identity confirmed); updated `docs/HOSTING.md`; added Persian beginner guide `docs/CLOUD-HOSTING.fa.md` separating dashboard hosting, persistent storage, separate VPS infrastructure, limits, free tiers and costs. No accounts, purchases or deployments.

## T-037 — Final acceptance matrix

- Priority: P1
- Status: DONE
- Completed: `docs/ACCEPTANCE-MATRIX.md` lists every original requirement with implementation status, test status, limitation and owner action. Overall: local release candidate, not production-ready while Docker/CI, real VPS, live hosting and external backup are unverified.

## T-038 — Android owner guide

- Priority: P2
- Status: DONE
- Completed: `docs/ANDROID-OWNER-GUIDE.fa.md` (source preservation, archives, GitHub repos/branches/PRs, Actions, releases, persistence, backups, license choices, Freebuff continuation, context recovery; owner-approval actions marked).

## T-039 — Local host Xray (PaaS/Railway/Lucity)

- Priority: P1
- Status: DONE (merged to `main`; CI green; live Railway verified 2026-12-25)
- Description: let the panel host itself be managed as a local Xray node (no SSH/systemd) while keeping remote SSH servers.
- Acceptance: local server creation without SSH credentials; `transport` in list/get; LocalRunner allowlist/timeouts; ProcessManager with PID/log/backoff/reattach; local install/apply/stats scripts; XrayService session factory; UI local option, badge and process status; Docker volume/env and PaaS docs; tests pass.
- Completed Phase 1: migration v4, ServerService local transport, LocalRunner, `panel/test/local-runner.test.js`.
- Completed Phase 2: `panel/lib/process-manager.js`, `panel/lib/runner.js`, local install/apply/stats scripts, XrayService session factory + local flow, app wiring/`/api/meta` local status; `panel/test/process-manager.test.js` and `panel/test/local-xray.test.js`.
- Completed Phase 3: local transport UI, local badge, About local process status, fa/en strings, Docker tooling + compose env, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`, `docs/CONFIGURATION.md`, `docs/DOCKER.md`, CI test list, UI form subtest.
- Merged with owner approval: PR #2 (`3e60cbe`, feature + CI non-root fix), PR #3 (`08e534d`, v5 `public_port` override for TCP Proxy external port), PR #4 (`faaecfc`, `.json` temp config validation fix + Railway `PORT` docs), PR #5 (`8da4f39`, live-verification docs), PR #6 (`6ccd1b7`, startup auto-restart after full container replacement). CI runs `51796279421`, `51799055919`, `51800539352`, `51802287271`, `51803375909` all green (test/browser + Docker).
- Live Railway verification (`faaecfc`): Docker deploy success; panel HTTPS 200; `/data` volume; env `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `PORT=8080`; TCP Proxy mapping public 32727 -> internal 24443; local server added with public host/port; AUTO setup installed Xray v26.11.9 and detached process running; VLESS + REALITY traffic through public proxy returned HTTP 204; quota user stats recorded; temp user removed and mode restored to `auto`.
- Live redeploy verification (`6ccd1b7`): container replacement killed the old process; panel startup auto-restarted Xray from persisted `config.json` (PID 16), and VLESS + REALITY through public TCP Proxy returned HTTP 204 without manual Apply/AUTO.
- Local verification: final `npm test` 51 tests, 49 passed, 2 skipped (Chromium unavailable locally; browser tests passed in CI), 0 failed; targeted PR #6 tests 8/8. Follow-up PR #7 (`e2a4930`) fixed a dashboard user-stats render race found by main CI (UI tests passed in CI).
- Remaining/Not run: live Lucity/Render/Fly.io; Railway billing/sleep behavior unexercised. Remote `panel/lib/scripts/xray-apply.sh` still has extensionless `mktemp` config pattern (pre-existing, out of this task scope; see KNOWN-ISSUES).

## T-027 — Settings About details (Phase 4C)

- Priority: P2
- Status: DONE (local; browser UI test not run here)
- Acceptance: About card shows real app name, version, storage status, device time zone and real date/time format sample; no fake switches.
- Verification: `node --check panel/public/panel.js`; no Chromium available for a browser check.
- Related commits: working tree on top of `fed4e97`.


## T-040 — One-click Railway deploy (template + open setup + local auto-provision)

- Priority: P1
- Status: DONE (merged PR #8 `bb89287`; CI run `51819398534` green; full one-click runtime flow verified live 2026-12-25)
- Description: make cloud deployment one-click: deploy button, no manual Railway/panel/Xray setup, first visitor creates admin without a setup code on fresh instances, local node and AUTO inbound provision from Railway TCP Proxy variables.
- Completed:
  - Published Railway template `terminal-panel` (ID `2228833a-aaf2-4344-b056-1d543114a483`) with source `terminal-rty/terminal-panel` `main`, root `Dockerfile`, `/data` volume, domain port `8080`, TCP Proxy `24443`, `PORT=8080`, `TERMINAL_SETUP_MODE=open`, `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_XRAY_AUTO=1`, generated 32-byte base64 `TERMINAL_MASTER_KEY`, health check `/login.html`.
  - Verified template provisioning mechanics on a fresh temporary Railway project on old `main` (service, volume, domain, TCP Proxy, variables, secret, health check); temporary project deleted.
  - Code: `TERMINAL_SETUP_MODE=open` (default `token` unchanged; open closes permanently after first owner), `/api/auth/setup` signs in the new owner in open mode, login UI hides the setup-code field, startup auto-provision creates one `Local Node` from `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT` or `RAILWAY_TCP_PROXY_DOMAIN`/`RAILWAY_TCP_PROXY_PORT` with one-time `settings` marker, AUTO setup only while the local node has no inbound, authenticated node/user endpoints await `localXrayReady`, dashboard/meta/users fetch timeout raised to 240s.
  - Tests: `setup.test.js`, `local-xray.test.js`, `persistence-upgrade.test.js`, `ui.test.js` updated; full `npm test` locally 53 tests, 51 passed, 2 skipped (Chromium unavailable locally; CI runs browser tests), 0 failed.
  - Docs/READMEs/compose updated with deploy button, beginner steps (EN + FA), security/limits, new env vars, and honest provider statuses.
  - Merged PR #8 (`bb89287`); PR and `main` CI run `51819398534` passed both `Test and build check` (incl. Chromium UI/responsive) and `Docker build, startup, health and persistence check`.
  - Live-verified complete one-click flow on a fresh temporary Railway project from published template `terminal-panel` at `main` `bb89287`: open setup status required no code, `POST /api/auth/setup` returned 201 + authenticated owner, one online `Local Node` (`transport=local`) auto-provisioned from generated TCP Proxy env with AUTO inbound `auto-vless-reality` + default user link, local Xray process running, real VLESS + REALITY traffic via TCP Proxy returned HTTP 204, second setup returned 409 / `needsSetup:false`. Temporary project and generated credential/link/config/log files deleted; live `cooperative-adventure` untouched.
- Remaining (optional / out of scope):
  - Render/Lucity/Fly.io remain unverified live; Railway Free plan sleep/usage/billing limits not exercised.

## T-041 — Linux VPS one-command installer (`install.sh`)

- Priority: P0
- Status: IMPLEMENTED_UNVERIFIED (local test-root/fake-Docker checks pass; branch not pushed; real VPS systemd startup and real Docker-mode/CI installer steps not run)
- Description: safe one-command Linux VPS install (systemd Node service or Docker), idempotent, preserves config/data, root-only env with generated master key and token setup, local Xray auto-setup, setup code only in logs, no firewall changes, no default admin.
- Completed:
  - Root `install.sh` with `--mode auto|systemd|docker`, `--public-host`, `--panel-port`, `--xray-port`, `--xray-public-port`, `--bind`, `--public-url`, `--source-dir`, `--source-url`; test-only root/Node/`file://` hooks; source archive extraction limited to panel/support files; Node 22.13.1 download with SHA-256 verification; production `npm ci --omit=dev --ignore-scripts`; app atomic swap; systemd sandboxed unit; Docker build/run/volume; health checks; setup-code instructions; no firewall edits; key never printed; re-run preserves env/data and rejects mode switching; ignored config options warn.
  - `scripts/test-install.sh` covering invalid CLI args, isolated systemd test root, config permissions/key length/key redaction, config preservation, ignored-option warning, edited env port reload, installed app login/setup status, fake-Docker container flow/mappings/health/replacement, and source archive extraction.
  - CI: added installer script tests to `test` job and a real Docker-mode installer smoke test + cleanup to `docker` job (unverified until pushed/run). Updated standalone archive scripts to include installer/test and docs/READMEs/acceptance/project records.
- Verification: `TEST_NODE_BIN=/opt/node/bin/node bash scripts/test-install.sh` passed all groups; full test-root install from live GitHub `main` archive with real Node 22.13.1 download/SHA-256 and `npm ci` passed with key redaction; auto public-host detection passed; `bash -n` and `git diff --check` passed; see `.project/TEST-STATUS.md`.
- Not run / remaining: real VPS systemd service start + health via `systemctl`; real Docker-mode install (no Docker in sandbox; fake CLI only); new CI installer steps on GitHub after owner-approved push; raw GitHub install URL after merge to `main`; live VPS Xray/SSH traffic (T-021).

## T-042 — Oracle Cloud Always Free stack + installer `--setup-mode open`

- Priority: P1
- Status: REMOVED (stack files deleted 2026-12-27 in T-045; `--setup-mode open` retained and tested; historical implementation was local-only/unverified)
- Description: free 24/7 deployment option beyond Railway using Oracle Cloud Always Free + Resource Manager, and `install.sh --setup-mode token|open` so the fresh cloud deployment can be claimed without a setup code safely.
- Completed:
  - Root Terraform stack `versions.tf`, `variables.tf`, `network.tf`, `compute.tf`, `outputs.tf` and `cloud-init.yaml`; deploy button in READMEs/docs; source archive and standalone verification include the stack files; `.gitignore`/`.dockerignore` exclude Terraform state.
  - `cloud-init.yaml` bootstrap: apt retries with dpkg lock timeout; public IPv4 from OCI metadata + external fallbacks; idempotent host iptables ACCEPT rules for 80/443/24443 persisted with `netfilter-persistent`; existing env IP sync (tested function); `install.sh --mode systemd --bind 127.0.0.1 --public-url https://IP --setup-mode open --xray-port 24443`; Caddy from official Cloudsmith repo; Caddyfile with `default_sni`, direct-IP ACME `shortlived` profile and loopback reverse proxy; loopback `--resolve` health wait; bootstrap log and success marker.
  - `install.sh`/`scripts/test-install.sh`: `--setup-mode token|open` validation, default `token` unchanged, env persistence and re-run preservation, open-mode test-root assertions, installed-app open-mode setup status.
  - Docs: English + Persian Oracle guides (card verification, home region only, one AD/capacity risk, idle reclamation, ephemeral IP, open-setup warning, unverified status), `HOSTING`, `INSTALLATION`, `CONFIGURATION`, `TROUBLESHOOTING`, `ACCEPTANCE-MATRIX`, `CHANGELOG`, `HANDOFF`, `ROADMAP`, project memory.
- Verification: `terraform fmt -check`; `terraform init -backend=false` + `terraform validate` with `oracle/oci` v10.1.0; Caddy v2.11.9 `validate` on the generated Caddyfile; YAML parse of `cloud-init.yaml` + extracted bootstrap `bash -n`; IP-sync function test; `bash scripts/test-install.sh` passed; panel tests run; `git diff --check` clean.
- Not run / remaining: live Oracle Cloud stack apply and cloud-init on OCI; real Caddy service; Let's Encrypt direct-IP certificate issuance/renewal; VLESS traffic on OCI. (Historical: branch was merged via PR #10; `install.sh` is live on `main`.)

## T-043 — No-card provider research, side-by-side provider links and documentation

- Priority: P1
- Status: REMOVED (all non-Railway provider docs/links/buttons deleted 2026-12-27 in T-045; historical docs-only research was never live-tested)
- Dependencies: owner request for all usable no-card hosting sites regardless of specs; exclude card-required Oracle and AUP-banned providers
- Description: add every usable no-card provider with honest caveats, show all added sites side-by-side like Railway with direct links, and keep Railway as the only live-verified provider.
- Completed:
  - Selfhost.dev, Natbox.io, Weeny Cloud (existing) plus KmerHosting Free VPS, Vertex Nodes, MS HOST Free Docker, Solare and CreateOS Deploy Free added to `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`, `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md` and project records.
  - Adjacent side-by-side clickable badge/button row (Railway + eight no-card providers, no gaps) added to both READMEs, `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md`; each button links to the provider/deploy page. Oracle stays separate with card-required warning.
  - Provider caveats recorded: Selfhost.dev no persistent `/data` on single-container GitHub deploy; Natbox.io 256 MB/Telegram slots/private personal VPN only; Weeny Cloud free tier sleeps and closes direct TCP/UDP; KmerHosting $0/256 MB/no extra raw TCP so Local Node not directly exposable; Vertex Nodes IPv6-only by default; MS HOST Free volume/raw-TCP unconfirmed; Solare specs/ports after signup and free never lifetime; CreateOS credit-based/free persistence/TCP unconfirmed, Free Sandbox unsuitable.
  - Exclusions recorded: Oracle (card verification), vpsfree.io/NeoHeberg/Simafri/ReadyServer (AUP/terms ban VPN/proxy/relay/anonymising services), plus card-required/ephemeral/no-TCP/AUP-ban hosts.
  - Updated `.project/*`, `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`.
- Verification: `git diff --check`; docs/link/image URL checks. No code/scripts/resources changed.
- Not run: live panel deployment on any of the eight no-card providers; all remain unverified live with this panel.

## T-044 — Ready-to-copy UI redesign, admin-login and bug/lag prompt

- Priority: P3
- Status: PARTIAL (UI prompt retained; provider-doc portion of its commit removed in T-045; prompt not executed)
- Dependencies: owner request for a minimal TERMINAL UI, a more stylish admin login and fixing all bugs/lag
- Description: add a ready-to-use prompt in project instructions covering minimal TERMINAL UI, a more stylish admin login, and systematic bug/lag/performance fixes while preserving features, security, RTL/LTR, themes and tests.
- Completed:
  - Added `docs/UI-REDESIGN-PROMPT.md` with a ready-to-copy Persian prompt, constraints, design direction, login direction, bug/performance checklist, validation and reporting requirements.
  - Linked it from `AGENTS.md`, `README.md`, `README.fa.md` and project records.
  - No UI code changed in this docs-only task; the prompt is intended for a follow-up implementation session.
- Verification: `git diff --check`; docs review.
- Not run: the prompt itself has not been executed; no UI changes/tests were performed in this task.

## T-045 — Railway-only hosting cleanup (remove all added providers except Railway)

- Priority: P1
- Status: DONE (local docs/files on branch `docs/railway-only-hosting`; validated; ready to merge to `main`)
- Dependencies: owner request to remove every added hosting site except Railway
- Description: remove all non-Railway provider docs, buttons, links and caveats, and the Oracle Cloud stack; keep Railway and provider-independent installer/local-node features.
- Completed:
  - Rewrote `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`, `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md` for Railway-only third-party hosting (self-hosted VPS/Docker retained); removed removed-provider references from `docs/TROUBLESHOOTING.md`, `docs/ANDROID-OWNER-GUIDE.fa.md`, `docs/UI-REDESIGN-PROMPT.md`, `docs/CONFIGURATION.md`, `panel/README.md`, `Dockerfile`.
  - Deleted Oracle stack files `cloud-init.yaml`, `compute.tf`, `network.tf`, `outputs.tf`, `variables.tf`, `versions.tf`; cleaned `.dockerignore`, `.gitignore`, `scripts/verify-standalone.sh`, `scripts/build-source-archives.sh`.
  - Preserved `install.sh` (`--setup-mode token|open`), `scripts/test-install.sh`, Railway one-click template and `docs/UI-REDESIGN-PROMPT.md`; updated records/changelog/handoff/tasks/roadmap/project memory.
- Verification: `git diff --check`; `bash -n` on changed scripts; `bash scripts/test-install.sh` (including open setup mode); targeted panel tests and `cd panel && npm test` with Chromium workaround. No provider account/payment/deployment or live infrastructure change.
