# Hosting compatibility

Status values: VERIFIED (we ran it), DOCUMENTED (provider docs and our config agree,
not tested here), PARTIALLY_SUPPORTED, UNSUPPORTED, UNKNOWN.

Direct provider pages:

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)[![Selfhost.dev $5 free credit](https://img.shields.io/badge/Selfhost.dev-%245%20free%20credit-2f81f7?style=for-the-badge)](https://console.selfhost.dev/)[![Natbox.io 1 month trial](https://img.shields.io/badge/Natbox.io-1%20month%20trial-0ea5e9?style=for-the-badge)](https://natbox.io/free-vps-trial)[![Weeny Cloud 7 day trial](https://img.shields.io/badge/Weeny%20Cloud-7%20day%20trial-10b981?style=for-the-badge)](https://weeny.cloud/free)[![KmerHosting Free VPS](https://img.shields.io/badge/KmerHosting-Free%20VPS-6366f1?style=for-the-badge)](https://kmerhosting.com/services/free-vps)[![Vertex Nodes Free KVM VPS](https://img.shields.io/badge/Vertex%20Nodes-Free%20KVM%20VPS-8b5cf6?style=for-the-badge)](https://vertexnodes.top/vps)[![MS HOST Free Docker](https://img.shields.io/badge/MS%20HOST-Free%20Docker-f97316?style=for-the-badge)](https://host.meerasolution.com/pricing/docker)[![Solare Free server](https://img.shields.io/badge/Solare-Free%20server-ef4444?style=for-the-badge)](https://solare.cc/)[![CreateOS Free tier](https://img.shields.io/badge/CreateOS-Free%20tier-14b8a6?style=for-the-badge)](https://createos.sh/app)

Live verification (2026-12-25): Railway was tested end-to-end with the panel and the local Xray
node (Docker deploy, `/data` volume, HTTPS domain, TCP Proxy, VLESS + REALITY traffic and stats).
The published Railway template `terminal-panel` was also deployed into a fresh temporary project:
it created the service, `/data` volume, HTTPS domain, TCP Proxy, service variables and a generated
44-character base64 master key (32 decoded bytes), built with the root `Dockerfile`, passed the
`/login.html` health check, and completed the full one-click runtime flow live (owner setup without
a setup code signed in directly; `Local Node` auto-provisioned with the AUTO inbound and default user
link; real VLESS + REALITY traffic through the public TCP Proxy returned HTTP 204; second setup was
rejected). That temporary project was deleted afterward. The Oracle Cloud Always Free Terraform
stack (`*.tf` + `cloud-init.yaml`) was validated locally only (Terraform validate with OCI provider
v10.1.0, Caddy v2.11.9 config validation, YAML parse and shell syntax checks); it was not deployed
to a live Oracle account and Let's Encrypt direct-IP certificate issuance/renewal was not tested
live. Render, Lucity and Fly.io were not tested live. Oracle Cloud requires card verification at
signup, so it is not a no-card option. No-card providers added on 2026-12-27 from official docs
and terms only (no account, payment or live deployment): Selfhost.dev ($5 welcome credit), Natbox.io
(one-month trial), Weeny Cloud (seven-day full-size trial plus free tier), KmerHosting (free LXC
VPS), Vertex Nodes (free Proxmox KVM), MS HOST (free Docker tier), Solare (free Dawn server) and
CreateOS (free Deploy tier). Pricing and limits change; check the provider's current page before
you decide.

What was tested locally (unit test, 2026-12-24): `PORT` is used as the listen port;
`RAILWAY_PUBLIC_DOMAIN` and `RENDER_EXTERNAL_URL` set the public HTTPS URL (so secure cookies turn on);
`TERMINAL_SECURE_COOKIES=0` overrides that. Persistent storage across restart with the file master key
is verified by the panel test suite.

## TERMINAL Panel (Node.js + SQLite, needs persistent disk)

The panel needs a writable persistent directory for `terminal.db`, `master.key` and backups.
Web dashboards are hosted here. Panel SSH/Xray features target your own VPS, not the host.

| Provider | Dashboard hosting | Persistent storage | Status | Notes |
| --- | --- | --- | --- | --- |
| Docker on your own Linux VPS (`install.sh`) | Yes, systemd + pinned Node or Docker | Host data dir `/var/lib/terminal-panel` or Docker volume `terminal-panel-data` at `/data` | IMPLEMENTED_UNVERIFIED (local test-root checks pass; live VPS/Docker-installer run not recorded) | `curl -fsSL .../main/install.sh \| sudo bash -s -- --public-host YOUR_SERVER_IP`; writes a root-only env file + generated master key, enables Local Node/AUTO, default `--setup-mode token`, does not change firewall rules. See `docs/INSTALLATION.md`. |
| Oracle Cloud Always Free (root Terraform stack + Resource Manager) | Yes, VPS `install.sh --mode systemd` behind Caddy | Boot volume (50 GB default) with data in `/var/lib/terminal-panel` | IMPLEMENTED_UNVERIFIED (local `terraform validate`, Caddy validate, YAML/bash checks; no live Oracle deploy or IP-certificate test) | Always Free `VM.Standard.E2.1.Micro` in the tenancy home region, Ubuntu 24.04, public IPv4, security list + host iptables for 80/443/24443, Caddy Let's Encrypt direct-IP HTTPS (shortlived profile), `--setup-mode open`, Local Node on TCP 24443. **Card verification is required at signup; not a no-card option.** See below. |
| Selfhost.dev (project server + GitHub Dockerfile app) | Yes, platform HTTPS URL or custom domain | **No** on single-container GitHub deploys (container filesystem; `/data` is lost on recreate/redeploy) | PARTIALLY_SUPPORTED (docs reviewed; not deployed; no persistent-volume option found in console/API) | $5 welcome credit, no card; EU 2 GB server from about $0.0192/hr (~$0.46/day, roughly 10–11 days). Public TCP ports allowed (use e.g. `24443` TCP; host port must not be a reserved platform port). Project server bills hourly while it exists, even if apps are paused; promo-only accounts are deleted at zero balance; welcome credit is once per person and may expire. Compose/volume path needs a prebuilt public image; repo `compose.yaml` builds locally and no public image is published. See below. |
| Natbox.io free trial | Yes, root SSH VPS with `install.sh` + Caddy own-domain HTTPS | Yes, 3 GB SSD | DOCUMENTED (terms/docs reviewed; no trial claimed or deployed) | One-month no-card trial, one per person, slot via Telegram drop code; EU; 256 MB RAM / 0.5 shared core / 3 GB SSD / 100 GB monthly transfer; 5 forwarded IPv4 TCP/UDP ports (first maps to SSH 22, others keep the same port number inside) plus routed IPv6 `/80`; no Docker on trial; private personal VPN allowed, public/open VPN or proxy banned; not renewed automatically, suspended 2 days after month end and deleted 14 days later. Very small: test/light use only. See below. |
| Weeny Cloud (trial/free tier) | Yes, root SSH VPS with `install.sh` or app HTTPS URL | Yes, 10 GiB persistent disk on free tier | DOCUMENTED (docs/AUP reviewed; no account or deployment) | No card: 7 days full-size trial (4 GB RAM) then free forever 1 vCPU / 1 GB RAM / 10 GiB disk / 50 GB outbound per month. Trial stays awake and can open direct TCP/UDP ports; free tier sleeps after 30 quiet minutes and closes direct TCP/UDP ports (it allows authenticated proxy traffic only through the app HTTPS/WebSocket URL, not raw TCP). AUP allows authenticated personal VPNs/proxies (also friends) on trial and paid plans. Not suitable for an always-on Local Node on the free tier. See below. |
| KmerHosting Free VPS | Yes, own-domain HTTPS via Domains tab reverse proxy; no extra raw TCP port on Free | Yes, 3 GB LXC disk | PARTIALLY_SUPPORTED (dashboard/remote servers via own domain; built-in Local Node impossible on Free; official docs only, no request/deploy) | $0 indefinitely, no card; 1 vCPU / 256 MB RAM / 3 GB disk / 3 GB monthly traffic; France; one per account on request after approval (limited places, usually 1–24 h), personal use only. Shared IPv4 gives one SSH TCP port and the same number on UDP (WireGuard works) plus own-domain HTTPS 80/443 via the Domains tab; no extra TCP/UDP ports on Free (paid plans from $1/mo add ports). Stops after 30 days without use (reminder day 27) and deleted at day 60; AUP bans mining, spam, attacks, phishing and illegal use. See below. |
| Vertex Nodes free Proxmox KVM | Yes, root SSH + systemd `install.sh` with own AAAA domain/Caddy HTTPS (or tunnel) | Yes, 50 GB VM disk | DOCUMENTED (official docs/terms reviewed; no account, VPS or deployment) | No card, Discord login; free 4 GB RAM / 2 vCores / 50 GB disk, native IPv6 included (IPv4 costs 2,500 BOLTs; $5+ top-up unlocks upgrades), Los Angeles/Chicago/Amsterdam subject to capacity, Ubuntu 24.04/Debian 13/CentOS Stream, root SSH/systemd/Docker/WireGuard/Tailscale; free 6 GB Pterodactyl Docker option is separate. **IPv6-only by default** for panel HTTPS and VLESS clients unless you buy IPv4 or use a tunnel. Terms allow modification/suspension without notice; AUP bans illegal content, spam, malware and DDoS (no explicit VPN/proxy ban found). See below. |
| MS HOST Free Docker tier | Yes, GitHub Dockerfile deploy with automatic HTTPS/custom domain | Unconfirmed on Free (Docker guide mentions optional volumes; data outside volumes can be lost on redeploy) | PARTIALLY_SUPPORTED (Free Docker tier docs/FAQ; volume/raw-TCP availability unconfirmed; not deployed) | No card per FAQ; `Free /1 Month`, up to 1 project, 0.2 vCPU / 512 MB RAM / 5 GB storage, reclaimable after expiry while available; GitHub Docker deploy (port 4100); optional port and volume settings documented but Free availability and public raw TCP unconfirmed; terms ban malware/phishing/illegal use and resource abuse/mining/DDoS/botnets (no explicit VPN/proxy ban found); very small CPU/RAM. See below. |
| Solare free Dawn plan | Yes, KVM VPS with root access; actual specs/ports/HTTPS shown only in dashboard after signup (unconfirmed) | Yes, KVM disk (size shown after signup) | DOCUMENTED (site/TOS reviewed; free specs, ports, HTTPS and private-VPN suitability unconfirmed; not registered) | Signup says "Free servers, no card required"; one account per IP/browser; shared node public address with only dashboard-assigned ports reachable (port changes apply after restart); TOS says free is never lifetime and can reduce/suspend/delete free servers for inactivity, capacity, maintenance or abuse; keep daily backups; AUP bans mining, attacks, spam, open proxies or VPN exit points for others. See below. |
| CreateOS Deploy Free tier | Yes, GitHub/Docker/upload/template deploy with default subdomain and custom domains (up to 5) | Unconfirmed (persistent volumes/disks not documented for Deploy) | DOCUMENTED (official docs/pricing/llms.txt; self-serve Free tier claimed no card; always-on/persistence/raw TCP/credit expiry unconfirmed; not deployed) | Free $0 with 500 initial credits, unlimited projects/deploy projects, CPU up to 1 core, RAM up to 2 GB, 5 domains, 1 environment replica; per-second consumption billing; default `myproject.createos.nodeops.network` subdomain; Free Sandbox is ephemeral HTTPS-only and not suitable; no explicit VPN/proxy ban found. See below. |
| Docker on your own host | Yes | Named volume `/data` | VERIFIED by CI (build/compose); manual and `install.sh` Docker paths documented | `docker compose up -d --build`; the `install.sh --mode docker` path is covered by local script tests and a CI step pending its first run. |
| Railway | Yes, root `Dockerfile` | Volume at `/data` | VERIFIED (2026-12-25, panel + local Xray node + one-click template) | `RAILWAY_PUBLIC_DOMAIN` is detected. Live test covered Docker deploy, `/data` volume, HTTPS panel domain, TCP Proxy, VLESS + REALITY traffic and quota stats. The published template `terminal-panel` provisions the volume, domain, TCP Proxy, environment and generated master key automatically. Official docs (2026-12-24): Free plan has $5 monthly usage credit, services sleep when idle, and 1 volume of 0.5 GB; Hobby/Pro are paid (5 GB / 50 GB volumes). Volumes mount at runtime, not build time. See https://docs.railway.com/volumes and https://docs.railway.com/pricing/free-plan. |
| Render | Yes, Docker or Node | Persistent disk at `/data` (paid) | PARTIALLY_SUPPORTED | Free web services spin down after 15 minutes idle and have an ephemeral disk. SQLite data is lost on redeploy without a persistent disk. `RENDER_EXTERNAL_URL` is detected. Persistent disks are for paid services only. See https://render.com/docs/disks and https://render.com/docs/free. |
| Fly.io | Yes, Docker | Volume at `/data` | DOCUMENTED | Needs a volume and `TERMINAL_HOST=0.0.0.0`. |
| Heroku-style ephemeral hosts | Yes | None | UNSUPPORTED | SQLite and the master key are lost on restart. |
| Lucity | Yes, Node or Docker | Volume at `/data` | DOCUMENTED | Identity verified: `lucity.cloud` (EU provider, repo `github.com/zeitlos/lucity`). Docs say Node.js and Docker are supported, `PORT` is set, and volumes can be mounted at a path. A mounted volume runs a single instance and adds a short gap per deploy. Homepage lists 14 days free up to €5 usage; paid plans/costs change. See https://lucity.cloud/docs/volumes and https://lucity.cloud/docs/services. Not tested live. |
| Free static-only hosts (Vercel/Netlify/Pages) | No | No | UNSUPPORTED | They do not run a long-lived Node server with a writable disk. |

Minimum requirements for any host: Node 22.13+, port from `PORT`, persistent disk mounted at
`/data`, HTTPS domain, health check path `/login.html`. Set `TERMINAL_MASTER_KEY` as a secret
on any host where the disk may be replaced.

### Linux VPS with `install.sh`

For a normal Ubuntu/Debian or other systemd Linux VPS, the root `install.sh` is the shortest path:
it installs a pinned Node.js runtime and a systemd service (or uses Docker if selected/available),
creates a root-only environment file with a random master key and `TERMINAL_SETUP_MODE=token`
(override with `--setup-mode open` only for a fresh automated deployment; open closes permanently
after the first owner exists), enables `TERMINAL_LOCAL_XRAY=1` with `TERMINAL_LOCAL_XRAY_AUTO=1`
and the auto-detected or supplied public host, and leaves firewall rules unchanged. Open the panel
port (default `4100`) and the Xray TCP port (default `24443`) in the VPS firewall/security group,
read the one-time setup code from the service logs and create the owner account. Put HTTPS in front
for internet-facing use
(`--bind 127.0.0.1 --public-url https://panel.example.com`). Re-running updates the app while
preserving the env file and data. Full commands, options and security notes are in
`docs/INSTALLATION.md`; Persian summary is in `README.fa.md`. Real VPS execution is not yet
recorded in this repository's verification status (local test-root checks only).

Persian beginner guide with provider limits and costs: `docs/CLOUD-HOSTING.fa.md`.

### One-click Railway template

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)

Template code: `terminal-panel` · page: <https://railway.com/new/template/terminal-panel>

The template configures the service so the user does not need to edit Railway settings manually:

- Source: `terminal-rty/terminal-panel`, branch `main`, root `Dockerfile`.
- Volume mounted at `/data` and HTTPS domain targeting port `8080`.
- TCP Proxy targeting Xray port `24443` (Railway injects `RAILWAY_TCP_PROXY_DOMAIN` and
  `RAILWAY_TCP_PROXY_PORT`).
- Variables: `PORT=8080`, `TERMINAL_SETUP_MODE=open`, `TERMINAL_LOCAL_XRAY=1`,
  `TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_XRAY_AUTO=1`, and an auto-generated 32-byte
  base64 `TERMINAL_MASTER_KEY`.
- Health check path `/login.html` and restart policy `ON_FAILURE`.

First-run flow:

1. Click **Deploy on Railway**. If the domain is not shown after deployment, open
   **Settings → Networking → Generate Domain** and keep target port `8080`.
2. Open the panel URL. Because `TERMINAL_SETUP_MODE=open`, the setup code field is hidden; choose
   the admin username and password and the panel signs you in directly.
3. On startup the panel has already created the **Local Node** server from the Railway TCP Proxy
   host/public port (or `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT` when set) and
   runs AUTO setup on the empty local node. The first authenticated dashboard request waits for
   this background work (including the Xray download) to finish.
4. Open **Users** and copy the default user's VLESS link or QR code.

Security: `TERMINAL_SETUP_MODE=open` lets the first visitor claim the panel. It only works while
no owner exists and returns `409` forever once the owner account is created. Create the owner
immediately after deploying, and keep the default `token` mode for any other deployment.
`TERMINAL_LOCAL_XRAY_AUTO=1` creates the local node once and bootstraps AUTO only while the local
node has no inbound; after that, restarts keep the existing configuration. The manual steps below
remain available for other providers or custom Railway setups.

### Oracle Cloud Always Free (root Terraform stack)

For a free 24/7 VM instead of a sleeping PaaS service, the repository root is a Terraform stack for
Oracle Cloud Resource Manager. It reuses the same systemd `install.sh` and adds TLS and host
firewall setup:

[![Deploy to Oracle Cloud](https://oci-resourcemanager-plugin.plugins.oci.oraclecloud.com/latest/deploy-to-oracle-cloud.svg)](https://cloud.oracle.com/resourcemanager/stacks/create?zipUrl=https%3A%2F%2Fgithub.com%2Fterminal-rty%2Fterminal-panel%2Farchive%2Frefs%2Fheads%2Fmain.zip)

What it creates in the selected compartment and home region:

- VCN `10.0.0.0/16`, public subnet `10.0.1.0/24`, internet gateway, route table and security list
  (TCP 22 from `ssh_allowed_cidr`, TCP 80, TCP 443, TCP 24443).
- One `VM.Standard.E2.1.Micro` (Always Free AMD shape, 1 GB RAM) with Ubuntu 24.04, automatic shape
  selection across availability domains (or `availability_domain` override), an ephemeral public
  IPv4 and a 50 GB boot volume (configurable 50–200 GB).
- Cloud-init bootstrap: OCI metadata/external public-IP detection, iptables rules for 80/443/24443
  persisted with `netfilter-persistent`, `install.sh --mode systemd --bind 127.0.0.1
  --public-url https://PUBLIC_IP --setup-mode open --xray-port 24443`, Caddy from the official
  Cloudsmith apt repository, and `/etc/caddy/Caddyfile` with `default_sni PUBLIC_IP`, an ACME issuer
  using the `shortlived` profile for a direct-IP Let's Encrypt certificate, and a reverse proxy to
  `127.0.0.1:4100`.
- Bootstrap log `/var/log/terminal-panel-bootstrap.log`, success marker
  `/var/lib/terminal-panel-bootstrap/success`, and outputs `panel_url`, `public_ip`,
  `xray_endpoint`, `instance_id`, `availability_domain`.

Resource Manager auto-fills `tenancy_ocid`, `compartment_ocid` and `region` and injects provider
authentication; the provider block only needs `region`. Optional variables: `ssh_public_key` (for
the `ubuntu` user), `ssh_allowed_cidr` (default `0.0.0.0/0`), `availability_domain` and
`boot_volume_size_in_gbs`. The stack archive is the whole `main` repository (~13 MB). It downloads
`install.sh` from `https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh`,
which is live on `main` (merged via PR #10).

Limits and caveats:

- Always Free resources are free only in the tenancy **home region**; creating the stack in another
  region can incur charges. A payment card is required for identity verification at signup.
- AMD Micro capacity is only offered in one availability domain per home region and can be
  temporarily unavailable ("Out of host capacity"). Retry later or set `availability_domain` to the
  AD shown for Always Free Micro instances in the console.
- Always Free limits: up to two AMD Micro instances, 200 GB combined boot/block storage, 10 TB/month
  outbound; the stack creates one instance and a 50 GB boot volume.
- Oracle may reclaim Always Free compute instances that remain idle over 7 days (95th-percentile
  CPU < 20% and network < 20%; memory < 20% applies to A1 shapes). A light panel/Xray workload may
  qualify as idle; there is no allowed way to fake load. Terms can change.
- The ephemeral public IPv4 can change if the instance is stopped/recreated or the VNIC is
  recreated. Re-run `sudo bash /usr/local/sbin/terminal-panel-bootstrap.sh` after the IP changes; it
  updates the existing env IP fields, regenerates the Caddyfile and reissues the certificate while
  keeping panel data. Alternatively edit `/etc/terminal-panel/terminal-panel.env` and
  `/etc/caddy/Caddyfile`.
- Direct-IP Let's Encrypt issuance needs inbound TCP 80 and 443 from the internet and uses Caddy's
  short-lived certificate profile; renewal is automatic while Caddy runs. The Caddyfile and
  bootstrap checks are local only (`caddy validate` v2.11.9); issuance/renewal on a real OCI VM was
  not tested here.
- Open setup (`--setup-mode open`) lets the first visitor claim the fresh panel and closes
  permanently after the owner exists. Create the owner immediately after `panel_url` loads.
  Browsing over HTTP is redirected to HTTPS; the panel itself binds to `127.0.0.1:4100`.
- If cloud-init fails, inspect `/var/log/terminal-panel-bootstrap.log` (and
  `journalctl -u terminal-panel -u caddy`) using SSH (`ssh ubuntu@PUBLIC_IP`) or the Oracle console.
- The Terraform stack was validated with `terraform init -backend=false`/`terraform validate` (OCI
  provider v10.1.0), `terraform fmt -check`, Caddy v2.11.9 `caddy validate`, YAML parsing, and
  `bash -n`/function tests of the bootstrap script. No live Oracle deployment, real Caddy service
  start, or live Let's Encrypt IP certificate issuance has been verified.

### Selfhost.dev (no-card $5 welcome credit; partial persistence)

[Selfhost.dev](https://console.selfhost.dev/) is the closest no-card match to Railway: a new account
gets **$5 welcome credit at signup, without a card** during the launch offer. It deploys a GitHub
repository with the root `Dockerfile`, assigns an HTTPS platform URL, and supports public raw TCP
ports. Its terms (reviewed 2026-12-27) do not explicitly ban a private VPN/proxy, but prohibit
crypto mining, multiple promotional-credit accounts, bulk account creation, unlawful use and abuse;
you must be 18 or older. Provider terms and prices can change; check the console before creating a
resource.

Cost and runway (API pricing observed 2026-12-27; the console is authoritative):

- A GitHub app project needs a 2 GB server (one-click templates need 4 GB). In EU regions the
  smallest 2 GB type was `cpx11` (2 vCPU / 2 GB / 40 GB) at 1,920 millicents/hour =
  **$0.0192/hour ≈ $0.46/day**, so $5 lasts roughly **10–11 days**. `cax11` (2 vCPU / 4 GB ARM) was
  $0.0224/hour ≈ $0.54/day (about 9 days) and was in stock when `cpx11` was out. Availability and
  prices vary by region; US `cpx11` was $0.0656/hour (~$1.57/day) and Singapore $0.0368/hour
  (~$0.88/day), so pick EU for the longest runway.
- A project server is billed **every hour it exists, running or stopped**. Pausing an app does not
  stop billing; delete the whole project to stop spending credit. The monthly price cap for
  `cpx11` is $11.98.
- The welcome credit is once per person, may expire (the console transactions list shows the expiry
  date), and can be refused for organizations created after an earlier welcome credit or in bulk.
  Accounts that only ever had promotional credit have their resources **deleted at zero balance**
  (not merely stopped). Servers above $0.08/hour are refused for organizations that never paid.
  The provider has no card requirement, but does not give a perpetual free tier.

Deploy steps:

1. Sign in at <https://console.selfhost.dev/> (GitHub, Google or verified email), open **Projects →
   New project**, pick an EU region and the smallest 2 GB server, and create the project. Note the
   project server public IP on the project canvas/card. Confirm the hourly rate and credit runway
   in the console first.
2. Add a **GitHub repository** app for `terminal-rty/terminal-panel`, branch `main`. Set build pack
   `Dockerfile`, Dockerfile path `Dockerfile` (repository root), and container/app port `4100`.
   Selfhost detects and routes the web port to an HTTPS platform URL.
3. Before the first deploy, set these environment variables. Getting the public IP into
   `TERMINAL_LOCAL_PUBLIC_HOST` before deployment lets the panel auto-provision `Local Node`:

   ```
   PORT=4100
   TERMINAL_SECURE_COOKIES=1
   TERMINAL_LOCAL_XRAY=1
   TERMINAL_LOCAL_XRAY_PORT=24443
   TERMINAL_LOCAL_XRAY_AUTO=1
   TERMINAL_LOCAL_PUBLIC_HOST=<project server public IP>
   TERMINAL_LOCAL_PUBLIC_PORT=24443
   TERMINAL_SETUP_MODE=open
   ```

   `TERMINAL_SETUP_MODE=open` lets the first visitor create the owner without a setup code (like the
   Railway template); remove it to use the default setup-code mode instead. Leave
   `TERMINAL_PUBLIC_URL` empty unless a custom domain is already live before the first deploy;
   otherwise links use the forwarded host and HTTPS scheme. Set every variable before the first
   deploy because changing build/env settings can recreate the container and wipe `/data`.
4. Publish a **public TCP port**: host port `24443`, container port `24443`, protocol TCP (source
   Anywhere, or a custom list of your client IPs; leaving it open is required for arbitrary client
   networks). Selfhost reserves `22, 80, 443, 6001, 6002, 8000, 8080, 8081` on the host and allows
   up to 10 public ports per app, so `24443` is valid.
5. Deploy and open the HTTPS platform URL at `/login.html` (or create the owner immediately if open
   setup is enabled). Wait for the first dashboard load while Local Node installs Xray and runs
   AUTO setup, then copy the default VLESS link or QR from **Users**. Test the connection.
6. Optional custom domain: open the app → **Settings → Networking**, add a bare hostname you own,
   and add the TXT ownership record and CNAME/A routing record shown by the console. The first
   domain becomes primary and HTTPS is issued automatically; DNS can take up to 48 hours.

**Critical persistence limitation (read before using):** the console and API for a GitHub
single-container app (`dockerfile` / `nixpacks`) have no persistent-volume setting. `/data` is just
the container filesystem, so the SQLite database (owner, servers, users), master key, local Xray
binary/configs and backups are **lost whenever the container is recreated**, including redeploys,
env/build changes, platform maintenance and restarts. The Docker Compose build pack supports named
volumes and pre-built images, but rejects `build:` contexts, and this repository's `compose.yaml`
builds a local image (`build: .`, `image: terminal-panel:local`) with no public image published.
The pasted Docker Compose path also has no custom-domain/HTTPS support. Therefore Selfhost.dev as
documented is **PARTIALLY_SUPPORTED**: useful for roughly 10 days of testing or temporary use, not
for permanent data. A future durable path would need a separately published public image plus a
Compose deployment with a named volume, which has not been built or verified. This provider was
researched from official docs/API/console bundles but **not deployed live** here.

### Natbox.io (no-card one-month trial VPS; small)

[Natbox.io](https://natbox.io/free-vps-trial) offers new customers a **one-month free Linux VPS
trial with no payment details**, subject to limited slots released through its Telegram channel
(<https://t.me/s/natboxio>) with a drop code. It is a real root-SSH container VPS (Incus), not a
PaaS, so it uses the repository's `install.sh` and optional Caddy for HTTPS. Facts from official
docs/AUP/terms (checked 2026-12-27):

- 256 MB RAM, 0.5 shared CPU core, 3 GB SSD, 100 GB monthly transfer (in + out counted together;
  over the allowance speed drops to 10 Mbit/s until the next UTC month), EU location, one month,
  one trial per person, regular non-disposable email required, 18+.
- 5 forwarded IPv4 ports (TCP and UDP) plus a routed IPv6 `/80`. The **first port maps to internal
  SSH port 22**; every other forwarded port maps to the **same port number inside** the server
  (for example, if the client area gives you `10051`, a program listening on `10051` is reachable
  at `s1.natbox.io:10051`). Ports 80/443 are shared by all customers and routed by domain name.
- Own-domain HTTPS works: add the domain in the server's **Domains** tab, set the A record to the
  server's shared IPv4 and the TXT `_natbox.<domain>` ownership record, then verify. Caddy/certbot
  work because port 80 reaches the server for that domain. Up to 2 domains on the trial.
- No Docker on the trial; use the systemd path. 256 MB RAM is very tight for Node + SQLite + Xray:
  add swap if needed, treat it as a light test server, and watch `free -m` / service logs. 3 GB disk
  leaves little room for backups.
- AUP allows a **private personal VPN** for your own devices/household, but bans public/open VPN or
  proxy services, open relays, abuse, Tor exit nodes, mining and bandwidth-sharing apps. One trial
  per person; repeat-trial accounts are reviewed.
- The trial does not renew automatically. Per the terms it is suspended 2 days after the month
  ends and deleted 14 days after that unless you choose a paid plan (files, IPs and ports stay if
  you upgrade). Do not rely on it without exporting important data first.

Steps (the installer has only local test-root evidence; a real VPS run is still unverified; the
raw GitHub URL is live on `main`):

1. Create an account at <https://my.natbox.io>, wait for a slot drop in Telegram, and claim the
   trial at <https://my.natbox.io/free-trial/claim>. Choose Ubuntu 24.04 or Debian.
2. From the client area, note the server host (e.g. `s1.natbox.io`), root password, SSH port and the
   other forwarded ports. Pick **one extra forwarded port** for Xray, for example `10051`, and keep
   it free for Xray. SSH in: `ssh root@s1.natbox.io -p <SSH_PORT>`.
3. Add your domain in the **Domains** tab (A + TXT records), wait for verification, and install a
   web server/reverse proxy such as Caddy on ports 80/443. Example `/etc/caddy/Caddyfile`:

   ```
   panel.example.com {
       reverse_proxy 127.0.0.1:4100
   }
   ```

   Reload Caddy and confirm its service is running. If a host firewall (ufw/nftables) is active,
   allow TCP 80, 443 and the chosen Xray port; `install.sh` never changes firewall rules.
4. Install the panel on systemd, bound to loopback behind Caddy, using your chosen Xray port and
   the server hostname for VLESS links:

   ```
   curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
   less install.sh
   sudo bash install.sh --mode systemd \
     --bind 127.0.0.1 \
     --public-url https://panel.example.com \
     --public-host s1.natbox.io \
     --xray-port 10051
   ```

5. Read the one-time setup code with `journalctl -u terminal-panel -n 100 --no-pager`, open
   `https://panel.example.com/login.html`, create the owner account with your own strong password,
   wait for Local Node and AUTO setup to finish, then copy the default user's VLESS link/QR from
   **Users**. Because forwarded port `10051` maps to internal port `10051`, links use
   `s1.natbox.io:10051` without a separate public-port override. Test a real client connection.
6. Without your own domain there is no HTTPS: you could run the panel on another forwarded port
   over plain HTTP for a quick test, but do not enter passwords over plain HTTP on the internet.
   If Caddy or the panel fails, check `journalctl -u caddy -n 50 --no-pager` and
   `journalctl -u terminal-panel -n 50 --no-pager`; do not paste secrets.

Status: **DOCUMENTED** (docs/AUP/terms reviewed; no trial claimed and no live deployment or real
VPS verification performed). The one-month window meets the one-day goal, but the RAM/disk/traffic
caps are too small for anything beyond a light test.

### Weeny Cloud (no-card 7-day trial, then limited free tier)

[Weeny Cloud](https://weeny.cloud/) also needs no card. Its pricing/free pages (checked
2026-12-27) say: **seven days full-size trial (4 GB)** once the server is ready, then a free
forever server with 1 vCPU, 1 GB RAM, 10 GiB persistent disk, root SSH, an HTTPS app URL and
50 GB outbound per month (speed slows to 1 Mbit/s after the monthly allowance). Data on the server
is persistent across deployments. The trial stays awake; the permanent free tier sleeps after 30
quiet minutes and **direct TCP/UDP ports require a trial or paid server** — continuing on free
closes direct ports, and free only allows an authenticated proxy through the app's HTTPS/WebSocket
URL. The AUP allows authenticated personal VPNs and proxies, including sharing with friends, on
unexpired trials and paid servers; it bans public/open proxies, spam, mining and abuse.

That makes Weeny usable for a short trial of the panel itself (root SSH, systemd `install.sh`,
direct TCP during the trial), and usable long-term only as a dashboard over HTTPS (not as an
always-on Local Node). Port allocation uses `weeny ports open` (the actual public endpoint is
allocated and mapped to your internal port; use `weeny help ports` and see
<https://weeny.cloud/recipes/xray> for the provider's documented flow). If the assigned public
Xray port differs from the internal port, pass both `--xray-port` and `--xray-public-port` to
`install.sh`; pass the assigned public host with `--public-host`. Custom domains are paid; the free
tier uses an `onweeny.com` URL and sleeps, so VPN clients cannot keep it awake. Status:
**DOCUMENTED** only — no account was created and the panel/installer flow on Weeny's port and HTTPS
exposure was not tested live. Treat this as an optional lead rather than a complete copy-paste
walkthrough.

### KmerHosting Free VPS (no card, $0 indefinitely; limited ports)

[KmerHosting Free VPS](https://kmerhosting.com/services/free-vps) (official docs and network page
checked 2026-12-27) is a no-card LXC server: **$0, free indefinitely**, 1 vCPU, 256 MB RAM, 3 GB
disk, 3 GB traffic per month at 200 Mbit/s, root access over SSH and browser, France hosts
`host77` and `host173`, container nesting available. One free server per account, on request after
approval (limited places; waitlist when full; usually ready in 1–24 hours); personal use only
(commercial use requires a paid plan). To keep it, use it at least once every 30 days: reminder at
day 27, server stopped at day 30 (data kept), server and data deleted at day 60; reactivation keeps
data, address and SSH port. Upgrading to a paid plan starts at $1/month and adds extra ports.

Ports (`/docs/services/vps-network`): the shared public IPv4 gives the Free VPS **one TCP port
mapped to internal SSH 22**, the **same port number on UDP** (personal VPNs such as WireGuard work),
and HTTP/HTTPS 80/443 **only for your own domain** added in the **Domains** tab targeting an
internal app port (Let's Encrypt HTTPS and WebSocket work). There are no extra TCP/UDP ports on
Free. **Panel path:** host the dashboard behind your own domain (the Domains tab proxies HTTPS to
the internal panel port, e.g. `4100`; run `install.sh --mode systemd --public-url
https://panel.example.com` or Node directly and verify the panel is reachable through the
provider's proxy). The built-in Local Node VLESS + REALITY needs its own raw TCP port (and the
default `install.sh` assumes that port is publicly reachable), so it cannot be exposed on Free;
you can still manage remote SSH servers from the panel and run a manual WireGuard endpoint on the
UDP port (WireGuard is not managed by the panel). 256 MB RAM / 3 GB disk is very tight for
Node + SQLite + backups. AUP bans mining, spam, attacks, phishing and anything illegal; abuse ends
the server without notice. Status: **PARTIALLY_SUPPORTED** (dashboard via own domain and remote
server management; built-in Local Node not possible on Free), official docs only, no account or
deployment.

### Vertex Nodes (no card free Proxmox KVM; IPv6-only until paid IPv4)

[Vertex Nodes](https://vertexnodes.top/vps) (docs and terms checked 2026-12-27) offers a **free
Proxmox VE KVM VPS** with Discord login at `dash.vertexnodes.top`, **zero credit card and no invite
wall**, subject to regional capacity. Free baseline: 4 GB RAM, 2 vCores, 50 GB disk, free native
IPv6, full root SSH, own kernel, systemd, Docker/Compose, WireGuard and Tailscale; Ubuntu 24.04,
Debian 13 or CentOS Stream; Los Angeles, Chicago or Amsterdam. Optional dedicated public IPv4 costs
2,500 BOLTs; a $5+ prepaid top-up unlocks VPS upgrades (memory, CPU, disk); there is also a
separate free 6 GB Pterodactyl Docker option (not a full KVM VPS for the panel).

**Panel path:** create the free KVM VPS with an SSH key, then run `install.sh --mode systemd`
with the VM's public host and `--xray-port 24443`. Because the free VPS has **IPv6 only**, use a
domain with an `AAAA` record pointing to the VM (and Caddy/Nginx for HTTPS) and give clients an
IPv6-capable path to the VLESS endpoint; otherwise add IPv4 with BOLTs ($5 top-up) or front it
with a tunnel. IPv6 reachability from client networks is not universal, and panel/VLESS over IPv6
was not tested with this project. Terms say services can be modified, suspended or discontinued
at any time without notice; AUP bans illegal content, spam, malware and DDoS, with no explicit
VPN/proxy ban found (check current terms). Status: **DOCUMENTED** (root KVM VPS compatible with
`install.sh` in principle; IPv6 caveat and capacity), no account, VPS or live test.

### MS HOST free Docker tier (no card, 1-month Free tier; persistence/ports unconfirmed)

[MS HOST](https://host.meerasolution.com/pricing/docker) (Docker guide, pricing, FAQ and terms
checked 2026-12-27) offers a separate **Free Docker tier** with **no credit card required** per its
FAQ. Pricing lists `Free /1 Month`: up to 1 project on the Docker stack, 0.2 vCPU, 512 MB RAM,
5 GB storage, "reclaim a new Free Tier after expiry while available"; other stacks also have
separate free tiers on the same account. Deploy a GitHub repository with the root `Dockerfile`,
container/app port `4100`, and environment variables as in Selfhost.dev (including `PORT=4100`,
Local Node variables and optionally `TERMINAL_SETUP_MODE=open`); the platform gives automatic HTTPS
and a free custom domain. The Docker guide shows optional **Port & Volume** settings and warns that
data outside configured volumes may be lost during redeployment, but public docs do not say
whether the **Free** tier permits volumes or public raw TCP ports, and the homepage "24/7 zero
sleep" claim could not be verified for the Free tier — confirm in the dashboard before relying on
persistence or an Xray port. Terms ban malware/phishing/illegal use and resource abuse, mining,
DDoS/botnets; no explicit VPN/proxy ban was found. 0.2 vCPU / 512 MB is very small and slow.
Status: **PARTIALLY_SUPPORTED** (Docker deploy with auto HTTPS; Free-tier volumes/raw TCP
unconfirmed), official docs only, no account or deployment.

### Solare (no card free server; shared node address, free plan not permanent)

[Solare](https://solare.cc/) (homepage, signup app and terms of service checked 2026-12-27) states
at signup: **"Free servers, no card required. One account per IP and browser."** It offers KVM VPS
with root access under a free **Dawn** plan (plus paid Solar/Zenith plans), but free Dawn
specifications are shown only in the dashboard after signup. A VPS shares the node public address;
**only ports assigned to your server in the dashboard are reachable**, port changes apply after a
dashboard restart, and no particular port or address is guaranteed. The TOS states free services
are **never lifetime** and may be reduced, changed, suspended or deleted at any time for
inactivity, capacity, maintenance, abuse prevention or node retirement, with no uptime commitment;
keep your own daily backups; one account per person (no alternate/shared/bought accounts; accounts
on the same network/device may be linked or blocked). AUP bans mining, network attacks/scans,
spam, illegal content, and open proxies or **VPN exit points for others**; VPNs/proxies are also
banned for creating accounts. Private personal VPN use is not explicitly guaranteed. If the
dashboard assigns a root SSH VPS with suitable TCP ports for the panel and Xray plus a way to get
HTTPS (own domain on an assigned web port or provider support), the installer may work, but
that is unconfirmed — check the assigned specs, ports and HTTPS options after signup before
relying on it. Status: **DOCUMENTED** (no-card signup and VPS terms; specs/ports/panel suitability
unconfirmed), no account or live test.

### CreateOS Deploy free tier (no card per public docs; credit-based, persistence/TCP unconfirmed)

[CreateOS](https://createos.sh/app) (pricing, Deploy docs and machine-readable `llms.txt` checked
2026-12-27): official docs state the self-serve platform "has a free tier and no card required".
Pricing lists a **Free** tier at $0 with 500 initial credits (1.2x top-up multiplier), unlimited
projects and deploy projects, CPU up to 1 core, RAM up to 2 GB, 5 domains, 1 environment replica,
logs and analytics; usage is consumption-billed per second for CPU/RAM/disk, so 500 credits is
small. Deploy supports GitHub repository, Docker image, manual upload and templates; quickstart
shows a port setting, environment variables and a default subdomain
`myproject.createos.nodeops.network`, with custom domains supported (limit 5 on Free). Public docs
do not confirm whether Free deployments are always-on or sleep, whether persistent volumes/disks
can be attached (no volume documentation was found for Deploy), whether raw public TCP ports
beyond HTTP(S) are allowed, or credit expiry — verify in the dashboard before relying on it. The
separate **Free Sandbox** (1 concurrent sandbox, no disks/templates, HTTPS-only ingress, 2–1,440
min lifetime, auto-destroy) is **not** suitable for an always-on panel. Sign-in supports email,
GitHub or Google (Wallet is not recommended in the docs). No explicit VPN/proxy ban was found in
the reviewed material. Status: **DOCUMENTED** (Free Deploy tier, no-card claim and limits from
official docs; always-on/persistence/raw TCP unconfirmed), no account or deployment.

### Other no-card options and exclusions

- **Oracle Cloud Always Free** is free 24/7 only in the home region but **requires card
  verification at signup**, so it is not a no-card answer. Keep it for users who have a card; the
  stack above remains locally validated only.
- **vpsfree.io** — its acceptable-use policy explicitly bans VPN/proxy/tunnel software on free
  servers even for personal use; excluded.
- **NeoHeberg** — terms ban public proxies/VPNs/relays and automated or unusual use of free
  services; excluded.
- **Simafri** — free VPS AUP bans proxies, VPNs and traffic relays; excluded.
- **ReadyServer** — terms ban anonymising services, proxies and CDN-like use; excluded.
- Ruled out for this no-card one-day-connected goal: providers requiring a card (e.g. Oracle, Fly.io
  without card, Northflank, many PaaS trials), hosts with ephemeral disks or free sleepers that lose
  SQLite (e.g. Render Free, Heroku-style hosts), static-only hosts (Vercel/Netlify/Pages), hosts
  that expose no public TCP/raw port, and hosts whose AUP bans VPN/proxy services (Serv00,
  alwaysdata, Zerops and similar). ClawCloud Run is reported shut down. Several small trials
  (e.g. Square Cloud, Light Cloud, EthioDeploy) were rejected for card, quota, ephemeral storage,
  no raw TCP, or unverifiable terms. No new provider account, payment or deployment was created
  during this research.

## Using the panel host itself as a local Xray node (PaaS)

Normally the panel manages remote VPS servers over SSH. With `TERMINAL_LOCAL_XRAY=1`,
the same container/host can also be registered as a **local node** and run Xray without
SSH or systemd. Existing SSH servers keep working; local transport is just another option
in the Add server form (`transport: "local"`).

What changed for local nodes:

- No SSH host, port, username or secret is required or stored for a local server.
- The panel installs the pinned Xray release (`v26.11.9`) into `<dataDir>/xray/bin/xray`
  (`/data/xray/bin/xray` in Docker) and validates every config with `xray run -test`.
- Per-server files live under `/data/xray/<serverId>/`: `config.json`, `xray.pid`, `xray.log`.
  The process is started detached, restarted with exponential backoff after crashes, and
  adopted through its PID file (verified against this server's config path) after a panel
  restart. If the container itself was replaced and the old process is gone, panel startup
  restarts the node from the persisted `config.json`. The state is shown in Settings → About.
- Traffic stats are read from the local Xray stats API (`xray api statsquery`), so user
  volume, expiry enforcement and traffic reset work the same way as for SSH servers.
- The feature is off by default (`TERMINAL_LOCAL_XRAY=0`). Optional settings:
  `TERMINAL_LOCAL_XRAY_PORT` (default inbound port for local AUTO setup, default `443`),
  `TERMINAL_LOCAL_XRAY_DIR`, `TERMINAL_LOCAL_XRAY_BIN`,
  `TERMINAL_LOCAL_XRAY_MAX_RESTARTS`, `TERMINAL_LOCAL_XRAY_RESTART_DELAY_MS` and
  `TERMINAL_LOCAL_XRAY_START_CHECK_MS`.
- One-click provisioning is opt-in with `TERMINAL_LOCAL_XRAY_AUTO=1`. On startup it creates one
  local server named `Local Node` using `TERMINAL_LOCAL_PUBLIC_HOST`/`TERMINAL_LOCAL_PUBLIC_PORT`
  or Railway's `RAILWAY_TCP_PROXY_DOMAIN`/`RAILWAY_TCP_PROXY_PORT`, then runs AUTO setup if that
  local node still has no inbound. Deleted local nodes are not recreated on later restarts.

### Railway (manual alternative)

For the one-click experience use the template above. To configure Railway manually:

1. Deploy the repository with the root `Dockerfile` and attach a Volume mounted at `/data`.
2. Set service variables: `TERMINAL_MASTER_KEY` (a base64 32-byte secret, kept outside
   backups), `TERMINAL_LOCAL_XRAY=1`, `PORT=8080` (the panel HTTP port used by the Railway
   domain), and if the Xray listener should use a port other than `443`, set
   `TERMINAL_LOCAL_XRAY_PORT` to a different port (for example `24443`).
   Keep the panel HTTP port and the local Xray port separate: after a TCP Proxy is created,
   Railway may inject `PORT` equal to the TCP Proxy target port, so set `PORT=8080` explicitly
   and check that the HTTP domain targets port `8080`. Otherwise the panel listens on the Xray
   port and the HTTPS domain returns 502.
3. In Railway Networking, generate a public domain for the panel (HTTPS), then add a
   **TCP Proxy** whose target port is the local Xray listen port (for example `443` or
   `24443`). Note the public TCP domain and port Railway assigns.
4. Open the panel → Servers → Add server → choose **This host (local)**. Leave the optional
   public domain/IP empty to use the panel public hostname, or enter the TCP Proxy domain.
   If the TCP Proxy public port differs from the internal listen port, enter it as the optional
   **Public port**. No SSH credentials are needed.
5. Run **AUTO setup** on the local server. The panel installs Xray on `/data`, writes the
   config, starts the detached process and creates the VLESS + REALITY inbound. Add users
   and copy their links.
6. Redeploy/restart: `/data` keeps the database, master key, local Xray binary and configs.
   The new panel process adopts the still-running Xray process from `/data/xray/<id>/xray.pid`;
   if the container replaced everything, panel startup restarts Xray automatically from the
   persisted config.

Port note: generated VLESS links use the server public host and the inbound listen port.
If Railway's TCP Proxy assigns a different external port than the internal listener port,
enter that external port in the optional **Public port** field when adding the local server.
The internal listener keeps using `TERMINAL_LOCAL_XRAY_PORT`; share links then use the public
port automatically (verified by local tests).

Railway's free plan sleep, usage credit and volume limits from the table above still apply.
Live verification on Railway (2026-12-25) confirmed the panel HTTPS domain, `/data` volume,
local Xray install/apply, TCP Proxy mapping, end-to-end VLESS + REALITY traffic, and quota
stats recording. Render, Lucity and Fly.io were not tested live; treat their TCP/port mapping
as provider-side and check current provider docs and pricing before relying on it. The eight
no-card providers above were also not deployed live: Selfhost.dev lacks persistent `/data` on its
GitHub single-container path; Natbox.io, Weeny Cloud, Vertex Nodes, KmerHosting, MS HOST, Solare
and CreateOS are documented from official docs/terms only (see their sections and statuses).

### Lucity and plain Docker hosts

The same flow works on Lucity (Node or Docker with a volume mounted at `/data`) or a plain
Docker host:

```sh
# compose.yaml sets TERMINAL_LOCAL_XRAY / TERMINAL_LOCAL_XRAY_PORT from these variables.
TERMINAL_MASTER_KEY="$(cat /path/to/master.key)" \
TERMINAL_LOCAL_XRAY=1 \
TERMINAL_LOCAL_XRAY_PORT=443 \
docker compose up -d --build
```

For a plain Docker host, publish the Xray port in addition to the panel port (for example
`-p 443:443/tcp -p 127.0.0.1:4100:4100 -v terminal-data:/data`) or put a TCP reverse proxy
in front of the local listener. On Lucity, mount a volume at `/data`, set the same
environment variables and expose the Xray listener through the provider's TCP/port mapping.
Do not expose the panel admin port publicly without HTTPS and a strong admin account.

Security and persistence notes:

- The container runs as the non-root `node` user; the local installer never needs systemd and
  only writes under `/data`. The Docker image includes `bash`, `curl`, `unzip` and
  `ca-certificates` for the pinned release download and checksum verification.
- Set `TERMINAL_MASTER_KEY` so the database and stored secrets survive a lost disk; still keep
  off-host backups and the key separate.
- Only allowlisted commands are executed locally (`uname -s`, `uname -m`, `id -u`, `bash -s`
  with a fixed script), with timeouts and output limits; no shell interpolation of user input
  and no SSH credentials for local servers.

## VPS Hunter (static site + serverless search API)

VPS Hunter is a separate product. It is a static HTML/CSS/JS site plus a small search handler.
Hosting VPS Hunter does not host TERMINAL Panel and gives no server-control functionality.

| Provider | Status | Notes |
| --- | --- | --- |
| Cloudflare Workers + static assets (Freebuff Sites) | DOCUMENTED | Existing `sites/worker.js` + `sites-dist/` build (`npm run build:sites`); `TAVILY_API_KEY` as a secret. |
| Cloudflare Pages / Pages Functions | DOCUMENTED | Static files in the repo root; search needs the Worker or a Pages Function adapter. Not tested here. |
| Netlify | DOCUMENTED | `netlify.toml` and `netlify/` exist in the repository. Not tested here. |
| Vercel | DOCUMENTED | `api/search.js` serverless handler exists. Not tested here. |
| Any static host + separate API | PARTIALLY_SUPPORTED | Needs CORS and a search endpoint; not configured. |

`TAVILY_API_KEY` must stay server-side as a secret. Never put it in client code.
