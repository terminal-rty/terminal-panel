# RELEASE-CHECKLIST

Use this before any release of TERMINAL Panel. Do not check an item unless it actually ran.
Last verified: 2026-12-24, release candidate 0.1.0 (local).

## Code and data

- [x] `cd panel && npm test` passes: 51 passed, 0 failed, 0 skipped (with Chromium).
- [x] `node scripts/test-sites-worker.mjs` passes: ALL PASSED. VPS Hunter UI test: 12/12 checks pass.
- [x] `node --check` on changed server and public scripts.
- [x] No secrets, `.env`, `data/`, `*.db`, keys, logs or archives in the release tree (source scan clean;
      runtime/build files excluded by `scripts/sync-private-backup.sh`).
- [x] Database migrations reviewed; schema unchanged (versions 1-3, noted in `CHANGELOG.md`).
- [x] Backup validated before upgrade and restore/rollback tested (`backup.test.js`, `persistence-upgrade.test.js`).

## Packaging

- [ ] `docker build -t terminal-panel .` succeeds (requires Docker; not available here).
- [ ] Container starts and `GET /login.html` returns 200 with a mounted `/data` volume.
- [ ] `compose.yaml` starts with `.env.example` values only.

## UI

- [x] UI tests pass with Chromium: `ui.test.js` 14/14.
- [x] Responsive check at 320-1920px; Persian and English; dark and light theme.
- [x] No fake statistics or fake success messages (About shows real device time zone and Intl sample).

## Release

- [x] `VERSION` and `panel/package.json` version match: `0.1.0`.
- [x] `CHANGELOG.md` has a 0.1.0 release-candidate entry with schema compatibility note.
- [ ] LICENSE selected by the owner.
- [ ] Public repo updated only with owner approval; never merge automatically to main.
- [x] Release notes include changes, database compatibility and backup reminder (CHANGELOG, docs/RELEASE.md, docs/UPGRADE.md).
