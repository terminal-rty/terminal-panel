# PROJECT-STATE — verified checkpoint (2026-12-28 single-port Pterodactyl/KataBump local implementation; previous pushed/CI-green checkpoint 2026-12-27 `main` `dac7d5c`)

## Single-port Pterodactyl/KataBump mode (T-046, 2026-12-28, branch `feature/single-port-pterodactyl`)

- Owner request: ready TERMINAL panel for Katabump with one public port `20275` and Node.js 26; panel
  and all AUTO/PRO configs must work on that port; push code to `terminal-rty/terminal-panel`.
- Added root `index.js` (`node index.js`), `panel/lib/single-port.js`, `panel/lib/start.js`,
  `panel/lib/tls-cert.js`, `panel/test/single-port.test.js`, plus single-port changes in
  `panel/lib/config.js`, `app.js`, `core.js`, `servers.js`, `users.js`, `xray.js`, `panel/server.js`,
  `panel/public/panel.js`, CI workflow, archive/standalone scripts, `.env.example`, READMEs and docs.
- Behavior: one TCP port (default `20275`) runs the SNI front; matching local REALITY SNIs forward
  raw to loopback Xray `127.0.0.1:<port+1>` (`20276`), other TLS goes to panel HTTPS (self-signed
  P-256 cert in `data/tls/`, reusable, optional custom cert/key). All local AUTO/PRO links use the
  shared public port; duplicate SNI/public-port collision rejected with 409; startup migrates old
  local configs to loopback; PRO form suggests free high loopback port. `index.js` defaults:
  `TERMINAL_SINGLE_PORT=1`, `TERMINAL_HOST=0.0.0.0`, `TERMINAL_SETUP_MODE=open`,
  `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`; installs missing panel deps.
- Verification (local Node v24.24.0; Node 26 unavailable in sandbox): full `cd panel && npm test`
  64 tests -> 62 passed, 2 skipped (Chromium unavailable), 0 failed; targeted `single-port.test.js`
  11/11; `node --check`; `bash -n`; `git diff --check`; source archive build and standalone verify
  (see `.project/TEST-STATUS.md`). Live KataBump/Node 26 run and GitHub Actions for this branch are
  unverified/not run.
- Upload set for `/home/container`: `index.js`, `panel/` (without `panel/node_modules`/`panel/data`)
  and `terminal-logo.webp`; startup command `node index.js`. Set `TERMINAL_LOCAL_PUBLIC_HOST` if
  `SERVER_IP` is missing/`0.0.0.0` or create the local server manually with public port `20275`.

## Railway-only hosting cleanup (T-045, 2026-12-27, branch `docs/railway-only-hosting`)

- Owner request: remove every hosting site/provider added to GitHub except Railway.
- Removed all non-Railway provider listings, sections, buttons, links and caveats from
  `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`,
  `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`, `docs/TROUBLESHOOTING.md`,
  `docs/ANDROID-OWNER-GUIDE.fa.md`, `docs/UI-REDESIGN-PROMPT.md`, `docs/CONFIGURATION.md`,
  `panel/README.md` and `Dockerfile`. Railway is the only documented third-party cloud host;
  self-hosted Linux VPS/Docker paths remain documented.
- Deleted Oracle Cloud stack files: `cloud-init.yaml`, `compute.tf`, `network.tf`,
  `outputs.tf`, `variables.tf`, `versions.tf`; removed Terraform/Oracle references from
  `.dockerignore`, `.gitignore`, `scripts/verify-standalone.sh`, `scripts/build-source-archives.sh`.
- Preserved provider-independent features: `install.sh` (including `--setup-mode token|open`),
  `scripts/test-install.sh`, Railway one-click template, Local Node Xray, and
  `docs/UI-REDESIGN-PROMPT.md` (still not executed).
- Verification: `git diff --check`; `bash -n` on changed scripts; installer tests including open
  setup mode; targeted panel tests and `cd panel && npm test` with Chromium. No account/payment/
  deployment or live infrastructure change.
- Historical T-042/T-043/T-044 entries below describe work that is superseded by this removal;
  provider/Oracle documentation and stack no longer exist in the current tree.

## Expanded no-card provider docs + GitHub provider buttons + UI prompt (T-043/T-044, 2026-12-27, branch `feature/no-card-providers-ui-prompt`)

- Base: `origin/main` at `5fcc740` (PR #10 merged: `install.sh` live on `main`, `--setup-mode open`,
  Oracle stack; main CI run `52086662401` both jobs passed; `.github` workflow root-only fix `75da200`).
- User request: add all usable no-card hosting sites side-by-side like Railway on GitHub, regardless
  of small specs/limits; exclude card-required Oracle and AUP-banned providers; include honest
  warnings; add a ready-to-use prompt for minimal TERMINAL UI, more stylish admin login and fixing
  all bugs/lag.
- Completed docs-only:
  - `README.md`, `README.fa.md`, `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`: adjacent side-by-side
    clickable badge/button row (Railway + Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex
    Nodes, MS HOST, Solare, CreateOS) with direct provider/deploy links, plus provider sections and
    caveats. Oracle remains separate with card-required warning and is not in the no-card row.
  - Added/updated KmerHosting (free LXC, no extra raw TCP port, Local Node limitation,
    `PARTIALLY_SUPPORTED`), Vertex Nodes (free KVM, IPv6-only default, `DOCUMENTED`), MS HOST
    (Free Docker tier, volume/raw-TCP unconfirmed, `PARTIALLY_SUPPORTED`), Solare (Dawn free VPS,
    specs after signup, free never lifetime, `DOCUMENTED`), CreateOS (Deploy Free credits,
    persistence/always-on/TCP unconfirmed, separate Free Sandbox unsuitable, `DOCUMENTED`), and
    exclusions (Oracle card; vpsfree.io/NeoHeberg/Simafri/ReadyServer AUP bans).
  - `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md` updated; stale 404/merge statements replaced
    with live PR #10 state.
  - Created `docs/UI-REDESIGN-PROMPT.md` with ready-to-copy Persian prompt (minimal TERMINAL UI,
    stylish admin login, systematic bug/lag fixes, preserved security/features/themes/RTL-LTR/tests,
    validation/reporting); linked from `AGENTS.md`, READMEs and project records.
  - Updated `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`, `.project/*`.
- Verification: `git diff --check`; docs-only link/text checks. No code/scripts/resources changed.
- Not verified: live panel deployment/trial on any of the eight no-card providers; no account,
  payment, deployment or production/Railway change. All no-card providers remain unverified live
  (Railway remains the only live-verified provider). The UI prompt has not been executed.


## No-card provider docs (T-043, 2026-12-27, docs-only, branch `feature/vps-installer`, not pushed)

- User request: add no-card providers that give free credit like Railway and reject card-required
  options such as Oracle Cloud.
- Researched official docs/pricing/API/terms only; no new account, payment, or deployment.
  Selfhost.dev (primary): $5 welcome credit without card (once per person, may expire, 18+), EU 2 GB
  `cpx11` was $0.0192/hr ≈ $0.46/day (~10–11 days; console authoritative), GitHub Dockerfile app
  with `PORT=4100`, HTTPS platform URL/custom domain, public TCP e.g. `24443` host→container.
  Documented limitation: single-container GitHub deploys expose no persistent `/data` volume in
  console/API; data (SQLite/master key/users/Xray/backups) is lost on recreate/redeploy; Compose
  named volume requires a prebuilt public image not published; project bills hourly until deleted;
  promotional-credit-only accounts deleted at zero balance. Status PARTIALLY_SUPPORTED/documented,
  no live deploy. Natbox.io: one-month no-card trial root VPS (256 MB RAM, 0.5 shared core, 3 GB
  SSD, 100 GB monthly transfer, 5 forwarded IPv4 ports where first maps SSH 22 and others keep the
  same port inside, IPv6 `/80`, own-domain HTTPS/Caddy, EU, no Docker, limited Telegram drop-code
  slots, private personal VPN allowed/public proxy banned, suspended 2 days after month end and
  deleted 14 days later; light/test only). Weeny Cloud: 7-day full-size trial (4 GB) no card, then
  free 1 vCPU/1 GB/10 GiB persistent disk/50 GB outbound; trial awake with direct TCP/UDP; free
  sleeps after 30 quiet minutes and closes direct TCP/UDP ports (authenticated personal proxy over
  app HTTPS/WebSocket only); AUP allows authenticated personal VPN/proxy on trial and paid plans;
  not live-tested. KmerHosting free tier noted but not recommended (no direct TCP/REALITY); Oracle
  explicitly card-required/not no-card; many card/ephemeral/no-TCP/AUP-ban candidates ruled out;
  unverified leads not presented as usable.
- Updated English/Persian hosting guides, READMEs, installation docs, acceptance matrix, changelog,
  handoff, task records, roadmap, and project memory. Documentation-only; `git diff --check` clean;
  no code/scripts changed; no push or provider action.

## Oracle Cloud Always Free stack + installer open setup mode (T-042, branch `feature/vps-installer`, local only, not pushed)

- User goal: free hosting options beyond Railway so users arriving from the owner's GitHub can deploy
  TERMINAL Panel and stay connected for at least one day. Oracle Cloud Always Free was chosen:
  Always Free `VM.Standard.E2.1.Micro` (1 GB RAM, 24/7, 200 GB combined block storage, 10 TB/month
  outbound) with card verification and home-region limits.
- Root Terraform stack added for Oracle Resource Manager: `versions.tf` (OCI provider
  `>= 6.30.0, < 11.0.0`, ORM-injected auth, region-only provider), `variables.tf`
  (`tenancy_ocid`, `compartment_ocid`, `region`, optional `availability_domain`, `ssh_public_key`,
  `ssh_allowed_cidr`, `boot_volume_size_in_gbs` 50–200), `network.tf` (VCN `10.0.0.0/16`, public
  subnet `10.0.1.0/24`, IGW, route table, security list TCP 22 from CIDR, 80, 443, 24443),
  `compute.tf` (per-AD shape check for `VM.Standard.E2.1.Micro`, pick first AD offering it, newest
  Canonical Ubuntu 24.04 image, ephemeral public IPv4, 50 GB boot volume), `outputs.tf`
  (`panel_url`, `public_ip`, `xray_endpoint`, `instance_id`, `availability_domain`).
- `cloud-init.yaml` bootstrap: apt lock timeout/retries; public IPv4 via OCI IMDSv2
  (`Authorization: Bearer Oracle`) + external fallbacks; idempotent host iptables ACCEPT for TCP
  80/443/24443 persisted with `netfilter-persistent`; existing env public-IP sync function;
  `install.sh --mode systemd --bind 127.0.0.1 --public-url https://IP --setup-mode open
  --xray-port 24443`; Caddy from official Cloudsmith apt repo; Caddyfile with `default_sni IP`,
  direct-IP ACME `shortlived` profile, loopback proxy `127.0.0.1:4100`; loopback `--resolve` HTTPS
  200 check; log `/var/log/terminal-panel-bootstrap.log`, success marker
  `/var/lib/terminal-panel-bootstrap/success`.
- `install.sh`: new `--setup-mode token|open` (default `token`); `open` writes
  `TERMINAL_SETUP_MODE=open` for a fresh automated deploy and closes permanently after first owner;
  validation updated; existing config keeps its setup mode on re-run with ignored-option warning.
- Docs/READMEs (`README.md`, `README.fa.md`, `docs/CLOUD-HOSTING.fa.md` Persian walkthrough,
  `docs/HOSTING.md`, `docs/INSTALLATION.md`, `docs/CONFIGURATION.md`,
  `docs/TROUBLESHOOTING.md`, `docs/ACCEPTANCE-MATRIX.md`, `CHANGELOG.md`, `HANDOFF.md`,
  `TASKS.md`, `ROADMAP.md`, `.project/*`) updated with deploy button, limitations (card
  verification, home region, single AD/capacity, idle reclamation, ephemeral IP, open setup warning)
  and honest unverified statuses. `.gitignore` excludes Terraform state/plugins; `.dockerignore`
  excludes stack files; archive/verify scripts include the stack.
- Verified locally: `terraform fmt -check`; `terraform init -backend=false` + `terraform validate`
  with OCI provider v10.1.0; Caddy v2.11.9 `caddy validate` of generated Caddyfile; YAML parse of
  `cloud-init.yaml` + extracted bootstrap `bash -n`; IP-sync function test; `bash
  scripts/test-install.sh` all groups pass (including open mode); panel tests pass (2 Chromium
  skips locally); `git diff --check` clean.
- NOT verified: live Oracle account deployment, real cloud-init/Caddy/systemd on OCI, Let's Encrypt
  direct-IP certificate issuance/renewal, VLESS traffic on OCI. (Historical: branch was later
  merged via PR #10; raw `install.sh` URL is live on `main`.) No push, no deploy, no
  production/Railway change at the time.

## Linux VPS installer (T-041, branch `feature/vps-installer`, local only, not pushed)

- Added root `install.sh`: Linux VPS installer with `--mode auto|systemd|docker`. Auto prefers
  systemd and falls back to Docker. systemd mode installs pinned Node.js 22.13.1 with SHA-256
  verification (or reuses `/opt/terminal-panel/runtime/node`), production deps from the lockfile
  with scripts disabled, app in `/opt/terminal-panel/app`, data in `/var/lib/terminal-panel` (700,
  `terminal-panel` service user), sandboxed `terminal-panel.service`, health check. Docker mode
  builds `terminal-panel:local`, mounts `terminal-panel-data` at `/data`, maps panel/Xray ports,
  and health-checks the container. Source archive extraction selects only panel/support files.
- First install writes root-only `/etc/terminal-panel/terminal-panel.env` (600) with a generated
  44-char base64 (32-byte) master key, `NODE_ENV=production`, `TERMINAL_SETUP_MODE=token`,
  `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`, Xray ports, and supplied/auto-detected
  public host. No default admin, no key output, no firewall changes. Re-run preserves config/data
  (and warns that port/bind/public options were ignored); mode switch is rejected. Docker panel
  host port is stored in env metadata while the container listens on 4100.
- Added `scripts/test-install.sh` and wired it into CI; added real Docker-mode installer smoke to
  the CI `docker` job; included `install.sh`/`scripts/test-install.sh` in the standalone archive
  and docs (`README`, `README.fa`, `INSTALLATION`, `CONFIGURATION`, `DOCKER`, `HOSTING`,
  `CLOUD-HOSTING.fa`, `TROUBLESHOOTING`, `UPGRADE`, `CI`, `ACCEPTANCE-MATRIX`, `panel/README`).
- Verified locally: `bash -n install.sh scripts/*.sh`, `git diff --check`; `scripts/test-install.sh`
  (syntax/negative args, isolated systemd test root, env mode 600/data 700/unit/key checks,
  re-run config preservation, ignored-option warning, edited env port on re-run, installed app
  serving `/login.html` 200 + `setup/status` token/needsSetup true, fake-Docker config/mappings/
  health/replacement/preservation, source archive extraction). Full test-root systemd install from
  the live GitHub `main` source archive with actual Node.js 22.13.1 download/SHA-256/npm ci passed
  (exit 0, Node v22.13.1, `ssh2` present, key absent from output); auto public-host detection
  passed. `cd panel && npm test` passed with 2 Chromium skips (53 tests, 51 passed); source archive
  rebuild and `scripts/verify-standalone.sh` passed (panel archive now 114 files). Linux sandbox has
  no Docker, so the real Docker path was covered only by a fake CLI.
- Not verified / not run: real systemd service startup on a VPS; real Docker-mode install; new CI
  workflow run on GitHub (branch not pushed, waiting for owner approval); public raw install URL
  (works after merge to `main`); real VPS Xray/SSH T-021 remains blocked. No push, no Railway
  service change, no deploy.

## One-click Railway deploy (T-040, merged PR #8, CI green, live runtime verified)

- User request: clicking one Railway/providers deploy button, generating/opening the domain, and
  entering the panel without manual Railway/panel/Xray setup.
- Published railway.com template `terminal-panel` (ID `2228833a-aaf2-4344-b056-1d543114a483`),
  source `terminal-rty/terminal-panel` branch `main`, root `Dockerfile`; configures `/data` volume,
  HTTPS domain port `8080`, TCP Proxy `24443`, variables (`PORT=8080`, `TERMINAL_SETUP_MODE=open`,
  `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_XRAY_AUTO=1`), generated
  32-byte base64 `TERMINAL_MASTER_KEY` secret, health check `/login.html`.
- Template provisioning verified on a fresh temporary Railway project; temporary project deleted.
  No change to the live `cooperative-adventure` service.
- Code merged to `main` via PR #8 (`bb89287`): opt-in open setup mode (first visitor claims fresh
  instance, auto-login, permanently closed after owner exists; default `token` unchanged), startup
  auto-provision of one `Local Node` from Railway TCP Proxy env (or
  `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT`) with one-time settings marker, AUTO setup
  only while local node has no inbound, authenticated node/user endpoints await `localXrayReady`.
- PR #8 and `main` CI run `51819398534` passed both `Test and build check` (including Chromium
  UI/responsive) and `Docker build, startup, health and persistence check`.
- Live one-click runtime verified 2026-12-25 on a fresh temporary Railway project deployed from the
  published template at `main` `bb89287`: open setup required no code and signed the owner in; one
  online `Local Node` (`transport=local`) auto-provisioned from the generated TCP Proxy host/public
  port with AUTO inbound `auto-vless-reality` and a default user link; local Xray process running;
  real VLESS + REALITY client traffic through TCP Proxy reached `generate_204` (HTTP 204); second
  setup attempt returned 409 and `needsSetup` became false. Temporary project and generated
  credential/link/config/log files were deleted; live `cooperative-adventure` untouched.
- Docs/READMEs/compose updated with deploy button and beginner flow (EN/FA), security warning, and
  provider statuses. Local `npm test`: 53 tests, 51 passed, 2 skipped (no local Chromium), 0 failed.

## Local host Xray feature (2026-12-25, merged + CI green + live Railway verified)

- Branch `feature/local-xray-host` (from `main` @ `0104982`) was pushed with owner approval and
  merged to `main` through PRs #2 (`3e60cbe`), #3 (`08e534d`) and #4 (`faaecfc`), all with green CI.
- Goal: PaaS (Railway/Lucity) self-hosted local node Xray management next to SSH servers.
- Phase 1: schema migration v4 (`servers.transport` default `ssh` / `local`), `ServerService` local
  transport without SSH credentials, `LocalRunner` allowlisted local exec; `local-runner.test.js`.
- Phase 2: `ProcessManager` (PID/log/backoff/reattach/reconcile, detached children, isolated child
  env + `XRAY_LOCATION_ASSET`), local script templates without systemd, `RunnerService` SSH/local
  routing, `XrayService` session factory + local preflight/apply/start/stats, `/api/meta` status;
  `process-manager.test.js` (4/4) and `local-xray.test.js` (3/3).
- Phase 3: UI local transport option hiding SSH fields, local badge/chips, About local process
  rows, fa/en strings, UI subtest; Docker image tools (`bash`/`curl`/`unzip`/`ca-certificates`),
  compose env, docs (`HOSTING`, `CLOUD-HOSTING.fa`, `CONFIGURATION`, `DOCKER`), CI test/syntax list.
- Follow-up fixes found during live verification:
  - PR #3 (`08e534d`): migration v5 adds optional `servers.public_port`; local server form/API
    accepts public TCP Proxy port so VLESS links use the external port while Xray keeps its
    internal listen port; tests updated.
  - PR #4 (`faaecfc`): local apply script writes the validation temp config as `config.json`
    (Xray infers format from extension; extensionless `mktemp` failed with exit 23 on real Xray);
    fake Xray test rejects extensionless config; docs explain Railway `PORT`/TCP Proxy port separation
    (set explicit `PORT=8080` so Railway does not move the panel onto the Xray port and cause 502).
  - PR #5 (`8da4f39`): docs-only live-verification update; merging to `main` triggered a Railway
    redeploy and exposed that container replacement killed the detached Xray process. Fixed in PR #6.
  - PR #6 (`6ccd1b7`): `ProcessManager.reconcileOrStart` adopts live processes or restarts configured
    local nodes on panel startup from persisted `config.json`; tests cover full container replacement
    and docs describe auto-restart.
  - PR #7 (`e2a4930`): fix dashboard user-stats render race (`/api/users` finishing before
    `/api/dashboard`); main CI run `51803799620` after PR #6 timed out waiting for
    `#userStatsBody .bar-stack`. PR #7 UI tests passed.
- CI: `TERMINAL panel CI` green on all PR runs: `51796279421`, `51799055919`, `51800539352`,
  `51802287271`, `51803375909`, `51804173194` (both `Test and build check` including Chromium
  UI/responsive and `Docker build, startup, health and persistence check`).
- Live Railway verification (owner account/service, 2026-12-25, deploy of `faaecfc` and then `6ccd1b7`):
  - Docker deploy SUCCESS; panel HTTPS domain returns 200; `/data` volume persists DB/key/binaries.
  - Env `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `PORT=8080`; Railway TCP Proxy
    public endpoint maps to internal port 24443.
  - Local server "Railway Local" (`transport=local`, TCP Proxy host, public port 32727) created;
    connection test online; AUTO setup installed Xray v26.11.9, validated config, started detached
    Xray; local process reported running in `/api/meta`.
  - Real VLESS + REALITY client over the public TCP Proxy fetched `generate_204` successfully
    (HTTP 204), confirming end-to-end data plane.
  - Temporary quota user + PRO mode apply added stats API; real traffic recorded by enforcer
    (`usedBytes > 0`); temp user deleted, default config restored, mode returned to `auto`.
  - After deploy of PR #6 replaced the container, panel startup automatically restarted local Xray
    from `/data/xray/<id>/config.json` (running PID 16 in `/api/meta`); VLESS + REALITY through the
    public TCP Proxy returned HTTP 204 again, confirming recovery without manual Apply/AUTO.
  - Panel login account already existed (`admin`); no credentials were printed or committed.
- Local verification (Node v22.13.1): `cd panel && npm test` -> 51 tests, 49 passed, 2 skipped
  (local Chromium unavailable; browser tests passed in CI), 0 failed; PR #4 targeted
  `local-xray`/`local-runner` tests 8/8 passed; PR #6 targeted `process-manager`/`local-xray` tests
  8/8 passed; `node --check` and `bash -n` passed.
- Unverified: live Lucity/Render/Fly.io; Railway free-plan sleep/usage limits and billing behavior
  were not exercised; remote SSH `xray-apply.sh` has the same extensionless-temp pattern as the
  fixed local script and is not touched in this task (see KNOWN-ISSUES).

## Repository

- Local workspace: `/workspace/chats/1edde70beabcfc50cc03ed13`
- Branch: `feature/phase4-completion` (from `dev/phase2-ui-ux` @ `fed4e97`).
- Commit history (local only): `9f0b1c4` (panel logs/backup/packaging), `12f6cab` (docs/public release
  files), `d84d0c3` (phase 4 checkpoint), `788662f` (panel tests), `324789d` (VPS Hunter gate a11y),
  `214b297` (RC docs, PWA review, backup sync helper), `59d8445` (VPS Hunter version 1.4.0 alignment),
  `579ebf4` (CI workflow + source archive scripts), `488a7af` (installation/CI/cloud/acceptance/Android docs).
  Memory update commit follows on top.
- Pushed 2026-12-25: branch `feature/phase4-completion` (tip `4dddedf`) on public repo
  `terminal-rty/terminal-panel`; pull request #1 merged into `main` with owner approval on 2026-12-25
  (merge commit `2ddd96e`); main CI run `51761914862` triggered by the merge.
- History notes: the workflow file was kept out of the git push because the fine-grained token has no
  `workflow` scope; it was added to the branch with the connected GitHub app as commit `63c6049`.
  Merge commit `4dddedf` connects the branch to the old public `main` history (`cc5e79b`) so the PR
  can be opened; the release tree is unchanged.
- CI: `TERMINAL panel CI` run `51759877196` (pull_request, `feature/phase4-completion`):
  **both jobs success** — `Test and build check` and
  `Docker build, startup, health and persistence check`.
  https://github.com/terminal-rty/terminal-panel/actions/runs/51759877196
- Private backup synced: `terminal-rty/terminal-workspace-backup` `main` at `78b4611`; snapshot commit
  `b410952` with 141 source-only files, plus `.github/workflows/terminal-panel-ci.yml` added through
  the GitHub app. Compared with local `HEAD`: only excluded paths differ (`.wrangler/`, `downloads/`,
  screenshots, `panel/preview/`, archives, `.github` templates). No deploy, no merge to `main`.

## Products and independent versions

| Product | Location | Version | State |
| --- | --- | --- | --- |
| TERMINAL Panel | `panel/` | `0.1.0` (`VERSION`, `panel/package*.json`) | Release candidate; standalone package verified |
| Free VPS Hunter | root (`app.js`, `styles.css`, `api/`, `lib/`, `sites/`) | `1.4.0` (root `package*.json`, `CHANGELOG.md`) | Working; gate a11y fix source-side only; `sites-dist/` not rebuilt |

Version rules and old inconsistency (root package 1.3.1, lock 1.1.0, changelog 1.4.0) are recorded
in `docs/VERSIONING.md`.

## Verified this pass

- `bash scripts/build-source-archives.sh`:
  - `exports/terminal-panel-source.zip` — 101 files, about 621K.
  - `exports/vps-hunter-source.zip` — 32 files, about 540K.
  - Archive SHA-256 values: `exports/SHA256SUMS.txt` (read it after each rebuild; hashes are not embedded here to avoid a circular hash).
  - Each has `MANIFEST.sha256` inside, a `.manifest.txt` with metadata/checksums next to it, and
    `exports/SHA256SUMS.txt`. `unzip -t` OK; all checksums verified; required files present; no
    secrets/databases/keys/logs/archives/dependencies; `exports/` is git-ignored.
- `bash scripts/verify-standalone.sh`: PASSED. Extracted panel archive to temp dir, `npm ci` from
  lockfile (10 packages), syntax checks, 51/51 tests pass (incl. Chromium UI 14/14, responsive),
  isolated startup, static assets 200, setup HTTP 201, SIGTERM exit 0, data dir 700, master.key 600,
  owner persisted after restart.
- `node scripts/test-sites-worker.mjs`: ALL PASSED.
- Version consistency script: CONSISTENT (VPS Hunter 1.4.0; TERMINAL Panel 0.1.0).
- `node --check app.js scripts/test-terminal-ui.cjs`: passed.
- GitHub Actions CI: VERIFIED on GitHub-hosted runners (run `51759877196`), both jobs green.
  Local sandbox still has no Docker; Docker behavior is verified through the CI `docker` job.
- Earlier verified (unchanged code): panel 51/51 with Chromium (`214b297`); VPS Hunter browser UI
  12/12 with mocked search API; persistence/rollback/hosting-env tests.

## Deliverables this pass

- Scripts: `scripts/build-source-archives.sh`, `scripts/verify-standalone.sh`.
- CI: `.github/workflows/terminal-panel-ci.yml` (backend, Chromium, responsive, Docker build, non-root,
  compose health, setup, restart + persistence, cleanup; `workflow_dispatch`).
- Docs (at that time): `docs/INSTALLATION.md` (expanded; installer added later in T-041), `docs/CI.md`
  (owner trigger steps), `docs/CLOUD-HOSTING.fa.md` (Persian; Railway/Render/Lucity verified sources),
  `docs/ACCEPTANCE-MATRIX.md` (all requirements, honest statuses), `docs/ANDROID-OWNER-GUIDE.fa.md`,
  `docs/VERSIONING.md`; updated `docs/HOSTING.md`, `docs/VPS-HUNTER.md`, `docs/GITHUB.md`,
  `docs/RELEASE.md`, `README.md`, `README.fa.md`, `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`.
- `.project/*` updated. Source archives exist only in `exports/` (local workspace, not committed).

## Known limits / blockers

- T-021 real VPS: BLOCKED (no real VPS).
- T-023 Docker build/compose: VERIFIED by CI run `51759877196` (build, non-root, compose health,
  setup, restart persistence, cleanup).
- T-025 private backup remote: DONE (`78b4611`); local archives remain in `exports/`.
- LICENSE is MIT (`LICENSE`, owner decision 2026-12-25); separate `vps-hunter` repo not created.
- Live cloud hosting: Railway panel + local Xray node VERIFIED (2026-12-25, owner service) and
  full one-click template runtime flow VERIFIED on a fresh temporary Railway project (deleted
  afterward). Railway is the only documented third-party cloud provider; all other added provider
  docs/buttons and Oracle stack files were removed on 2026-12-27 (T-045).
- Linux VPS installer `install.sh` exists and is locally checked (test-root systemd + fake-Docker
  + full GitHub-source/Node-runtime test-root); real VPS systemd startup, real Docker mode and the
  new CI installer steps are not yet verified.
- PWA deferred (`docs/PWA-REVIEW.md`); VPS Hunter `sites-dist/` not rebuilt.
