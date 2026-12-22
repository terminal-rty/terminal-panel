# TERMINAL update — test report

Tests performed locally with Node 24, Chromium and mocked Tavily/API responses:

- `node --check app.js` — passed.
- `npm run build:sites` — passed.
- `node scripts/test-sites-worker.mjs` — all checks passed, including missing key, mocked live results, bad key, cache, limits, fallbacks and static asset list.
- `npm run load-test` — all checks passed: 100 concurrent users, request coalescing, cache, rate limiting and slow upstream fallback.
- `node scripts/test-terminal-providers.cjs` — passed: unknown provider, Persian, deduplication, credit/trial distinction, unverified starter status, review-list rejection.
- `node scripts/test-terminal-ui.cjs` — passed using mocked results: starter count, duplicates, two results, 55 results, pagination, filters, two languages, independent details, zero results, server failure, cancel and actual 15-second client timeout. Desktop and 390px mobile pages were rendered and inspected.

Not tested: live Tavily with real credentials, live provider offers, existing hosted site, production deployment and individual provider verification. Search snippets can be outdated or point to a third-party page. The extraction does not reliably find the underlying official provider from comparison articles, and search does not guarantee complete internet coverage. Offer conditions and the historical starter list require manual validation against official provider sites. No production deployment was made.
