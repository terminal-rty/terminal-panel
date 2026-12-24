# NEXT-ACTION

Checkpoint: 2026-12-24, after Phase 4 code work (T-020, T-022) and documentation/packaging files.

## Next safe steps (no owner permission needed)

1. Run the full panel test suite in an environment with Chromium to cover the new Logs filters/pager and Settings backup card (`panel/test/ui.test.js`, `panel/test/responsive.test.js`).
2. Add a UI test for log pagination and backup creation when Chromium is available.
3. Build the Docker image on a host with Docker and run the health check (`GET /login.html`).

## Needs owner action

1. Phase 3: upload the 18 missing files to the private repo `terminal-workspace-backup` (GitHub web UI "Add file -> Upload files") or authorize a git push from this workspace, then ask for re-verification.
2. Approve pushing the Phase 4 changes and the public release structure to `terminal-rty/terminal-panel` when ready.
3. If desired, provide a test VPS for T-021.
4. Approve creating a separate `vps-hunter` repository later.

## Do not repeat

- Do not redo the Phase 1/Phase 2 audits.
- Do not re-run the secret scan on the snapshot unless files changed.
