# KNOWN-ISSUES

## Open

1. Private backup is synced (`terminal-workspace-backup` `main` at `78b4611`, 141 source-only files +
   workflow file), but the two source `.zip` archives in `exports/` are not uploaded there (they are
   git-ignored build outputs; rebuild with `bash scripts/build-source-archives.sh`). The fine-grained
   token has no `workflow` scope and cannot create pull requests; use the connected GitHub app for
   workflow file changes and PR creation, or extend the token permissions.
2. Real VPS behavior (Xray install/apply, SSH) is tested only with the local simulator/fake host.
   Not verified on a real server (T-021).
2a. Local Xray host feature (`feature/local-xray-host`) is verified locally with a fake Xray binary
    and unit/integration tests only. Browser UI/responsive tests were not run locally (Chromium
    download failed), CI on the branch is not run (no push), and live Railway/Lucity deployment plus
    real TCP Proxy port mapping remain unverified. Local-server links use the internal Xray port;
    providers that expose a different public TCP port need link port correction or matching mapping.
3. Docker and GitHub Actions are verified only through CI run `51759877196` (both jobs green). Docker
   is still not installed in the local sandbox (T-023, `docs/CI.md`).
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
- CI workflow ran on GitHub (run `51759877196`): test job and Docker job both green.
- Installation docs completed; installer vs documentation distinction stated clearly.
- Lucity identity verified; Persian cloud hosting guide and acceptance matrix added; Android owner guide added.
- Browser UI and responsive tests pass with Chromium; a previous issue of being unverified is closed.
