# NEXT-ACTION

Checkpoint: 2026-12-25, PRs #1 (`2ddd96e`), #2 (`3e60cbe`), #3 (`08e534d`), #4 (`faaecfc`),
#5 (`8da4f39`), #6 (`6ccd1b7`) and #7 (`e2a4930`) merged into `main`; CI runs `51796279421`,
`51799055919`, `51800539352`, `51802287271`, `51803375909`, `51804173194` green. T-039 local Xray
host merged and live-verified on the owner's Railway service (panel HTTPS, `/data` volume, TCP Proxy,
VLESS + REALITY traffic, quota stats, and automatic Xray restart on panel startup after container
replacement). Do not repeat the deployment in future sessions without owner approval.

## Next safe steps (no owner permission needed)

1. Check CI on `main` after the docs PR merge; keep docs/project memory aligned.
2. If local Xray or panel code changes again: run `cd panel && npm test`, let CI run browser + Docker
   checks, and re-verify the live Railway service only with owner approval.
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
