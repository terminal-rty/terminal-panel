# RELEASE-CHECKLIST

Use this before any release of TERMINAL Panel. Do not check an item unless it actually ran.

## Code and data

- [ ] `cd panel && npm test` passes (record passed/failed/skipped counts).
- [ ] `node scripts/test-sites-worker.mjs` passes for VPS Hunter changes.
- [ ] `node --check` on changed server and public scripts.
- [ ] No secrets, `.env`, `data/`, `*.db`, keys, logs or archives in `git status` or the release tree.
- [ ] Database migrations reviewed; schema version recorded in `CHANGELOG.md`.
- [ ] Backup created and validated before upgrade (see `docs/UPGRADE.md`).

## Packaging

- [ ] `docker build -t terminal-panel .` succeeds (requires Docker).
- [ ] Container starts and `GET /login.html` returns 200 with a mounted `/data` volume.
- [ ] `compose.yaml` starts with `.env.example` values only.

## UI

- [ ] UI tests pass in an environment with Chromium.
- [ ] Responsive check at 320-1920px; Persian and English; dark and light theme.
- [ ] No fake statistics or fake success messages.

## Release

- [ ] `VERSION` and `panel/package.json` version match.
- [ ] `CHANGELOG.md` has a versioned entry with release notes.
- [ ] Public repo updated only with owner approval; never merge automatically to main.
- [ ] Release notes show changes, database compatibility and backup reminder.
