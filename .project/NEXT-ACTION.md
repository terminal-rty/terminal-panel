# NEXT-ACTION

Checkpoint: 2026-12-28. Single-port Pterodactyl/KataBump mode (T-046) is implemented on branch
`feature/single-port-pterodactyl` based on `main` (`dac7d5c`). Root `index.js` provides `node index.js`
for Pterodactyl/KataBump with one public port (default `20275`), Node.js 26 version support, open
setup, local Xray auto-provision and missing-dependency install; panel HTTPS and all AUTO/PRO VLESS
+ REALITY links share the port through the SNI front (`panel/lib/single-port.js`). Local tests and
standalone smoke pass on Node v24.24; live KataBump/Node 26 run and GitHub Actions after push remain
unverified. The owner asked to push the code to `terminal-rty/terminal-panel`.

Earlier checkpoint: 2026-12-27. Railway-only hosting cleanup (T-045) is prepared on branch
`docs/railway-only-hosting` based on `main` (`5a16542`). All previously added non-Railway hosting
providers and the Oracle Cloud stack have been removed from docs, links/buttons and repository
files. Railway remains the only third-party cloud host and the only live-verified provider path;
`install.sh` (including `--setup-mode open`), `scripts/test-install.sh`, the Railway one-click
template, Local Node Xray and `docs/UI-REDESIGN-PROMPT.md` are retained. The live
`cooperative-adventure` Railway service must not be modified without owner approval.

## Next safe steps (no owner permission needed)

1. Commit/push `docs/railway-only-hosting` with explicit paths only, open and merge the docs PR to
   `main` so GitHub shows Railway-only hosting docs. Verify `main` has no Oracle stack files or
   non-Railway provider buttons/links.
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

1. Run the installer once on a disposable/real Ubuntu or Debian VPS for end-to-end systemd +
   local Xray + VLESS traffic verification (T-021/T-041); report any log lines without secrets.
2. Railway service: monitor trial/plan/usage/sleep limits and keep `TERMINAL_MASTER_KEY` separate
   from backups. Panel account `admin` already exists; owner should sign in and copy the default
   user's VLESS link. For additional users, switch mode to PRO, create users, and click Apply.
3. Optional: approve a separate `vps-hunter` repository later (not created). Release/tag steps in
   `docs/RELEASE.md` still need owner action.
4. LICENSE is MIT (owner approved 2026-12-25).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not restore removed non-Railway provider docs/buttons or the Oracle Cloud stack; the owner
  explicitly requested removal of all added hosting sites except Railway.
- Do not claim live hosting, Oracle Cloud stack, Let's Encrypt IP certificate issuance, real-VPS
  behavior, or any removed provider panel runs passed. UI redesign prompt has not been executed;
  do not claim UI changes/tests from it.
- Do not claim the VPS installer's real systemd/Docker paths passed from local test-root/fake-Docker runs.
- Do not commit `exports/`, archives, `.terraform/` or `*.tfstate`; do not publish private workspace
  docs, secrets, panel credentials, VPN links or private keys.
- Do not push without owner approval; do not re-deploy or modify the live Railway service or any
  production infrastructure without owner approval.
