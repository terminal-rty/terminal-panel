# NEXT-ACTION

Checkpoint: 2026-12-25. PRs #1-#8 are merged into `main` (`bb89287`); main CI run `51819398534`
is green; docs PR #9 is on `main` (`2576dbd`). T-039 local Xray host and T-040 one-click Railway
deploy are complete and live-verified. The published Railway template `terminal-panel` was deployed
into a fresh temporary project and verified end-to-end; the temporary project was deleted. Do not
modify the live `cooperative-adventure` service without owner approval.

T-041 Linux VPS installer (`install.sh` + `scripts/test-install.sh` + docs/CI/project updates) is
implemented and committed locally on branch `feature/vps-installer` (not pushed; waiting for
owner approval). Local test-root, full GitHub-source/Node-runtime test-root, fake-Docker, panel
test, archive rebuild and standalone checks pass. Real VPS systemd startup, real Docker mode and
the new CI installer steps are NOT yet verified.

## Next safe steps (no owner permission needed)

1. Before pushing: verify `git status` contains only installer/docs/test/workflow changes and
   `git diff --check` is clean. For any further installer/doc edit, re-run `cd panel && npm test`,
   `bash scripts/test-install.sh`, `bash scripts/build-source-archives.sh` and
   `bash scripts/verify-standalone.sh`, then commit locally; do not push without approval.
2. Keep the published Railway template `terminal-panel` and docs aligned with app env vars and
   Railway behavior. If template config changes, verify it on a fresh temporary Railway project and
   delete that project afterward.
3. If local Xray/panel code changes again: run `cd panel && npm test`, let CI run browser + Docker
   checks, and live-check Railway only when changes affect local provisioning.
4. Optional separate review: fix remote SSH `panel/lib/scripts/xray-apply.sh` extensionless temp
   config (same real-Xray v26.11.9 issue) and verify on a real VPS (T-021).
5. When VPS Hunter changes are deployed: run `npm ci --ignore-scripts` at root, then `npm run build:sites`
   so `sites-dist/` matches updated `app.js`/`index.html` (no deploy without approval).
6. After source changes: rebuild archives (`bash scripts/build-source-archives.sh`), re-run
   `bash scripts/verify-standalone.sh`, and re-run `PUSH=1 bash scripts/sync-private-backup.sh`
   (it skips `.github/workflows/`; workflow file stays in the backup repo through the app).

## Needs owner action

1. Approve pushing branch `feature/vps-installer` (and opening a PR) so the new CI test runs,
   including the Docker-mode installer smoke test. The raw `install.sh` URL becomes available only
   after merge to `main`.
2. Run the installer once on a disposable/real Ubuntu or Debian VPS for end-to-end systemd + local
   Xray + VLESS traffic verification (T-021/T-041); report any log lines without secrets.
3. Railway service: monitor trial/plan/usage/sleep limits and keep `TERMINAL_MASTER_KEY` separate
   from backups. Panel account `admin` already exists; owner should sign in and copy the default
   user's VLESS link. For additional users, switch mode to PRO, create users, and click Apply.
4. Optional: live-test Render/Lucity/Fly.io and record results; approve a separate `vps-hunter`
   repository later (not created). Release/tag steps in `docs/RELEASE.md` still need owner action.
5. LICENSE is MIT (owner approved 2026-12-25).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim Docker, GitHub Actions, live hosting or real-VPS behavior passed unless it actually ran.
- Do not claim the VPS installer's real systemd/Docker paths passed from local test-root/fake-Docker runs.
- Do not commit `exports/` or archives; do not publish private workspace docs (`docs/` and `.project/`
  status files are tracked; never add secrets, panel credentials, VPN links or private keys).
- Do not push without owner approval; do not re-deploy or modify the live Railway service without owner approval.
