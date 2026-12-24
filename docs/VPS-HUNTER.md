# VPS Hunter — separate product notes

VPS Hunter finds free and cheap VPS / cloud offers. It is not part of TERMINAL Panel.
Do not merge its code or deployment into the public `terminal-panel` repository.

## Current location and state

VPS Hunter lives in the workspace root. It was not moved or changed in this session.

- Frontend: `index.html`, `styles.css`, `app.js`, `starters.js`, `_redirects`
- Server/API: `server.js`, `api/search.js`, `lib/*`, `sites/worker.js`, `sites-dist/`
- Hosting config: `deploy.json`, `netlify.toml`, `netlify/`
- Build and tests: `scripts/build-sites.js`, `scripts/test-sites-worker.mjs`,
  `scripts/load-test.js`, `scripts/test-terminal-providers.cjs`, `scripts/test-terminal-ui.cjs`
- Media: `terminal-logo.webp`, `downloads/`, tutorial files

Existing quality: Persian RTL and English toggle, local search cache, rate limit, request
coalescing, timeouts, fallback starter list, pagination, filters, two-language cards,
unverified badges, accessibility basics, terminal visual theme.

## Honest limits

- Offers, prices and starter data are not independently verified; search snippets can be stale.
- It does not guarantee every provider; trials, credits and permanently free plans are separated
  in the data model but still need manual checking against official provider pages.
- No account creation automation, no trial abuse, no API keys in client code.

## Future independent repository `vps-hunter`

Not created. Needs owner approval. A source-only copy would include:

```
index.html  styles.css  app.js  starters.js  server.js  package.json  package-lock.json
api/  lib/  sites/  netlify/  scripts/  downloads/
netlify.toml  _redirects  deploy.json  .env.example
README.md  CHANGELOG.md  HANDOFF.md  TEST-REPORT.md
```

Exclude: `.env`, `.wrangler/`, `node_modules/`, `sites-dist/` (build output),
`*.zip` archives (including `project.zip` and older deployment zips), `*.mp4` if large.
Keep `TAVILY_API_KEY` only as a host secret.

Before the move, review the starter list and provider links in `starters.js` and
`scripts/test-terminal-providers.cjs`, then split shared docs so each repo documents its own product.
