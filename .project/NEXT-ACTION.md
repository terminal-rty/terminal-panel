# NEXT-ACTION

Checkpoint: 2026-12-24, release candidate 0.1.0 on `feature/phase4-completion` (local only).

## Next safe steps (no owner permission needed)

1. In an environment with Docker: run `docker build -t terminal-panel .`, `docker compose up -d --build`,
   check `GET /login.html` = 200 and the health status; then update `.project/TEST-STATUS.md`,
   `KNOWN-ISSUES.md`, `docs/DOCKER.md` with real results (T-023).
2. When VPS Hunter changes are deployed: run `npm run build:sites` so `sites-dist/` matches the
   updated `app.js`/`index.html` (not done here; do not deploy without approval).
3. Optional: add a GitHub Actions run confirmation after the owner pushes the branch.

## Needs owner action

1. Choose a LICENSE (not selected without approval).
2. Private backup (T-025): upload the 18 large/binary files and latest changes via GitHub web UI, or run
   `PUSH=1 bash scripts/sync-private-backup.sh` on a machine with GitHub credentials and a clone path.
3. Approve pushing the release candidate to the public repo and preparing the clean release tree
   (`docs/RELEASE.md`).
4. Provide a test VPS for T-021 if real-server verification is wanted.
5. Approve a separate `vps-hunter` repository later (not created).

## Do not repeat

- Do not redo the Phase 1/Phase 2 audits.
- Do not re-run the secret scan on the snapshot unless files changed.
- Do not claim Docker, live hosting or real-VPS behavior passed unless it actually ran.
