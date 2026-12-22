# TERMINAL — current handoff (2026-12-21)

This addendum supersedes conflicting historical statements below. The original Free VPS Hunter architecture, API contract, Sites adapter, rate limit, three cache layers, rotating Tavily batches, local server, and starter list remain in place. No deployment is performed by this package.

## Frontend and assets

- `index.html`, `styles.css`, `app.js`, `starters.js`, `terminal-logo.webp` and `free-vps-hunter-tutorial.mp4` are the public assets copied to `sites-dist/public/` by `npm run build:sites`. The existing tutorial is retained and served by the local server as well.
- The counter displays the count of unique provider identities in the current response (including actual starter or stale fallback entries), independently of filters. Search status does not invent progress. A successful empty response stays empty. Results are compact independently expandable rows.
- The supplied logo is optimized locally and used as a faint proportional background. Motion respects reduced-motion preferences.
- Historical starter data and search snippets are **not verified**. Badges and details are leads, not authoritative facts, and may be stale, inconsistent, or refer to different plans. Unknown fields and verification dates are shown as unknown; users must check the provider's own site. No independent provider verification was performed. A search result link may still be a third-party page; automated official-site identification from comparison articles is not guaranteed.
- Existing provider offers can change. Refresh and validate the starter list against official sources before relying on its claims. Never treat a free trial as a permanent plan merely because it is free.

## Search, limits and costs

The first rotating batch includes diverse English and Persian phrases; subsequent batches rotate through additional terms. The default batch size is 8. Advanced Tavily requests are estimated at two credits each, so a full batch uses approximately 16 credits; confirm actual billing with Tavily. The D1 credit guard only operates when the optional DB binding is configured; without it, a cursor exists only in per-isolate memory and can reset. Caches may delay new discoveries. A configurable maximum of 500 web providers prevents unbounded accumulation. Neither complete coverage nor current offer accuracy is guaranteed.

The edge cache key has been bumped to v6 for the changed search behavior. Keep deploying through the existing Sites build. The build does not embed an API key. Do not deploy without the site owner's authorization.

## Environment and testing

`TAVILY_API_KEY` is the only setting required for live discovery; configure it privately via the deployment platform for preview and production. Without it the actual starter fallback is shown. `TAVILY_ENDPOINT` is only for tests. Optional configuration defaults are in `.env.example`; on Sites, only the settings explicitly copied in `sites/worker.js` take effect at runtime. Do not upload a real `.env` or local state. No actual key or live Tavily account is needed for offline tests.

Run `node --check app.js`, `npm run build:sites`, `node scripts/test-sites-worker.mjs`, `npm run load-test` and `node scripts/test-terminal-providers.cjs`. Optional UI regression: install Playwright and Chromium separately, start the local app on port 3099, then run `node scripts/test-terminal-ui.cjs`; set `CHROMIUM_PATH` if needed. It uses mocked API responses, not live Tavily. Platform-wide deployment and real-provider terms require separate user-authorized verification.

---

# Free VPS Hunter — Handoff Guide

This file is for the next AI (or developer) who will change this project.
Read it fully before you edit anything.

---

## 1. What the project does

Free VPS Hunter is a single-page website. A visitor presses one button
(«جستجو کن» / "Search Now"). The page calls `/api/search`. The server
searches the web with Tavily for free and cheap VPS / cloud offers, cleans
the results, removes duplicates, and returns a list of providers. The page
shows them as terminal-style cards with colored badges, filters and a search box.

- The interface supports **Persian (RTL) and English (LTR)** via a toggle at the
top of the page (persisted in localStorage). Persian is the default.
- Provider data: names and URLs stay English; summaries and badges are shown in
  Persian in Persian mode (starters store both Persian and English text; live
  summaries are translated client-side).
- The built-in starter list is always shown, so the page is never empty.
- The visitor never sees the search API key.

**Live site (public):** https://free-vps-hunter-kesqv9.freebuff.site
**Preview link:** https://free-vps-hunter-kesqv9-preview.freebuff.site

---

## 2. Where it runs (current version)

The site runs on **Freebuff Sites** (Cloudflare Worker + static assets).

- **Site id:** `3b0c9a4e-7a1f-4e5d-9c2b-6f4d8e1a7c35` (also in `sites/site-id.txt`).
- **Two environments:** preview and production. Both are deployed and
  production is published.
- **Static files:** `index.html`, `styles.css`, `app.js`, `starters.js`
  (copied into `sites-dist/public/`).
- **Backend:** one Worker, built from `sites/worker.js` + `api/search.js` +
  `lib/*.js` into `sites-dist/worker.js`.
- **Manifest:** `deploy.json` lists the Worker file and the assets folder.
  It is written by `scripts/build-sites.js`. Do not edit it by hand.

The Worker does three jobs:

1. `GET /api/search` → runs `api/search.js` with a small fake `req` / `res`
   object and returns its JSON. The same `api/search.js` + `lib/*` code is
   also used by `server.js` locally.
2. Any other path → hands over to the static files (`env.ASSETS`).
3. Edge cache → keeps a good live answer in the Cloudflare edge cache for
   30 minutes (see section 4).

Older Vercel / Netlify files still exist in the folder as leftovers and are
not used: `netlify/`, `netlify.toml`, `_redirects`, `free-vps-hunter*.zip`.
Do not deploy or maintain them.

---

## 3. File structure

```
.
├── index.html            Page markup (Persian RTL). Loads starters.js then app.js.
├── styles.css            All styles: terminal theme (black/green), responsive,
│                         reduced-motion rules.
├── app.js                Browser logic: render cards, filters, search box, copy list,
│                         loading state, fetch /api/search with a 15s timeout.
├── starters.js           Built-in list of 8 well-known providers (English data).
│                         Works in the browser (window.STARTER_PROVIDERS) and in
│                         Node (module.exports).
├── server.js             Local server (no packages). Static files with gzip/brotli,
│                         ETag, Cache-Control; runs api/search.js at /api/search.
├── sites/
│   ├── worker.js         Freebuff Sites Worker adapter (see section 2).
│   └── site-id.txt       The Sites site id (not a secret).
├── api/
│   └── search.js         Search endpoint (GET /api/search). Thin layer: method check,
│                         rate limit per IP, calls lib/search-service.js.
├── lib/
│   ├── config.js         All settings + env variables (timeouts, TTL, rate limit).
│   ├── cache.js          TtlCache (30 minute result cache) and SingleFlight
│   │                     (request coalescing: many users share one running search).
│   ├── rate-limit.js     RateLimiter: fixed window per IP (default 10 per minute).
│   ├── tavily.js         Tavily web search client. Timeouts on every call.
│   ├── providers.js      Pure logic: extract offer details (RAM, CPU, disk, time,
│   │                     price, card rule), badges, flags, dedupe, merge with starters.
│   └── search-service.js The search flow: cache -> coalesce -> live search -> fallback.
├── scripts/
│   ├── build-sites.js    Builds sites-dist/worker.js, sites-dist/public/ and deploy.json.
│   ├── test-sites-worker.mjs  Local tests for the built Worker (fake key, fake Tavily).
│   ├── mock-tavily.js    Local fake Tavily server for manual Worker tests.
│   └── load-test.js      Load test for server.js: 100 users, rate limit, timeout fallback.
├── sites-dist/           Build output (uploaded to Sites). Do not edit by hand.
│   ├── worker.js         Bundled Worker (no key inside).
│   └── public/           Exact copies of index.html, styles.css, app.js, starters.js.
├── deploy.json           Sites manifest (written by the build).
├── .env.example          List of env variables, empty values.
├── .env                  PRIVATE local key file. Never commit, upload or share.
├── .gitignore            Ignores .env, .vercel, node_modules.
├── package.json          Scripts: "start", "load-test", "build:sites".
├── CHANGELOG.md          Short list of changes.
└── HANDOFF.md            This file.
```

No npm packages are needed at runtime. Node 18+ is required locally
(global `fetch` is used). `esbuild` (and `wrangler` for manual tests) are
dev tools only, used by the build and tests.

---

## 4. How the search flow works

```
Browser  --GET /api/search-->  Worker (sites/worker.js)
                                  0. copy env from Sites into process.env (applyEnv)
                                  1. edge cache hit? -> return it (no Worker code runs)
                                  2. runApi(request): fake req/res -> api/search.js
                                       a. method check (GET / HEAD only) -> 405
                                       b. rate limit per IP (10 per minute) -> 429
                                       c. search-service.getSearchResult(apiKey)
                                            - no API key        -> starter list, keyMissing
                                            - fresh cache hit   -> return cached (no web call)
                                            - search running    -> share that SAME promise
                                            - old cache exists  -> return old NOW, refresh later
                                            - cold start        -> ONE live search, cache it
                                       d. send JSON
                                  3. store good live answers in the edge cache
```

The Worker copies the real key from the Sites environment binding into
`process.env.TAVILY_API_KEY` for each request (`applyEnv`). At build time,
`process.env` in the bundle is replaced by a small local object `__vpsEnv`
with only the default timeouts. No secret is ever inside the bundle.

A live search (`runLiveSearch`) does this:

1. `lib/tavily.js` sends all 6 queries in `config.queries` to Tavily at the
   same time. Each call has a timeout (`TAVILY_TIMEOUT_MS`) and the whole
   search has a deadline (`SEARCH_DEADLINE_MS`). In the Sites build the
   defaults are 6500 ms and 8000 ms (set in the banner in
   `scripts/build-sites.js`), so the Worker answers before the platform
   limit. A failed or slow call adds text to `errors`; it never throws.
2. `lib/providers.js` turns raw results into providers:
   - skips blocked hosts (reddit, youtube, ...) and non-offers
   - extracts badges ("No Credit Card", "Free Forever", "1 Hour", "1GB RAM", ...)
   - sets the four filter flags: `noCreditCard`, `freeForever`, `trialOnly`, `underOneDollar`
   - merges duplicates (same domain or same name)
   - adds the starter list and sorts the best deals first
3. The result is cached only when at least 1 new web provider was found.
4. **Fallback:** if the search finds nothing, fails or times out, the user
   gets the last good cached result (`meta.stale = true`) or, if there is
   none, the starter list (`meta.live = 0`, `meta.fallback = true`).
   Responses are always HTTP 200 with a `providers` array.

### API response shape

```json
{
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "providers": [
    {
      "name": "Oracle Cloud",
      "url": "https://www.oracle.com/cloud/free/",
      "domain": "oracle.com",
      "summary": "English text...",
      "creditCard": "required",
      "flags": { "noCreditCard": false, "freeForever": true, "trialOnly": false, "underOneDollar": true },
      "badges": [{ "label": "Free Forever", "tone": "violet" }],
      "source": "starter"
    }
  ],
  "meta": {
    "live": 5, "starter": 8, "queries": 6, "raw": 48, "errors": [],
    "keyMissing": false, "keyInvalid": false, "partial": false,
    "cached": false, "stale": false, "source": "live"
  }
}
```

Other meta fields you may see: `cached`, `stale`, `refreshing`, `shared`,
`fallback`, `source` (`"live"` or `"cache"`).
`429` answer: `{ "error": "rate_limited", "message": "<Persian message>", "retryAfterSec": 42 }`.
`405` answer: `{ "error": "method_not_allowed", "message": "Use GET." }`, with
`Allow: GET`.

---

## 5. How caching and rate limiting work

### Cache (protects the free Tavily key)

The live answer is cached in **three layers**:

1. **Worker memory** (`lib/search-service.js` `TtlCache`, key `"search"`).
   TTL: **30 minutes** (`SEARCH_CACHE_TTL_MS`, default 1800000).
   - Fresh entry: returned immediately, **no web call**.
   - Expired entry: returned immediately as stale, and **one** background
     refresh runs. Next users get the fresh copy.
   - Old entries are kept as a fallback when a live search fails.
2. **Cloudflare edge cache** (`caches.default` in `sites/worker.js`), keyed
   by a fixed internal URL. It stores only HTTP 200 answers with a `public`
   `Cache-Control` header (live results), for the same `s-maxage=1800`
   window. Cache errors are ignored and never break the search.
   - The edge cache is shared per Cloudflare zone / colo across preview and
     production.
   - **To force a fresh live call after a change** (for example a new key or
     new query list), bump the version in `API_CACHE_KEY` in
     `sites/worker.js` (`?v=2` → `?v=3`), run `npm run build:sites`, and
     redeploy both environments.
3. **Browser / CDN header:** successful live and cached answers send
   `Cache-Control: public, s-maxage=1800, stale-while-revalidate=300`.
   429 and fallback answers send `no-store`.

### Request coalescing

- `SingleFlight` in `lib/cache.js` keeps `key -> Promise`.
- If 100 users arrive while a search is running, only ONE search starts and
  all 100 wait for (or share) the same promise. On the local server this is
  tested by `scripts/load-test.js`: 100 simultaneous users = 6 Tavily calls
  (6 queries × 1 search), never 600.

### Rate limit per IP

- `lib/rate-limit.js`, fixed window: **10 requests per minute** per IP
  (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`).
- On Sites, the Worker copies `CF-Connecting-IP` into `X-Forwarded-For`;
  `api/search.js` reads that header, else the socket address.
- Over the limit: HTTP 429 with a friendly Persian message. The page shows
  it in the notice box.
- Counts every `/api/search` request, including cached ones.

### Known limits (important on Sites)

- Worker memory (cache, in-flight map, rate-limit counters) is **per Worker
  isolate**. The platform can run several isolates, so the real cache hit
  rate and the real rate limit can vary a little. The edge cache and the
  `s-maxage` header cover most of that. This is normal and safe.
- A request that hits the edge cache returns **before** the Worker runs, so
  it does not count toward the per-IP rate limit. This is expected.

---

## 6. The key and security

The Tavily key is named `TAVILY_API_KEY`. It must **never** be in a file that
is committed, uploaded, built, zipped or pasted into a chat.

**Where the real key lives (current setup):**

- In **Freebuff Sites → Secrets**, as `TAVILY_API_KEY`, set for **both**
  preview and production. The panel may set only preview; production has its
  own separate secret binding.
- Sites passes the secret to the Worker as `env.TAVILY_API_KEY`. The Worker
  copies it to `process.env.TAVILY_API_KEY` for the request.
- The local `.env` file also holds the key for local runs. It is private,
  ignored by git, and never uploaded: `sites-dist/` and `deploy.json` contain
  only the Worker bundle and the 4 public site files.

**Rules:**

- Never ask the user for the key. Never print, log or echo it.
- Never paste the key into a file, a command, a commit, a URL or a reply.
- The key must not appear in the browser bundle or in any API response.
- If you must copy the key from `.env` to Sites Secrets, never pass the whole
  `.env` file: write only the value to a temporary file, set the secret from
  it, then delete the temporary file.
- After changing the key, bump `?v=N` in `API_CACHE_KEY`, rebuild and
  redeploy, or the edge cache can still serve an older answer.

**To rotate the key later:** put the new key in Sites → Secrets
(`TAVILY_API_KEY`) for preview **and** production. Then rebuild with a new
cache version and redeploy both.

---

## 7. Build, test and deploy (Freebuff Sites)

```bash
# 1. Build the Sites bundle (Worker + 4 public files + deploy.json)
npm run build:sites        # -> sites-dist/worker.js, sites-dist/public/, deploy.json

# 2. Test the built Worker locally (no real key, fake Tavily)
node scripts/test-sites-worker.mjs   # prints PASS/FAIL, "ALL PASSED" at the end
```

`scripts/test-sites-worker.mjs` checks, among other things: static files,
missing key, bad key, Tavily down, rate limit, 405/HEAD, cache, and that
the bundle has no key and the public folder has exactly 4 files. For a
manual check you can run `scripts/mock-tavily.js` and `wrangler dev`
against `sites-dist/worker.js` (see `scripts/mock-tavily.js` for the port).

**Deploy:**

- Preview and production are deployed with the Sites deploy tool after
  `npm run build:sites`.
- Production needs its own `TAVILY_API_KEY` secret binding. If a redeploy
  says the binding is missing, set the secret for production (see section 6)
  and deploy again.
- After a deploy, check the live URL: `/api/search` must return 200 and
  `meta` with `live > 0`, `errors: []`, `keyMissing: false`,
  `keyInvalid: false`. Also check `/`, `/styles.css`, `/app.js`,
  `/starters.js` are 200, and `/.env`, `/deploy.json`, `/api/search.js`,
  `/sites/worker.js` are 404. POST to `/api/search` must be 405.
- The site stays **published** on production. Do not unpublish it.

---

## 8. Run it locally

```bash
# 1. (Optional for live search) create .env from .env.example and add your key
cp .env.example .env
#    then edit .env:  TAVILY_API_KEY=tvly-...

# 2. Start
npm start          # = node server.js   ->  http://localhost:3000
```

- Without `TAVILY_API_KEY` the page still works and shows the starter list
  plus a blue note.
- `.env` is read by `server.js`. Existing environment variables win.
- On the live server, `server.js` serves static files with compression
  (brotli/gzip), ETag (304) and Cache-Control.

### Load test (local server)

```bash
npm run load-test
```

It starts a fake Tavily server and the app server on port 3210 (short TTL,
fake key), runs 5 scenarios and prints PASS/FAIL. It needs no internet and
no real key. Exit code is 1 if a check fails.

Scenarios: 100 users cold cache, 100 users warm cache, 100 users after TTL
expiry (shared background refresh), 11 searches from one IP (10 OK + 1×429),
slow search API (stale cached result returned fast, refresh times out, next
user still gets the old result).

---

## 9. Environment variables

| Name | Required | Default | Meaning |
| --- | --- | --- | --- |
| `TAVILY_API_KEY` | Yes, for live search | — | Tavily key (starts with `tvly-`). Stored only in Sites Secrets (and local `.env`). Never in code, files or the browser. |
| `TAVILY_TIMEOUT_MS` | No | `8000` local, `6500` Sites build | Timeout of one web search request (ms). |
| `SEARCH_DEADLINE_MS` | No | `9500` local, `8000` Sites build | Deadline of the whole search (ms). |
| `SEARCH_CACHE_TTL_MS` | No | `1800000` | Cache lifetime (ms). 30 minutes. |
| `SEARCH_CACHE_MAX_ENTRIES` | No | `20` | Max cached searches in memory. |
| `RATE_LIMIT_MAX` | No | `10` | Searches allowed per IP per window. |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate limit window (ms). |
| `TAVILY_ENDPOINT` | Test only | Tavily URL | Override endpoint for the fake test server. Never set in production. |
| `PORT` | Local only | `3000` | Port of `server.js`. |

On Sites, the Worker reads only `TAVILY_API_KEY`, `TAVILY_ENDPOINT`,
`SEARCH_DEADLINE_MS` and `TAVILY_TIMEOUT_MS` from the environment. The
other settings use the defaults in `lib/config.js`.

`.env.example` lists the variables with empty values. The real `.env` is
ignored by git and must never be committed, uploaded or shared.

---

## 10. What must NOT be broken

1. **No API key in the browser or in files.** Only the Sites secret (or
   local `process.env.TAVILY_API_KEY`) on the server. Never log the key.
   Never write a real key into any file. Never put it in `sites-dist/`.
2. **The live site keeps working.** The Worker must still handle
   `GET /api/search`, static files via `env.ASSETS`, and the edge cache.
   Keep `deploy.json` and `sites-dist/public/` as exactly the 4 site files.
3. **Persian/English interface.** Keep the language toggle, the Vazirmatn
   font and the existing element IDs used by `app.js` (`searchBtn`,
   `btnLabel`, `searchStatus`, `grid`, `chips`, `filterInput`, `copyBtn`,
   `alertBox`, `statTotal`, `statNoCard`, `statUpdated`, `resultCount`,
   `toast`). A redesign may change the look, but must not rename these IDs
   or change the Persian text without an explicit request.
4. **The page is never empty.** Starters load immediately; every API answer
   is 200 with a `providers` array. Keep the fallback chain:
   fresh cache → stale cache → starter list. Keep the Worker safety net
   that returns the starter list on an unexpected error.
5. **Cache + coalescing + rate limit.** Remove or bypass them only if asked.
   The edge cache key stays an internal URL; only bump `?v=N` when a fresh
   live call is needed. `npm run load-test` must still pass: 100 users cold
   = 6 web calls; warm = 0 calls.
6. **Rate limit stays per IP and returns 429 + a Persian message** that
   `app.js` shows in the notice box. Worker keeps copying
   `CF-Connecting-IP` into `X-Forwarded-For`.
7. **Timeouts on every external call** (`TAVILY_TIMEOUT_MS`,
   `SEARCH_DEADLINE_MS`, and the 15s fetch timer in `app.js`).
8. **Filters and badges contract.** Filter keys `no-cc`, `forever`, `trial`,
   `cheap` map to the flags `noCreditCard`, `freeForever`, `trialOnly`,
   `underOneDollar`. Badge `tone` must be one of `green, blue, violet,
   amber, red, cyan, slate` (anything else becomes `slate`).
9. **Static safety.** Stay inside the project folder, hide dotfiles
   (`.env` must be 404), serve only allowlisted MIME types on the local
   server. On Sites, `/.env`, `/deploy.json`, `/api/search.js` and
   `/sites/worker.js` must all be 404.
10. **`starters.js` works in both browser and Node** (UMD pattern). Keep it
    that way if you edit it.
11. **Zero runtime dependencies.** Do not add npm packages unless the user
    agrees.
12. **The security warning** ("Always verify offers yourself...") stays visible.
13. **Performance rules for the front end:** animations use only `transform`
    and `opacity`; `prefers-reduced-motion` is respected; the filter box is
    debounced; no heavy loops; no layout jumps. Test on a cheap Android phone.
14. **No environment variable is put into `.env.example` with a real value.**

---

## 11. How to add a new feature safely

1. **Read this file** and the files you will touch. Keep changes small.
2. **Pick the right file.** Pure offer logic → `lib/providers.js`. Web search
   → `lib/tavily.js`. Cache / coalescing → `lib/cache.js` +
   `lib/search-service.js`. Limits → `lib/rate-limit.js` or `lib/config.js`.
   HTTP shape → `api/search.js`. Worker behavior → `sites/worker.js`. UI →
   `index.html`, `styles.css`, `app.js`.
3. **Do not change the API contract** in section 4. You may add fields,
   never rename or remove existing ones. `app.js` tolerates missing fields
   via `normalizeProvider`.
4. **Keep the fallback chain** (fresh cache → stale cache → starter list) and
   keep every external call behind a timeout.
5. **If you add a new badge tone**, add it to `ALLOWED_TONES` in `app.js`
   and to the CSS `.badge.<tone>` list. Without CSS it renders as plain text.
6. **If you add a filter**, add the chip in `index.html`, the key in
   `filteredProviders()` in `app.js`, and the flag in `lib/providers.js`.
7. **No new dependencies** without asking. Use built-ins.
8. **Do not change the design or the Persian text** unless the user asks.
   If the user writes in Persian, reply in simple Persian, one step at a time.
9. **Check before you finish:**
   ```bash
   node --check server.js api/search.js app.js starters.js lib/*.js scripts/build-sites.js
   npm run build:sites
   node scripts/test-sites-worker.mjs
   npm run load-test
   npm start   # and open http://localhost:3000
   ```
   All tests must pass. If you changed the UI, look at it in a browser
   (desktop and a narrow mobile width). If you cannot look at it, say so.
10. **Redeploy and re-check the live URL** (section 7) when the change
    touches anything that is served.
11. **Update `CHANGELOG.md`** with one short line, and this file if a rule,
    file, env variable or flow changed.
12. **Never commit `.env`** or any real key. Check `git status` before a commit.

Common safe examples:

- *New search query*: add it to `QUERIES` in `lib/config.js`. Each new query
  costs one more Tavily credit per search; keep the list short. Bump the
  cache version after deploy.
- *Longer cache*: change the default in `lib/config.js` (`cacheTtlMs`). The
  `Cache-Control` header uses the same value. Bump the cache version.
- *New starter provider*: add one object to `starters.js` with the same
  fields as the others.
- *New badge*: add a label + tone in `extractFeatures` in `lib/providers.js`.

---

## 12. Ready-to-copy starter prompt for the next AI (design only)

Copy everything in the box below and paste it to the next AI. Then add your
design task at the end. It contains no key.

```text
You are working on the "Free VPS Hunter" project. It is a Persian (RTL)
single-page website with a Cloudflare Worker backend, hosted on Freebuff
Sites. One button calls GET /api/search. The backend searches the web with
Tavily for free and cheap VPS offers, cleans the results, and returns them
as JSON. The site is already live and working at:
https://free-vps-hunter-kesqv9.freebuff.site

Your job is ONLY to improve the visual design (HTML, CSS and, if needed,
small view-only changes in app.js). This is a design task, not a rewrite.

Before you do anything:
1. Read HANDOFF.md fully. It explains the file structure, the search flow,
   the cache, the rate limit, the run and deploy steps, and the list of
   things that must NOT be broken.
2. Read index.html, styles.css and app.js.
3. Run "npm run build:sites" and "node scripts/test-sites-worker.mjs" to
   check that the project is healthy (all checks must pass).

Rules you must follow:
- Improve only the design: layout, colors, typography, spacing, terminal cards,
  buttons, badges, filters, motion, mobile view. Keep the terminal look
  (black/green) as the base unless I ask for a different style.
- Keep the Persian/English toggle and the Vazirmatn font. Do not remove the
  toggle or rewrite the Persian text unless I ask. Provider names and URLs stay
  English; summaries/badges may be Persian.
- Do not break search. Keep the GET /api/search call, the 15s timeout, the
  loading state, the error and rate-limit notice, and the fallback to the
  built-in starter list.
- Do not touch the backend: api/search.js, lib/*, sites/worker.js, the
  cache, the rate limit, the edge cache key, deploy.json, or the build
  script. Do not change the API response shape.
- Do not remove, rename or rewire the element IDs that app.js uses:
  searchBtn, btnLabel, searchStatus, grid, chips, filterInput, copyBtn,
  alertBox, statTotal, statNoCard, statUpdated, resultCount, toast.
- Do not add npm packages, frameworks, CDNs, external fonts, trackers or
  analytics. Keep zero runtime dependencies.
- Do not share the design across pages or add new pages, sign-in, forms
  that submit, or other features. No new functions beyond the design.
- Animations must use only transform and opacity. Respect
  prefers-reduced-motion. Keep the filter box debounced. Avoid layout jumps.
  The site must feel fast on a cheap Android phone.
- The security warning ("Always verify offers yourself...") must stay
  visible and readable.

Security rules (strict):
- NEVER ask me for my API key or any password. Never ask me to paste a key,
  token, secret or .env file in chat.
- The Tavily key lives only in Freebuff Sites Secrets (secret name
  TAVILY_API_KEY), managed by me. It is not in the code and you do not need
  it. Do not read, print, copy, edit or commit .env, and do not put any key
  in code, files, comments, URLs, logs or your replies.
- Do not change Sites secrets, deploy settings, or the published state.

Before you finish:
- Run: node --check app.js && npm run build:sites && node scripts/test-sites-worker.mjs
- Confirm the build output (sites-dist/public/) contains exactly index.html,
  styles.css, app.js and starters.js, and that no key is in the bundle.
- Look at the page in a browser at a desktop width and a narrow mobile
  width. If you cannot view it, say so clearly. Do not claim it looks right
  if you did not see it.
- Update CHANGELOG.md with one short line about the design change.
- Reply to me in simple Persian (or simple English if I write in English),
  short and clear, one step at a time.

My design task:
[WRITE YOUR DESIGN TASK HERE]
```
