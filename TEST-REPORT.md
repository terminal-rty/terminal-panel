# Test report

Environment: Node v24.22.1, Linux sandbox, 2026-12-24. Panel dependencies: `cd panel && npm ci --ignore-scripts`.
Chromium: Playwright Chromium 161 (headless shell) with local system libraries extracted to `/tmp/syslibs`
(`LD_LIBRARY_PATH`) and a local fontconfig in `/tmp/fonts.conf`. Docker: not available.

## VPS installer local checks (2026-12-25, T-041)

- `bash -n install.sh scripts/test-install.sh scripts/verify-standalone.sh scripts/build-source-archives.sh`
  and `git diff --check`: passed.
- `cd panel && npm test`: 53 tests, 51 passed, 2 skipped (Chromium absent locally), 0 failed.
- `bash scripts/build-source-archives.sh`: passed (`terminal-panel-source.zip` 114 files/688K
  including installer/test/docs; `vps-hunter-source.zip` 33 files/544K; manifests and secret scan
  clean).
- `bash scripts/verify-standalone.sh`: passed (archive install, 53 tests with 2 skips, installer
  test groups including fake Docker, isolated startup/setup/restart persistence).
- `TEST_NODE_BIN=/opt/node/bin/node bash scripts/test-install.sh`: passed. Covers invalid CLI
  arguments, isolated test-root systemd install (unit, mode 600 env, mode 700 data, 44-char/32-byte
  key, key absent from output), config preservation on re-run, ignored-option warning, reading an
  edited systemd `PORT` on re-run, mode-switch rejection, installed app `/login.html` 200 and
  `/api/setup/status` (`needsSetup:true`, `setupMode:token`, `setupRequiresCode:true`) with setup
  code in app logs, clean SIGTERM, Docker-mode flow with a fake Docker CLI (env, port/volume
  mappings, health check, container replacement, config preservation, mode mismatch), and source
  archive extraction with custom ports and unrelated files excluded.
- Full test-root systemd install from the live GitHub `main` archive with actual Node.js v22.13.1
  download/SHA-256 verification and `npm ci --omit=dev --ignore-scripts`: passed (exit 0, Node
  v22.13.1, `ssh2` present, master key absent from stdout/stderr). Auto public-host detection in a
  test root passed (value not recorded).
- Not verified: real systemd service startup on a VPS, real Docker-mode install (`docker` absent;
  fake CLI only), new CI installer steps (workflow not pushed/run), raw GitHub installer URL
  (requires merge to `main`). No application source or database schema changed.

## GitHub Actions CI (2026-12-25)

- PR #1: https://github.com/terminal-rty/terminal-panel/pull/1 (branch `feature/phase4-completion`,
  tip `4dddedf`).
- Run `51759877196` (`TERMINAL panel CI`, event `pull_request`): **success**.
  - Job `Test and build check`: success.
  - Job `Docker build, startup, health and persistence check`: success (build, non-root uid, compose
    start, `/login.html` 200, isolated setup, restart, `needsSetup:false`, `/data` mode 700,
    `terminal.db` and `master.key` present, `down -v`).
- Private backup: `PUSH=1 bash scripts/sync-private-backup.sh` pushed `b410952` (141 source-only files)
  to `terminal-rty/terminal-workspace-backup`; the workflow file was added as `78b4611`.
- Note: the push token has no `workflow` scope and cannot create pull requests; the workflow file and
  PR #1 were created with the connected GitHub app.

## Final readiness pass (2026-12-24, local commits `59d8445`, `579ebf4`, `488a7af`)

| Check | Result |
| --- | --- |
| `bash scripts/build-source-archives.sh` | `terminal-panel-source.zip` 101 files (621K), `vps-hunter-source.zip` 32 files (540K); `unzip -t` OK; every file verified against `MANIFEST.sha256`; required files present; forbidden files/secret scan clean. |
| `bash scripts/verify-standalone.sh` | PASSED. Extracted panel archive to a temp folder, `npm ci` from lockfile (10 packages), syntax checks, `npm test`: **51 tests, 51 passed, 0 failed, 0 skipped** (incl. Chromium UI 14/14 and responsive at 320-1920px), isolated startup on port 4199, `/login.html`, logo, font, CSS and JS served 200, first-run setup HTTP 201, SIGTERM exit 0, data dir mode 700, `master.key` mode 600, owner persisted after restart (`needsSetup:false`). |
| `node scripts/test-sites-worker.mjs` | ALL PASSED. |
| Version consistency check | CONSISTENT: root package/lock `1.4.0`; `VERSION`, panel package/lock `0.1.0`. |
| `node --check app.js scripts/test-terminal-ui.cjs` and panel files | passed. |
| Static Docker/CI review | `docker` command unavailable. Dockerfile COPY sources exist and match the archive layout; workflow YAML reviewed statically (no YAML parser in sandbox); **Docker build and GitHub Actions were UNVERIFIED in this local pass** (verified later by CI run `51759877196`, see above). |

Not run in this pass: Docker build/compose, GitHub Actions, live cloud hosting, real VPS, VPS Hunter browser UI (unchanged since 12/12 pass in commit `214b297`), live Tavily search.

## TERMINAL Panel — `cd panel && npm test`

- Tests: 51 total, **51 passed, 0 failed, 0 skipped**.
- Browser suites ran for real:
  - `ui.test.js` — 14/14 subtests pass. Includes login, setup, dashboard, navigation, mobile drawer,
    language switching (English pages including Logs and Settings have no Persian text), themes,
    users, forms, error/retry, accessibility, **Logs pagination/filters/empty filter state/reset**,
    and **backup list/validate/create + About real fields**.
  - `responsive.test.js` — pass at 320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1920 px, fa/en, dark/light.
- New `persistence-upgrade.test.js` — 3/3 pass:
  - Persistent storage across restart with the file master key (setup, server, backup, login, validate).
  - Rollback flow: restore pre-upgrade backup with recovery copy; post-backup data removed.
  - Hosting detection: `PORT`, `RAILWAY_PUBLIC_DOMAIN`, `RENDER_EXTERNAL_URL`, `TERMINAL_SECURE_COOKIES`.
- Passing backend suites: first-run setup, login/session/logout, rate limits, audit pagination/filters,
  backup API guards, storage diagnostics, missing master key, backup create/validate/restore,
  SSH policy with the local simulator, AUTO/PRO Xray flows with the fake Xray host,
  VPN users/quota/expiry/subscriptions.

## VPS Hunter — browser UI (`scripts/test-terminal-ui.cjs`) with real Chromium

- 12/12 checks pass: initial starter count, small result set and dedupe, independent detail expand/collapse,
  filter does not change total, English LTR counters, zero results, 55 providers + pagination,
  error keeps previous results, cancel, 15s timeout fallback, Persian RTL + mobile no overflow + no runtime errors,
  Telegram gate focus/inert/focus restore.
- Mocked search API only (route interception); live Tavily and provider offers were not tested.

## VPS Hunter — `node scripts/test-sites-worker.mjs`

- ALL PASSED (Worker search, cache, rate limit, fallback, bad key, header handling).

## Syntax checks

- `node --check app.js` and `node --check scripts/test-terminal-ui.cjs`: passed.
- `node --check` passed on changed panel files (`server.js`, `lib/*.js`, `public/*.js`, `scripts/restore.mjs`).
- `bash -n scripts/sync-private-backup.sh`: passed; dry run staged 135 source files and passed the secret scan.

## Not run / unverified

- Real Docker image build (`docker build -t terminal-panel .`), container run and compose health check (Docker not installed).
- GitHub Actions workflow (no push).
- Real VPS Xray install/apply (T-021, no VPS).
- Live provider hosting compatibility in `docs/HOSTING.md` (DOCUMENTED, not VERIFIED on a live provider).
- Private backup repository update (connected GitHub tool cannot upload large/binary files; see `.project/KNOWN-ISSUES.md`).
- VPS Hunter live Tavily search and provider offer verification.

## Earlier baseline (2026-12-21, VPS Hunter)

- `scripts/test-terminal-providers.cjs` passed in the earlier environment (mocked Tavily results).
