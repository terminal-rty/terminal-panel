# MASTER PLAN — TERMINAL project

Concise, permanent version of the owner's master development directive.
All future sessions must read `.project/` before they change code.

## Identity

- Owner: terminal-rty. Primary language: Persian. Secondary: English.
- Primary product: TERMINAL Panel (`panel/`). Secondary product: VPS Hunter (root).
- Public repo: https://github.com/terminal-rty/terminal-panel
- Private backup repo: terminal-rty/terminal-workspace-backup (source-only snapshot).
- Future separate repo: vps-hunter (not public yet; needs owner approval).
- Keep the two products separate. Do not merge VPS Hunter into the public panel repo.
- Owner device: Android phone. Owner has no VPS now and limited AI credits.
- Prefer concrete completed work over plans or repeated audits.

## Product requirements

- Independent TERMINAL identity; original green/black dark theme and green/white light theme.
- Mobile-first (320-1920px), Persian RTL and English LTR, local Vazirmatn/Space Grotesk/Space Mono fonts.
- Vanilla JS + HTML + CSS frontend, Node.js backend (>= 22.13), SQLite (`node:sqlite`).
- Reliable persistence, clear docs, open-source readiness, no paid infrastructure.

## Permanent rules (summary)

1. Never rewrite the project without technical necessity; never delete owner work.
2. Never replace real functionality with mocks, fake statistics or fake success messages.
3. Never expose, log or commit secrets, runtime databases, keys, logs or archives.
4. Never force-push, do destructive Git operations, publish or deploy automatically.
5. Never purchase services or request secrets in chat.
6. Never weaken authentication. Keep existing API contracts backward compatible.
7. Do not expand server-control, tunneling, remote execution or networking functionality.
8. Test important changes; report passed/failed/skipped honestly.
9. Make ordinary engineering decisions independently; ask only for important permission or irreversible actions.
10. Prefer small logical commits and maintainable solutions; avoid unnecessary dependencies.
11. Mark a task DONE only with evidence. Keep NEXT-ACTION.md current when work stops.

## Phases

1. Foundation and security — DONE (`dev/phase1-foundation`).
2. UI/UX completion — DONE (`dev/phase2-ui-ux`, HEAD fed4e97).
3. Source preservation (private backup) — PARTIAL: local verified source-only archives built (`exports/terminal-panel-source.zip` 101 files, `exports/vps-hunter-source.zip` 32 files, manifests, `SHA256SUMS.txt`); remote private repo still at the old snapshot and needs owner upload/push with credentials, then independent verification.
4. Complete existing application — DONE local: audit pagination/filtering (T-020), backup management (T-022), About details (T-027).
5. Application packaging — docs and compose added; Docker build NOT verified (no Docker here).
6. Cloud compatibility — documented table; env detection covered by tests; no deployment or live host test.
7. Updates and recovery — documentation, VERSION 0.1.0, restart persistence and rollback/recovery tested.
8. VPS Hunter review — structure, docs, Telegram gate accessibility improvement; VPS Hunter version aligned to 1.4.0 independently of TERMINAL 0.1.0 (`docs/VERSIONING.md`); no public repo created; no deploy.
9. Testing and reliability — DONE local: panel 51/51 with Chromium in the isolated standalone package; VPS Hunter Worker and browser UI tests pass; persistence/rollback/hosting-env tests pass.
10. GitHub preparation — README/release docs, templates, CI workflow (backend/Chromium/responsive/Docker/persistence), `docs/CI.md`, `docs/ACCEPTANCE-MATRIX.md`, `docs/ANDROID-OWNER-GUIDE.fa.md` ran green on GitHub Actions (run `51759877196`); branch pushed and PR #1 opened; LICENSE and merge await owner approval.
11. PWA feasibility — reviewed in `docs/PWA-REVIEW.md`; deferred (D-005/D-009), not implemented.
12. Release candidate — 0.1.0 ready locally; installation docs complete; Linux VPS installer `install.sh` added (systemd/Docker; local test-root and fake-Docker checks pass, real VPS systemd and real Docker/CI step unverified); cloud hosting documented (Railway is the only third-party provider; live-verified 2026-12-25, other added providers/Oracle stack removed 2026-12-27); blocked for production by real-VPS (T-021), external backup upload (T-025), live installer verification (T-041) and owner approvals (push, separate repo).

## Safety limits

- The installer never changes firewall, iptables or routing/network rules; root installs happen only when the owner runs `install.sh` on their server.
- Never claim Docker, GitHub Actions or real-VPS behavior passed unless it ran.
- Do not cache auth/private API data in any future PWA work.
