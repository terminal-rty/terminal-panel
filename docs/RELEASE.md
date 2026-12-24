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
docs/                       INSTALLATION, DOCKER, CONFIGURATION, TROUBLESHOOTING,
                            UPGRADE, ROLLBACK, BACKUP, RESTORE, RECOVERY, HOSTING
.github/ISSUE_TEMPLATE/bug_report.yml
.github/ISSUE_TEMPLATE/feature_request.yml
.github/pull_request_template.md
.github/workflows/terminal-panel-ci.yml
terminal-logo.webp          (the panel serves /assets/terminal-logo.webp)
```

Exclude from the public tree: `.project/`, `project.zip`, archives, `.wrangler/`, `panel/data/`,
`panel/preview/` if you do not want preview screenshots, VPS Hunter files, and any real config.

## Files to create before the first public push (not created here)

- `README.fa.md` Persian overview, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`.
- `.github/ISSUE_TEMPLATE/*.yml` and `.github/pull_request_template.md`.
- Review the font licenses (`panel/public/fonts/README.md`, SIL OFL 1.1) and add a `LICENSE` file
  of the owner's choice.

These text files were left out here because the public layout was not reviewed against the
remote repository, and the owner must approve the public release.

## Branch names and Git rules

- Branches: `feature/...`, `fix/...`, `docs/...`, `release/...`.
- Never force-push. Never overwrite unrelated remote work. Never merge automatically into `main`.
- No runtime files, logs, databases, keys or private workspace docs in the public repo.
- No push was made in this session. Owner approval is needed.
