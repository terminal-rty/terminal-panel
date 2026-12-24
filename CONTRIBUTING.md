# Contributing

Thank you for your interest. This project is maintained by terminal-rty.

## Ground rules

- Keep the two products separate: TERMINAL Panel (`panel/`) and VPS Hunter (root).
- Preserve existing features, the TERMINAL identity and both languages (Persian/English).
- Never commit `.env`, databases, keys, logs, archives or runtime data.
- Never weaken authentication or add default accounts.
- Do not expand server-control, tunneling or remote-execution features.

## Development

1. Create a branch: `feature/...`, `fix/...` or `docs/...`.
2. Make small, focused changes.
3. Run the checks:
   ```
   cd panel && npm test
   node scripts/test-sites-worker.mjs     # for VPS Hunter Worker changes
   ```
4. Report passed, failed and skipped tests honestly.
5. Open a pull request with a short reason for the change.

Do not force-push. Do not push to `main` directly.
