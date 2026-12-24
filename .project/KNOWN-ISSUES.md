# KNOWN-ISSUES

## Open

1. External private backup is incomplete. Local verified source-only archives exist in `exports/`
   (`terminal-panel-source.zip`, `vps-hunter-source.zip`, manifests, `SHA256SUMS.txt`), but the remote
   `terminal-rty/terminal-workspace-backup` branch `main` is still at the old snapshot (78/96 earlier
   files verified). The connected GitHub tool cannot upload large/binary payloads; no git credentials
   exist in this sandbox. Owner must upload the archives via GitHub web or run
   `PUSH=1 bash scripts/sync-private-backup.sh` with GitHub credentials, then verify independently.
2. Real VPS behavior (Xray install/apply, SSH) is tested only with the local simulator/fake host.
   Not verified on a real server (T-021).
3. Docker build and GitHub Actions have not run. Docker is not installed here; the workflow was
   reviewed statically only (T-023, `docs/CI.md`).
4. Live provider hosting was not tested. `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md` are based on
   official docs (Railway/Render/Lucity, checked 2026-12-24); env detection has a passing unit test.
   Lucity identity is now verified (`lucity.cloud`); live support remains DOCUMENTED/PARTIALLY_SUPPORTED.
5. No automated installer or one-command installer exists. Only documentation, Dockerfile, compose and
   manual commands are provided (`docs/INSTALLATION.md`). This is a limitation, not a hidden feature.
6. Restore from a backup is not available in the web UI by design. Use `panel/scripts/restore.mjs` with
   the panel stopped. The restore/rollback flow is covered by `panel/test/persistence-upgrade.test.js`
   and the standalone verification.
7. PWA install support is not implemented; reviewed in `docs/PWA-REVIEW.md` (deferred).
8. VPS Hunter provider offers, prices and starter data are not independently verified. `sites-dist/`
   was not rebuilt after the source changes (run `npm run build:sites` before any deploy; no deploy made).
   Root git history still tracks `.wrangler/` state, `downloads/`, zip archives and the tutorial video;
   they are excluded from the source archives and the private backup helper.
9. Release candidate has no LICENSE file; owner must choose one. Root README top-level is TERMINAL
   Panel while VPS Hunter lives in the root; versioning is documented in `docs/VERSIONING.md`.
10. VPS Hunter root `package.json` / `package-lock.json` were inconsistent (1.3.1 / 1.1.0) against the
    changelog (1.4.0). Fixed to 1.4.0; historical changelog entries 1.0.0-1.3.1 are kept.

## Closed this pass

- Source-only archives now exist with per-file SHA-256 manifests and integrity verification.
- Free VPS Hunter version aligned to 1.4.0 without downgrade; independent versions documented.
- Standalone panel package verified from the archive in a temp folder (install, tests, startup,
  first-run setup, graceful shutdown, permissions, restart persistence).
- CI workflow now explicitly covers backend, Chromium, responsive, Docker build, non-root, compose
  health, setup and restart persistence; still unverified until it runs.
- Installation docs completed; installer vs documentation distinction stated clearly.
- Lucity identity verified; Persian cloud hosting guide and acceptance matrix added; Android owner guide added.
- Browser UI and responsive tests pass with Chromium; a previous issue of being unverified is closed.
