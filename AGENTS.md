# AGENTS.md — Engineering Rules for AI Sessions

These rules apply to every future development session on this project.

## Before you work

- Read `.project/MASTER-PLAN.md`, `.project/PROJECT-STATE.md`, `.project/NEXT-ACTION.md`,
  `.project/TASK-QUEUE.md`, `.project/KNOWN-ISSUES.md`, `.project/DECISIONS.md`,
  `.project/TEST-STATUS.md` and `.project/RELEASE-CHECKLIST.md` first.
- Resume from the last verified checkpoint in `.project/PROJECT-STATE.md`; do not repeat
  completed audits or plans.
- After a meaningful milestone, update `PROJECT-STATE.md`, `TASK-QUEUE.md`, `TEST-STATUS.md`,
  `KNOWN-ISSUES.md` and `NEXT-ACTION.md`. Mark a task DONE only with evidence.
- Release and packaging docs live in `docs/`; package guidance in `compose.yaml` and `Dockerfile`.

## Project identity

- Two products share this repository:
  - Free VPS Hunter (root): HTML/CSS/JS search site plus Cloudflare Worker/Netlify backend.
  - TERMINAL panel (`panel/`): independent Node.js VPS/VPN management panel, port 4100.
- Keep the two products separate. Do not mix their code, configs or deployment.
- Versions are independent: TERMINAL Panel uses `VERSION` / `panel/package*.json` (`0.1.0`);
  Free VPS Hunter uses root `package*.json` (`1.4.0`). See `docs/VERSIONING.md`. Never downgrade one
  product to match the other.

## Permanent rules

1. Preserve all existing working features.
2. Preserve the existing visual identity (green/black glassmorphism for TERMINAL; terminal theme for VPS Hunter).
3. Do not rewrite the project from scratch.
4. Do not introduce unnecessary frameworks.
5. Do not remove existing user changes.
6. Do not overwrite uncommitted work.
7. Do not expose credentials or private data.
8. Do not use `git add -A` indiscriminately.
9. Do not perform destructive Git operations.
10. Do not force-push.
11. Do not deploy to production.
12. Do not publish new files to public repositories.
13. Do not modify production infrastructure.
14. Do not access external servers.
15. Do not change VPN protocols or networking behavior during foundation phases.
16. Do not claim success without verification.
17. Make reasonable routine engineering decisions independently.
18. Ask the owner only when an important decision, permission, paid service or irreversible action is required.

## Security rules

- Never commit `.env`, `panel/.env`, `panel/data/`, keys, databases, logs, archives, `project.zip`,
  or `exports/` (source archives live there, ignored by git; rebuild with `scripts/build-source-archives.sh`).
- Never print secret values in logs, tests or chat.
- Never create default admin accounts with known passwords (no admin/admin).
- First-run setup requires a setup code and an owner-chosen password.
- Store server secrets encrypted at rest (AES-256-GCM).
- Validate backup integrity before restore.
- Separate master key from backup archives.

## Git rules

- Work on a dedicated local branch.
- Stage only explicitly reviewed source files.
- Commit messages: 1-2 sentences, reason for change, footer with attribution.
- Do not push unless the owner asks.

## Testing rules

- Run `cd panel && npm test` before finishing panel changes.
- Run `node scripts/test-sites-worker.mjs` for VPS Hunter Worker changes.
- Report passed/failed/skipped counts honestly.
- Do not claim GitHub Actions or Docker builds passed unless executed; CI status is UNVERIFIED
  until it runs on GitHub (`docs/CI.md`).
- Verify the standalone package after packaging changes: `bash scripts/verify-standalone.sh`.

## Documentation

- Update `CHANGELOG.md`, `HANDOFF.md`, `TASKS.md`, `ROADMAP.md` for significant changes.
- Keep documentation aligned with actual behavior.
- For UI polish/minimal redesign, admin-login styling, or bug/lag work, use the ready-to-copy
  prompt and constraints in `docs/UI-REDESIGN-PROMPT.md`; preserve features, security, RTL/LTR,
  themes and existing tests.