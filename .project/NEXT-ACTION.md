# NEXT-ACTION

Checkpoint: 2026-12-25, pushed `feature/phase4-completion` (tip `4dddedf`), PR #1 open,
CI run `51759877196` green, private backup at `78b4611`.
Fine-grained token `GITHUB_PUSH_TOKEN`: contents write works on both repos; it cannot change
workflow files and cannot create pull requests (403). Use the connected GitHub app for those.

## Next safe steps (no owner permission needed)

1. Wait for owner decision on PR #1 (merge to `main` only with explicit approval).
2. When VPS Hunter changes are deployed: run `npm ci --ignore-scripts` at root, then `npm run build:sites`
   so `sites-dist/` matches updated `app.js`/`index.html` (no deploy without approval).
3. After any source change: rebuild archives (`bash scripts/build-source-archives.sh`), re-run
   `bash scripts/verify-standalone.sh`, and re-run `PUSH=1 bash scripts/sync-private-backup.sh`
   (it skips `.github/workflows/`; the workflow file stays in the backup repo through the app).
   CI runs again automatically on the PR after a push (docs-only pushes also re-run it).

## Needs owner action

1. Choose a LICENSE (not selected without approval).
2. Review and merge PR #1 (https://github.com/terminal-rty/terminal-panel/pull/1) if the release
   should go to `main`; CI is green. Nothing is merged automatically.
3. Optional: add `Workflows: Read and write` and `Pull requests: Read and write` to the token if
   future workflow or PR changes should go through git/API instead of the GitHub app.
4. Provide a test VPS for T-021 if real-server verification is wanted.
5. Optional: create a test deployment on Railway/Render/Lucity (costs/trial limits apply), then record
   live results; approve a separate `vps-hunter` repository later (not created).

## Do not repeat

- Do not redo completed development phases or general audits.
- Do not claim Docker, GitHub Actions, live hosting or real-VPS behavior passed unless it actually ran.
- Do not commit `exports/` or archives; do not publish private workspace docs (`.project/`).
