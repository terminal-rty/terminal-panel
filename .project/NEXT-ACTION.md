# NEXT-ACTION

Checkpoint: 2026-12-27. PRs #1-#8 are merged into `main` (`bb89287`); main CI run `51819398534`
is green; docs PR #9 is on `main` (`2576dbd`). T-039 local Xray host and T-040 one-click Railway
deploy are complete and live-verified. The published Railway template `terminal-panel` was deployed
into a fresh temporary project and verified end-to-end; the temporary project was deleted. Do not
modify the live `cooperative-adventure` service without owner approval.

T-041 Linux VPS installer (`install.sh` + `scripts/test-install.sh` + docs/CI/project updates) is
committed locally on branch `feature/vps-installer` (not pushed; waiting for owner approval).

T-042 Oracle Cloud Always Free stack (`versions.tf`, `variables.tf`, `network.tf`, `compute.tf`,
`outputs.tf`, `cloud-init.yaml`) and `install.sh --setup-mode token|open` (default `token`) are
implemented locally on the same branch with docs/READMEs/Persian guide updated. Local Terraform
fmt/init/validate (OCI provider v10.1.0), Caddy v2.11.9 validation, YAML parse, bootstrap `bash -n`/
IP-sync test, installer tests and archive/standalone scripts pass. Real Oracle deployment/cloud-init/
Caddy service, Let's Encrypt direct-IP issuance and OCI VLESS traffic are NOT verified. Real VPS
systemd startup, real Docker mode and the new CI installer steps are NOT yet verified.

T-043 no-card provider documentation (2026-12-27): added Selfhost.dev (primary, $5 no-card welcome
credit, EU 2 GB ≈ $0.46/day ~10–11 days, public TCP, **no persistent `/data` volume on single-
container GitHub deploys**), Natbox.io (one-month no-card root VPS trial via Telegram drop code,
256 MB RAM; AUP private personal VPN only) and Weeny Cloud (7-day full-size trial then free tier
that sleeps and closes direct ports) to English/Persian hosting guides, READMEs, installation docs
and project records; clarified Oracle requires card verification and is excluded from no-card list.
Docs-only; no account/payment/deployment/push. All three are UNVERIFIED live with the panel.

## Next safe steps (no owner permission needed)

1. Before pushing: verify `git status` contains only installer/Oracle stack/docs/test/workflow
   changes, `git diff --check` is clean, and re-run the local checks (`bash -n`, `bash
   scripts/test-install.sh`, `terraform fmt -check`, Caddy config validation, `cd panel && npm
   test`, `bash scripts/build-source-archives.sh`, `bash scripts/verify-standalone.sh`). Commit
   locally in small logical commits; do not push without approval.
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
   after merge to `main`; the Oracle stack bootstrap depends on it, so the Oracle deploy button
   starts working only after merge.
2. After merge, deploy the Oracle stack once on an Oracle Cloud Always Free account (card
   verification, home region) and report the result or bootstrap/Caddy logs (no secrets) so a live
   run can be recorded or fixed; do not claim Oracle is live-verified before that.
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
   (direct port only during trial). Do not claim these verified until actually run.
6. LICENSE is MIT (owner approved 2026-12-25).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim Docker, GitHub Actions, live hosting, Oracle Cloud stack, Let's Encrypt IP
  certificate issuance, real-VPS behavior, or Selfhost.dev/Natbox.io/Weeny Cloud panel runs passed
  unless they actually ran. Do not present Oracle as no-card.
- Do not claim the VPS installer's real systemd/Docker paths passed from local test-root/fake-Docker runs.
- Do not commit `exports/`, archives, `.terraform/` or `*.tfstate`; do not publish private workspace
  docs, secrets, panel credentials, VPN links or private keys.
- Do not push without owner approval; do not re-deploy or modify the live Railway service or any
  Oracle/production infrastructure without owner approval.
