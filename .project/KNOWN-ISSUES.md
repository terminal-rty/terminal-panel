# KNOWN-ISSUES

## Open

1. Private backup is partial. `terminal-workspace-backup` has 78 of 96 reviewed files verified by blob SHA. Missing 18 files:
   `app.js`, `package-lock.json`, `panel/public/index.html`, `panel/public/panel.css`, `panel/public/panel.js`,
   `terminal-logo.webp`, and 12 WOFF2 fonts in `panel/public/fonts/`. The GitHub tool could not upload them
   (payload limit for large text, no binary upload).
2. Real VPS behavior (Xray install/apply, SSH) is tested only with the local simulator. Not verified on a real server.
3. Docker build and GitHub Actions have not run. Docker is not installed in this environment.
4. Playwright UI and responsive tests skip here because Chromium is not installed. The new Logs filters/pager and
   Settings backup card have API coverage but no browser run in this session.
5. Restore from a backup is not available in the web UI by design. Use `panel/scripts/restore.mjs` with the panel stopped.
   An in-panel restore with safe restart is not implemented.
6. VPS Hunter provider offers, prices and starter data are not independently verified; search snippets can be stale.

## Closed this session

- Logs showed only the latest 50 events with no pagination (T-020).
- Backup management was read-only (T-022).
