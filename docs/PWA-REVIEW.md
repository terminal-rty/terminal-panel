# PWA feasibility review (T-024)

Status: reviewed, not implemented. Decision D-005 (deferred) still applies.

## What PWA support would add

- `manifest.webmanifest`: app name, icons, theme colors, display mode `standalone`.
- A service worker for installable offline behavior and asset caching.
- Optional install prompt on Android.

## Why it is risky for TERMINAL Panel

1. Authenticated pages and API responses must never be cached. The panel shows server
   credentials, VPN users, subscription links and activity logs. A service worker cache
   leak would expose private data on a shared device.
2. The panel is a security tool with CSRF-protected POST requests and session cookies.
   Cached HTML or stale JavaScript could run against a newer API or keep an old session
   view active after logout.
3. Version drift: a cached `panel.js` / `i18n.js` pair can break after an upgrade.
   Cache invalidation needs a build-time version and a cleanup step on every release.
4. The UI already has responsive layout, local fonts and no external assets. The main
   mobile value of a PWA is installability and offline shell, not performance.
5. The offline value is small: without a server connection, the panel cannot manage
   servers or users. An offline informational page is the only safe offline content.

## Feasible design if implemented later

- Cache only static shell assets (`login.html`, CSS, fonts, logo) with a versioned cache
  name, and only for GET requests with no cookies and a same-origin static path.
- Explicitly bypass caching for `/api/*`, `/index.html`, `/panel.js`, `/qr.js`, `/i18n.js`
  or anything with an `Authorization` header / session cookie.
- `navigateFallback` only to a static offline page, never to the authenticated app shell.
- Clear old caches on `activate`; reload clients on new version.
- No background sync, no push notifications, no credential storage.

## Recommendation

Do not add a service worker now. Revisit after a verified Docker/CI release.
If added, the service worker must have a dedicated Playwright test proving that
`/api/*` and authenticated pages are never served from cache.

## What was done instead

- Verified responsive layout 320-1920px (responsive test passes with Chromium).
- Local fonts and no external requests in the panel UI.
- No manifest or service worker was added.
