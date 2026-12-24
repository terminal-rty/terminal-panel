# Public release preparation (Phase 10)

The existing public repository is `https://github.com/terminal-rty/terminal-panel`.
This workspace contains both TERMINAL and VPS Hunter. Do not mirror the whole workspace.

## Standalone TERMINAL release tree

A clean public release should contain only:

```
panel/                      TERMINAL Panel application, tests, public UI, local fonts
Dockerfile
compose.yaml
VERSION
.env.example (safe names only; panel/.env.example)
.gitignore  .dockerignore
README.md  README.fa.md  CONTRIBUTING.md  CODE_OF_CONDUCT.md  SECURITY.md
SUPPORT.md  CHANGELOG.md  LICENSE (owner choice)
docs/                       INSTALLATION, DOCKER, CI, CONFIGURATION, TROUBLESHOOTING,
                            UPGRADE, ROLLBACK, BACKUP, RESTORE, RECOVERY, HOSTING,
                            CLOUD-HOSTING.fa, VERSIONING
.github/ISSUE_TEMPLATE/bug_report.yml
.github/ISSUE_TEMPLATE/feature_request.yml
.github/pull_request_template.md
.github/workflows/terminal-panel-ci.yml
terminal-logo.webp          (the panel serves /assets/terminal-logo.webp)
```

Exclude from the public tree: `.project/`, `project.zip`, archives, `.wrangler/`, `panel/data/`,
`panel/preview/` if you do not want preview screenshots, VPS Hunter files, and any real config.

## Files ready before the first public push (created locally, not pushed)

- `README.fa.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `KNOWN-ISSUES.md`,
  `RELEASE-CHECKLIST.md`, `docs/PWA-REVIEW.md`, `docs/HOSTING.md`, `docs/RELEASE.md`.
- `.github/ISSUE_TEMPLATE/*.yml` and `.github/pull_request_template.md`.
- Add `docs/INSTALLATION.md`, `docs/DOCKER.md`, `docs/CONFIGURATION.md`, `docs/TROUBLESHOOTING.md`,
  `docs/BACKUP.md`, `docs/RESTORE.md`, `docs/UPGRADE.md`, `docs/ROLLBACK.md`, `docs/RECOVERY.md`
  to the release tree (they are in the workspace `docs/` folder).
- Still open: add a `LICENSE` file of the owner's choice (font licenses are SIL OFL 1.1,
  see `panel/public/fonts/README.md`).

Release-candidate status (2026-12-24): `VERSION` = `panel/package.json` = `0.1.0`; database schema unchanged
(1-3). Panel tests: 51/51 pass with Chromium; isolated package verified from the source archive. Free VPS
Hunter has its own version `1.4.0` (`docs/VERSIONING.md`). Docker build and CI are still unverified
(`docs/CI.md`). The owner must approve the public push and choose a LICENSE; nothing was pushed in this session.

Do not include `.project/`, `scripts/sync-private-backup.sh`, `.wrangler/`, `downloads/`, zip archives or
the tutorial video in the public repo unless the owner explicitly wants them.

## Branch names and Git rules

- Branches: `feature/...`, `fix/...`, `docs/...`, `release/...`.
- Never force-push. Never overwrite unrelated remote work. Never merge automatically into `main`.
- No runtime files, logs, databases, keys or private workspace docs in the public repo.
- No push was made in this session. Owner approval is needed.
