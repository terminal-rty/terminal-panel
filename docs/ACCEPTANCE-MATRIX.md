# Acceptance matrix — TERMINAL Panel + Free VPS Hunter

Date: 2026-12-27 (updated from 2026-12-25). Based on `.project/MASTER-PLAN.md` and the release candidate 0.1.0.
Statuses used: `VERIFIED`, `IMPLEMENTED_UNVERIFIED`, `PARTIAL`, `BLOCKED`, `NOT_IMPLEMENTED`, `DEFERRED`.

A passing test with a simulator or mock is marked `PARTIAL` when the original requirement needs a
real server, real browser host or live provider. Documentation alone is not marked as implementation.

| Requirement | Implementation status | Test status | Remaining limitation | Owner action required |
| --- | --- | --- | --- | --- |
| Independent TERMINAL identity, green/black dark theme, green/white light theme, system theme | VERIFIED | VERIFIED | Browser tests and earlier visual review; no visual review in this session | None |
| Mobile-first layout 320-1920px | VERIFIED | VERIFIED | Responsive test passes 320-1920px, fa/en, dark/light | None |
| Persian RTL and English LTR, no Persian text in English UI | VERIFIED | VERIFIED | Tests check English pages incl. Logs and Settings | None |
| Local fonts (Vazirmatn, Space Grotesk, Space Mono) and stricter CSP | VERIFIED | VERIFIED | Fonts served locally; no Google Fonts | None |
| Vanilla JS/HTML/CSS frontend; Node.js 22.13+; SQLite `node:sqlite` | VERIFIED | VERIFIED | Standalone package installs from lockfile and runs tests | None |
| Secure first-run setup with setup code and owner password; no default admin/admin | VERIFIED | VERIFIED | Default `token` mode still requires the setup code; opt-in `TERMINAL_SETUP_MODE=open` allows only the first visitor to claim a fresh deployment and closes after that. No email password reset; restore backup for recovery | None |
| Login, sessions, CSRF, rate limits | VERIFIED | VERIFIED | Session lifetime default 12h | None |
| Dashboard shows only real API data; unavailable states, no fake statistics/settings | VERIFIED | VERIFIED | None local | None |
| Activity log pagination, category and date filters (T-020) | VERIFIED | VERIFIED | API backward compatible; schema unchanged | None |
| Backup management: list, create with confirmation, validate integrity (T-022) | VERIFIED | VERIFIED | No web restore by design; no public download | None |
| Local restore and rollback with recovery copy; upgrade docs (T-005, Phase 7) | VERIFIED | VERIFIED | Restore requires panel stopped; data after backup is lost | None |
| Persistent storage across restart with file master key | VERIFIED | VERIFIED | Verified by test and standalone smoke; host must provide persistent disk | Attach persistent `/data` on hosts |
| Server registry and SSH connection test | PARTIAL | PARTIAL | Tested with local SSH simulator only, not a real VPS | Provide a test VPS (T-021) |
| AUTO Xray setup and config apply | PARTIAL | PARTIAL | Tested with fake Xray host only; script downloads pinned Xray on a real server | Provide a test VPS (T-021) |
| PRO VLESS + REALITY inbounds | PARTIAL | PARTIAL | Only VLESS + REALITY supported by design; real host untested | Provide a test VPS (T-021) |
| VPN users: volume, expiry, subscription links, QR codes | PARTIAL | PARTIAL | API and QR tested locally; real Xray enforcement untested | Provide a test VPS (T-021) |
| Volume/expiry limit enforcement on Xray core | IMPLEMENTED_UNVERIFIED | PARTIAL | Enforcer uses SSH/Xray stats API; only local simulator tests exist | Provide a test VPS (T-021) |
| Server secrets encrypted at rest (AES-256-GCM), master key separated | VERIFIED | VERIFIED | Losing master key makes credentials unrecoverable by design | Keep key backed up separately |
| Settings page with real settings; About shows real version, storage, device time zone | VERIFIED | VERIFIED | Time zone follows device; no separate time-zone switch | None |
| Accessibility (labels, focus management, dialogs, keyboard, touch targets, reduced motion) | VERIFIED | VERIFIED | Automated assertions + earlier manual review | None |
| Docker image (`Dockerfile`) and `compose.yaml` with persistent volume and health check | VERIFIED | VERIFIED | CI Docker job passed (build, non-root entrypoint, compose health, setup, restart persistence); live Railway Docker deploy also passed; Docker not installed in authoring sandbox | Keep CI Docker job green |
| GitHub Actions CI (deps, backend, Chromium UI, responsive, Docker build, startup, health, restart persistence) | VERIFIED | VERIFIED | Runs `51796279421`, `51799055919`, `51800539352`, `51819398534` both jobs green | Keep workflow protected on `main` |
| Reproducible standalone application package | VERIFIED | VERIFIED | Zip extracted, installed from lockfile, tests and smoke passed in temp folder; Docker image verified separately in CI | None |
| Installation documentation (environments, prerequisites, config, first-run, storage, restart, backup, update, recovery, troubleshooting) | VERIFIED | VERIFIED | Documentation only | None |
| Linux VPS one-command installer (`install.sh`: systemd or Docker, pinned Node runtime, local Xray auto-setup, config/master-key generation, `--setup-mode token` default or opt-in `open`, setup code in logs, no firewall changes) | IMPLEMENTED_UNVERIFIED | PARTIAL | Local isolated test-root checks (including open-mode env/status and token default preservation), argument validation, config preservation, permissions and installed-app smoke passed (`scripts/test-install.sh`); systemd live run on a real VPS not executed and Docker-mode CI step pending first run | Run once on a disposable VPS and confirm Docker CI step after push |
| Oracle Cloud Always Free deployment (root Terraform stack + Resource Manager, Always Free AMD Micro VM, Ubuntu 24.04, public IPv4, cloud/host firewall 80/443/24443, systemd `install.sh --setup-mode open`, Caddy direct-IP Let's Encrypt HTTPS, Local Node Xray) | IMPLEMENTED_UNVERIFIED | PARTIAL | Local only: `terraform fmt -check`, `terraform init -backend=false` + `terraform validate` (OCI provider v10.1.0), Caddy v2.11.9 `validate` of the generated Caddyfile, YAML parse, bootstrap `bash -n`, IP-sync function test, installer open-mode tests. No live Oracle account deployment; cloud-init, real Caddy service, Let's Encrypt direct-IP issuance/renewal and VLESS traffic on OCI were not run; `install.sh` raw URL is 404 on `main` until the branch is merged | Approve pushing/merging the branch to `main`, then deploy the stack once on an Oracle Always Free account and report results |
| One-click Railway template provisioning (service, `/data` volume, HTTPS domain, TCP Proxy, variables, generated master key, health check) | VERIFIED | VERIFIED | Deployed into a fresh temporary Railway project 2026-12-25 on template code `terminal-panel` | Keep template published and linked |
| One-click first-run flow (open admin setup + automatic Local Node/AUTO setup from Railway TCP Proxy env) | VERIFIED | VERIFIED | Live verified 2026-12-25 on a fresh temporary Railway project from published template `terminal-panel` at `main` `bb89287`: setup without code signed the owner in, Local Node auto-provisioned from TCP Proxy env with AUTO inbound and default user link, local Xray ran, and real VLESS + REALITY traffic through TCP Proxy returned HTTP 204; second setup returned 409; temporary project deleted. Open setup is intentionally limited to a fresh instance with no owner | Create the admin account immediately after deploy |
| Cloud dashboard compatibility (Railway, Render, Lucity) | PARTIAL | PARTIAL | Railway verified live 2026-12-25 (panel HTTPS, `/data` volume, TCP Proxy, VLESS + REALITY, quota stats, full one-click template runtime flow); Render/Lucity documentation only | Optional: live-test Render/Lucity on owner account |
| Local PaaS Xray host (`transport=local`, local process lifecycle, TCP Proxy public port, stats) | VERIFIED | VERIFIED | Local tests/CI + live Railway verification 2026-12-25 including one-click template runtime flow; Lucity/Render not live-tested; remote SSH `xray-apply.sh` extensionless temp fix is separate (T-021) | None for Railway; optional other-provider verification |
| Version consistency across two products | VERIFIED | VERIFIED | TERMINAL Panel `0.1.0`; VPS Hunter `1.4.0` (package, lock, changelog aligned) | None |
| PWA installability and offline support (T-024) | DEFERRED | NOT_IMPLEMENTED | Reviewed in `docs/PWA-REVIEW.md`; deferred to avoid caching auth/private data | Decision needed only after verified release |
| VPS Hunter search: cache, rate limit, coalescing, timeouts, fallback starters | VERIFIED | VERIFIED | Live Tavily and live provider offers not tested; Worker tests pass | None |
| VPS Hunter frontend: Persian RTL/English, terminal theme, pagination, filters, two-language cards | VERIFIED | VERIFIED | Browser UI test uses mocked search API (12/12 pass) | None |
| VPS Hunter Telegram gate accessibility and chip `aria-pressed` | VERIFIED | VERIFIED | Source fixed; `sites-dist/` not rebuilt here, no deploy | Run `npm run build:sites` before any future deploy |
| VPS Hunter as separate repository | NOT_IMPLEMENTED | NOT_IMPLEMENTED | Stays in workspace root; source-only file list documented | Approve creation of `vps-hunter` repo |
| Source preservation: private backup repository | PARTIAL | PARTIAL | Local source-only archives built and verified; private remote still at old snapshot (78/96 earlier files plus changes); upload not done | Upload archives or run `PUSH=1 bash scripts/sync-private-backup.sh` with GitHub credentials |
| Public release preparation (README, templates, release docs) | VERIFIED | VERIFIED | Release files ready; public branch pushed and merged to `main` | None |
| LICENSE selection | VERIFIED | VERIFIED | MIT `LICENSE` added with owner approval; fonts are SIL OFL 1.1 and keep their own terms | None |
| Android owner guide and project memory | VERIFIED | VERIFIED | Documents exist in `docs/` and `.project/` | None |
| No secrets, databases, keys, logs or archives in reviewed source | VERIFIED | VERIFIED | Archive and backup scripts scan and refuse sensitive files; scan clean | Never commit secrets |

## Overall release readiness

- **Local release candidate:** 0.1.0, tests pass locally (panel suite, VPS Hunter UI 12/12, Worker tests pass, standalone package verified).
- **VPS installer:** `install.sh` added for Linux VPS (systemd/Docker) with `--setup-mode token|open`; local test-root checks (including full test-root install from the GitHub archive, open-mode assertions and a fake-Docker CLI flow) pass, while real VPS systemd startup, real Docker-mode install and the new CI installer step are not yet verified.
- **Oracle Cloud Always Free stack:** `*.tf` + `cloud-init.yaml` validated locally only; no live Oracle deployment, cloud-init run, Caddy direct-IP HTTPS issuance or OCI VLESS traffic test; not marked verified.
- **Release candidate with live Railway verification.** Remaining verification gaps:
  1. Docker build and compose health/persistence are verified by GitHub CI and live Railway deploy (local sandbox still has no Docker).
  2. Real VPS Xray/SSH behavior is `PARTIAL` (simulator only, T-021); remote `xray-apply.sh` temp-extension fix is separate.
  3. Railway cloud dashboard, local Xray node and full one-click template runtime flow verified live 2026-12-25; Oracle, Render and Lucity were not tested live (Oracle validated locally; Render/Lucity docs only).
  4. Private external backup is incomplete until the new archives are uploaded/pushed and verified.
  5. LICENSE is MIT since 2026-12-25; the public release is merged to `main`. The Oracle installer + stack are on local branch `feature/vps-installer` and not pushed/merged yet.
