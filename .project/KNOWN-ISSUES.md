# KNOWN-ISSUES

## Open

1. Private backup is still partial. `terminal-workspace-backup` has 78 of the 96 earlier files verified.
   Missing: `app.js`, `package-lock.json`, `panel/public/index.html`, `panel/public/panel.css`,
   `panel/public/panel.js`, `terminal-logo.webp`, and the WOFF2 fonts in `panel/public/fonts/`.
   The connected GitHub tool cannot upload large/binary payloads; no git credentials exist in this sandbox.
   `scripts/sync-private-backup.sh` (dry run passed, 135 source files) can push the reviewed snapshot from a
   machine with GitHub credentials (`PUSH=1`), or the owner can upload the files via GitHub web UI.
2. Real VPS behavior (Xray install/apply, SSH) is tested only with the local simulator. Not verified on a real server (T-021).
3. Docker build and GitHub Actions have not run. Docker is not installed in this environment (T-023).
4. Live provider hosting compatibility in `docs/HOSTING.md` is documented only. Env detection
   (`PORT`, `RAILWAY_PUBLIC_DOMAIN`, `RENDER_EXTERNAL_URL`, `TERMINAL_SECURE_COOKIES`) is covered by a passing
   unit test, but no live host was tested.
5. Restore from a backup is not available in the web UI by design. Use `panel/scripts/restore.mjs` with the panel
   stopped. The local restore/rollback flow is covered by `panel/test/persistence-upgrade.test.js`.
6. PWA install support is not implemented; reviewed in `docs/PWA-REVIEW.md` (deferred).
7. VPS Hunter provider offers, prices and starter data are not independently verified; search snippets can be stale.
8. VPS Hunter `sites-dist/` was not rebuilt after the source changes in this session. Run `npm run build:sites`
   before any deploy (no deploy was made). Root git history also tracks `.wrangler/` state, `downloads/`, zip archives
   and the tutorial video; they are excluded from the private backup helper and the public release tree.
9. Release candidate has no LICENSE file; owner must choose one.

## Closed this session

- Browser UI and responsive tests now run and pass with Chromium (51/51 tests, 0 skipped).
- Logs pagination/filters and Settings backup card/About fields have browser UI tests.
- Persistent storage across restart and rollback/restore with recovery copy are verified by tests.
- VPS Hunter Telegram gate lacked focus management and left the page behind reachable by keyboard/screen readers (fixed).
- Logs showed only the latest 50 events with no pagination (T-020, earlier session).
- Backup management was read-only (T-022, earlier session).
