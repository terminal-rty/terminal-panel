# Versioning

Two separate products live in this workspace. They have independent version numbers.

| Product | Version source | Current version |
| --- | --- | --- |
| TERMINAL Panel (`panel/`) | `VERSION`, `panel/package.json`, `panel/package-lock.json` | `0.1.0` (release candidate) |
| Free VPS Hunter (root site + Worker/API) | root `package.json`, root `package-lock.json` | `1.4.0` (last entry in `CHANGELOG.md`) |

## Rules

- The root `VERSION` file belongs to TERMINAL Panel only. Free VPS Hunter does not use it.
- Free VPS Hunter root `package.json` and `package-lock.json` must show the same version.
  They were inconsistent before 2026-12-24 (`package.json` 1.3.1, `package-lock.json` 1.1.0,
  changelog 1.4.0). They are now both `1.4.0`; older changelog entries 1.0.0 through 1.3.1 are kept.
- TERMINAL Panel version appears in `VERSION`, `panel/package.json`, `panel/package-lock.json`,
  the dashboard and Settings -> About (read from `panel/package.json` through `GET /api/meta`).
- A version number of one product never implies a version of the other product.
- Do not downgrade a product version to match the other product.
- Historical version entries in `CHANGELOG.md` are not rewritten or removed.

## Current consistency check

- `VERSION` = `0.1.0`; `panel/package.json` = `0.1.0`; `panel/package-lock.json` = `0.1.0`.
- Root `package.json` = `1.4.0`; root `package-lock.json` = `1.4.0`; latest VPS Hunter changelog entry = `1.4.0 (preview)`.
- TERMINAL Panel and Free VPS Hunter stay separate. The VPS Hunter `1.4.0` entry says "on preview";
  it is kept as preview history and is not a TERMINAL Panel release.
