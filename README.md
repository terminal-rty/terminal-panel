# TERMINAL Panel

Independent web panel for managing VPS servers and VPN access. Built with Node.js, SQLite
and plain JavaScript, HTML and CSS. No framework.

[فارسی](README.fa.md)

## Hosting at a glance

Every button opens the provider's direct page; detailed limits, persistence and caveats are below
and in [Hosting compatibility](docs/HOSTING.md). Railway is the only provider live-verified with
this panel; all other providers were reviewed from official docs/terms only.

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)[![Selfhost.dev $5 free credit](https://img.shields.io/badge/Selfhost.dev-%245%20free%20credit-2f81f7?style=for-the-badge)](https://console.selfhost.dev/)[![Natbox.io 1 month trial](https://img.shields.io/badge/Natbox.io-1%20month%20trial-0ea5e9?style=for-the-badge)](https://natbox.io/free-vps-trial)[![Weeny Cloud 7 day trial](https://img.shields.io/badge/Weeny%20Cloud-7%20day%20trial-10b981?style=for-the-badge)](https://weeny.cloud/free)[![KmerHosting Free VPS](https://img.shields.io/badge/KmerHosting-Free%20VPS-6366f1?style=for-the-badge)](https://kmerhosting.com/services/free-vps)[![Vertex Nodes Free KVM VPS](https://img.shields.io/badge/Vertex%20Nodes-Free%20KVM%20VPS-8b5cf6?style=for-the-badge)](https://vertexnodes.top/vps)[![MS HOST Free Docker](https://img.shields.io/badge/MS%20HOST-Free%20Docker-f97316?style=for-the-badge)](https://host.meerasolution.com/pricing/docker)[![Solare Free server](https://img.shields.io/badge/Solare-Free%20server-ef4444?style=for-the-badge)](https://solare.cc/)[![CreateOS Free tier](https://img.shields.io/badge/CreateOS-Free%20tier-14b8a6?style=for-the-badge)](https://createos.sh/app)

## Install on a Linux VPS (one command)

Run this on a fresh Ubuntu/Debian (or another systemd Linux) VPS as root. It installs a pinned
Node.js runtime and starts TERMINAL Panel as a systemd service; if Docker is installed and systemd
is not, it uses Docker instead.

Review first (recommended):
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --public-host YOUR_SERVER_IP
```
Or the one-command form after reviewing:
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh | sudo bash -s -- --public-host YOUR_SERVER_IP
```
`--public-host` is optional only when the server public IP can be auto-detected. The installer:
- writes a root-only `/etc/terminal-panel/terminal-panel.env` with a generated master key and
  `TERMINAL_SETUP_MODE=token` (no default password, no open setup);
- installs the app under `/opt/terminal-panel` and keeps data in `/var/lib/terminal-panel`
  (or a Docker volume `terminal-panel-data` at `/data` in Docker mode);
- enables the built-in Local Node (VLESS + REALITY on TCP port `24443` by default);
- never changes firewall rules. Open TCP `4100` (panel) and TCP `24443` (VPN) yourself.

For an internet-facing panel, put HTTPS in front (Caddy/Nginx) or bind the panel to localhost with
`--bind 127.0.0.1 --public-url https://panel.example.com`. Read the setup code from
`journalctl -u terminal-panel -n 100 --no-pager` (or `docker logs terminal-panel`), open
`http://YOUR_SERVER_IP:4100/login.html`, create your own owner account, wait for **Local Node**
and **AUTO** setup, then copy the default VLESS link or QR code from **Users**. Re-run the
installer to update; existing configuration and data are preserved. Full guide and options:
[docs/INSTALLATION.md](docs/INSTALLATION.md).

## One-click deploy on Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)

This template runs the panel and a local VLESS + REALITY Xray node in the same Railway service.
No separate VPS, SSH keys or systemd setup are required.

1. Click **Deploy on Railway** and sign in to Railway.
2. Wait for the deployment to finish. Railway creates the `/data` volume, HTTPS domain and TCP
   Proxy automatically. If no domain is shown, open **Settings → Networking → Generate Domain**
   and keep target port `8080`.
3. Open the panel domain, choose an admin username and password, and create the account. No setup
   code is required in one-click mode.
4. Wait for the first dashboard load while the panel installs Xray and prepares **Local Node**
   automatically.
5. Open **Users** and copy the default user's VLESS link or QR code.

Security and limits: open setup only works before the first owner exists and closes permanently
afterward, so create the admin account immediately after deploying. On the Railway Free plan the
service sleeps when idle and usage credit/volume limits apply. See [Hosting compatibility](docs/HOSTING.md).

## Free credit without a card: Selfhost.dev

[Selfhost.dev](https://console.selfhost.dev/) gives **$5 welcome credit at signup with no card**.
Create a project with the smallest 2 GB server in an EU region (for example `cpx11`, 2 vCPU / 2 GB /
40 GB at about $0.0192/hr ≈ $0.46/day, so $5 lasts roughly **10–11 days**; console pricing and
availability are authoritative). Add a GitHub repository app for this repository, branch `main`,
build pack `Dockerfile`, Dockerfile path `Dockerfile`, container port `4100`, and these environment
variables before the first deploy:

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

Add a public TCP port: host `24443` → container `24443`, protocol TCP. Deploy, open the HTTPS
platform URL at `/login.html`, create the owner immediately (if using open setup), wait for
**Local Node** and AUTO, then copy the default VLESS link or QR from **Users**. An optional custom
domain can be added under **Settings → Networking** with the TXT and CNAME/A records shown.

**Important:** single-container GitHub deploys on Selfhost.dev have **no persistent volume**.
`/data` (SQLite database, master key, users, Xray binary/config, backups) is lost whenever the
container is recreated or redeployed, including env/build changes. Compose with a named volume
needs a pre-built public image, and this repository does not publish one yet. Treat Selfhost.dev as
a ~10-day temporary deployment, not permanent storage. The project server bills every hour it
exists (even if apps are paused) until you delete the project; accounts with only promotional credit
are deleted at zero balance; welcome credit is once per person, may expire, and requires age 18+.
Not live-tested here. Full steps and caveats: [docs/HOSTING.md](docs/HOSTING.md) and
[docs/CLOUD-HOSTING.fa.md](docs/CLOUD-HOSTING.fa.md).

## More no-card VPS trials: Natbox.io and Weeny Cloud

- **Natbox.io** — one-month free VPS trial with no card (limited slots released via
  [Telegram](https://t.me/s/natboxio) with a drop code): 256 MB RAM, 0.5 shared core, 3 GB SSD,
  100 GB monthly transfer, 5 forwarded IPv4 ports (the first maps to internal SSH 22; the others
  keep the same port number inside), routed IPv6 `/80`, EU, root SSH. Add your own domain in the
  Domains tab (A + TXT) for HTTPS via Caddy, then run `install.sh --mode systemd` with one extra
  forwarded port as `--xray-port`. No Docker on the trial; private personal VPN is allowed, but
  public/open VPN or proxy is banned. The trial does not auto-renew: it is suspended 2 days after
  the month ends and deleted 14 days later. 256 MB RAM is tight—light test use only. Not live-tested;
  steps and exact commands are in [docs/HOSTING.md](docs/HOSTING.md) and
  [docs/CLOUD-HOSTING.fa.md](docs/CLOUD-HOSTING.fa.md).
- **Weeny Cloud** — no card: 7-day full-size trial (4 GB RAM) then free forever 1 vCPU / 1 GB /
  10 GiB persistent disk / 50 GB outbound per month, root SSH and HTTPS app URL. The trial stays
  awake and can open direct TCP/UDP ports; the free tier sleeps after 30 quiet minutes and closes
  direct TCP ports (only an authenticated proxy over the app HTTPS/WebSocket URL is allowed). AUP
  allows authenticated personal VPN/proxy on trial and paid plans. Not suitable as an always-on
  Local Node on the free tier and not live-tested with this panel; provider notes:
  <https://weeny.cloud/recipes/xray>.

## More no-card servers: KmerHosting, Vertex Nodes, MS HOST, Solare and CreateOS

- **KmerHosting Free VPS** — [free VPS](https://kmerhosting.com/services/free-vps): **$0, free
  indefinitely, no card**: 1 vCPU / 256 MB RAM / 3 GB disk / 3 GB monthly traffic (200 Mbit/s),
  LXC root SSH/browser in France (`host77`/`host173`). One per account on request after approval
  (limited places, usually 1–24 hours), personal use only. The shared IPv4 exposes only one TCP
  port (mapped to internal SSH 22) and the same number on UDP (WireGuard works); HTTPS 80/443 is
  available for your own domain added in the **Domains** tab targeting an internal app port
  (WebSocket works). No extra TCP/UDP ports on Free (paid plans from $1/mo add ports), so you can
  host the dashboard behind your domain and manage remote servers, but the built-in Local Node
  VLESS + REALITY (which needs another raw TCP port) cannot be exposed directly on Free. Stops
  after 30 days without use (reminder at 27) and is deleted after 60; AUP bans mining, spam,
  attacks, phishing and illegal use. 256 MB RAM is very tight; not live-tested.
- **Vertex Nodes** — [free Proxmox KVM VPS](https://vertexnodes.top/vps): no card, Discord login at
  `dash.vertexnodes.top`; 4 GB RAM / 2 vCores / 50 GB disk, free native IPv6 (optional dedicated
  IPv4 costs 2,500 BOLTs, paid top-up from $5), root SSH/systemd/Docker/WireGuard/Tailscale,
  Ubuntu 24.04 / Debian 13 / CentOS Stream, Los Angeles / Chicago / Amsterdam, subject to regional
  capacity, with no invite wall or trial timer; a free 6 GB Pterodactyl Docker option is also
  listed. **IPv6-only by default:** direct panel HTTPS and VLESS links need IPv6 reachability
  (use an AAAA domain/reverse proxy or buy IPv4 with BOLTs); top-ups unlock upgrades. Terms ban
  illegal content, spam, malware and DDoS and allow service changes/suspension without notice;
  no explicit VPN/proxy ban was found. Not live-tested.
- **MS HOST Free Docker tier** — [Docker pricing](https://host.meerasolution.com/pricing/docker):
  no card; `Free /1 Month`, up to 1 project, 0.2 vCPU / 512 MB RAM / 5 GB storage, reclaimable
  after expiry while available; GitHub Dockerfile deploy with automatic HTTPS/custom domain.
  Their Docker guide shows optional exposed ports and volume mounts and warns that data outside
  volumes may be lost on redeploy, but public docs do not confirm whether the Free tier allows
  volumes or public raw TCP ports — verify in the dashboard before relying on it. Terms ban
  malware/phishing/illegal activity and resource abuse, mining, DDoS/botnets; no explicit
  VPN/proxy ban found. Small and slow; not live-tested.
- **Solare** — [solare.cc](https://solare.cc/): signup says **“Free servers, no card required”**
  (one account per IP and browser). Free Dawn plan includes KVM VPS with root access, but specs
  are shown only in the dashboard after signup. A VPS shares the node public address and only
  dashboard-assigned ports are reachable (ports change after a dashboard restart); TOS says free
  services are never lifetime and can be reduced/suspended/deleted for inactivity, capacity,
  maintenance or abuse, and asks you to keep daily backups. AUP bans mining, attacks, spam, open
  proxies and VPN exit points for others; private personal VPN suitability and raw panel/Local
  Node ports are unconfirmed. Check assigned specs/ports after signup; not live-tested.
- **CreateOS Deploy free tier** — [createos.sh/app](https://createos.sh/app): official docs/LLM
  index say the self-serve platform has a free tier with no card required; pricing lists Free $0
  with 500 initial credits, unlimited projects/deploy projects, CPU up to 1 core, RAM up to 2 GB,
  5 domains and 1 environment replica, deployment from GitHub repository, Docker image, upload or
  templates, and a default `myproject.createos.nodeops.network` subdomain. Always-on behavior,
  persistent volumes, raw TCP ports and exact credit expiry are not confirmed in public docs —
  verify before relying on it. The separate Free Sandbox (1 concurrent sandbox, no disks, HTTPS-only
  ingress, 2–1,440 min lifetime, auto-destroy) is **not** suitable as an always-on panel. Not
  live-tested.

## Free 24/7 option: Oracle Cloud Always Free

**Card verification is required at Oracle signup; use the no-card options above if you do not have
a card.**

[![Deploy to Oracle Cloud](https://oci-resourcemanager-plugin.plugins.oci.oraclecloud.com/latest/deploy-to-oracle-cloud.svg)](https://cloud.oracle.com/resourcemanager/stacks/create?zipUrl=https%3A%2F%2Fgithub.com%2Fterminal-rty%2Fterminal-panel%2Farchive%2Frefs%2Fheads%2Fmain.zip)

For a free VM that does not sleep, use the root Terraform stack with Oracle Cloud Resource Manager.
It creates one Always Free AMD Micro instance (1 GB RAM, Ubuntu 24.04, 50 GB boot volume, public
IPv4), the panel with Local Node Xray on TCP `24443`, host firewall rules, and Caddy with a direct-IP
Let's Encrypt certificate for HTTPS.

1. Sign in to Oracle Cloud (Always Free; card verification is required at signup) and open the
   deploy button in your tenancy **home region**.
2. Keep the auto-filled `tenancy_ocid`, `compartment_ocid` and `region`. Optional: paste an SSH
   public key and restrict `ssh_allowed_cidr` to your own IP. Click through and **Apply** the stack.
3. Wait 3–5 minutes, then open the `panel_url` output (`https://PUBLIC_IP/login.html`) and create
   the owner account immediately. Wait for **Local Node** and **AUTO**, then copy the default VLESS
   link or QR code from **Users**.

Oracle Always Free is free only in the tenancy home region and capacity can temporarily be
unavailable. Oracle may reclaim Always Free instances that stay idle for 7 days (95th-percentile
CPU and network below 20%), and free-tier terms can change. The Oracle stack is validated locally
with `terraform validate` and Caddy config validation, but a live Oracle deployment and Let's
Encrypt IP certificate issuance were not tested here. It downloads `install.sh` from `main`, where the installer is now live
(PR #10). Full limitations and the Persian walkthrough are in
[Hosting compatibility](docs/HOSTING.md) and [docs/CLOUD-HOSTING.fa.md](docs/CLOUD-HOSTING.fa.md).

## Features

- Mobile-first design: green/black dark theme, green/white light theme and system default.
- Persian RTL and English LTR with local fonts (Vazirmatn, Space Grotesk, Space Mono).
- Secure first-run setup with a one-time code and an owner-chosen password; optional one-click open
  setup for fresh cloud deployments. No default admin account.
- Server registry with SSH connection tests, AUTO Xray setup and PRO VLESS + REALITY inbounds.
- Built-in local Xray node on the panel host (VPS installer/trials, Oracle Cloud stack, Railway one-click template, Selfhost.dev or Docker) without SSH/systemd.
- VPN users with volume, expiry, subscription links and QR codes; limits enforced on the Xray core.
- Activity log with pagination, category filter and date range.
- Backup management: create consistent SQLite backups, validate integrity, documented local restore.
- Server secrets and Xray configs encrypted at rest with AES-256-GCM.

## Run

```
cd panel
npm ci
node server.js
```

Open `http://127.0.0.1:4100/login.html`, read the setup code in the start logs and create the owner account.

With Docker:

```
docker compose up -d --build
docker compose logs -f terminal-panel
```

Data (database, master key, backups) lives in `/data`. Mount a persistent volume at `/data`.

## Test

```
cd panel && npm test
```

Browser tests skip automatically when Playwright Chromium is not installed.

## Docs

- [Installation](docs/INSTALLATION.md) · [Docker](docs/DOCKER.md) · [CI](docs/CI.md) · [Configuration](docs/CONFIGURATION.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Backup](docs/BACKUP.md) · [Restore](docs/RESTORE.md) · [Recovery](docs/RECOVERY.md) · [Upgrade](docs/UPGRADE.md) · [Rollback](docs/ROLLBACK.md)
- [Hosting compatibility](docs/HOSTING.md) · [Cloud hosting (Persian)](docs/CLOUD-HOSTING.fa.md) · [UI redesign and bug-fix prompt](docs/UI-REDESIGN-PROMPT.md) · [Versioning](docs/VERSIONING.md) · [Acceptance matrix](docs/ACCEPTANCE-MATRIX.md) · [Panel details](panel/README.md)

## Version

TERMINAL Panel version: `0.1.0` (`VERSION`, `panel/package.json`). Free VPS Hunter in the workspace
root is a separate product with its own version (`1.4.0`). For a VPS, use the `install.sh` command
above; local Node/Docker methods, the Oracle Cloud stack, the Railway one-click cloud path,
Selfhost.dev, and the no-card Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare
and CreateOS options are alternatives.

## Limits

- The VPS `install.sh` script (now with `--setup-mode token|open`, default `token`) is checked
  locally with test roots and syntax/argument tests; a live run on a real VPS and its Docker path
  are not yet verified here (`scripts/test-install.sh`).
- The local Xray node and full one-click Railway template flow are verified live on Railway; remote
  VPS Xray install/apply over SSH is tested with a local simulator, not on a real VPS.
- The Oracle Cloud Always Free stack (`*.tf` + `cloud-init.yaml`) is checked locally (`terraform
  validate`, Caddy config validation, YAML/script parsing), but it was not deployed to a live Oracle
  account; Let's Encrypt direct-IP certificate issuance and renewal, and the real systemd/Caddy
  services on an OCI instance, are not live-verified.
- Docker build and compose startup are verified in GitHub Actions CI and a Railway deployment; Docker
  is not installed in the authoring sandbox.
- Render, Lucity and Fly.io are documented but were not tested live.
- All no-card providers (Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST,
  Solare and CreateOS) were reviewed from official docs/terms only; no account, payment or live
  deployment was created for them, and none is live-verified with this panel. Selfhost.dev's
  single-container GitHub deploy has no persistent `/data` volume and loses data on
  recreate/redeploy; KmerHosting Free has no extra raw TCP port and its dashboard-only path is
  unverified; Vertex Nodes is IPv6-only unless you pay for IPv4 with BOLTs; MS HOST Free
  volume/raw-TCP availability and Solare/CreateOS specs, persistence, expiry and port details are
  unconfirmed from public docs.
- The web UI does not restore backups. Use `panel/scripts/restore.mjs` with the panel stopped.
- VPS Hunter is a separate product and is not part of this panel release.

## License

Project code is licensed under the MIT License; see `LICENSE`. Local fonts are under SIL OFL 1.1 and keep their own terms; see `panel/public/fonts/README.md`.
