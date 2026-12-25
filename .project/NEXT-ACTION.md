# NEXT-ACTION

Checkpoint: 2026-12-25, PRs #1-#8 merged into `main` (`bb89287`); main CI run `51819398534` green.
T-039 local Xray host and T-040 one-click Railway deploy are complete and live-verified. The
published Railway template `terminal-panel` was deployed into a fresh temporary project and verified
end-to-end (open owner setup without code, Local Node auto-provision/AUTO setup/default user link,
real VLESS + REALITY HTTP 204 via TCP Proxy); the temporary project was deleted. Do not modify the
live `cooperative-adventure` service without owner approval.

## Next safe steps (no owner permission needed)

1. Keep the published template `terminal-panel` and docs aligned with app env vars and Railway
   behavior. If template config changes, verify it on a fresh temporary Railway project and delete
   that project afterward.
2. If local Xray/panel code changes again: run `cd panel && npm test`, let CI run browser + Docker
   checks, and live-check Railway only when changes affect local provisioning.
3. Optional separate review: fix remote SSH `panel/lib/scripts/xray-apply.sh` extensionless temp
   config (same real-Xray v26.11.9 issue) and verify on a real VPS (T-021).
4. When VPS Hunter changes are deployed: run `npm ci --ignore-scripts` at root, then `npm run build:sites`
   so `sites-dist/` matches updated `app.js`/`index.html` (no deploy without approval).
5. After source changes: rebuild archives (`bash scripts/build-source-archives.sh`), re-run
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
