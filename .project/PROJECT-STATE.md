# PROJECT-STATE — verified checkpoint (2026-12-25, pushed + CI green)

## Local host Xray feature branch (2026-12-25, local only)

- Branch: `feature/local-xray-host` (from `main` @ `0104982`). No push, no deploy.
- Goal: PaaS (Railway/Lucity) self-hosted local node Xray management next to SSH servers.
- Phase 1 DONE (commit `c0667c9`): schema migration v4 (`servers.transport` default `ssh` / `local`),
  `ServerService` local transport without SSH credentials, `LocalRunner` allowlisted local exec,
  and `panel/test/local-runner.test.js` (migration, local server API, runner, exec limits, env flags).
  Verification: `NODE_ENV=test node --test test/local-runner.test.js` 5/5 pass.
- Phase 2 DONE (local commit): `ProcessManager` (PID/log/backoff/reattach/reconcile, detached children),
  local script templates (`xray-install-local.sh`, `xray-apply-local.sh`, `xray-stats-local.sh`),
  `RunnerService` SSH/local routing, `XrayService` session factory + local preflight/apply/start/stats,
  app wiring and `/api/meta` local Xray status; `localXrayBin` now derives from `TERMINAL_LOCAL_XRAY_DIR`.
  Added `panel/test/process-manager.test.js` (4/4 pass) and `panel/test/local-xray.test.js` (3/3 pass:
  fake xray binary AUTO install/apply/process/stats, PRO apply, panel restart adoption, disabled mode,
  script validation).
- Phase 3 DONE (local commit): UI local transport option hiding SSH fields, optional public host,
  local badge/chips in server cards, About local Xray status/process rows, fa/en strings, browser UI
  subtest added; Docker image installs `bash`/`curl`/`unzip`/`ca-certificates`, compose exposes
  `TERMINAL_LOCAL_XRAY`/`TERMINAL_LOCAL_XRAY_PORT`; docs updated (`docs/HOSTING.md`,
  `docs/CLOUD-HOSTING.fa.md`, `docs/CONFIGURATION.md`, `docs/DOCKER.md`); CI syntax + test list updated.
- Verification (local, Node v22.13.1): `cd panel && npm test` -> 50 tests, **48 passed, 2 skipped, 0 failed**
  (the 2 skips are Chromium `ui.test.js`/`responsive.test.js`; `npx playwright install chromium`
  failed locally with server connection error). Backend test command including all new local suites
  passed 48/48. `node --check` for `lib/*.js` and `public/*.js` and `bash -n` for local scripts passed.
- Not run / unverified: browser UI + responsive tests locally (Chromium download failed), GitHub CI
  for this branch (no push; owner approval needed), live Railway/Lucity deployment and real TCP Proxy.
- Status: `READY_FOR_REVIEW` on `feature/local-xray-host`; no push, no deploy.

## Repository

- Local workspace: `/workspace/chats/1edde70beabcfc50cc03ed13`
- Branch: `feature/phase4-completion` (from `dev/phase2-ui-ux` @ `fed4e97`).
- Commit history (local only): `9f0b1c4` (panel logs/backup/packaging), `12f6cab` (docs/public release
  files), `d84d0c3` (phase 4 checkpoint), `788662f` (panel tests), `324789d` (VPS Hunter gate a11y),
  `214b297` (RC docs, PWA review, backup sync helper), `59d8445` (VPS Hunter version 1.4.0 alignment),
  `579ebf4` (CI workflow + source archive scripts), `488a7af` (installation/CI/cloud/acceptance/Android docs).
  Memory update commit follows on top.
- Pushed 2026-12-25: branch `feature/phase4-completion` (tip `4dddedf`) on public repo
  `terminal-rty/terminal-panel`; pull request #1 merged into `main` with owner approval on 2026-12-25
  (merge commit `2ddd96e`); main CI run `51761914862` triggered by the merge.
- History notes: the workflow file was kept out of the git push because the fine-grained token has no
  `workflow` scope; it was added to the branch with the connected GitHub app as commit `63c6049`.
  Merge commit `4dddedf` connects the branch to the old public `main` history (`cc5e79b`) so the PR
  can be opened; the release tree is unchanged.
- CI: `TERMINAL panel CI` run `51759877196` (pull_request, `feature/phase4-completion`):
  **both jobs success** — `Test and build check` and
  `Docker build, startup, health and persistence check`.
  https://github.com/terminal-rty/terminal-panel/actions/runs/51759877196
- Private backup synced: `terminal-rty/terminal-workspace-backup` `main` at `78b4611`; snapshot commit
  `b410952` with 141 source-only files, plus `.github/workflows/terminal-panel-ci.yml` added through
  the GitHub app. Compared with local `HEAD`: only excluded paths differ (`.wrangler/`, `downloads/`,
  screenshots, `panel/preview/`, archives, `.github` templates). No deploy, no merge to `main`.

## Products and independent versions

| Product | Location | Version | State |
| --- | --- | --- | --- |
| TERMINAL Panel | `panel/` | `0.1.0` (`VERSION`, `panel/package*.json`) | Release candidate; standalone package verified |
| Free VPS Hunter | root (`app.js`, `styles.css`, `api/`, `lib/`, `sites/`) | `1.4.0` (root `package*.json`, `CHANGELOG.md`) | Working; gate a11y fix source-side only; `sites-dist/` not rebuilt |

Version rules and old inconsistency (root package 1.3.1, lock 1.1.0, changelog 1.4.0) are recorded
in `docs/VERSIONING.md`.

## Verified this pass

- `bash scripts/build-source-archives.sh`:
  - `exports/terminal-panel-source.zip` — 101 files, about 621K.
  - `exports/vps-hunter-source.zip` — 32 files, about 540K.
  - Archive SHA-256 values: `exports/SHA256SUMS.txt` (read it after each rebuild; hashes are not embedded here to avoid a circular hash).
  - Each has `MANIFEST.sha256` inside, a `.manifest.txt` with metadata/checksums next to it, and
    `exports/SHA256SUMS.txt`. `unzip -t` OK; all checksums verified; required files present; no
    secrets/databases/keys/logs/archives/dependencies; `exports/` is git-ignored.
- `bash scripts/verify-standalone.sh`: PASSED. Extracted panel archive to temp dir, `npm ci` from
  lockfile (10 packages), syntax checks, 51/51 tests pass (incl. Chromium UI 14/14, responsive),
  isolated startup, static assets 200, setup HTTP 201, SIGTERM exit 0, data dir 700, master.key 600,
  owner persisted after restart.
- `node scripts/test-sites-worker.mjs`: ALL PASSED.
- Version consistency script: CONSISTENT (VPS Hunter 1.4.0; TERMINAL Panel 0.1.0).
- `node --check app.js scripts/test-terminal-ui.cjs`: passed.
- GitHub Actions CI: VERIFIED on GitHub-hosted runners (run `51759877196`), both jobs green.
  Local sandbox still has no Docker; Docker behavior is verified through the CI `docker` job.
- Earlier verified (unchanged code): panel 51/51 with Chromium (`214b297`); VPS Hunter browser UI
  12/12 with mocked search API; persistence/rollback/hosting-env tests.

## Deliverables this pass

- Scripts: `scripts/build-source-archives.sh`, `scripts/verify-standalone.sh`.
- CI: `.github/workflows/terminal-panel-ci.yml` (backend, Chromium, responsive, Docker build, non-root,
  compose health, setup, restart + persistence, cleanup; `workflow_dispatch`).
- Docs: `docs/INSTALLATION.md` (expanded, explicitly no installer/one-command install), `docs/CI.md`
  (owner trigger steps), `docs/CLOUD-HOSTING.fa.md` (Persian; Railway/Render/Lucity verified sources),
  `docs/ACCEPTANCE-MATRIX.md` (all requirements, honest statuses), `docs/ANDROID-OWNER-GUIDE.fa.md`,
  `docs/VERSIONING.md`; updated `docs/HOSTING.md`, `docs/VPS-HUNTER.md`, `docs/GITHUB.md`,
  `docs/RELEASE.md`, `README.md`, `README.fa.md`, `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md`.
- `.project/*` updated. Source archives exist only in `exports/` (local workspace, not committed).

## Known limits / blockers

- T-021 real VPS: BLOCKED (no real VPS).
- T-023 Docker build/compose: VERIFIED by CI run `51759877196` (build, non-root, compose health,
  setup, restart persistence, cleanup).
- T-025 private backup remote: DONE (`78b4611`); local archives remain in `exports/`.
- LICENSE is MIT (`LICENSE`, owner decision 2026-12-25); separate `vps-hunter` repo not created.
- Live cloud hosting (Railway/Render/Lucity): DOCUMENTED/PARTIALLY_SUPPORTED, not VERIFIED; no accounts,
  purchases or deployments.
- No automated installer or one-command installer exists by design; docs only.
- PWA deferred (`docs/PWA-REVIEW.md`); VPS Hunter `sites-dist/` not rebuilt.
