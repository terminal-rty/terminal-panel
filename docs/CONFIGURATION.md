# Configuration

All environment variables are optional for local runs. Never commit real values.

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
| `TERMINAL_PUBLIC_URL` | request host | Base URL for subscription links. |
| `TERMINAL_SECURE_COOKIES` | `1` for HTTPS URL | Force secure session cookies (`1`/`0`). |
| `TERMINAL_SESSION_TTL_MS` | `43200000` (12 h) | Session lifetime. |
| `TERMINAL_SSH_ALLOWED_HOSTS` | empty | Comma-separated hosts allowed to use private addresses. |
| `TERMINAL_SSH_CONNECT_TIMEOUT_MS` | `8000` | SSH connect timeout. |
| `TERMINAL_SSH_COMMAND_TIMEOUT_MS` | `10000` | SSH command timeout. |
| `TERMINAL_SSH_MAX_OUTPUT_BYTES` | `65536` | Maximum command output. |
| `TERMINAL_XRAY_INSTALL_TIMEOUT_MS` | `180000` | Xray install/apply timeout. |
| `TERMINAL_ENFORCE_INTERVAL_MS` | `60000` | Quota/expiry enforcement timer. `0` disables it. |
| `RAILWAY_PUBLIC_DOMAIN` | empty | Public URL detected automatically on Railway. |
| `RENDER_EXTERNAL_URL` | empty | Public URL detected automatically on Render. |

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
