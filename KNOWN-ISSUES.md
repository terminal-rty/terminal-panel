# KNOWN-ISSUES

The full project-memory list is in `.project/KNOWN-ISSUES.md`. This file is the short public view.

- Real VPS behavior (SSH, Xray install and apply) is tested only with a local simulator.
- Docker image build and GitHub Actions were not executed in the authoring environment (no Docker).
- UI and responsive browser tests skip when Playwright Chromium is not installed.
- Restore over a live database is not available in the web UI by design. Use `panel/scripts/restore.mjs` with the panel stopped.
- PWA install support is not implemented (deferred; see `.project/DECISIONS.md`).
- VPS Hunter offer data is not independently verified; snippets can be stale. VPS Hunter is a separate product and is not included in the TERMINAL Panel release tree.
