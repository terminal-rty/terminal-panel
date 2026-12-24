# RELEASE-CHECKLIST

Full version: `.project/RELEASE-CHECKLIST.md`. Do not check an item unless it ran.

- [x] `cd panel && npm test` passes: 51 passed, 0 failed, 0 skipped (with Chromium).
- [ ] `docker build -t terminal-panel .` succeeds and `GET /login.html` returns 200 (Docker not available in the authoring environment).
- [x] Backup validated and restore/rollback tested on a copy.
- [x] `VERSION` matches `panel/package.json` (`0.1.0`).
- [x] `CHANGELOG.md` has a 0.1.0 release-candidate entry with schema compatibility note (schema unchanged, 1-3).
- [x] No secrets, databases, keys, logs or archives in the release tree.
- [ ] LICENSE chosen by the owner.
- [ ] Public release pushed only with owner approval.
