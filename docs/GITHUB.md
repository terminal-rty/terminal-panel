# GitHub labels and milestones (documentation only)

These are suggestions. Nothing was created on GitHub; the owner must approve changes.

## Labels

| Label | Color | Use |
| --- | --- | --- |
| `bug` | `d73a4a` | Something does not work |
| `enhancement` | `a2eeef` | New or improved behavior |
| `documentation` | `0075ca` | Docs only |
| `security` | `b60205` | Security related |
| `good first issue` | `7057ff` | Small and clear task |
| `help wanted` | `008672` | Owner wants help |
| `priority: high` | `fbca04` | P0/P1 work |
| `blocked` | `000000` | Needs owner action or missing environment |
| `area: panel` | `1d76db` | TERMINAL Panel |
| `area: vps-hunter` | `5319e7` | VPS Hunter (separate product) |

## Milestones

| Milestone | Goal |
| --- | --- |
| `0.1.0` | First verified local release: Stage 1-4 + B, Phase 1-2 UI, logs pagination, backup management |
| `0.2.0` | Packaging verified (Docker build, CI run), hosting checks, PWA decision |
| `1.0.0` | Public release after real VPS verification and owner-approved public repo update |

## Public release structure

See `docs/RELEASE.md`. Templates are in `.github/ISSUE_TEMPLATE/` and
`.github/pull_request_template.md`. Never publish private workspace docs (`.project/`).

## CI and versioning

- CI workflow: `.github/workflows/terminal-panel-ci.yml` (status UNVERIFIED until it runs on GitHub).
  Owner trigger steps: `docs/CI.md`.
- Independent product versions: `docs/VERSIONING.md` (TERMINAL Panel `0.1.0`, Free VPS Hunter `1.4.0`).
