# NEXT-ACTION

Checkpoint: 2026-12-27. `main` is at `5fcc740` (PR #10 merged: Linux installer `install.sh`,
`--setup-mode open`, Oracle stack; main CI run `52086662401` green). Raw `install.sh` URL is live.
The published Railway template `terminal-panel` remains the only live-verified provider path; the
live `cooperative-adventure` service must not be modified without owner approval.

T-043/T-044 docs are on branch `feature/no-card-providers-ui-prompt` (docs-only): expanded no-card
provider guide for Selfhost.dev, Natbox.io, Weeny Cloud, KmerHosting, Vertex Nodes, MS HOST, Solare
and CreateOS with honest statuses/caveats, adjacent clickable provider button/badge rows in both
READMEs and hosting docs, and a ready-to-copy UI redesign/admin-login/bug-fix prompt at
`docs/UI-REDESIGN-PROMPT.md` linked from `AGENTS.md`. No provider account, payment, deployment or
live test was created. All eight no-card providers remain UNVERIFIED live with the panel.

## Next safe steps (no owner permission needed)

1. For the current docs-only branch: verify `git status` contains only expected docs/project files,
   `git diff --check` is clean, then commit/push/open and merge the docs PR if owner approval is in
   effect. For future code changes, rerun the relevant local checks (`cd panel && npm test`, `bash
   -n`, installer/Terraform checks when touched) and rebuild archives/standalone package.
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

1. Deploy the Oracle stack once on an Oracle Cloud Always Free account (card verification, home
   region) and report the result or bootstrap/Caddy logs (no secrets) so a live run can be recorded
   or fixed; do not claim Oracle is live-verified before that. `install.sh` is now live on `main`.
3. Run the installer once on a disposable/real Ubuntu or Debian VPS for end-to-end systemd + local
   Xray + VLESS traffic verification (T-021/T-041); report any log lines without secrets.
4. Railway service: monitor trial/plan/usage/sleep limits and keep `TERMINAL_MASTER_KEY` separate
   from backups. Panel account `admin` already exists; owner should sign in and copy the default
   user's VLESS link. For additional users, switch mode to PRO, create users, and click Apply.
5. Optional: live-test Render/Lucity/Fly.io and record results; approve a separate `vps-hunter`
   repository later (not created). Release/tag steps in `docs/RELEASE.md` still need owner action.
6. Optional no-card live tests (owner account; no secrets in report): Selfhost.dev (expect `/data`
   loss on redeploy until a public image + Compose volume path exists), Natbox.io trial via
   Telegram drop code (use a spare domain for HTTPS and keep VPN private), Weeny Cloud 7-day trial
   (direct port only during trial), KmerHosting free VPS (own-domain HTTPS dashboard only; no extra
   raw TCP port for Local Node), Vertex Nodes free KVM (IPv6-only unless IPv4 purchased with BOLTs),
   MS HOST Free Docker (verify volume/raw TCP in dashboard), Solare free Dawn (check assigned specs
   and ports after signup; free is never lifetime), CreateOS Free Deploy (verify always-on,
   persistence, raw TCP and credit expiry). Do not claim these verified until actually run.
6. LICENSE is MIT (owner approved 2026-12-25).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim live hosting, Oracle Cloud stack, Let's Encrypt IP certificate issuance, real-VPS
  behavior, or any no-card provider panel runs passed unless they actually ran. Do not present
  Oracle as no-card. UI redesign prompt has not been executed; do not claim UI changes/tests from it.
- Do not claim the VPS installer's real systemd/Docker paths passed from local test-root/fake-Docker runs.
- Do not commit `exports/`, archives, `.terraform/` or `*.tfstate`; do not publish private workspace
  docs, secrets, panel credentials, VPN links or private keys.
- Do not push without owner approval; do not re-deploy or modify the live Railway service or any
  Oracle/production infrastructure without owner approval.
