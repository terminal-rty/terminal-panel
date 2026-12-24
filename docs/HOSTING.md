# Hosting compatibility

Status values: VERIFIED (we ran it), DOCUMENTED (provider docs and our config agree,
not tested here), PARTIALLY_SUPPORTED, UNSUPPORTED, UNKNOWN.

Nothing in this table was deployed or tested on a live provider in this session.
Pricing and limits change; check the provider's current page before you decide.

What was tested locally (unit test, 2026-12-24): `PORT` is used as the listen port;
`RAILWAY_PUBLIC_DOMAIN` and `RENDER_EXTERNAL_URL` set the public HTTPS URL (so secure cookies turn on);
`TERMINAL_SECURE_COOKIES=0` overrides that. Persistent storage across restart with the file master key
is verified by the panel test suite. The providers themselves were not contacted.

## TERMINAL Panel (Node.js + SQLite, needs persistent disk)

The panel needs a writable persistent directory for `terminal.db`, `master.key` and backups.
Web dashboards are hosted here. Panel SSH/Xray features target your own VPS, not the host.

| Provider | Dashboard hosting | Persistent storage | Status | Notes |
| --- | --- | --- | --- | --- |
| Docker on your own host | Yes | Named volume `/data` | DOCUMENTED | `docker compose up -d --build`; build itself unverified here. |
| Railway | Yes, root `Dockerfile` | Volume at `/data` | DOCUMENTED | `RAILWAY_PUBLIC_DOMAIN` is detected. Official docs (2026-12-24): Free plan has $5 monthly usage credit, services sleep when idle, and 1 volume of 0.5 GB; Hobby/Pro are paid (5 GB / 50 GB volumes). Volumes mount at runtime, not build time. See https://docs.railway.com/volumes and https://docs.railway.com/pricing/free-plan. |
| Render | Yes, Docker or Node | Persistent disk at `/data` (paid) | PARTIALLY_SUPPORTED | Free web services spin down after 15 minutes idle and have an ephemeral disk. SQLite data is lost on redeploy without a persistent disk. `RENDER_EXTERNAL_URL` is detected. Persistent disks are for paid services only. See https://render.com/docs/disks and https://render.com/docs/free. |
| Fly.io | Yes, Docker | Volume at `/data` | DOCUMENTED | Needs a volume and `TERMINAL_HOST=0.0.0.0`. |
| Heroku-style ephemeral hosts | Yes | None | UNSUPPORTED | SQLite and the master key are lost on restart. |
| Lucity | Yes, Node or Docker | Volume at `/data` | DOCUMENTED | Identity verified: `lucity.cloud` (EU provider, repo `github.com/zeitlos/lucity`). Docs say Node.js and Docker are supported, `PORT` is set, and volumes can be mounted at a path. A mounted volume runs a single instance and adds a short gap per deploy. Homepage lists 14 days free up to €5 usage; paid plans/costs change. See https://lucity.cloud/docs/volumes and https://lucity.cloud/docs/services. Not tested live. |
| Free static-only hosts (Vercel/Netlify/Pages) | No | No | UNSUPPORTED | They do not run a long-lived Node server with a writable disk. |

Minimum requirements for any host: Node 22.13+, port from `PORT`, persistent disk mounted at
`/data`, HTTPS domain, health check path `/login.html`. Set `TERMINAL_MASTER_KEY` as a secret
on any host where the disk may be replaced.

No deploy button was added. Add one only after its URL and behavior are verified.
Persian beginner guide with provider limits and costs: `docs/CLOUD-HOSTING.fa.md`.

## VPS Hunter (static site + serverless search API)

VPS Hunter is a separate product. It is a static HTML/CSS/JS site plus a small search handler.
Hosting VPS Hunter does not host TERMINAL Panel and gives no server-control functionality.

| Provider | Status | Notes |
| --- | --- | --- |
| Cloudflare Workers + static assets (Freebuff Sites) | DOCUMENTED | Existing `sites/worker.js` + `sites-dist/` build (`npm run build:sites`); `TAVILY_API_KEY` as a secret. |
| Cloudflare Pages / Pages Functions | DOCUMENTED | Static files in the repo root; search needs the Worker or a Pages Function adapter. Not tested here. |
| Netlify | DOCUMENTED | `netlify.toml` and `netlify/` exist in the repository. Not tested here. |
| Vercel | DOCUMENTED | `api/search.js` serverless handler exists. Not tested here. |
| Any static host + separate API | PARTIALLY_SUPPORTED | Needs CORS and a search endpoint; not configured. |

`TAVILY_API_KEY` must stay server-side as a secret. Never put it in client code.
