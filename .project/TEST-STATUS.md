# TEST-STATUS (2026-12-25, CI green on GitHub; local pass from 2026-12-24 below)

Environment: Node v24.22.1, Linux sandbox. Panel dependencies installed from lockfile. Chromium:
Playwright Chromium 161 headless shell with local libraries in `/tmp/syslibs` (`LD_LIBRARY_PATH`)
and `/tmp/fonts.conf` (not part of the repo). Docker: **not available**.

## 2026-12-25 — GitHub Actions (official CI)

| Check | Result |
| --- | --- |
| `TERMINAL panel CI` run `51759877196` on PR #1 (`feature/phase4-completion`) | **SUCCESS**: job `Test and build check` success; job `Docker build, startup, health and persistence check` success |
| Private backup sync (`PUSH=1 bash scripts/sync-private-backup.sh`) | Pushed `b410952` (141 files) + workflow file `78b4611` to `terminal-workspace-backup` |

## Commands run in the 2026-12-24 local pass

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

- Docker build and compose are verified on GitHub-hosted CI only, not in the local sandbox (no Docker).
- First CI run on GitHub: green (2026-12-25); docs-only pushes re-run the workflow.
- Real VPS Xray install/apply and SSH (T-021).
- Live provider hosting (Railway/Render/Lucity); only env detection unit-tested.
- Private backup archives (`.zip` files) are not uploaded to the backup repo; source files are.
- VPS Hunter live Tavily search and provider offers; `sites-dist/` not rebuilt after gate fix.

## How to reproduce browser tests without system packages

```
cd panel && npx playwright install chromium
LD_LIBRARY_PATH=/path/to/syslibs FONTCONFIG_FILE=/path/to/fonts.conf npm test
```
On a normal desktop or in GitHub Actions (`npx playwright install --with-deps chromium`) no workaround is needed.
