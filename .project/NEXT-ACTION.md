# NEXT-ACTION

Checkpoint: 2026-12-25, PRs #1-#7 merged into `main`; main CI run `51805366844` green. T-039 local
Xray host merged and live-verified on the owner's Railway service (do not repeat that deployment
without owner approval). T-040 one-click Railway template code/docs are ready on a feature branch:
template `terminal-panel` is published and provisioning was verified on a temporary project; local
tests pass (53 tests, 51 pass, 2 Chromium skips). Remaining T-040 step: merge PR, verify CI, deploy
the published template to a fresh temporary project to verify open setup + auto-provision + real
VLESS traffic, delete the temp project, and update memory.

## Next safe steps (no owner permission needed)

1. Merge the T-040 PR after CI is green; pull `main` and check main CI.
2. Deploy template `terminal-panel` into a fresh temporary Railway project, verify the full
   one-click flow, then delete the temporary project. Do not touch the live `cooperative-adventure`
   service without owner approval.
3. Keep docs/project memory aligned with the detected Railway/TCP Proxy env var names and limits.
4. If local Xray or panel code changes again: run `cd panel && npm test`, let CI run browser + Docker
   checks.
5. Optional separate review: fix remote SSH `panel/lib/scripts/xray-apply.sh` extensionless temp
   config (same real-Xray v26.11.9 issue) and verify on a real VPS (T-021).
6. When VPS Hunter changes are deployed: run `npm ci --ignore-scripts` at root, then `npm run build:sites`
   so `sites-dist/` matches updated `app.js`/`index.html` (no deploy without approval).
7. After source changes: rebuild archives (`bash scripts/build-source-archives.sh`), re-run
   `bash scripts/verify-standalone.sh`, and re-run `PUSH=1 bash scripts/sync-private-backup.sh`
   (it skips `.github/workflows/`; workflow file stays in the backup repo through the app).

## Needs owner action

1. Railway service: monitor trial/plan/usage/sleep limits and keep `TERMINAL_MASTER_KEY` separate
   from backups. Panel account `admin` already exists; owner should sign in and copy the default
   user's VLESS link. For additional users, switch mode to PRO, create users, and click Apply.
2. Real VPS (T-021) remains optional for SSH/remote verification; provide a test VPS if wanted.
3. Optional: live-test Render/Lucity/Fly.io and record results; approve a separate `vps-hunter`
   repository later (not created). Release/tag steps in `docs/RELEASE.md` still need owner action.
4. LICENSE is MIT (owner approved 2026-12-25).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim Docker, GitHub Actions, live hosting or real-VPS behavior passed unless it actually ran.
- Do not commit `exports/` or archives; do not publish private workspace docs (`docs/` and `.project/`
  status files are tracked; never add secrets, panel credentials, VPN links or private keys).
- Do not re-deploy or modify the live Railway service without owner approval.
