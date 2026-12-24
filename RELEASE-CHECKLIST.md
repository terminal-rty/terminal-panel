# RELEASE-CHECKLIST

Full version: `.project/RELEASE-CHECKLIST.md`. Do not check an item unless it ran.

- [ ] `cd panel && npm test` passes (record passed/failed/skipped).
- [ ] `docker build -t terminal-panel .` succeeds and `GET /login.html` returns 200.
- [ ] Backup created and validated before upgrade.
- [ ] `VERSION` matches `panel/package.json`.
- [ ] `CHANGELOG.md` has a versioned entry with schema compatibility note.
- [ ] No secrets, databases, keys, logs or archives in the release tree.
- [ ] Public release pushed only with owner approval.
