# CI — GitHub Actions

Status: **VERIFIED** on 2026-12-25 for run `51759877196` on PR #1
(`feature/phase4-completion`): both `Test and build check` and
`Docker build, startup, health and persistence check` passed.
https://github.com/terminal-rty/terminal-panel/actions/runs/51759877196

Later runs `51819398534` (main after PR #8) also passed both jobs. The installer checks added to
the workflow for the VPS installer have **not yet run on GitHub** at the time of writing; the
local fake-Docker test passes, but push the branch and run the workflow before marking the
installer Docker path verified. The systemd service path is only test-root simulated locally and is
not covered by CI.

The workflow runs on `pull_request` to `main`/`master`, on push to `main`/`master`/`dev/*`, and
manually. The fine-grained token used for pushes has no `workflow` scope, so a push that changes this
file is rejected; change it through the GitHub app or a token with `Workflows: Read and write`.

Workflow: `.github/workflows/terminal-panel-ci.yml` (name: `TERMINAL panel CI`).

## What the workflow checks

Job `test` (Node.js 22, `panel/`):

1. `npm ci` from `panel/package-lock.json`.
2. JavaScript syntax check of server, library, public and script files.
3. Backend tests with `node --test`: setup, login/session, users, SSH policy, Xray flows,
   storage, backup, audit pagination/filters, persistence and upgrade/rollback.
4. VPS installer checks in isolated temporary roots: `bash scripts/test-install.sh` validates
   syntax/arguments, generates a test config with mode 600 and key length, preserves config on
   re-run, starts the installed app once (Xray disabled for the smoke test), runs a Docker-mode
   flow against a fake Docker CLI, and tests source archive extraction.
5. Playwright Chromium install (`npx playwright install --with-deps chromium`) and `test/ui.test.js`.
6. Responsive test `test/responsive.test.js` (320-1920px, fa/en, dark/light).

Job `docker`:

1. `docker build -t terminal-panel:ci .`
2. Check that the image runs as a non-root user (`id -u` is not 0).
3. `docker compose up -d --build` with a test-only `TERMINAL_SETUP_TOKEN` (no production credentials).
4. Health check: `GET /login.html` returns 200.
5. Create a test-only owner account in isolated data.
6. `docker compose restart terminal-panel`; check health again, check `/api/setup/status`
   returns `"needsSetup":false` (owner persisted), and check `/data/terminal.db`,
   `/data/master.key` exist inside the container with data directory mode 700.
7. Stop the stack and remove the CI volume (`docker compose down -v`, always runs).
8. Run `sudo bash install.sh --mode docker --source-dir "$PWD"` on isolated test ports, check
   health and `setupMode:token`, verify the env file is mode 600, re-run and verify the env file
   is preserved, then remove the test container/volume and installed files. This tests the real
   Docker mode installer path; systemd service startup on a live VPS is still not covered by CI.

The workflow uses only isolated test data, sets `permissions: contents: read`, never deploys
and never uses real remote servers or secrets.

## How CI was triggered (2026-12-25)

The branch `feature/phase4-completion` was pushed, the workflow file was added with the GitHub app, and PR #1 was opened. The `pull_request` event started the run. For future runs:

1. Review the changed files and commit on the local branch (already done locally).
2. Approve and push the branch to GitHub (or open a pull request from it to `main`).
   `pull_request` runs the workflow; direct pushes run it only for `main`, `master` and `dev/*`.
3. To run it manually without merging: on GitHub open the repository -> **Actions** ->
   **TERMINAL panel CI** -> **Run workflow** -> select the branch -> **Run workflow**
   (button labels may change; the workflow has `workflow_dispatch` enabled for this).
4. Open the run and check both jobs, `Test and build check` and
   `Docker build, startup, health and persistence check`.
5. If a job fails, share the log (not any secret) and fix the cause before release.
6. Mark Docker/CI verified in `.project/TEST-STATUS.md`, `TEST-REPORT.md` and
   `RELEASE-CHECKLIST.md` only after the run is green.

Workflows triggered by a push from a fork or an untrusted branch can run code in CI. Review
the diff before you push or approve a pull request.
