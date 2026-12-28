# KNOWN-ISSUES

## Open

1. Private backup is synced (`terminal-workspace-backup` `main` at `78b4611`, 141 source-only files +
   workflow file), but the two source `.zip` archives in `exports/` are not uploaded there (they are
   git-ignored build outputs; rebuild with `bash scripts/build-source-archives.sh`). The fine-grained
   token has no `workflow` scope and cannot create pull requests; use the connected GitHub app for
   workflow file changes and PR creation, or extend the token permissions.
2. Real VPS behavior (Xray install/apply, SSH) is tested only with the local simulator/fake host.
   Not verified on a real server (T-021).
2a. Local Xray host feature is merged (PRs #2-#7), CI green, and live-verified on Railway (panel
    HTTPS, `/data` volume, TCP Proxy, VLESS + REALITY traffic, quota stats, and automatic Xray restart
    after container replacement). Local browser tests still cannot run in the authoring sandbox
    without Chromium, but pass in GitHub CI. Live Lucity/Render/Fly.io behavior remains unverified.
    Railway may inject `PORT` equal to the TCP Proxy target port; set `PORT=8080` explicitly for the
    panel HTTP domain (documented in `docs/HOSTING.md` and `docs/CLOUD-HOSTING.fa.md`).
    Railway template `terminal-panel` is published and its full one-click runtime flow was verified
    live on a fresh temporary Railway project (2026-12-25, PR #8 `bb89287`); the project was deleted.
    `TERMINAL_SETUP_MODE=open` intentionally lets the first visitor claim a fresh deployment, so the
    owner must create the account immediately after deploying; default mode stays `token`.
2b. Remote SSH script `panel/lib/scripts/xray-apply.sh` (not changed in the local-host task) still
    creates an extensionless `mktemp` temp config before `xray run -test`; real Xray v26.11.9 infers
    config format from the file extension and rejects it. The local script was fixed to use
    `config.json`; remote script needs a separate reviewed fix and real-VPS verification.
3. Docker and GitHub Actions are verified only through CI run `51759877196` (both jobs green). Docker
   is still not installed in the local sandbox (T-023, `docs/CI.md`).
4. Live provider hosting: Railway panel + local Xray node verified 2026-12-25 on the owner service,
   and the published `terminal-panel` one-click template runtime flow verified on a fresh temporary
   project (deleted afterward). Railway pricing/sleep/usage limits were not exercised. Railway is the
   only documented third-party cloud provider; all other added provider listings/buttons/docs and
   the Oracle stack files were removed on 2026-12-27 (T-045).
5. Linux VPS installer `install.sh` is implemented with systemd and Docker modes and passes local
   test-root/fake-Docker checks, including config preservation, permissions, installed-app health
   and a full GitHub-source/Node-runtime test-root install. It supports `--setup-mode token|open`
   (default `token`; open tested locally). Real systemd service startup on a VPS and a real
   Docker-mode installer run are NOT verified yet; installer/CI steps have run on GitHub (PR #10
   CI green), but the Docker-mode installer smoke on a real host is still unverified. The raw
   GitHub install URL is live on `main` (merged via PR #10).
5a. Removed on 2026-12-27: Oracle Cloud stack (`versions.tf`, `variables.tf`, `network.tf`,
   `compute.tf`, `outputs.tf`, `cloud-init.yaml`) and all non-Railway provider docs/buttons were
   deleted by owner request; do not restore or claim those providers are supported. `install.sh
   --setup-mode open` and `scripts/test-install.sh` open-mode coverage were retained because they
   are provider-independent.
5b. Single-port Pterodactyl/KataBump mode (T-046): local tests, HTTPS smoke and archive/standalone
   verification pass on Node v24.24, but live KataBump/Pterodactyl Node 26 runtime, real VLESS
   traffic on that host and GitHub Actions for the branch are unverified. The panel certificate is
   self-signed until `TERMINAL_TLS_CERT` + `TERMINAL_TLS_KEY` are supplied. If `SERVER_IP` is missing
   or `0.0.0.0` and no public URL/`TERMINAL_LOCAL_PUBLIC_HOST` is set, Local Node auto-provision is
   skipped; set `TERMINAL_LOCAL_PUBLIC_HOST` or add the local server manually with public port
   `20275`. Pterodactyl containers are usually unprivileged; the PRO form suggests a high loopback
   port and the public port itself cannot be used as a local inbound port.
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

- Local Xray host feature (T-039): merged via PRs #2-#6, CI green (test/browser + Docker), live
  Railway verified including TCP Proxy public-port override (`servers.public_port`, migration v5),
  `.json` validation temp config, Railway `PORT`/`TERMINAL_LOCAL_XRAY_PORT` separation docs, and
  automatic startup restart of configured local Xray nodes after container replacement.
- Dashboard user-stats race exposed by main CI run `51803799620` fixed in PR #7 (`e2a4930`):
  `/api/dashboard` completion now re-renders user stats that `/api/users` may have loaded first.
- Source-only archives now exist with per-file SHA-256 manifests and integrity verification.
- Free VPS Hunter version aligned to 1.4.0 without downgrade; independent versions documented.
- Standalone panel package verified from the archive in a temp folder (install, tests, startup,
  first-run setup, graceful shutdown, permissions, restart persistence).
- CI workflow ran on GitHub (run `51759877196`): test job and Docker job both green.
- Installation docs completed; installer vs documentation distinction stated clearly.
- Lucity identity verified; Persian cloud hosting guide and acceptance matrix added; Android owner guide added.
- Browser UI and responsive tests pass with Chromium; a previous issue of being unverified is closed.
