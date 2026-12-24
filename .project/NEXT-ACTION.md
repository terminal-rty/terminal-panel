# NEXT-ACTION

Checkpoint: 2026-12-24, source archives + CI readiness + owner docs on `feature/phase4-completion`
(local only). Latest recorded code/docs commits: `59d8445`, `579ebf4`, `488a7af`; memory commit on top.

## Next safe steps (no owner permission needed)

1. In an environment with Docker (or after owner-triggered CI): run `docker build -t terminal-panel .`,
   `docker compose up -d --build`, check `GET /login.html` = 200 and the health status; then update
   `.project/TEST-STATUS.md`, `KNOWN-ISSUES.md`, `docs/DOCKER.md`, `docs/CI.md`, `TEST-REPORT.md` (T-023).
2. When VPS Hunter changes are deployed: run `npm ci --ignore-scripts` at root, then `npm run build:sites`
   so `sites-dist/` matches updated `app.js`/`index.html` (no deploy without approval).
3. After any source change: rebuild archives (`bash scripts/build-source-archives.sh`) and re-run
   `bash scripts/verify-standalone.sh`; update SHA-256 values in `.project/PROJECT-STATE.md` and
   `CHANGELOG.md` if the archive changes.
4. Re-run the secret scan in `scripts/sync-private-backup.sh` only if tracked source changed.

## Needs owner action

1. Choose a LICENSE (not selected without approval).
2. External private backup (T-025): upload `exports/terminal-panel-source.zip` and
   `exports/vps-hunter-source.zip` (plus manifests) to the private repo via GitHub web, or run
   `PUSH=1 bash scripts/sync-private-backup.sh` on a machine with GitHub credentials; then verify
   blob SHAs / archive checksums independently. Until then the external backup is incomplete.
3. Trigger official CI after reviewing the diff: push branch/open a PR to `main`, or Actions ->
   `TERMINAL panel CI` -> Run workflow (`docs/CI.md`). Review the two job results.
4. Approve pushing the release candidate to the public repo and preparing the clean release tree
   (`docs/RELEASE.md`).
5. Provide a test VPS for T-021 if real-server verification is wanted.
6. Optional: create a test deployment on Railway/Render/Lucity (costs/trial limits apply), then record
   live results; approve a separate `vps-hunter` repository later (not created).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim Docker, GitHub Actions, live hosting or real-VPS behavior passed unless it actually ran.
- Do not commit `exports/` or archives; do not publish private workspace docs (`.project/`).
