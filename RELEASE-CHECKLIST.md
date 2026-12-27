# RELEASE-CHECKLIST

Full version: `.project/RELEASE-CHECKLIST.md`. Do not check an item unless it ran.

- [x] Isolated standalone package verified from `exports/terminal-panel-source.zip`: `npm ci`, 51 tests passed, 0 failed, 0 skipped (Chromium UI and responsive included), startup, setup, SIGTERM exit 0, permissions, restart persistence.
- [x] Backup validated and restore/rollback tested on a copy.
- [x] VPS installer `install.sh` implemented and checked locally (test-root systemd install,
  Docker-mode fake CLI, config preservation, key redaction, installed-app smoke); real VPS
  systemd run and real Docker-mode install remain unverified.
- [x] `docker build -t terminal-panel .` succeeds and `GET /login.html` returns 200 (CI runs
  `51759877196` and `51819398534`; Docker itself is not available in the authoring environment).
- [x] Backup validated and restore/rollback tested on a copy.
- [x] `VERSION` matches `panel/package.json` and `panel/package-lock.json` (`0.1.0`). Free VPS Hunter version is independent (`1.4.0`, root package/lock/changelog aligned; `docs/VERSIONING.md`).
- [x] `CHANGELOG.md` has a 0.1.0 release-candidate entry with schema compatibility note (schema unchanged, 1-3).
- [x] No secrets, databases, keys, logs or archives in the release tree or source archives.
- [x] Source-only archives and manifests built and integrity-verified locally in `exports/` (git-ignored).
- [x] VPS installer `install.sh` added and locally checked (test-root systemd, full GitHub-source/
  Node-runtime test-root, fake-Docker mode, config preservation, key redaction, installed-app
  smoke); real VPS systemd and real Docker-mode/CI verification remain pending.
- [x] LICENSE chosen by the owner: MIT (`LICENSE`).
- [ ] External private backup uploaded and independently verified.
- [ ] Public release pushed only with owner approval.
