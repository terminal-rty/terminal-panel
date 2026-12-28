# TERMINAL Panel

Independent Node.js management panel. It does not modify or import the VPS Hunter site.

## Phase 2 (done): UI/UX and product polish

- Design system in `public/panel.css`: centralized tokens for colors, spacing, radius, typography, shadows, motion and breakpoints. Themes: dark (green/black), light (green/white) and system default; the choice is saved in `localStorage` and applied before first paint.
- Layout: sticky topbar, collapsible desktop sidebar (state saved), off-canvas mobile drawer under 1024px with focus trap and Escape handling, breadcrumbs, active page indicator, account menu and skip link.
- Dashboard uses only real API data: `/api/dashboard`, `/api/system`, `/api/storage`, `/api/meta`, `/api/users` and `/api/audit`. Missing data shows an explicit unavailable state; no fake usage, status or success values.
- `GET /api/meta` (login required) returns `version`, `backup` (`count`, `latest` file name/time/size from the backup folder) and `unsafeDefaultAdmin` (true only when the legacy admin/admin password still works). It is read-only.
- Inbound form shows a read-only `VLESS + REALITY` badge because the backend only creates VLESS REALITY inbounds.
- Forms: required markers, field labels, password visibility toggles, autocomplete attributes, `aria-invalid`, duplicate-submit guards and loading states. Destructive actions use an in-app confirm dialog instead of `window.confirm`.
- Notifications: toast region with success/error/warning/info styles, dismiss button and live-region roles. Lists and cards have skeleton loading, empty states and error states with retry.
- Localization: Persian (`fa`) and English (`en`) dictionaries in `public/i18n.js`; RTL/LTR layout and direction-aware values. English mode contains no Persian UI text (checked by tests).
- Fonts are self-hosted in `public/fonts/` (Vazirmatn, Space Grotesk, Space Mono — SIL OFL 1.1; see `public/fonts/README.md`). Google Fonts is no longer loaded and CSP uses `font-src 'self'`.
- Accessibility: labels, landmarks, dialog focus management, Escape handling, visible focus outlines, touch targets of at least 44px on coarse pointers, reduced-motion support and status text next to color dots.
- Mobile-first review covers 320, 360, 375, 390, 412, 430, 768, 1024, 1366 and 1920px. Tables become labeled cards on phones; dialogs adapt to small screens; safe-area insets are respected.
- Limits: logs show the latest 50 events (no pagination API yet); backup status is read-only (no backup/restore API); real-server actions are not covered by UI tests.

## Stage B (done): VPN users, volume, expiry and subscriptions

- New `vpn_users` table: several users can share one inbound. Each user has its own UUID, a stats email, optional volume limit (`quota_bytes`), used traffic (`used_bytes`), optional expiry (`expires_at`), enabled state, and a subscription token.
- Existing inbounds are backfilled once with a default user that keeps their current UUID. New AUTO and PRO inbounds create that default user automatically.
- Routes (all need login and the CSRF header):
  - `GET /api/users`: list users, optional `search`, `inboundId`, `serverId`.
  - `POST /api/users`: create a user. Body: `inboundId`, `name`, optional `quotaBytes`, optional `expiresAt`, optional `enabled`.
  - `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id`.
  - `POST /api/users/:id/reset-traffic`: clear used traffic, re-enable a quota-disabled user and reset the core counter.
- `GET /sub/:token`: public subscription endpoint. Returns base64 of the user link with `Subscription-Userinfo` headers. It returns 404 when the user is disabled, expired or over quota.
- Links and QR codes are generated from real inbound keys and the user UUID. `TERMINAL_PUBLIC_URL` sets the base URL of subscription links; otherwise the request host is used.
- Real enforcement on Xray:
  - Every apply writes only active users (enabled, not expired, under quota) into `settings.clients`. Disabled, expired and over-quota users are absent from the Xray config.
  - When a server has a user with a volume limit, the applied config adds `stats`, `policy.levels.0.statsUserUplink/Downlink`, an `api` service (`StatsService`), and a loopback API inbound on `127.0.0.1:10085`.
  - The enforcer runs every `TERMINAL_ENFORCE_INTERVAL_MS` (default 60 seconds). It polls `xray api statsquery -reset` through the fixed SSH script, stores real usage, disables expired/over-quota users, and pushes the new config to the server with the normal apply script.
  - At the apply moment, expiry and quota are checked again, so an expired or over-quota user is removed even before the next enforcer tick.
- Validation: user name, quota (positive bytes or empty), expiry date, enabled state, and state conflicts (`user_expired`, `user_quota_exhausted`). Audit covers create, update, delete, reset traffic and automatic disable with safe details only.
- Limits: not tested on a real Xray host. Tests use the local SSH simulator and fake Xray host only. Offline servers cannot be updated until the next successful apply. The API inbound uses local port `10085` on the server.

## Single-port Pterodactyl / KataBump mode

- Root `index.js` is the Pterodactyl/KataBump entrypoint (`node index.js`); `panel/server.js`
  remains the normal separate-port entrypoint for VPS/Docker/Railway/local use.
- Single-port mode (`TERMINAL_SINGLE_PORT=1`) serves the panel over HTTPS and routes REALITY
  ClientHello SNIs raw to local Xray inbounds bound to `127.0.0.1:<public port + 1>` (default
  `20276` for public port `20275`). All AUTO and PRO links use the shared public port.
- A self-signed P-256 panel certificate is generated once under `data/tls/` (mode 600, with SANs for
  localhost plus the detected public host/IP) unless `TERMINAL_TLS_CERT` and `TERMINAL_TLS_KEY` are
  provided together.
- `index.js` applies single-port defaults (`TERMINAL_SINGLE_PORT=1`, `TERMINAL_HOST=0.0.0.0`,
  `TERMINAL_SETUP_MODE=open`, `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`), defaults the
  port to `PORT`/`TERMINAL_PORT`/`SERVER_PORT`/`20275`, checks Node.js >= 22.13 and installs missing
  runtime dependencies in `panel/`.

## Stage 1 (done)

- Owner setup with a one-time setup code.
- Login with scrypt password hashing and HttpOnly session cookies.
- SQLite database with versioned migrations (`node:sqlite`, no runtime packages).
- Server registry. SSH passwords and private keys are encrypted with AES-256-GCM.
- Shared core for AUTO and PRO modes: one database, one mode setting, one `inbounds` table.
- Audit log for setup, login, logout, failed login, mode changes and server creation.
- Hardened HTTP layer: CSRF header check, login rate limit, strict security headers, no CORS.

## Stage 4 (done)

- Manual inbound management in PRO mode on the shared core and the shared `inbounds` table.
- Routes (all need login and the CSRF header):
  - `POST /api/inbounds`: create a manual VLESS + REALITY inbound. Body: `serverId`, `tag`, `port`, optional `sni` (default `www.microsoft.com`).
  - `PUT /api/inbounds/:id`: edit `tag`, `port`, `sni` or `enabled`. The client UUID, REALITY private key and short ID stay the same.
  - `DELETE /api/inbounds/:id`: delete a manual inbound.
  - `POST /api/servers/:id/apply`: build one config from all enabled inbounds of the server and apply it with the fixed Xray script.
- PRO routes return `409 pro_mode_required` when the panel is in AUTO mode. Switching mode keeps every row. AUTO and PRO rows live in the same table; nothing is duplicated or deleted.
- The AUTO inbound (`auto-vless-reality`) is locked in PRO mode (`409 inbound_auto_locked`). PRO inbounds can sit next to it. AUTO setup keeps enabled PRO inbounds in the applied config.
- Validation: tag format and reserved AUTO tag, port range, SNI domain format, unique tag and port per server, maximum 20 inbounds per server. Errors return safe codes (`inbound_tag_in_use`, `inbound_port_in_use`, `inbound_limit`, and more).
- The apply script accepts one or more ports, checks the config with `xray run -test`, writes `/usr/local/etc/xray/config.json` with mode `0600`, opens each port in `ufw` only when `ufw` is active, restarts `xray.service` and checks that it is active.
- Xray must already be installed (AUTO setup installs it). A missing binary returns `xray_not_installed`.
- Saved configs stay encrypted at rest. No API or audit log returns the private key or raw config. Audit logs cover create, update, delete, config apply and apply failure with safe details only.
- Tests: `test/pro.test.js` uses the local SSH simulator and fake Xray host only. No real VPS is contacted.

## Stage 4 limits

- Creating, editing or deleting an inbound saves the shared database. The change reaches the server only after `POST /api/servers/:id/apply` (button «اعمال روی سرور»).
- The config file is replaced as a whole on each apply. Inbounds are VLESS + REALITY only for now.
- A real VPS was not used in this stage. Install, apply and systemd/ufw behavior are tested with the local simulator and a fake Xray host.

## Stage 3 (done)

- One-click AUTO setup (`POST /api/servers/:id/auto-setup`) on a stored server:
  1. Check `root`, Linux and a supported CPU architecture.
  2. Install pinned Xray-core `v26.11.9` from the official GitHub release. The archive is checked against the official `.dgst` SHA-256 before use. An existing install of the same version is reused.
  3. Write one VLESS + REALITY inbound (UUID, X25519 keys and short ID are generated by the panel), test the config with `xray run -test`, write a systemd unit and start `xray.service`. If `ufw` is active, the inbound port is allowed. Other firewalls stay manual.
  4. Save the inbound in the shared `inbounds` table with `mode_origin = auto`. AUTO and PRO use the same table and the same core.
- Default port is `443`. Another port can be passed in the request body. Setting up the same server twice with AUTO is rejected; one AUTO inbound exists per server.
- The Xray config is encrypted at rest (AES-256-GCM) because it holds the REALITY private key. No API or audit log returns the private key or the raw config. The owner can read the share link from `GET /api/inbounds`.
- Only fixed commands are allowed over SSH: `uname -s`, `uname -m`, `id -u` and `bash -s`. The `bash -s` scripts are generated by the panel from validated values. No user input goes into a script.
- Remote failures return safe error codes (`xray_root_required`, `xray_unsupported_arch`, `xray_checksum_failed`, `xray_service_failed`, and more). Raw remote error text is never sent to clients or written to the audit log.

## Stage 3 limits

- Install and config scripts are tested with a fake Xray host inside the local SSH simulator. They were not run against a real VPS in this stage.
- AUTO creates one AUTO inbound per server. Manual inbound management is available in PRO mode (stage 4).
- Servers behind NAT or a cloud firewall may need the port opened in the provider panel too.

## Stage 2 (done)

- SSH layer with `ssh2` and a strict connection policy.
- Private, loopback, link-local, CGNAT and metadata addresses are blocked. Add a host to `TERMINAL_SSH_ALLOWED_HOSTS` only when you really need it. Hostnames are resolved first, so DNS cannot point to a private address.
- Host key trust on first use: the first key is saved per server after login succeeds. A changed key stops the connection and no command runs.
- Connection test (`POST /api/servers/:id/test`): connect, authenticate with the stored password or private key, then run one fixed read-only command (`uname -s`).
- Timeouts for connect and command, and a maximum command output size.
- Command guard: shell metacharacters are rejected and only allowlisted commands can run. No API runs arbitrary commands.
- Server status (`pending`, `online`, `offline`, `auth_failed`) and safe error codes are stored. Audit log records test success, failures, blocked targets and trusted host keys. No secret is logged or returned.

## Stage 2 limits

- The panel still does not install Xray or change any server configuration.
- A real server is contacted only when you click the connection test for a server you added.
- Tests use a local simulator built on the `ssh2` server class. They never contact a real VPS.

## Stage 1 limits

- Xray installation and inbound management come in later stages.
- SSH credentials are stored encrypted in the local SQLite file. For production, use a strong key and a separate database backup plan.

## Run

```bash
cd panel
node server.js
```

Open http://127.0.0.1:4100/login.html. On first run the server prints a setup code. Use it to create the owner account (choose your own username and password). Set `TERMINAL_SETUP_TOKEN` to use a fixed one-time code instead.

All environment variables are optional. If `TERMINAL_MASTER_KEY` is empty, the server creates a random 32-byte key in `data/master.key` on first start and reuses it. If `TERMINAL_SETUP_TOKEN` is empty, a random one-time setup code is printed in the logs on first start. Set `TERMINAL_SETUP_TOKEN` to use a fixed code instead. Never commit the key or the `data/` folder.

SSH settings (all optional):

- `TERMINAL_SSH_ALLOWED_HOSTS`: comma-separated hosts that may use private or local addresses. Empty by default. Use it only for a trusted host, for example a local test simulator at `127.0.0.1`.
- `TERMINAL_SSH_CONNECT_TIMEOUT_MS`: connect timeout, default `8000`.
- `TERMINAL_SSH_COMMAND_TIMEOUT_MS`: command timeout, default `10000`.
- `TERMINAL_SSH_MAX_OUTPUT_BYTES`: maximum command output, default `65536`.
- `TERMINAL_XRAY_INSTALL_TIMEOUT_MS`: timeout for the Xray install and apply scripts, default `180000`.
- `TERMINAL_PUBLIC_URL`: public base URL for subscription links, for example `https://panel.example.com`. Empty means use the request host.
- `TERMINAL_ENFORCE_INTERVAL_MS`: volume and expiry enforcement timer in milliseconds, default `60000`. Set `0` to disable the timer.

Run `npm install` in `panel/` once before the first start. `ssh2` is the only runtime dependency.

## Deploy on a VPS, Railway or Docker

- **Linux VPS (one command):** run the root installer on an Ubuntu/Debian-like VPS with systemd or
  Docker: `curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh && less install.sh && sudo bash install.sh --public-host YOUR_SERVER_IP`.
  It installs a pinned Node.js runtime or builds the Docker image, writes a root-only env file at
  `/etc/terminal-panel/terminal-panel.env` with a generated master key and `TERMINAL_SETUP_MODE=token`,
  enables the local Xray node (`TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`), opens no
  firewall ports, prints the setup-code log command and preserves config/data on re-run. Full
  options and security notes: `docs/INSTALLATION.md`.

The repository has a root `Dockerfile` that runs the panel with Node 22 and stores data in `/data`.

- **Railway one-click template:** [Deploy on Railway](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic) (`terminal-panel`). It creates the `/data` volume, HTTPS domain on port `8080`, TCP Proxy on port `24443`, `TERMINAL_SETUP_MODE=open`, `TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_PORT=24443`, `TERMINAL_LOCAL_XRAY_AUTO=1` and an auto-generated `TERMINAL_MASTER_KEY`. Open the domain, create the admin account (no setup code), wait for the first dashboard load while the panel installs Xray and creates `Local Node`, then copy the default user's VLESS link from **Users**. Open setup closes permanently after the first owner exists, so create the account immediately. See `docs/HOSTING.md`.
- **Railway manual:** fork the repository, create a service from it, generate a domain, and let the host use the root `Dockerfile`. No environment variables are required.
  - The master key is created automatically in `/data/master.key` on first start.
  - The public URL is taken from `RAILWAY_PUBLIC_DOMAIN` automatically, and secure cookies turn on for HTTPS.
  - On first start a one-time setup code is printed in the deploy logs. Open /login.html and use it to create the owner account with your own username and password. Set `TERMINAL_SETUP_TOKEN` to use a fixed code instead.
  - Optional: `TERMINAL_MASTER_KEY`, `TERMINAL_SETUP_TOKEN`, `TERMINAL_PUBLIC_URL`, `TERMINAL_SECURE_COOKIES=1` override the automatic values.
  - Do not set `PORT` or `TERMINAL_HOST`; the host sets `PORT` and the image already listens on `0.0.0.0`.
- **Persistent data:** attach a volume mounted at `/data`. Without a volume, the SQLite database, the master key, the owner account and saved servers are lost on every redeploy.
- **Local Docker:** `docker build -t terminal-panel .` then `docker run -p 4100:4100 -v terminal-data:/data terminal-panel`. All environment variables are optional.
- The panel in the container can reach a public VPS over SSH. Private addresses stay blocked unless listed in `TERMINAL_SSH_ALLOWED_HOSTS`.
- Health check: `GET /login.html` returns 200 when the panel is up.

## Test

```bash
cd panel
npm test
```

Tests use a temporary database, a fake key, a local SSH simulator and local Playwright fixtures only. They do not read `.env` or contact any VPS or external server.

- Backend tests: `panel.test.js`, `setup.test.js`, `storage.test.js`, `backup.test.js`, `ssh.test.js`, `xray.test.js`, `pro.test.js`, `users.test.js`, `single-port.test.js`.
- UI tests: `test/ui.test.js` (login, first-run setup, dashboard, navigation, mobile drawer, themes, languages, RTL/LTR, validation, modals, error states, accessibility basics).
- Responsive tests: `test/responsive.test.js` (all target widths, fa/en, dark/light; slow, 2-3 minutes).
- UI tests skip automatically when Playwright Chromium is not installed or cannot start.
- Screenshots: `node scripts/screenshots.mjs` writes real screenshots with fictional fixture data to `preview/phase2/`.

## Layout

```
panel/
├── server.js              HTTP entry point (separate-port mode)
├── lib/
│   ├── config.js          settings, master key loading
│   ├── crypto.js          scrypt, AES-256-GCM, tokens
│   ├── db.js              SQLite connection and migrations
│   ├── audit.js           append-only operation log
│   ├── auth.js            setup, login, sessions, rate limit
│   ├── servers.js         server registry, encrypted credentials, host keys
│   ├── ssh.js             SSH layer: target policy, host key trust, probe
│   ├── keys.js            X25519 REALITY keys and VLESS link builder
│   ├── xray.js            Xray install, AUTO setup and PRO config apply
│   ├── scripts/           install/apply bash templates (fixed, validated values)
│   ├── core.js            shared AUTO/PRO core (mode, stats, inbounds, PRO CRUD)
│   ├── users.js           VPN users, links, subscriptions and client sync
│   ├── enforcer.js        volume and expiry enforcement on the Xray core
│   └── app.js             routes, static files, security headers
├── public/                TERMINAL panel UI (qr.js is the local QR encoder; fonts/ holds local WOFF2 files)
├── preview/phase2/        real UI screenshots generated by scripts/screenshots.mjs (fictional data)
├── scripts/ssh-sim.js     manual local simulator (demo only)
├── test/panel.test.js     stage 1 tests
├── test/ssh.test.js       stage 2 SSH tests (local simulator)
├── test/xray.test.js      stage 3 Xray and AUTO tests (fake Xray host)
├── test/pro.test.js       stage 4 PRO inbound management tests (fake Xray host)
├── test/users.test.js     stage B user, quota, expiry and subscription tests (fake Xray host)
├── test/ui.test.js        phase 2 Playwright UI tests (isolated local fixture)
├── test/responsive.test.js  responsive overflow tests at 320-1920px (both themes and languages)
├── test/helpers/ssh-sim.js  local SSH simulator for tests
├── test/helpers/xray-fake.js  fake Xray host for the simulator
├── test/helpers/ui-fixture.js  in-memory panel fixture for browser tests and screenshots
├── scripts/screenshots.mjs  local screenshot generator (fictional data)
├── .env.example           empty variable names for local use
└── data/                  local database and dev key (not committed)
```
