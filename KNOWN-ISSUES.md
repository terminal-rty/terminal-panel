# KNOWN-ISSUES

The full project-memory list is in `.project/KNOWN-ISSUES.md`. This file is the short public view.

- Real VPS behavior (SSH, Xray install and apply) is tested only with a local simulator.
- Linux VPS installer `install.sh` exists and passes local test-root/fake-Docker checks (including a full test-root install from the live GitHub source archive with real Node 22.13.1 download). Real systemd service startup on a VPS, real Docker-mode install and the new CI installer steps are not yet verified; the raw GitHub install URL works only after merge to `main`.
- Docker image build and GitHub Actions are verified on GitHub CI (runs `51759877196` and `51819398534`); the local authoring sandbox has no Docker. New installer CI steps are pending push/run (`docs/CI.md`).
- The external private backup repository is still incomplete; verified source-only archives exist locally in `exports/` and need owner upload/push and independent verification.
- Browser UI and responsive tests pass with Chromium; on a machine without Playwright Chromium they skip automatically.
- Restore over a live database is not available in the web UI by design. Use `panel/scripts/restore.mjs` with the panel stopped.
- PWA install support is not implemented (reviewed and deferred; see `docs/PWA-REVIEW.md`).
- Hosting documentation in `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md` now lists only Railway as the supported third-party cloud host (live-verified 2026-12-25); self-hosted VPS/Docker paths remain documented. All other added provider listings, buttons, Oracle stack files and provider docs were removed on 2026-12-27.
- VPS Hunter offer data is not independently verified; snippets can be stale. VPS Hunter is a separate product and is not included in the TERMINAL Panel release tree.
