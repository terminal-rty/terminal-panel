# RELEASE-CHECKLIST

Use this before any release of TERMINAL Panel. Do not check an item unless it actually ran.
Last verified: 2026-12-24, final readiness pass on `feature/phase4-completion` (local).
Recorded commits: `59d8445`, `579ebf4`, `488a7af`; memory update on top.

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

- [ ] `docker build -t terminal-panel .` succeeds (requires Docker; not available here) — **UNVERIFIED**.
- [ ] Container starts and `GET /login.html` returns 200 with a mounted `/data` volume — **UNVERIFIED**.
- [ ] `compose.yaml` starts with `.env.example` values only and restart persistence passes — **UNVERIFIED**.
- [x] Static review: Dockerfile COPY sources exist; non-root `USER node`; compose volume `/data`,
      port 4100 and Node `fetch` health check match the app; `.dockerignore` protects secrets.
- [ ] GitHub Actions workflow run is green (CI is **UNVERIFIED** until owner triggers it; `docs/CI.md`).

## UI

- [x] UI tests pass with Chromium: `ui.test.js` 14/14.
- [x] Responsive check at 320-1920px; Persian and English; dark and light theme.
- [x] No fake statistics or fake success messages (About shows real device time zone and Intl sample).

## Installation and hosting

- [x] `docs/INSTALLATION.md` covers environments, prerequisites, config, first-run, storage,
      permissions, restart, backup, update, recovery, troubleshooting.
- [x] Installer review: repository has no automated installer or one-command install (documented honestly).
- [x] Hosting docs updated with official provider sources (Railway, Render, Lucity verified; limits/costs);
      no deploy button, no live verification yet.
- [x] Acceptance matrix lists every requirement with honest statuses (`docs/ACCEPTANCE-MATRIX.md`).

## Release

- [x] `CHANGELOG.md` has a 0.1.0 release-candidate entry with schema compatibility note and this pass.
- [ ] LICENSE selected by the owner.
- [ ] External private backup uploaded/pushed and independently verified (T-025). Local archives ready.
- [ ] Public repo updated only with owner approval; never merge automatically to main.
- [x] Release notes include changes, database compatibility and backup reminder (CHANGELOG, docs/RELEASE.md, docs/UPGRADE.md).
- [x] Android owner guide available (`docs/ANDROID-OWNER-GUIDE.fa.md`).
