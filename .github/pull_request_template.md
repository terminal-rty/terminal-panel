## Reason

What problem does this change solve? One or two sentences.

## Changes

- 

## Product check

- [ ] Only TERMINAL Panel (`panel/`) or its docs are touched. VPS Hunter is separate.
- [ ] Existing features and API contracts stay backward compatible.
- [ ] No `.env`, database, key, log or archive is included.
- [ ] Database schema change is documented in `CHANGELOG.md` (or there is none).

## Verification

- [ ] `cd panel && npm test` — passed / failed / skipped:
- [ ] `node scripts/test-sites-worker.mjs` (if VPS Hunter changed):
- [ ] `node --check` on changed scripts.
- [ ] UI checked at 320-1920px (or say it was not checked).

## Notes

Anything the reviewer should know. Do not include secrets.
