# DEVELOPMENT — Local Development Guide

## Setup

VPS Hunter:
```
npm install
npm start                 # localhost:3000
npm run build:sites       # build Worker
node scripts/test-sites-worker.mjs
```

TERMINAL panel:
```
cd panel
npm install
node server.js            # localhost:4100
npm test
```

## Environment

- Copy `panel/.env.example` to `panel/.env` for local overrides.
- `TERMINAL_MASTER_KEY`: base64 of 32 bytes. Optional; otherwise a key is created in `data/master.key`.
- `TERMINAL_SETUP_TOKEN`: optional one-time setup code. If empty, a random code is printed on start.
- `TERMINAL_DATA_DIR`: data directory (default `panel/data`).
- `TERMINAL_BACKUP_DIR`: optional backup folder (default `<dataDir>/backups`).

## Persistence

- Mount a persistent volume at `/data` for container deployments.
- Without a volume, database and master key are lost on redeploy.
- The master key must be preserved separately from backups.

## Backup

```
cd panel
node scripts/backup.mjs
```
Backups use SQLite `VACUUM INTO` and include integrity checks and metadata.
The dashboard shows the latest backup from `GET /api/meta` (read-only).

## Frontend structure

```
panel/public/
├── index.html        main panel (all pages in one document)
├── login.html        login + first-run setup
├── panel.css         design tokens, themes and components
├── fonts.css         @font-face rules for local fonts
├── fonts/            self-hosted WOFF2 files (SIL OFL, see fonts/README.md)
├── i18n.js           fa/en dictionary, theme and language handling, password toggles
├── panel.js          panel pages, API calls, modals, toasts, states
├── login.js          login/setup logic
└── qr.js             local QR SVG encoder
```

- Design tokens live at the top of `panel.css`. Change colors there, not per component.
- UI strings: add the Persian text and English translation to `panel/public/i18n.js`.
  `t()` translates static text; `L(fa, en)` is used for composed strings.
- Technical values (hosts, tags, links, versions) use `dir="ltr"`.
- Theme preference: `localStorage["terminal.theme"]` = `dark` | `light` | `system` (default `dark`).
  Language: `localStorage["terminal.lang"]` = `fa` | `en`. Sidebar: `localStorage["terminal.sidebar"]`.
- No authentication secret is stored in `localStorage`.

## Testing

- Panel (all): `cd panel && npm test`
- Backend only (no browser needed): `cd panel && node --test test/backend*.test.js` is not used; run individual files, for example:
  `node --test test/setup.test.js test/storage.test.js test/backup.test.js test/panel.test.js test/ssh.test.js test/xray.test.js test/pro.test.js test/users.test.js`
- UI: `node --test test/ui.test.js` (login, setup, dashboard, navigation, drawer, themes, languages, forms, modals, error states)
- Responsive: `node --test test/responsive.test.js` (320-1920px, fa/en, dark/light; takes 2-3 minutes)
- Browser tests skip automatically when Playwright Chromium is not installed or cannot start.

### Playwright Chromium in this environment

`playwright` is a devDependency in `panel/node_modules`; the browser is not installed by `npm install`.
On a normal machine:
```
cd panel
npx playwright install chromium
# Linux CI or bare server:
npx playwright install --with-deps chromium
```
If Chromium is already downloaded but fails with missing shared libraries (for example `libglib-2.0.so.0`),
install the system packages above or point `LD_LIBRARY_PATH` to a folder that contains them.
If Chromium still cannot render (missing font configuration), set `FONTCONFIG_FILE` to a config file that lists a font folder.
Browser tests report a skip with the exact reason when this is not available.

## Screenshots

```
cd panel
node scripts/screenshots.mjs
```
Writes real screenshots with an isolated in-memory fixture (fictional data) to `panel/preview/phase2/`.
Nothing outside localhost is contacted.

## Syntax checks

```
node --check panel/server.js
for f in panel/lib/*.js; do node --check "$f"; done
for f in panel/public/*.js; do node --check "$f"; done
```

## CI

- Workflow: `.github/workflows/terminal-panel-ci.yml`
- Runs on Node 22, uses `npm ci`, checks backend and public JS syntax, installs Playwright Chromium, runs `npm test`, then checks the Docker build.
- The workflow has not been executed on GitHub Actions yet (no push in local phases).
