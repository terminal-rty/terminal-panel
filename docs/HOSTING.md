# Hosting compatibility

Status values: VERIFIED (we ran it), DOCUMENTED (provider docs and our config agree,
not tested here), PARTIALLY_SUPPORTED, UNSUPPORTED, UNKNOWN.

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
live. Render, Lucity and Fly.io were not tested live. Pricing and limits change; check the
provider's current page before you decide.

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
| Oracle Cloud Always Free (root Terraform stack + Resource Manager) | Yes, VPS `install.sh --mode systemd` behind Caddy | Boot volume (50 GB default) with data in `/var/lib/terminal-panel` | IMPLEMENTED_UNVERIFIED (local `terraform validate`, Caddy validate, YAML/bash checks; no live Oracle deploy or IP-certificate test) | Always Free `VM.Standard.E2.1.Micro` in the tenancy home region, Ubuntu 24.04, public IPv4, security list + host iptables for 80/443/24443, Caddy Let's Encrypt direct-IP HTTPS (shortlived profile), `--setup-mode open`, Local Node on TCP 24443. Card verification required. See below. |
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
so the deploy button only works after the installer is merged to `main` (currently 404 there).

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
as provider-side and check current provider docs and pricing before relying on it.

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
