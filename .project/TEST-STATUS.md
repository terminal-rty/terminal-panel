# TEST-STATUS (2026-12-24, final readiness pass)

Environment: Node v24.22.1, Linux sandbox. Panel dependencies installed from lockfile. Chromium:
Playwright Chromium 161 headless shell with local libraries in `/tmp/syslibs` (`LD_LIBRARY_PATH`)
and `/tmp/fonts.conf` (not part of the repo). Docker: **not available**.

## Commands run in this pass

| Command | Result |
| --- | --- |
| `bash scripts/build-source-archives.sh` | PASSED: panel zip 101 files (621K), vps zip 32 files (540K); `unzip -t` OK; `sha256sum -c MANIFEST.sha256` OK; required files present; forbidden/secret scan clean |
| `bash scripts/verify-standalone.sh` | PASSED: extracted archive to temp dir; `npm ci` 10 packages; 51 tests: **51 passed, 0 failed, 0 skipped**; static assets 200; setup HTTP 201; SIGTERM exit 0; data dir 700; master.key 600; owner persisted after restart |
| `node scripts/test-sites-worker.mjs` | ALL PASSED |
| Version consistency (`package.json`, `package-lock.json`, `VERSION`, `panel/package*.json`) | CONSISTENT: VPS Hunter 1.4.0; TERMINAL Panel 0.1.0 |
| `node --check app.js scripts/test-terminal-ui.cjs` | passed |
| Static Docker/CI review | Dockerfile COPY sources exist; `docker` unavailable; YAML parser unavailable in sandbox -> static review only; **UNVERIFIED** |

Inside the isolated package `npm test` included:
- `ui.test.js` 14/14 subtests passed with Chromium.
- `responsive.test.js` passed at 320-1920px, fa/en, dark/light.
- `persistence-upgrade.test.js` 3/3 (restart persistence, rollback/recovery copy, hosting env detection).
- `audit-backup.test.js` 2/2; all backend suites passed.

## Earlier verified results (code unchanged since)

- Commit `214b297`: panel 51/51; VPS Hunter browser UI `scripts/test-terminal-ui.cjs` 12/12 with
  mocked search API; Worker tests ALL PASSED; `bash scripts/sync-private-backup.sh` dry run staged
  135 files and passed the secret scan.

## Not run / unverified

- Docker build (`docker build -t terminal-panel .`), compose startup, health/restart/persistence job.
- GitHub Actions workflow (no push; `docs/CI.md` has owner steps).
- Real VPS Xray install/apply and SSH (T-021).
- Live provider hosting (Railway/Render/Lucity); only env detection unit-tested.
- Private backup repository upload/push (T-025); local archives exist but external copy not verified.
- VPS Hunter live Tavily search and provider offers; `sites-dist/` not rebuilt after gate fix.

## How to reproduce browser tests without system packages

```
cd panel && npx playwright install chromium
LD_LIBRARY_PATH=/path/to/syslibs FONTCONFIG_FILE=/path/to/fonts.conf npm test
```
On a normal desktop or in GitHub Actions (`npx playwright install --with-deps chromium`) no workaround is needed.
