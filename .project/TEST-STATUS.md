# TEST-STATUS (2026-12-28 single-port Pterodactyl/KataBump; earlier checkpoints below)

## 2026-12-28 — Single-port Pterodactyl/KataBump mode (T-046, local branch)

Environment: Linux sandbox/Termux Node v24.24.0, panel dependencies present, no Chromium (Playwright
reports `Unsupported platform: android`), no Node 26 runtime, no live KataBump/Pterodactyl server,
no Docker. Commands run from `/root/projects/terminal-panel`.

| Check | Result |
| --- | --- |
| `NODE_ENV=test node --test panel/test/single-port.test.js` (after final code/UI edits) | **PASSED**: 11 tests, 11 passed, 0 failed, 0 skipped |
| `cd panel && NODE_ENV=test npm test` (rerun after final code/UI edits) | **PASSED with skips**: 64 tests, 62 passed, 2 skipped (`ui.test.js`, `responsive.test.js`: Chromium unavailable; Playwright reports `Unsupported platform: android`), 0 failed |
| `node --check index.js panel/lib/*.js panel/public/panel.js panel/test/single-port.test.js` | **PASSED** |
| `bash -n scripts/build-source-archives.sh scripts/verify-standalone.sh` | **PASSED** |
| `git diff --check` | **PASSED** |
| `bash scripts/build-source-archives.sh` | **PASSED**: `terminal-panel-source.zip` 120 files (728K), `vps-hunter-source.zip` 34 files (552K); manifests/integrity/secret scans clean |
| `bash scripts/verify-standalone.sh` | **PASSED**: extracted archive, `npm ci`, panel tests 64 (62 pass, 2 Chromium skips), installer tests all groups including open setup mode, isolated startup/setup/SIGTERM exit 0, permissions, restart persistence, and single-port entrypoint HTTPS/open-setup-close/certificate-reuse smoke |
| Live KataBump server / Node 26 runtime / real VLESS traffic | **Not run** (no Node 26 or KataBump access in sandbox) |
| GitHub Actions CI for this branch | **Not run** (unpushed at test time; will run after push) |


## 2026-12-27 — Railway-only hosting cleanup (T-045)

Environment: Linux sandbox, Node v24.22.1, Chromium via local workaround; no Docker, no provider
accounts or live deployments.

| Check | Result |
| --- | --- |
| `git diff --check` | PASSED |
| `bash -n scripts/verify-standalone.sh scripts/build-source-archives.sh scripts/test-install.sh install.sh` | PASSED |
| `bash scripts/test-install.sh` | **PASSED** all groups: syntax/CLI validation, systemd test-root, open setup-mode env/status, re-run preservation, fake-Docker flow, source archive extraction |
| Targeted panel tests (`setup.test.js`, `persistence-upgrade.test.js`, `local-xray.test.js`) | **PASSED**: 11 tests, 11 passed, 0 failed, 0 skipped |
| `cd panel && npm test` with Chromium workaround | **PASSED**: 68 tests, 68 passed, 0 failed, 0 skipped (includes UI and responsive suites) |
| Provider/Oracle reference audit | Removed from public docs/buttons/stack; Railway is the only documented third-party cloud host (remaining names only in historical changelog/project records and internal compatibility test/code) |
| `bash scripts/build-source-archives.sh` | **PASSED**: `terminal-panel-source.zip` 115 files (700K), `vps-hunter-source.zip` 34 files (552K); manifests/integrity/secret scans clean |
| `bash scripts/verify-standalone.sh` | **PASSED**: extracted archive, `npm ci` (10 packages), panel tests 53 (51 pass, 2 Chromium skips), installer tests all groups including open mode, isolated startup/setup, SIGTERM exit 0, permissions, restart persistence; no Oracle stack checks |
| Live provider accounts/deployments/Oracle run | **Not run** (removed providers; no accounts; no live infrastructure change) |

## 2026-12-27 — No-card provider documentation update (T-043, docs-only)

Environment: same local sandbox; no account creation, payment, deployment, or provider live run.

| Check | Result |
| --- | --- |
| `git diff --check` | PASSED |
| Documentation review | Updated `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`, `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`, `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`, `.project/*` for Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting notes and Oracle card-requirement clarification |
| Code / script / resource changes | None; no Gradle/npm/build rerun required by docs-only rule |
| Live Selfhost.dev deployment / billing / data-loss test | **Not run** (no account created; persistence limitation documented from console/API review) |
| Live Natbox.io trial claim / installer / VLESS traffic | **Not run** (no account or Telegram slot; no real VPS) |
| Live Weeny Cloud trial / installer / port exposure / VLESS traffic | **Not run** (no account) |
| Live Oracle stack apply / cloud-init / Caddy / certificate | **Not run** (unchanged from T-042; card verification required) |

## 2026-12-27 — Oracle Cloud Always Free stack + installer `--setup-mode open` (T-042, local branch, not pushed)

Environment: aarch64 Linux sandbox, Node v24.24.0, Terraform v1.17.3, Caddy v2.11.9, OCI provider
v10.1.0, no Oracle Cloud account, no public IP/domain for live Let's Encrypt IP certificate test.

| Check | Result |
| --- | --- |
| `bash -n install.sh scripts/test-install.sh scripts/build-source-archives.sh scripts/verify-standalone.sh` | PASSED |
| `bash scripts/test-install.sh` | **PASSED** all groups: syntax/CLI validation incl. invalid `--setup-mode`; systemd test-root install (token default); open-mode test-root install (env `TERMINAL_SETUP_MODE=open`, summary/warning); re-run preserves config and rejects mode switching; installed app login/setup status in token mode; installed app open-mode setup status without setup code; fake-Docker flow; source archive test |
| `cd panel && npm test` | **PASSED with skips**: 53 tests, 51 passed, 2 skipped (`ui.test.js`, `responsive.test.js`: Chromium unavailable locally), 0 failed |
| `terraform fmt -check -diff -recursive .` | PASSED (rc 0) |
| `terraform init -backend=false` + `terraform validate` (provider `oracle/oci` v10.1.0) | PASSED (`Success! The configuration is valid.`) |
| YAML parse of `cloud-init.yaml` (`yaml@2.8.1`) | PASSED: 10,977 bytes (< 32,000 limit), one write_files entry, runcmd shape, extracted script 9,237 bytes/274 lines |
| Extracted bootstrap `bash -n`; IP-sync function test | PASSED (updates numeric IP fields in env only, keeps key/setup mode, mode 600) |
| Generated Caddyfile (`default_sni`, `tls { issuer acme { profile shortlived } }`, reverse proxy) validated with Caddy v2.11.9 | PASSED (`Valid configuration`; adapted config shows port 443, host match and `default_sni` policies) |
| curl with IP literal + `--resolve` SNI behavior test | PASSED: curl did not send SNI for IP literal, matching Caddy `default_sni` behavior |
| `git diff --check` | PASSED |
| `bash scripts/build-source-archives.sh` | PASSED: `terminal-panel-source.zip` 120 files (712K, includes all 6 Oracle stack files and updated docs), `vps-hunter-source.zip` 34 files (552K); manifests/integrity/secret scans clean |
| `bash scripts/verify-standalone.sh` | PASSED: extracted archive, `npm ci`, panel tests 53 (51 pass, 2 Chromium skips), installer test groups passed (including open setup mode), Oracle stack files present, extracted bootstrap `bash -n`, isolated startup, setup HTTP 201, SIGTERM exit 0, permissions 700/600, owner persisted after restart |
| Live Oracle stack apply / cloud-init on OCI | **Not run** (no Oracle account/credentials; do not mark verified) |
| Live Caddy service + Let's Encrypt direct-IP certificate issuance/renewal | **Not run** (no public IP/ports; local `caddy validate` only) |
| Live VLESS + REALITY traffic on OCI | **Not run** |
| Raw `install.sh` on `main` (`https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh`) | **Now HTTP 200**; PR #10 merged, so Oracle bootstrap can download it |

## 2026-12-25 — Linux VPS installer (T-041, local branch `feature/vps-installer`, not pushed)

Environment: Node v22.13.1 (`/opt/node/bin`), Linux sandbox, no Docker, no real VPS.

| Check | Result |
| --- | --- |
| `bash -n install.sh scripts/test-install.sh scripts/verify-standalone.sh scripts/build-source-archives.sh`; `git diff --check` | PASSED |
| `cd panel && npm test` | **PASSED with skips**: 53 tests, 51 passed, 2 skipped (`ui.test.js`, `responsive.test.js` — Chromium not installed locally), 0 failed |
| `PATH=/opt/node/bin:$PATH bash scripts/build-source-archives.sh` | **PASSED**: `terminal-panel-source.zip` 114 files (688K, includes `install.sh`, `scripts/test-install.sh` and docs), `vps-hunter-source.zip` 33 files (544K); manifests/integrity/secret scans clean |
| `PATH=/opt/node/bin:$PATH bash scripts/verify-standalone.sh` | **PASSED**: extracted archive, `npm ci`, 53 tests (51 pass, 2 Chromium skips), installer test groups passed, isolated startup, setup HTTP 201, SIGTERM exit 0, permissions 700/600, owner persisted after restart |
| `TEST_NODE_BIN=/opt/node/bin/node bash scripts/test-install.sh` | **PASSED**: syntax/help/negative CLI validation; isolated systemd test root files, modes 600/700, unit, 44-char/32-byte key, key not printed; re-run preserves env; mode switch rejected; ignored config option warns; edited systemd `PORT` read on re-run; installed app serves `/login.html` 200 and setup status (`needsSetup:true`, `setupMode:token`, `setupRequiresCode:true`), setup code logged, clean SIGTERM; fake-Docker mode (env, host/Xray mappings, volume, env-file, health, container replacement, config preservation, mode mismatch); source archive extraction with custom ports and unrelated files excluded |
| Full test-root systemd install from live GitHub `main` archive (no test Node override) | **PASSED**: downloaded source archive, installed Node.js v22.13.1 arm64 with SHA-256 check, installed production deps (`ssh2` present), created config/unit, exit 0, master key absent from stdout/stderr |
| Auto public-host detection (test root) | **PASSED**: detected a valid non-empty host from public IP services; value not recorded |
| Real systemd service start/health on a VPS | **Not run** (no VPS/systemd host in sandbox) |
| Real Docker-mode installer (`docker build`/`docker run`/volume/health) | **Not run** (Docker absent; fake CLI only) |
| New CI installer steps (`scripts/test-install.sh` and Docker-mode smoke) | **Not run** (workflow change not pushed; pending owner-approved push) |

## 2026-12-25 — One-click Railway deploy (T-040, merged PR #8; CI green; live runtime flow verified)

Environment: Node v22.13.1 (`/opt/node/bin`), Linux sandbox, no Docker, no Chromium locally.

| Check | Result |
| --- | --- |
| `cd panel && npm test` | **PASSED with skips**: 53 tests, 51 passed, 2 skipped (`ui.test.js`, `responsive.test.js` skipped locally because Chromium is not installed), 0 failed |
| Targeted `NODE_ENV=test node --test test/setup.test.js test/local-xray.test.js test/persistence-upgrade.test.js` after final test/i18n edit | **PASSED**: 11 tests, 11 passed, 0 skipped, 0 failed (includes auto-provision restart and deleted-node marker assertions) |
| `node --check` on changed `panel/**/*.js` and `git diff --check` | PASSED |
| Railway template provisioning (old `main`) | **VERIFIED 2026-12-25**: fresh temporary project auto-created service, `/data` volume, HTTPS domain on `8080`, TCP Proxy `24443`, variables, generated 44-char base64 master key (32 decoded bytes), built with root `Dockerfile`, passed `/login.html` health check; project deleted |
| Published template | Code `terminal-panel`, ID `2228833a-aaf2-4344-b056-1d543114a483`; deploy URL `https://railway.com/new/template/terminal-panel` returns 200 |
| Template runtime flow on updated `main` (open setup + Local Node auto-provision + real VLESS traffic) | **VERIFIED 2026-12-25** on a fresh temporary Railway project deployed from published template `terminal-panel` at `main` `bb89287`; temporary project and generated client files deleted |
| GitHub Actions CI on PR #8 and `main` | **SUCCESS**: `main` run `51819398534` at `bb89287` passed both `Test and build check` (backend + Chromium UI/responsive) and `Docker build, startup, health and persistence check` |
| Live Lucity / Render / Fly.io | **Not run** |

Live one-click runtime verification detail (2026-12-25, no credentials/domains recorded): `/login.html`
returned 200. `/api/setup/status` returned `needsSetup: true`, `setupMode: "open"`,
`setupRequiresCode: false`. `POST /api/auth/setup` without a setup code returned 201 with
`authenticated: true` and owner role. `GET /api/servers` returned one online `Local Node`
(`transport: "local"`) using the generated Railway TCP Proxy host/public port. `GET /api/users`
returned one enabled default user on inbound `auto-vless-reality` with a `vless://` link, and
`/api/meta` showed one running local Xray process. A second `POST /api/auth/setup` returned 409 and
`/api/setup/status` then returned `needsSetup: false`. A real Xray v26.11.9 client using the generated
link fetched `https://www.gstatic.com/generate_204` through the public TCP Proxy and received HTTP
204. Temporary Railway project and temporary owner/link/config/log files were removed; the live
`cooperative-adventure` service was not changed.

Environment: Node v24.22.1, Linux sandbox. Panel dependencies installed from lockfile. Chromium:
Playwright Chromium 161 headless shell with local libraries in `/tmp/syslibs` (`LD_LIBRARY_PATH`)
and `/tmp/fonts.conf` (not part of the repo). Docker: **not available**.

## 2026-12-25 — Local Xray host feature (merged; CI green; live Railway verified)

Environment: Node v22.13.1 (`/opt/node/bin`), Linux sandbox, no Docker, no Chromium locally.
Branch `feature/local-xray-host` merged to `main` via PRs #2 (`3e60cbe`), #3 (`08e534d`), #4 (`faaecfc`);
docs PR #5 (`8da4f39`) and startup auto-restart fix PR #6 (`6ccd1b7`) followed.

| Check | Result |
| --- | --- |
| `NODE_ENV=test node --test test/audit-backup.test.js test/backup.test.js test/local-runner.test.js test/local-xray.test.js test/panel.test.js test/persistence-upgrade.test.js test/process-manager.test.js test/pro.test.js test/setup.test.js test/ssh.test.js test/storage.test.js test/users.test.js test/xray.test.js` | **PASSED**: 48 tests, 48 passed, 0 failed |
| `cd panel && npm test` (PR #6 final) | **PASSED with skips**: 51 tests, 49 passed, 2 skipped (`ui.test.js`, `responsive.test.js` skipped locally because Chromium is not installed), 0 failed; same command in CI passed with Chromium |
| PR #4 targeted tests (`local-xray.test.js`, `local-runner.test.js`) | **PASSED**: 8 tests, 8 passed, 0 failed |
| PR #6 targeted tests (`process-manager.test.js`, `local-xray.test.js`) | **PASSED**: 8 tests, 8 passed, 0 failed |
| `node --check` for `panel/lib/*.js`, `panel/server.js`, `panel/public/*.js`; `bash -n panel/lib/scripts/xray-*-local.sh` | PASSED |
| `npx playwright install chromium` (local) | **FAILED**: Chrome download server closed connection (network sandbox); browser tests passed in CI instead |
| GitHub Actions CI on PR #2 (`51796279421`), PR #3 (`51799055919`), PR #4 (`51800539352`), PR #5 (`51802287271`), PR #6 (`51803375909`), PR #7 (`51804173194`) | **SUCCESS** each: `Test and build check` (backend + Chromium UI/responsive) and `Docker build, startup, health and persistence check` both passed |
| Main CI run `51803799620` after PR #6 | **FAILED** in Chromium UI test (`#userStatsBody .bar-stack` timeout): `/api/users` completed before `/api/dashboard`, leaving user stats on skeleton; fixed in PR #7 (`e2a4930`) and UI tests passed on rerun |
| Live Railway deployment (`faaecfc`) + TCP Proxy | **VERIFIED 2026-12-25**: panel HTTPS 200, `/data` volume, local Xray v26.11.9 running, VLESS + REALITY end-to-end HTTP 204 through public proxy, quota stats recorded |
| Live Railway redeploy (`6ccd1b7`) auto-restart | **VERIFIED 2026-12-25**: container replacement dropped the old Xray process; panel startup automatically restarted it from persisted config (PID 16), VLESS + REALITY HTTP 204 confirmed |
| Live Lucity / Render / Fly.io deployment | **Not run** (not tested live) |

Local Xray tests cover: migration v3->v5 (`transport`, `public_port`), local server creation without
SSH credentials, `transport`/`publicPort` in list/get and validation, public-port link generation,
LocalRunner allowlist/timeouts/locking, ProcessManager PID/log/detached spawn/backoff/reattach/stale
PID cleanup/minimal child env, startup restart when no process survived (container replacement),
fake-Xray AUTO install/apply/process/stats, PRO apply restart, panel restart adoption, disabled mode,
script builders without systemd, `.json` temp config validation.

Live Railway verification detail (no credentials/domains recorded): Docker deploy SUCCESS; panel
domain 200 and `/api/setup/status`; env `PORT=8080`, `TERMINAL_LOCAL_XRAY=1`,
`TERMINAL_LOCAL_XRAY_PORT=24443`; TCP Proxy public port 32727 -> application port 24443; local server
created with public proxy host/port; AUTO setup installed Xray v26.11.9; detached process running
(confirmed via `/api/meta`); real xray client through public TCP proxy fetched `generate_204` -> 204;
temporary quota user in PRO mode received stats (`usedBytes > 0`), then deleted, config re-applied,
mode restored to `auto`. After deploy of `6ccd1b7`, panel startup restarted Xray automatically from
persisted config (PID 16), and VLESS + REALITY through the public proxy again returned HTTP 204.

## 2026-12-25 — GitHub Actions (official CI)

| Check | Result |
| --- | --- |
| `TERMINAL panel CI` run `51759877196` on PR #1 (`feature/phase4-completion`) | **SUCCESS**: job `Test and build check` success; job `Docker build, startup, health and persistence check` success |
| Private backup sync (`PUSH=1 bash scripts/sync-private-backup.sh`) | Pushed `b410952` (141 files) + workflow file `78b4611` to `terminal-workspace-backup` |

## Commands run in the 2026-12-24 local pass

| Command | Result |
| --- | --- |
| `bash scripts/build-source-archives.sh` | PASSED: panel zip 101 files (621K), vps zip 32 files (540K); `unzip -t` OK; `sha256sum -c MANIFEST.sha256` OK; required files present; forbidden/secret scan clean |
| `bash scripts/verify-standalone.sh` | PASSED: extracted archive to temp dir; `npm ci` 10 packages; 51 tests: **51 passed, 0 failed, 0 skipped**; static assets 200; setup HTTP 201; SIGTERM exit 0; data dir 700; master.key 600; owner persisted after restart |
| `node scripts/test-sites-worker.mjs` | ALL PASSED |
| Version consistency (`package.json`, `package-lock.json`, `VERSION`, `panel/package*.json`) | CONSISTENT: VPS Hunter 1.4.0; TERMINAL Panel 0.1.0 |
| `node --check app.js scripts/test-terminal-ui.cjs` | passed |
| Static Docker/CI review | Dockerfile COPY sources exist; `docker` unavailable; YAML parser unavailable in sandbox -> static review only; **UNVERIFIED** |

Inside the isolated package `npm test` included:
- `ui.test.js` 14/14 subtests passed with Chromium.
- `responsive.test.js` passed at 320-1920px, fa/en, dark/light.
- `persistence-upgrade.test.js` 3/3 (restart persistence, rollback/recovery copy, hosting env detection).
- `audit-backup.test.js` 2/2; all backend suites passed.

## Earlier verified results (code unchanged since)

- Commit `214b297`: panel 51/51; VPS Hunter browser UI `scripts/test-terminal-ui.cjs` 12/12 with
  mocked search API; Worker tests ALL PASSED; `bash scripts/sync-private-backup.sh` dry run staged
  135 files and passed the secret scan.

## Not run / unverified

- Docker build and compose are verified on GitHub CI, not in the local sandbox (no Docker).
- VPS installer `install.sh` real systemd service startup on a VPS and real Docker-mode install
  (fake CLI and test-root checks only locally); new CI installer steps pending push/run.
- First CI run on GitHub: green (2026-12-25); docs-only pushes re-run the workflow.
- Real VPS Xray install/apply and SSH (T-021).
- Live provider hosting: Railway panel + local Xray node verified 2026-12-25; Render/Lucity/Fly.io
  remain docs-only/unverified.
- Remote SSH `xray-apply.sh` extensionless temp config pattern discovered but not changed (out of scope).
- Private backup archives (`.zip` files) are not uploaded to the backup repo; source files are.
- VPS Hunter live Tavily search and provider offers; `sites-dist/` not rebuilt after gate fix.

## How to reproduce browser tests without system packages

```
cd panel && npx playwright install chromium
LD_LIBRARY_PATH=/path/to/syslibs FONTCONFIG_FILE=/path/to/fonts.conf npm test
```
On a normal desktop or in GitHub Actions (`npx playwright install --with-deps chromium`) no workaround is needed.


## 2026-12-27 — Expanded no-card provider docs, provider button row, UI prompt (docs-only, branch `feature/no-card-providers-ui-prompt`)

| Check | Result |
| --- | --- |
| `git diff --check` | PASSED (no whitespace/conflict errors) |
| Provider badge/image and link checks in READMEs + hosting docs | PASSED (Railway button + 8 no-card badge links adjacent, direct provider URLs, HTTP 200 for checked provider pages and Railway button SVG) |
| Docs-only code/build impact | None; no panel code/scripts/resources changed, so panel tests/Gradle-style builds not required for this task |
| Live panel deployment on any no-card provider | **Not run** (no account/payment/deployment; owner action) |
| UI redesign prompt execution | **Not run** (prompt added for a follow-up implementation session) |
