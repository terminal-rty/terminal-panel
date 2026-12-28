# Configuration

All environment variables are optional for local runs. Never commit real values.

`install.sh` writes a root-only file at `/etc/terminal-panel/terminal-panel.env` (mode 600) with a
generated 32-byte base64 `TERMINAL_MASTER_KEY`, `NODE_ENV=production`,
`TERMINAL_SETUP_MODE=token` (or `open` when `--setup-mode open` is passed),
`TERMINAL_LOCAL_XRAY=1`, `TERMINAL_LOCAL_XRAY_AUTO=1`, the panel and Xray ports, and the public
host/port for links. The panel serves over HTTP on `TERMINAL_HOST`; use `TERMINAL_PUBLIC_URL` (set
via `--public-url`) plus a reverse proxy for HTTPS and secure cookies.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | empty | `production` sets production behavior. |
| `PORT` / `TERMINAL_PORT` | `4100` | HTTP port. Hosts often set `PORT`. |
| `TERMINAL_HOST` | `127.0.0.1` | Listen address. The container sets `0.0.0.0`. |
| `TERMINAL_DATA_DIR` | `panel/data` (`/data` in Docker) | Database and master key directory. |
| `TERMINAL_DB_PATH` | `<dataDir>/terminal.db` | Explicit SQLite path. |
| `TERMINAL_BACKUP_DIR` | `<dataDir>/backups` | Backup folder. |
| `TERMINAL_MASTER_KEY` | generated file | Base64 of 32 bytes. Separate from backups. |
| `TERMINAL_SETUP_TOKEN` | random, printed once | One-time first-run setup code. |
| `TERMINAL_SETUP_MODE` | `token` | `token` requires the setup code; `open` lets the first visitor create the owner on a fresh deployment and signs them in. Open setup closes permanently once an owner exists. Use `open` only for fresh one-click cloud deploys and create the owner immediately. |
| `TERMINAL_PUBLIC_URL` | request host | Base URL for subscription links. |
| `TERMINAL_SECURE_COOKIES` | `1` for HTTPS URL | Force secure session cookies (`1`/`0`). |
| `TERMINAL_SESSION_TTL_MS` | `43200000` (12 h) | Session lifetime. |
| `TERMINAL_SSH_ALLOWED_HOSTS` | empty | Comma-separated hosts allowed to use private addresses. |
| `TERMINAL_SSH_CONNECT_TIMEOUT_MS` | `8000` | SSH connect timeout. |
| `TERMINAL_SSH_COMMAND_TIMEOUT_MS` | `10000` | SSH command timeout. |
| `TERMINAL_SSH_MAX_OUTPUT_BYTES` | `65536` | Maximum command output. |
| `TERMINAL_XRAY_INSTALL_TIMEOUT_MS` | `180000` | Xray install/apply timeout. |
| `TERMINAL_LOCAL_XRAY` | `0` (false) | Enable the "this host (local)" Xray node without SSH/systemd. |
| `TERMINAL_LOCAL_XRAY_DIR` | `<dataDir>/xray` | Local Xray binary, configs, PID and log files (`/data/xray` in Docker). |
| `TERMINAL_LOCAL_XRAY_BIN` | `<localXrayDir>/bin/xray` | Local Xray binary path. |
| `TERMINAL_LOCAL_XRAY_PORT` | `443` (single-port: public port + 1) | Default inbound port for local AUTO setup; loopback-only in single-port mode and must differ from the public port. |
| `TERMINAL_LOCAL_XRAY_AUTO` | `0` (false) | With `TERMINAL_LOCAL_XRAY=1`, create one `Local Node` server on startup and run AUTO setup while the local node has no inbound. |
| `TERMINAL_LOCAL_PUBLIC_HOST` | empty | Public hostname for the generated local node and links. Falls back to `RAILWAY_TCP_PROXY_DOMAIN`, then `SERVER_IP` (when not a wildcard address), then the public URL host in single-port mode. |
| `TERMINAL_LOCAL_PUBLIC_PORT` | empty (single-port: public port) | Public port for the generated local node and links. Falls back to `RAILWAY_TCP_PROXY_PORT`; in single-port mode all local links use the shared public port. |
| `TERMINAL_LOCAL_XRAY_MAX_RESTARTS` | `3` | Maximum backoff restarts for a crashing local Xray process. |
| `TERMINAL_LOCAL_XRAY_RESTART_DELAY_MS` | `1000` | Base restart delay (exponential backoff) for local Xray. |
| `TERMINAL_LOCAL_XRAY_START_CHECK_MS` | `150` | Wait after spawn before reporting the local process as running. |
| `TERMINAL_ENFORCE_INTERVAL_MS` | `60000` | Quota/expiry enforcement timer. `0` disables it. |
| `TERMINAL_SINGLE_PORT` | `0` (`index.js` sets `1`) | Serve the panel over HTTPS and route REALITY SNIs to local Xray on one public port. Local Xray listens on `127.0.0.1:<public port + 1>` (`20276` for `20275`). |
| `TERMINAL_TLS_DIR` | `<dataDir>/tls` | Folder for the self-signed panel certificate/key in single-port mode (generated once with mode 600 and reused). |
| `TERMINAL_TLS_CERT` / `TERMINAL_TLS_KEY` | empty | Optional custom panel certificate and key files; set both together to replace the self-signed pair. |
| `SERVER_IP` / `SERVER_PORT` | platform-provided | Pterodactyl/KataBump allocation values. In single-port mode `SERVER_PORT` is the public port fallback and a non-wildcard `SERVER_IP` is the public host fallback for local links. |
| `RAILWAY_PUBLIC_DOMAIN` | empty | Public URL detected automatically on Railway. |
| `RAILWAY_TCP_PROXY_DOMAIN` / `RAILWAY_TCP_PROXY_PORT` | injected by Railway | Public TCP Proxy endpoint read automatically for `TERMINAL_LOCAL_XRAY_AUTO=1`. |

## UI settings (stored in the browser, not in the server config)

- Theme: `localStorage["terminal.theme"]` = `dark` (default), `light`, `system`.
- Language: `localStorage["terminal.lang"]` = `fa` (default), `en`.
- Sidebar state: `localStorage["terminal.sidebar"]`.

No authentication secret is stored in `localStorage`. The session cookie is HttpOnly.

## Settings page behavior

Real settings only:

- Work mode AUTO / PRO is saved in the database.
- Language and theme apply immediately and persist in the browser.
- Username and password change need the current password.
- Version, storage diagnostics and backup status are read-only real data.
- Time zone and date display follow the device. There is no separate time-zone switch.

## Master key rules

- Keep the key outside the backup archive.
- If `TERMINAL_MASTER_KEY` is set, the data folder key file is not used.
- If the database exists and no key is found, the server refuses to start instead of
  creating a new key. Restore the original key first.
