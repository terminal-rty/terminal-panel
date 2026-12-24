# TEST-STATUS (2026-12-24, this environment)

Environment: Node v24.22.1, Linux sandbox. Panel dependencies installed with `npm ci --ignore-scripts`.
Docker: not available. Playwright Chromium: not installed (browser tests skip).

## Commands run and results

| Command | Result |
| --- | --- |
| `node --check` on `panel/lib/app.js`, `panel/lib/audit.js`, `panel/public/panel.js`, `panel/public/i18n.js`, `panel/scripts/restore.mjs` | passed |
| `cd panel && node --test test/audit-backup.test.js test/panel.test.js test/backup.test.js test/setup.test.js test/storage.test.js` | 15 passed, 0 failed, 0 skipped |
| `cd panel && npm test` (full suite) | 35 tests: 33 passed, 0 failed, 2 skipped |
| `node scripts/test-sites-worker.mjs` | ALL PASSED |

Skipped tests (NOT passed): `ui.test.js` and `responsive.test.js` — reason "Chromium unavailable: Playwright Chromium is not installed".

## Not run / unverified

- Real Docker build (`docker build -t terminal-panel .`) and compose health check.
- GitHub Actions workflow.
- Real VPS Xray install/apply (T-021).
- Browser tests for the new Logs filters/pager and Settings backup card/About fields.
- VPS Hunter browser tests (`scripts/test-terminal-ui.cjs`).
- Live provider hosting checks (docs/HOSTING.md statuses are DOCUMENTED/UNKNOWN, not VERIFIED).
