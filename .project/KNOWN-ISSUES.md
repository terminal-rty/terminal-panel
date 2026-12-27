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
   project (deleted afterward). Render/Lucity/Fly.io remain DOCUMENTED/PARTIALLY_SUPPORTED based on
   official docs and were not tested live; Railway pricing/sleep/usage limits were not exercised.
5. Linux VPS installer `install.sh` is implemented with systemd and Docker modes and passes local
   test-root/fake-Docker checks, including config preservation, permissions, installed-app health
   and a full GitHub-source/Node-runtime test-root install. It supports `--setup-mode token|open`
   (default `token`; open tested locally). Real systemd service startup on a VPS and a real
   Docker-mode installer run are NOT verified yet; installer/CI steps have run on GitHub (PR #10
   CI green), but the Docker-mode installer smoke on a real host is still unverified. The raw
   GitHub install URL is live on `main` (merged via PR #10).
5a. Oracle Cloud Always Free stack (`versions.tf`, `variables.tf`, `network.tf`, `compute.tf`,
   `outputs.tf`, `cloud-init.yaml`) is implemented and locally validated only: `terraform fmt -check`
   + `terraform validate` with OCI provider v10.1.0, Caddy v2.11.9 config validation, YAML parse,
   bootstrap `bash -n`/function test, installer open-mode tests and panel tests. Not verified live:
   Oracle stack apply/cloud-init on a real Always Free account, real Caddy/systemd services, direct-IP
   Let's Encrypt certificate issuance/renewal (`shortlived` profile), and VLESS traffic on OCI. The
   bootstrap downloads `install.sh` from `main`, which is now live (PR #10). Always Free limits apply:
   home region only, card verification, single AD for AMD Micro, possible out-of-capacity errors,
   ephemeral public IPv4, and possible reclamation after 7 days idle (95th-percentile CPU/network
   <20%). Do not claim Oracle is live-tested before an actual run.
5b. No-card providers added from official docs/pricing/terms on 2026-12-27 were NOT tested live and
   no account/payment/deployment was created:
   - Selfhost.dev (`PARTIALLY_SUPPORTED`): $5 no-card welcome credit, EU 2 GB ≈ $0.46/day
     (~10–11 days), public TCP port, but single-container GitHub deploys have **no persistent
     `/data` volume** and lose SQLite/master key/users/Xray/backups on recreate/redeploy; project
     bills hourly until deleted; promo-only accounts deleted at zero balance; Compose volume path
     needs a public prebuilt image which is not published.
   - Natbox.io (`DOCUMENTED`): one-month no-card root VPS trial, 256 MB RAM / 0.5 core / 3 GB disk /
     100 GB transfer, 5 forwarded IPv4 ports (first maps SSH 22; others keep the same port inside),
     own-domain HTTPS required, private personal VPN allowed/public proxy banned, limited Telegram
     drop-code slots, not renewed and deleted later; 256 MB RAM is very tight.
   - Weeny Cloud (`DOCUMENTED`): 7-day full-size trial, then free tier with 1 GB RAM/10 GiB
     persistent disk that sleeps after 30 minutes and closes direct TCP/UDP ports; direct ports and
     awake only on trial or paid; AUP allows authenticated personal VPN/proxy on trial/paid.
   - KmerHosting (`PARTIALLY_SUPPORTED`): $0 indefinitely, no card, 1 vCPU / 256 MB RAM / 3 GB
     disk / 3 GB monthly traffic, France LXC, one per account after approval, stops after 30 days
     unused/deleted after 60; only one shared TCP port (SSH) plus same UDP and own-domain HTTPS
     via Domains tab; no extra raw TCP port, so built-in Local Node VLESS + REALITY cannot be
     exposed directly (dashboard/remote-server use only).
   - Vertex Nodes (`DOCUMENTED`): no-card Discord login free Proxmox KVM 4 GB / 2 vCores / 50 GB;
     **IPv6-only by default** (optional IPv4 costs 2,500 BOLTs; $5+ top-up unlocks upgrades);
     root SSH/systemd/Docker/WireGuard/Tailscale; LA/Chicago/Amsterdam subject to capacity; terms
     allow changes/suspension without notice; no explicit VPN/proxy ban found.
   - MS HOST (`PARTIALLY_SUPPORTED`): no-card `Free /1 Month` Docker tier, 0.2 vCPU / 512 MB RAM /
     5 GB, GitHub Docker deploy with automatic HTTPS/custom domain; Free-tier volume and public raw
     TCP availability unconfirmed; data outside volumes may be lost on redeploy.
   - Solare (`DOCUMENTED`): signup says free servers/no card; free Dawn KVM VPS with root access,
     specs shown only after signup; shared node address with only dashboard-assigned ports reachable;
     TOS says free is never lifetime and may be reduced/suspended/deleted; AUP bans open proxies and
     VPN exit points for others; private-VPN and panel suitability unconfirmed.
   - CreateOS (`DOCUMENTED`): docs claim free tier/no card; pricing lists $0 with 500 initial
     credits, up to 1 core / 2 GB RAM / 5 domains / 1 environment replica; GitHub/Docker/upload/
     template deploy with default subdomain; always-on, persistent volumes, raw TCP and credit
     expiry unconfirmed; separate Free Sandbox is ephemeral HTTPS-only and unsuitable.
   Oracle Cloud requires card verification and is not a no-card option. vpsfree.io, NeoHeberg,
   Simafri and ReadyServer are excluded because their AUP/terms ban VPN/proxy/tunnel/relay or
   anonymising services. Other card/ephemeral/no-TCP/AUP-ban candidates remain excluded. See
   `docs/HOSTING.md` for the full list and caveats. All no-card providers wait for owner live tests.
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
