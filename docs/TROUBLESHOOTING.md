# Troubleshooting

## The server will not start: "TERMINAL_MASTER_KEY is missing but an existing database was found"

The database needs its original key. Provide the same `TERMINAL_MASTER_KEY` value or restore
`<dataDir>/master.key` from your secure copy. Do not create a new key for an old database:
encrypted server credentials would become unreadable.

## First-run setup code is unknown

Look at the server start logs. The random code is printed there. If you set
`TERMINAL_SETUP_TOKEN`, use that value. The setup code only works until the first owner exists.

## Port already in use

Set `PORT` or `TERMINAL_PORT` to another port, or stop the process that uses 4100.

## Data disappears after redeploy

The database and the master key are in the data directory. On Docker/Railway/Render, mount a
persistent volume at `/data`. Without one, the data is lost on redeploy.

## Backups are missing after redeploy

Backups live in `<dataDir>/backups` (or `TERMINAL_BACKUP_DIR`). They must be on the same
persistent volume, or copied to separate storage.

## "Backup integrity check failed"

The backup file is unreadable or truncated. Do not restore it. Use another backup and check
disk space. The panel shows the real result from `PRAGMA integrity_check`.

## Restore fails with "Target database already exists"

Stop the panel and pass `--overwrite` to `panel/scripts/restore.mjs`. The current database is
copied to the recovery folder first.

## Login loop or expired session

Sessions expire after `TERMINAL_SESSION_TTL_MS` (default 12 hours). Sign in again. Behind an
HTTPS proxy, set `TERMINAL_PUBLIC_URL=https://...` or `TERMINAL_SECURE_COOKIES=1` so cookies
are marked Secure correctly.

## SSH test says the target is blocked

Private, loopback, link-local, CGNAT and metadata addresses are blocked by design.
Only add a trusted host to `TERMINAL_SSH_ALLOWED_HOSTS` when you really need it.

## UI tests skip

The Playwright browser is not installed. Run `cd panel && npx playwright install chromium`
(or `--with-deps chromium` on Linux) to run `ui.test.js` and `responsive.test.js`.

## Docker build unverified

Run `docker build -t terminal-panel .` and check the output. This environment had no Docker.

## VPS installer (`install.sh`)

- `--public-host` missing/auto-detection failed: re-run with `--public-host YOUR_SERVER_IP`.
- Panel URL does not open: check firewall/security group allows TCP `4100` (or your
  `--panel-port`), and check `systemctl status terminal-panel` or `docker ps` and the service logs.
- Login page loads but redirects loop behind HTTPS proxy: pass
  `--public-url https://panel.example.com` on install (or set `TERMINAL_PUBLIC_URL` in
  `/etc/terminal-panel/terminal-panel.env` and restart/re-run).
- First-run setup code: `journalctl -u terminal-panel -n 100 --no-pager` in systemd mode (or
  `journalctl -u terminal-panel -f`) or `docker logs terminal-panel`. The code is printed only
  until the owner account exists.
- Local Node not online yet: wait for the Xray download in the background; check service logs for
  `local Xray` errors and make sure outbound HTTPS to GitHub releases works. Open the Xray TCP port
  (`24443` by default) in the firewall for clients.
- Health check failed after install: inspect the service logs (above), check port conflicts
  (`ss -ltnp | grep -E '4100|24443'`), and confirm `GET /login.html` returns 200 on
  `http://127.0.0.1:<panel-port>/login.html`.
- Existing installation refuses a different `--mode`: the installer does not convert systemd to
  Docker or vice versa. Back up data and remove `/etc/terminal-panel` before switching mode.
- Setup mode `open`: this is only for a fresh automated deployment and only works until the first
  owner exists. If the panel already has an owner it returns `409`; sign in normally or restore a
  backup. The default `token` mode and re-runs preserve the existing setup mode.

## Oracle Cloud Always Free stack

- **Stack Apply fails with no capacity for VM.Standard.E2.1.Micro**: AMD Micro is offered in one
  availability domain per home region and capacity varies. Wait and retry, or set
  `availability_domain` to the AD shown for Always Free Micro instances in the console. Make sure
  the stack is in the tenancy home region.
- **`panel_url` does not load HTTPS within a few minutes**: cloud-init continues after the compute
  instance exists. With SSH configured (`ssh ubuntu@PUBLIC_IP`), check
  `sudo tail -100 /var/log/terminal-panel-bootstrap.log`, `sudo journalctl -u caddy -n 80 --no-pager`
  and `sudo journalctl -u terminal-panel -n 80 --no-pager`. Confirm the security list allows inbound
  TCP 80/443/24443 and host iptables has ACCEPT rules. Direct-IP Let's Encrypt issuance uses Caddy's
  `shortlived` profile and needs public port 80/443 reachability.
- **Setup asks for no code**: the Oracle stack installs with `--setup-mode open` for a fresh one-click
  deployment. Create the owner immediately; after the first owner exists open setup is permanently
  disabled.
- **Public IP changed after stop/restart**: rerun the idempotent bootstrap with SSH:
  `sudo bash /usr/local/sbin/terminal-panel-bootstrap.sh`. It updates the stored IP in
  `/etc/terminal-panel/terminal-panel.env`, rewrites `/etc/caddy/Caddyfile` and gets a new
  certificate while keeping panel data.
- **Oracle reclaimed the instance for being idle**: Always Free instances can be reclaimed if the
  95th-percentile CPU and network utilization stay below 20% for 7 days. Redeploy the stack and
  restore from a backup; there is no supported way to fake load.
- **Script fails downloading `install.sh` (404)**: the Oracle bootstrap uses
  `https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh`. The installer is
  live on `main` (merged via PR #10); if this fails, check GitHub availability/network and that the
  stack zip is from `main`.
