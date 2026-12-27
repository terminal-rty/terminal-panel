# RELEASE-CHECKLIST

Use this before any release of TERMINAL Panel. Do not check an item unless it actually ran.
Last verified: 2026-12-25, PR #8 merged into `main` (`bb89287`), CI run `51819398534` green on `main`,
private backup at `78b4611`, LICENSE MIT added, one-click Railway template `terminal-panel` full
runtime flow verified live on a fresh temporary project (deleted afterward).

## Code and data

- [x] Standalone package verified from `exports/terminal-panel-source.zip` in a temp folder:
      `npm ci`, 51 tests passed, 0 failed, 0 skipped; startup, assets, setup, SIGTERM exit 0,
      data dir 700, master.key 600, restart persistence (`scripts/verify-standalone.sh`).
- [x] `node scripts/test-sites-worker.mjs` passes: ALL PASSED. VPS Hunter UI test: 12/12 checks pass
      (earlier pass on unchanged code, commit `214b297`).
- [x] `node --check` on changed server and public scripts.
- [x] No secrets, `.env`, `data/`, `*.db`, keys, logs or archives in the release tree or source archives
      (archive script refuses sensitive files and scans secrets; scan clean).
- [x] Database migrations reviewed; schema unchanged (versions 1-3, noted in `CHANGELOG.md`).
- [x] Backup validated before upgrade and restore/rollback tested (`backup.test.js`,
      `persistence-upgrade.test.js`, standalone verification).
- [x] Versions consistent: `VERSION` = `panel/package.json` = `panel/package-lock.json` = `0.1.0`;
      Free VPS Hunter root package/lock = `1.4.0` (`docs/VERSIONING.md`).
- [x] Source-only archives built and integrity-verified locally (`exports/`, not committed):
      panel 101 files, VPS Hunter 32 files, per-file SHA-256 manifests, `SHA256SUMS.txt`.

## Packaging

- [x] `docker build -t terminal-panel .` succeeds (CI run `51759877196`, job `docker`).
- [x] Container starts, runs as non-root and `GET /login.html` returns 200 (CI run `51759877196`).
- [x] `compose.yaml` starts in CI with test-only data; setup, restart and persistence pass (data dir 700,
      `terminal.db` and `master.key` present, `needsSetup:false`).
- [x] Static review: Dockerfile COPY sources exist; non-root `USER node`; compose volume `/data`,
      port 4100 and Node `fetch` health check match the app; `.dockerignore` protects secrets.
- [x] GitHub Actions workflow run is green: run `51759877196`, both jobs success.

## UI

- [x] UI tests pass with Chromium: `ui.test.js` 14/14.
- [x] Responsive check at 320-1920px; Persian and English; dark and light theme.
- [x] No fake statistics or fake success messages (About shows real device time zone and Intl sample).

## Installation and hosting

- `docs/INSTALLATION.md` covers environments, prerequisites, config, first-run, storage,
      permissions, restart, backup, update, recovery, troubleshooting.
- [x] VPS installer implemented (`install.sh`: systemd or Docker, pinned Node runtime, root-only
      env/master key, token setup, local Xray auto-setup, no firewall changes); local test-root,
      CLI validation, config preservation, installed-app smoke, full systemd test-root download/
      runtime install and fake-Docker tests pass (`scripts/test-install.sh`). Real VPS systemd run
      and real Docker-mode/CI installer step are not yet verified.
- [x] Hosting docs now cover Railway as the only third-party cloud host (plus self-hosted VPS/Docker);
      Railway panel + local Xray node live-verified 2026-12-25; Railway one-click template `terminal-panel`
      published and full one-click runtime verified live on a fresh temporary project (open setup, auto
      Local Node/AUTO setup, real VLESS + REALITY HTTP 204 via TCP Proxy; project deleted). Other added
      providers and the Oracle stack were removed on 2026-12-27.
- [x] Acceptance matrix lists every requirement with honest statuses (`docs/ACCEPTANCE-MATRIX.md`).

## Release

- [x] `CHANGELOG.md` has a 0.1.0 release-candidate entry with schema compatibility note and this pass.
- [x] LICENSE selected by the owner: MIT (`LICENSE`, 2026-12-25).
- [x] External private backup pushed (`terminal-workspace-backup` `main` at `78b4611`, 141 source files
      + workflow file); local archives in `exports/` (not uploaded).
- [x] Public repo branch pushed and PR #1 opened with owner approval; merged into `main` on 2026-12-25
      (merge commit `2ddd96e`).
- [x] Release notes include changes, database compatibility and backup reminder (CHANGELOG, docs/RELEASE.md, docs/UPGRADE.md).
- [x] Android owner guide available (`docs/ANDROID-OWNER-GUIDE.fa.md`).
