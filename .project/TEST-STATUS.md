# TEST-STATUS (2026-12-24, release candidate)

Environment: Node v24.22.1, Linux sandbox. Panel dependencies installed with `npm ci --ignore-scripts`.
Chromium: Playwright Chromium 161 headless shell, run with `LD_LIBRARY_PATH=/tmp/syslibs...` and
`FONTCONFIG_FILE=/tmp/fonts.conf` (system libs/fonts extracted locally; not part of the repo).
Docker: not available.

## Commands run and results

| Command | Result |
| --- | --- |
| `cd panel && npm test` (full suite, with Chromium) | 51 tests: 51 passed, 0 failed, 0 skipped |
| `panel/test/ui.test.js` | 14/14 subtests passed |
| `panel/test/responsive.test.js` | passed (320-1920px, fa/en, dark/light) |
| `panel/test/persistence-upgrade.test.js` | 3/3 passed (restart persistence, rollback + recovery copy, hosting env detection) |
| `panel/test/audit-backup.test.js` | 2/2 passed |
| `node scripts/test-sites-worker.mjs` | ALL PASSED |
| `node scripts/test-terminal-ui.cjs` (real Chromium, mocked search API) | 12/12 checks passed |
| `node --check app.js scripts/test-terminal-ui.cjs` | passed |
| `node --check panel/server.js panel/lib/app.js panel/lib/audit.js panel/lib/backup.js panel/scripts/restore.mjs panel/public/panel.js panel/public/i18n.js` | passed |
| `bash -n scripts/sync-private-backup.sh` + dry run | passed; 135 files staged, secret scan passed |

No skipped tests in the final full run.

## Not run / unverified

- Real Docker build (`docker build -t terminal-panel .`), container start, compose health check.
- GitHub Actions workflow (no push).
- Real VPS Xray install/apply (T-021).
- Live provider hosting checks (`docs/HOSTING.md` statuses are DOCUMENTED/UNKNOWN, not VERIFIED).
- Private backup push (no GitHub credentials in shell; integration tool cannot upload large/binary files).
- VPS Hunter live Tavily search and live provider offers.

## How to reproduce the browser tests without system packages

```
cd panel && npx playwright install chromium
# On a minimal Linux sandbox without libglib/libnss/fonts, extract the needed packages locally
# (libs into a directory on LD_LIBRARY_PATH, a fontconfig pointing to a fonts directory):
LD_LIBRARY_PATH=/path/to/syslibs FONTCONFIG_FILE=/path/to/fonts.conf npm test
```

On a normal desktop or in the GitHub Actions workflow (`npx playwright install --with-deps chromium`),
the browser tests run without this workaround.
