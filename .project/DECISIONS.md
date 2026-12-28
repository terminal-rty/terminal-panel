# DECISIONS

## D-001 Keep the single existing SQLite database and migrations (2026-12-24)

Audit pagination and backup metadata need no schema change. No new migration was added.

## D-002 Audit API stays backward compatible

`GET /api/audit` still returns `logs` as an array. It now also returns `total`, `page`,
`pageSize`, `totalPages` and `hasMore`. `limit` defaults to 25 and is clamped to 100.
Filters: `category` (fixed list), `from`, `to` (ISO time). Unknown values are ignored.
`AuditService.list(n)` keeps returning an array for existing callers (`/api/dashboard`).

## D-003 Backup management is create + list + validate only

The panel never restores over its live database from the web UI. Restoration is a
local administrative action with the panel stopped: `panel/scripts/restore.mjs`.
Reasons: an in-process overwrite of an open SQLite connection risks data loss and
needs a safe restart flow. Backup names are strictly validated (`terminal-backup-*.db`),
new backups never overwrite an existing file, and no public download route exists.

## D-004 No fake settings

Only settings with real behavior are shown: work mode, language, theme, username,
password, version, storage, backup. Time zone follows the device; no fake time-zone
or date-format switch was added.

## D-005 PWA support deferred

A service worker could cache authenticated responses and stale assets. The directive
forbids caching auth/private API data and requires version-aware updates. Not enough
value for the risk now; recorded as TODO in TASK-QUEUE.

## D-006 VPS Hunter stays in place

No files were moved. `docs/VPS-HUNTER.md` lists the source-only file set for a future
independent `vps-hunter` repo. Creating that repo needs owner approval.

## D-007 No deployment buttons or hosting claims without verification

Provider compatibility is documented in `docs/HOSTING.md` with honest statuses.
Nothing was deployed. Docker build was verified on GitHub Actions CI run `51759877196` (2026-12-25); the local sandbox still has no Docker.

## D-008 Browser QA runs with locally extracted Chromium libraries

Playwright Chromium 161 was installed; the sandbox lacks system libraries and fonts, so the required
Ubuntu 24.04 `.deb` packages and fonts were extracted to `/tmp/syslibs` and loaded through
`LD_LIBRARY_PATH` and `FONTCONFIG_FILE`. Nothing from `/tmp` is committed. On normal hosts and CI
(`npx playwright install --with-deps chromium`) the workaround is not needed. Browser tests now run
for real here (51/51 panel tests pass).

## D-009 PWA stays deferred after feasibility review

`docs/PWA-REVIEW.md` documents the risk (caching authenticated pages/API data, version drift) and a
safe design if implemented later. No manifest or service worker was added.

## D-010 Private backup helper and upload limit

The connected GitHub integration cannot upload large/binary payloads (fonts, logo, long JS/HTML/CSS).
`scripts/sync-private-backup.sh` stages tracked source-only files with a sensitive-file/secret scan;
with `PUSH=1` it commits and pushes from a machine that has GitHub credentials. The script was only
dry-run here (135 files). The backup repo was not modified in this session.

## D-012 Independent product versions; VPS Hunter is 1.4.0

Requested version check found root `package.json` 1.3.1, root `package-lock.json` 1.1.0 and a changelog
1.4.0 entry. The changelog 1.4.0 features exist, so 1.4.0 is the latest documented VPS Hunter version.
Root package and lock are aligned to 1.4.0 without removing 1.0.0-1.3.1 history; the 1.4.0 bullet is now
a `## 1.4.0 (preview)` section. TERMINAL Panel keeps `VERSION` / `panel/package*.json` = 0.1.0. Rules in
`docs/VERSIONING.md`. VPS Hunter was not downgraded.

## D-013 No automated installer is claimed (superseded by D-018)

The repository has no installer script or one-command install. Only documentation, Dockerfile, compose and
manual commands exist. `docs/INSTALLATION.md` states this first; no privileged remote installer, firewall or
network change, remote download or placeholder install link was added.

## D-014 Lucity identity verified; live hosting still unverified

Lucity was identified as `lucity.cloud` (EU provider, repo `github.com/zeitlos/lucity`) with official docs
for Node.js/Docker, `PORT` and volumes. It is now DOCUMENTED in `docs/HOSTING.md`; Render stays
PARTIALLY_SUPPORTED (paid disk only for persistent storage) and Railway DOCUMENTED with current free-plan/
volume facts. No account, purchase or deploy was made; live hosting is not VERIFIED.

## D-015 Source archives live in git-ignored `exports/`

`scripts/build-source-archives.sh` builds verified source-only zips with per-file SHA-256 manifests and
refuses secrets, databases, keys, logs, archives and node_modules. `exports/` is in `.gitignore` so archives
are never committed; the private backup source snapshot is pushed to `terminal-workspace-backup` (2026-12-25). The VPS Hunter archive includes `free-vps-hunter-tutorial.mp4` because `scripts/build-sites.js`
requires it; `sites/site-id.txt` and `sites-dist/` are excluded.

## D-016 License is MIT, with compatibility check (2026-12-25)

Owner chose MIT. Check before adding: no copied third-party application code was found. Runtime dependencies
of TERMINAL Panel: `ssh2` (MIT) and transitive `asn1` (MIT), `safer-buffer` (MIT), `nan` (MIT), `bcrypt-pbkdf`
(BSD-3-Clause), `tweetnacl` (Unlicense) — all permissive and MIT-compatible. Dev dependencies only
(`playwright` Apache-2.0, root `esbuild` MIT, `wrangler` MIT OR Apache-2.0, with some dev-only transitive
packages such as LGPL-3.0 libvips) are not part of the distributed app and keep their own licenses. Bundled
fonts (Vazirmatn, Space Grotesk, Space Mono) are SIL OFL 1.1 and stay under OFL; attribution is in
`panel/public/fonts/README.md`. `LICENSE` (MIT, Copyright 2026 terminal-rty) added at repo root;
`package.json` and `panel/package.json` now declare `"license": "MIT"`.

## D-011 VPS Hunter changes stay source-side; no deploy

The Telegram gate accessibility fix and chip `aria-pressed` defaults are in `app.js`/`index.html`.
`sites-dist/` must be rebuilt with `npm run build:sites` before any future deploy. No deploy was made.


## D-017 One-click Railway template with opt-in open setup (2026-12-25)

User requested one-click PaaS deployment: click a deploy button, generate/open the domain, and enter
the panel without handling Railway/provider/panel details. Implemented as:
- Published Railway template `terminal-panel` (code `terminal-panel`, URL
  `https://railway.com/new/template/terminal-panel`) that provisions service, `/data` volume, HTTPS
  domain on port `8080`, TCP Proxy on `24443`, environment variables, and an auto-generated 32-byte
  base64 `TERMINAL_MASTER_KEY`.
- New opt-in `TERMINAL_SETUP_MODE=open`: only before any owner exists, the first visitor can create
  the owner account without a setup code and is signed in directly. Default `token` mode and the
  setup-code check are unchanged; once an owner exists open mode returns `409` permanently.
- New opt-in `TERMINAL_LOCAL_XRAY_AUTO=1`: on startup, when no local server exists and the one-time
  marker is absent, create `Local Node` using `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT`
  or Railway's `RAILWAY_TCP_PROXY_DOMAIN`/`RAILWAY_TCP_PROXY_PORT`, then run AUTO setup only while
  that local node has no inbound. Existing/deleted nodes are not overwritten or recreated.
- D-007 is superseded only for the verified Railway template; production code deploy is still not
  automated. At the time of PR #8, no local shell installer existed (D-013, later superseded by
  D-018). Template provisioning and the full first-run flow on `main` (`bb89287`, PR #8) were
  verified live on fresh temporary Railway projects on 2026-12-25 (open setup without code, Local
  Node auto-provision/AUTO setup/default user link, real VLESS + REALITY HTTP 204 via TCP Proxy);
  temporary projects were deleted and the live `cooperative-adventure` service was not changed.
  Details are recorded in `.project/TEST-STATUS.md`.

## D-018 Linux VPS one-command installer with systemd and Docker modes (2026-12-25)

Supersedes D-013. Root `install.sh` is now the official Linux VPS installer for TERMINAL Panel:
- `--mode auto` prefers systemd when systemd is running and the host has it; otherwise it uses a
  reachable Docker daemon (`--mode systemd|docker` overrides). systemd mode installs pinned Node.js
  22.13.1 after SHA-256 verification (reusing `/opt/terminal-panel/runtime/node` when valid),
  installs production dependencies from `panel/package-lock.json` with scripts disabled, and runs
  a hardened `terminal-panel.service` under the `terminal-panel` system user with data in
  `/var/lib/terminal-panel` (mode 700). Docker mode builds `terminal-panel:local`, mounts the
  `terminal-panel-data` volume at `/data`, and maps panel/Xray ports.
- First install downloads the source archive over HTTPS, extracts only panel/support files, creates
  root-only `/etc/terminal-panel/terminal-panel.env` (mode 600) with a random 32-byte base64
  `TERMINAL_MASTER_KEY`, `TERMINAL_SETUP_MODE=token`, `TERMINAL_LOCAL_XRAY=1`,
  `TERMINAL_LOCAL_XRAY_AUTO=1`, local ports, and an auto-detected or `--public-host` public host.
  It never creates a default admin account, never prints the master key, never modifies firewall
  rules, and preserves the env file and data on re-run. Switching mode on an existing config is
  rejected. Options that would alter an existing config are ignored with a warning; editing the env
  file is documented.
- `scripts/test-install.sh` covers CLI validation, isolated test-root systemd installs (test-only
  `TERMINAL_INSTALL_TEST_ROOT` and `TERMINAL_INSTALL_TEST_NODE_BIN`, with `file://` source URLs
  allowed only in test mode), config/key/permission checks, re-run preservation, installed-app
  smoke, fake-Docker mode flow, and source archive extraction. CI runs this test and adds a real
  Docker-mode installer smoke step.
- Status: local test-root, full GitHub-source/Node-runtime download, and fake-Docker checks pass.
  Real systemd service startup on a VPS and a real Docker-mode run are NOT verified yet; the new CI
  steps have not run on GitHub; the raw GitHub installer URL becomes live only after merge to
  `main`. Railway one-click behavior and the live `cooperative-adventure` service are unchanged.

## D-019 Oracle Cloud Always Free stack and installer open setup mode (2026-12-27)

User asked for free hosting options beyond Railway so users arriving from the owner's GitHub can
deploy TERMINAL Panel and stay connected for at least one day. Chosen approach: a root Terraform
stack for Oracle Cloud Resource Manager using the Always Free AMD Micro shape, reusing the existing
`install.sh` systemd path and adding Caddy direct-IP HTTPS.
- `install.sh --setup-mode token|open` (default `token`): `open` writes `TERMINAL_SETUP_MODE=open`
  for fresh automated deployments only; the panel already closes open setup permanently after the
  first owner. Re-runs preserve existing config/setup mode and warn about ignored options. Setup
  code/secure defaults are unchanged for normal installs.
- Oracle stack: `versions.tf` (OCI provider >= 6.30.0, < 11.0.0; ORM injects auth, provider gets
  region only), `variables.tf` (tenancy/compartment/region plus optional AD/SSH key/CIDR/boot size),
  `network.tf` (VCN/subnet/IGW/route table/security list TCP 22 from CIDR, 80, 443, 24443),
  `compute.tf` (per-AD shape availability check for `VM.Standard.E2.1.Micro`, first AD with the
  shape or explicit override, newest Canonical Ubuntu 24.04 image, ephemeral public IP, 50 GB boot
  volume), `outputs.tf`, `cloud-init.yaml` (IMDSv2 public IPv4 + external fallbacks, idempotent
  host iptables persisted with `netfilter-persistent`, installer in systemd mode bound to
  127.0.0.1 with `--setup-mode open` and `https://IP` public URL, Caddy from official Cloudsmith
  repo, Caddyfile with `default_sni IP`, ACME `shortlived` profile, loopback proxy, local loopback
  HTTPS health check, success marker; rerunnable IP-sync function for ephemeral IP changes).
- Choice of direct-IP Let's Encrypt via Caddy (`shortlived` profile) instead of sslip.io/nip.io
  avoids third-party DNS dependencies; requires inbound 80/443 and was validated only locally with
  Caddy v2.11.9 (`validate`), not live-issued.
- Alternative providers were ruled out for free + >=1-day connected use: ClawCloud Run, Zeabur,
  Koyeb, PikaPods, Back4App Containers, Render Free (ephemeral disk/sleep), Fly.io, Liara,
  SnapDeploy/Deplexo/DeployVera, Suga, Northflank Sandbox, Lucity Trial, Hoody Free.
- Honest status: local `terraform fmt -check`, `terraform init -backend=false` + `terraform validate`
  (OCI v10.1.0), Caddy validate, YAML parse, bootstrap `bash -n` + IP-sync test, installer and panel
  tests passed. No live Oracle account/deployment, no real cloud-init/Caddy/systemd run on OCI, no
  live Let's Encrypt IP certificate issuance/renewal, and no live Oracle VLESS traffic. The stack's
  cloud-init downloads `install.sh` from `main`, which at the time returned 404 until the branch
  was pushed/merged (later merged via PR #10). No push, deployment, or production/Railway change was made.

## D-020 No-card provider docs: Selfhost.dev primary, Natbox/Weeny trials; Oracle excluded from no-card list (2026-12-27)

User asked for free providers without a credit card that give credit like Railway and to reject
card-required options such as Oracle Cloud. Official docs, pricing pages, APIs and terms were
reviewed on 2026-12-27; no account, payment, or live deployment was created for any provider.

- **Selfhost.dev** is the primary no-card recommendation and closest match to Railway: $5 welcome
  credit at signup without a card (once per person, may expire, 18+), GitHub `Dockerfile` build from
  root `Dockerfile`, container port `4100`, generated HTTPS platform URL or custom domain, and
  public raw TCP ports (e.g. `24443` host→container; reserved ports `22, 80, 443, 6001, 6002, 8000,
  8080, 8081`). Smallest EU 2 GB `cpx11` was $0.0192/hr ≈ $0.46/day (~10–11 days); EU `cax11` was
  $0.0224/hr (~$0.54/day); US/Singapore cost more. Project server bills hourly while it exists even
  if apps are paused; delete the whole project to stop billing; promo-only accounts are deleted at
  zero balance; servers above $0.08/hr refused for never-paid orgs; terms prohibit crypto mining,
  multiple promotional-credit accounts and abuse, with no VPN/proxy ban found. **Limitation:**
  single-container GitHub deploys have no persistent-volume setting in console/API (`update_deployment_build_config`
  supports only build/env/port fields), so `/data` (SQLite DB, master key, users, Xray binary/config,
  backups) is lost on container recreate/redeploy. Compose build pack supports named volumes and
  pre-built images only, rejects `build:` contexts, and the repo publishes no public image. Status:
  `PARTIALLY_SUPPORTED` / documented, not live-tested.
- **Natbox.io** is a secondary no-card one-month trial root VPS (limited slots via Telegram drop
  code, non-disposable email, one per new customer): 256 MB RAM / 0.5 shared core / 3 GB SSD / 100 GB
  monthly in+out (10 Mbit/s above), 5 forwarded IPv4 ports + IPv6 `/80`, EU, root SSH, no Docker on
  trial; first forwarded port maps internal SSH 22 and others keep the same port number inside;
  own-domain HTTPS via Domains tab (A+TXT, up to 2 domains, Caddy works on shared 80/443); private
  personal VPN allowed, public/open VPN/proxy and mining banned; not renewed, suspended 2 days after
  month end and deleted 14 days later per terms. Status: `DOCUMENTED`, no trial claimed or live run.
- **Weeny Cloud** is a third no-card option for short trials: 7-day full-size trial (4 GB per
  pricing page; stays awake, direct TCP/UDP ports allowed) then free forever 1 vCPU / 1 GB / 10 GiB
  persistent disk / 50 GB outbound per month, root SSH and HTTPS; free tier sleeps after 30 quiet
  minutes and closes direct TCP/UDP ports, allowing only authenticated personal proxy over app
  HTTPS/WebSocket. AUP allows authenticated personal VPN/proxy on trial and paid plans (also
  friends), bans open proxies/mining. Xray VLESS/REALITY not configured in their recipe and panel
  setup not live-tested. Status: `DOCUMENTED`.
- **KmerHosting Free VPS** (1 vCPU / 256 MB / 3 GB disk+traffic monthly, France, approval/waitlist)
  is no-card free but exposes only one shared IPv4 TCP port (SSH) plus same UDP; web/HTTPS needs
  own domain, no direct TCP/REALITY, must be used every 30 days or stopped/deleted at 60. Not
  recommended for built-in Local Node; documented as limited.
- **Oracle Cloud Always Free** stays in the repo but requires card verification at signup and is
  explicitly NOT a no-card option. Other ruled-out providers: card requirement, ephemeral storage,
  sleepers, tiny caps, no public TCP, or VPN/proxy bans (ClawCloud Run shut down, Suga, PikaPods,
  Light Cloud, Square Cloud, Simafri, Render Free, Koyeb, Back4App, Zeabur, Fly.io without card,
  SnapDeploy, EthioDeploy, Daki Wiki, Zoho Catalyst AppSail, Northflank Sandbox, Qoddi, Sevalla,
  Adaptable, static hosts, Zerops, Clever Cloud, Hostless, Lucity, Cloady, Waifly, Blitz.cloud,
  Altare, DeployVera, Serv00, alwaysdata). MS HOST/CreateOS/ReadyServer/vpsfree.io remain
  unverified leads and are not documented as usable.
- Docs updated (EN + FA) with exact steps, prices, expiry/deletion, data-loss, TCP-port and AUP
  caveats, plus `docs/HOSTING.md`, `docs/CLOUD-HOSTING.fa.md`, `README.md`, `README.fa.md`,
  `docs/INSTALLATION.md`, `docs/ACCEPTANCE-MATRIX.md`, and project records. Documentation-only:
  `git diff --check` passes; no provider account, payment, deployment, or push was performed.


## D-021 Expand no-card provider set, add side-by-side GitHub provider buttons, and add UI redesign prompt (2026-12-27)

Owner asked for all usable no-card hosting sites to be listed side-by-side like Railway on GitHub,
regardless of small specs/limits, excluding card-required providers (Oracle) and AUP-banned
providers. A ready-to-copy prompt for a more minimal TERMINAL UI, a more stylish admin login, and
systematic bug/lag fixes was also requested in project instructions.

- **Included no-card providers** (official docs/pricing/terms reviewed 2026-12-27 only; no account,
  payment, deployment or live panel test):
  - **Selfhost.dev** — $5 welcome credit, no card; EU 2 GB `cpx11` ≈ $0.46/day (~10–11 days);
    public TCP; single-container GitHub deploy has **no persistent `/data`** (data lost on
    recreate/redeploy); hourly billing until project deleted; promo-only accounts deleted at zero
    balance. `PARTIALLY_SUPPORTED`.
  - **Natbox.io** — one-month no-card trial VPS; 256 MB RAM / 3 GB disk; Telegram drop-code slots;
    own-domain HTTPS/Caddy; private personal VPN allowed, public/open proxy banned; not renewed and
    deleted after expiry per terms. `DOCUMENTED`.
  - **Weeny Cloud** — 7-day full-size no-card trial, then free 1 vCPU / 1 GB / 10 GiB persistent
    disk / 50 GB outbound; free tier sleeps after 30 quiet minutes and closes direct TCP/UDP ports
    (authenticated personal proxy over app HTTPS/WebSocket only); direct ports on trial/paid only.
    `DOCUMENTED`.
  - **KmerHosting Free VPS** — $0 indefinitely, no card; 1 vCPU / 256 MB RAM / 3 GB disk / 3 GB
    monthly traffic; France LXC; one per account after approval; stops after 30 days unused,
    deleted after 60; AUP bans mining/spam/attacks/phishing/illegal use. Free has only one shared
    TCP port (SSH) plus same UDP (WireGuard works) and own-domain HTTPS/WebSocket via Domains tab;
    no extra raw TCP port, so built-in Local Node VLESS + REALITY cannot be exposed directly;
    dashboard/remote-server use only. `PARTIALLY_SUPPORTED`.
  - **Vertex Nodes** — no-card Discord login free Proxmox KVM: 4 GB RAM / 2 vCores / 50 GB disk,
    free native IPv6 (optional dedicated IPv4 costs 2,500 BOLTs; $5+ top-up unlocks upgrades),
    root SSH/systemd/Docker/WireGuard/Tailscale, LA/Chicago/Amsterdam subject to capacity;
    IPv6-only by default for panel HTTPS/VLESS; separate free 6 GB Pterodactyl Docker option; terms
    allow changes/suspension without notice and ban illegal content/spam/malware/DDoS (no explicit
    VPN/proxy ban found). `DOCUMENTED`.
  - **MS HOST Free Docker tier** — no card (`Free /1 Month`): 0.2 vCPU / 512 MB RAM / 5 GB storage.
    GitHub Docker deploy with automatic HTTPS/custom domain; Docker guide shows optional ports and
    volumes and warns data outside volumes may be lost on redeploy, but Free-tier volume/raw-TCP
    availability is unconfirmed; terms ban abuse/mining/DDoS/botnets/malware/phishing/illegal use
    (no explicit VPN/proxy ban found). `PARTIALLY_SUPPORTED`.
  - **Solare** — signup says "Free servers, no card required"; free Dawn KVM VPS with root access,
    specs shown only after signup; shared node public address with only dashboard-assigned ports
    reachable (ports change after dashboard restart); TOS says free is never lifetime and may be
    reduced/suspended/deleted; keep daily backups; AUP bans open proxies and VPN exit points for
    others; private-VPN and panel suitability unconfirmed. `DOCUMENTED`.
  - **CreateOS Deploy Free** — official docs/`llms.txt` say self-serve platform has a free tier
    and no card required; pricing lists Free $0 with 500 initial credits, unlimited projects/deploy
    projects, CPU up to 1 core, RAM up to 2 GB, 5 domains, 1 environment replica; GitHub repo,
    Docker image, upload or template deploy with default `*.createos.nodeops.network` subdomain;
    always-on, persistent volumes, raw TCP and credit expiry unconfirmed; separate Free Sandbox is
    ephemeral HTTPS-only and unsuitable. `DOCUMENTED`.
- **Excluded**: Oracle Cloud (card verification required; stays separately documented with an
  explicit warning and not in the no-card button row); vpsfree.io, NeoHeberg, Simafri and
  ReadyServer (AUP/terms ban VPN/proxy/tunnel/relay or anonymising services); plus card-required,
  ephemeral/sleeping, static/no-raw-TCP and AUP-banning hosts.
- **GitHub/docs layout**: added an adjacent side-by-side clickable badge/button row (no blank lines
  or gaps) for Railway plus all eight no-card providers at the top of `README.md` and
  `README.fa.md` and in `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md`; each button links directly
  to the provider/deploy page. Railway remains the only live-verified provider.
- **UI prompt**: added `docs/UI-REDESIGN-PROMPT.md` (ready-to-copy Persian prompt covering minimal
  TERMINAL UI, more stylish admin login, systematic bug/lag fixes, preserved features/security/
  RTL-LTR/themes/tests and honest validation reporting) and linked it from `AGENTS.md`, READMEs and
  project records. Docs-only task; `git diff --check` and link/text checks are the validation.

## D-022 Railway-only hosting cleanup; remove all added non-Railway providers and Oracle stack (2026-12-27)

Owner requested removal of every hosting site added to GitHub except Railway. D-019 (Oracle stack), D-020 and D-021 (no-card provider docs/buttons) are superseded for provider content:
- Removed Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare, CreateOS and Oracle Cloud from READMEs, English/Persian hosting guides, installation/troubleshooting/acceptance/config docs, panel README, Dockerfile and project records. Railway remains the only documented third-party cloud host and the only live-verified provider.
- Deleted root Oracle stack files `cloud-init.yaml`, `compute.tf`, `network.tf`, `outputs.tf`, `variables.tf`, `versions.tf`; removed their references from `.gitignore`, `.dockerignore`, `scripts/verify-standalone.sh` and `scripts/build-source-archives.sh`.
- Retained provider-independent features: `install.sh` and `--setup-mode token|open`, `scripts/test-install.sh`, Railway one-click template, Local Node Xray, self-hosted VPS/Docker docs and `docs/UI-REDESIGN-PROMPT.md`.
- Historical entries for the removed providers/Oracle remain in changelog/project history only and do not describe the current tree. No provider account, payment, deployment or live infrastructure change.

## D-023 Single public port for Pterodactyl/KataBump via TLS ClientHello SNI front (2026-12-28)

The owner asked for a ready-to-upload TERMINAL panel on a Katabump server with only one public port
(`20275`) and Node.js 26, with all AUTO and PRO configs working on that port.
- `TERMINAL_SINGLE_PORT=1` runs a TCP front on the public port. It parses the TLS ClientHello SNI:
  SNIs belonging to enabled local REALITY inbounds are forwarded raw to loopback Xray inbounds
  (`127.0.0.1:<public port + 1>`, default `20276`); every other connection is handed to the panel
  HTTPS server as a server-side `TLSSocket` so the panel keeps the real client IP. Local Xray
  inbounds bind `127.0.0.1` only.
- Panel HTTPS uses a built-in self-signed P-256 certificate generated once in `<dataDir>/tls/` with
  SANs for localhost plus detected public host/IP, mode `600`; `TERMINAL_TLS_CERT` and
  `TERMINAL_TLS_KEY` must be set together to replace it. `TERMINAL_SECURE_COOKIES` defaults on.
- All local AUTO/PRO VLESS links force the shared public port (`TERMINAL_LOCAL_PUBLIC_PORT`, default
  public port) regardless of stored old `public_port`; duplicate REALITY SNIs and use of the public
  port as a local loopback port are rejected with 409. The PRO form suggests a free high loopback
  port because Pterodactyl containers are usually unprivileged (443 bind fails).
- Root `index.js` is the Pterodactyl/KataBump entrypoint (`node index.js`), defaulting the public
  port to `PORT`/`TERMINAL_PORT`/`SERVER_PORT`/`20275`, enabling open first-run setup, local auto
  provisioning and installing missing runtime deps with `npm ci --omit=dev --ignore-scripts`.
  Separate-port VPS/Docker/Railway mode and remote SSH servers are unchanged.
- If no public host is detected (`SERVER_IP` missing or `0.0.0.0`, no `TERMINAL_LOCAL_PUBLIC_HOST`/
  public URL), auto-provision is skipped with a clear warning; the owner sets
  `TERMINAL_LOCAL_PUBLIC_HOST` or creates the local server manually with public port `20275`.
- Verified locally on Node v24.24.0; Node 26 and live KataBump runtime were not available in the
  sandbox and remain unverified.
