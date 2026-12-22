/**
 * Local tests for the built Sites worker (sites-dist/worker.js).
 * Run:  npm run build:sites && node scripts/test-sites-worker.mjs
 *
 * Uses a mocked fetch (stand-in for Tavily) and a mocked ASSETS binding.
 * Uses only fake keys. Never reads .env and never prints a real key.
 */
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(ROOT, "package.json"));
const workerUrl = pathToFileURL(path.join(ROOT, "sites-dist", "worker.js")).href;

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log("PASS", name);
  else {
    failures++;
    console.log("FAIL", name, extra === undefined ? "" : JSON.stringify(extra));
  }
}

const REQUESTS = [];
const realFetch = globalThis.fetch;
let doFetch;
globalThis.fetch = async (url, init) => {
  REQUESTS.push({ url: String(url), hasAuth: Boolean(init && init.headers && init.headers.Authorization) });
  return doFetch(url, init);
};

const sampleResults = [
  {
    url: "https://www.example-vps.com/free-trial?utm_source=test",
    title: "ExampleVPS - Free VPS Trial | 1GB RAM",
    content: "Get a free VPS trial with 1GB RAM, 1 vCPU and 20GB SSD for 24 hours. No credit card required.",
  },
  {
    url: "https://cloud.demo-host.io/pricing",
    title: "DemoHost Cloud",
    content: "Start with $100 free credits and a free tier cloud server. Credit card required for signup.",
  },
  {
    url: "https://www.reddit.com/r/selfhosted/comments/abc/free_vps",
    title: "Free VPS list : selfhosted",
    content: "A reddit thread about free VPS offers and cheap cloud servers. ".repeat(2),
  },
  {
    url: "https://cheapbox.net/vps",
    title: "CheapBox VPS",
    content: "Free VPS 1GB RAM for 1 hour, then $1 VPS plans with 2 vCPU and 40GB NVMe disk. No credit card needed.",
  },
  {
    url: "https://news.site.org/article",
    title: "Best free VPS deals in 2026",
    content: "A review of free cloud server trials: 2GB RAM, 1 vCPU, free forever tier and free credits worth $200.",
  },
];

function okFetch() {
  doFetch = async () =>
    new Response(JSON.stringify({ results: sampleResults }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}
function badKeyFetch() {
  doFetch = async () => new Response(JSON.stringify({ detail: "Invalid API key" }), { status: 401 });
}
function downFetch() {
  doFetch = async () => {
    throw new TypeError("network down");
  };
}

const ASSET_CALLS = [];
const ASSETS = {
  fetch(req) {
    ASSET_CALLS.push(new URL(req.url).pathname);
    return new Response("<html>static</html>", { status: 200, headers: { "Content-Type": "text/html" } });
  },
};

let seq = 0;
async function loadWorker() {
  seq++;
  return (await import(workerUrl + "?t=" + seq)).default;
}
function ctx() {
  const pending = [];
  return {
    waitUntil(p) {
      pending.push(p);
    },
    passThroughOnException() {},
    pending,
  };
}
async function call(worker, pathname, { method = "GET", env = {}, headers = {} } = {}) {
  const c = ctx();
  const res = await worker.fetch(
    new Request("https://x.test" + pathname, { method, headers }),
    { ASSETS, ...env },
    c
  );
  await Promise.all(c.pending);
  const text = method === "HEAD" ? "" : await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { res, text, json };
}

/* ---------- 1. Static files ---------- */
{
  const w = await loadWorker();
  const r = await call(w, "/");
  check("static / served by ASSETS", r.res.status === 200 && r.text.includes("static") && ASSET_CALLS[0] === "/");
  const r2 = await call(w, "/styles.css");
  check("static /styles.css served by ASSETS", r2.res.status === 200);
}

/* ---------- 2. No key ---------- */
{
  const w = await loadWorker();
  const r = await call(w, "/api/search");
  check("no key: 200", r.res.status === 200, r.res.status);
  check("no key: keyMissing=true", r.json && r.json.meta.keyMissing === true, r.json && r.json.meta);
  check("no key: starter list (12)", r.json && r.json.providers.length === 12, r.json && r.json.providers.length);
  check("no key: no-store", r.res.headers.get("cache-control") === "no-store", r.res.headers.get("cache-control"));
  check("no key: content-type json", String(r.res.headers.get("content-type")).startsWith("application/json"));
  check("no key: no Tavily request made", REQUESTS.length === 0, REQUESTS.length);
}

/* ---------- 3. Self-contained: bundle has no key / no .env text ---------- */
{
  const bundle = fs.readFileSync(path.join(ROOT, "sites-dist", "worker.js"), "utf8");
  check("bundle: no tvly- key", !/tvly-[A-Za-z0-9_-]{8,}/.test(bundle));
  check("bundle: no require()", !/\brequire\(/.test(bundle));
  const pub = fs.readdirSync(path.join(ROOT, "sites-dist", "public")).sort();
  check(
    "public dir: expected site assets",
    JSON.stringify(pub) === JSON.stringify(["app.js", "free-vps-hunter-tutorial.mp4", "index.html", "starters.js", "styles.css", "terminal-logo.webp"]),
    pub
  );
}

/* ---------- 4. Live (mocked Tavily) + cache + header + parity ---------- */
{
  const w = await loadWorker();
  okFetch();
  const r1 = await call(w, "/api/search", {
    env: { TAVILY_API_KEY: "test-fake-key" },
    headers: { "CF-Connecting-IP": "203.0.113.7" },
  });
  check("live: 200", r1.res.status === 200, r1.res.status);
  check("live: meta.live > 0", r1.json && r1.json.meta.live > 0, r1.json && r1.json.meta);
  check("live: meta.source=live", r1.json && r1.json.meta.source === "live", r1.json && r1.json.meta);
  check("live: meta.errors=[]", r1.json && r1.json.meta.errors.length === 0, r1.json && r1.json.meta.errors);
  check("live: 8 queries sent", REQUESTS.length === 8, REQUESTS.length);
  check("live: auth header on each Tavily call", REQUESTS.every((x) => x.hasAuth));
  check("live: N live + 12 starter", r1.json && r1.json.providers.length === r1.json.meta.live + 12, r1.json && r1.json.providers.length);
  check(
    "live: Cache-Control public 1800",
    r1.res.headers.get("cache-control") === "public, s-maxage=1800, stale-while-revalidate=300",
    r1.res.headers.get("cache-control")
  );
  check("live: reddit removed", r1.json && !r1.json.providers.some((p) => /reddit/i.test(p.domain)));

  // Same request again -> in-memory cache, no new Tavily calls.
  const before = REQUESTS.length;
  const r2 = await call(w, "/api/search", {
    env: { TAVILY_API_KEY: "test-fake-key" },
    headers: { "CF-Connecting-IP": "203.0.113.8" },
  });
  check("cache: second call cached", r2.json && r2.json.meta.cached === true && r2.json.meta.source === "cache", r2.json && r2.json.meta);
  check("cache: no new Tavily calls", REQUESTS.length === before, REQUESTS.length - before);
  check("cache: same providers", JSON.stringify(r2.json.providers) === JSON.stringify(r1.json.providers));

  // Parity: the original api/search.js handler with the same mocked Tavily.
  process.env.TAVILY_API_KEY = "test-fake-key";
  const realHandler = require(path.join(ROOT, "api", "search.js"));
  const headersOut = {};
  let bodyOut = "";
  await realHandler(
    { method: "GET", headers: { "x-forwarded-for": "203.0.113.9" }, socket: { remoteAddress: "203.0.113.9" } },
    {
      statusCode: 200,
      setHeader(k, v) {
        headersOut[k] = String(v);
      },
      end(c) {
        bodyOut += c;
      },
    }
  );
  const realJson = JSON.parse(bodyOut);
  // lastChecked contains a timestamp, so compare providers without it.
  const stripVolatile = (list) =>
    JSON.stringify((list || []).map((p) => {
      const q = { ...p };
      delete q.lastChecked;
      return q;
    }));
  check("parity: providers identical to api/search.js", stripVolatile(realJson.providers) === stripVolatile(r1.json.providers));
  check("parity: meta.live identical", realJson.meta.live === r1.json.meta.live);
  check("parity: sample provider has badges", r1.json.providers.some((p) => p.source === "web" && p.badges.length > 0));
  delete process.env.TAVILY_API_KEY;

  // 405 for POST, Allow: GET
  const p = await call(w, "/api/search", { method: "POST", env: { TAVILY_API_KEY: "test-fake-key" } });
  check("POST: 405 with Allow: GET", p.res.status === 405 && p.res.headers.get("allow") === "GET", {
    s: p.res.status,
    a: p.res.headers.get("allow"),
  });

  // Trailing slash works too
  const t = await call(w, "/api/search/", { env: { TAVILY_API_KEY: "test-fake-key" } });
  check("/api/search/: 200", t.res.status === 200 && t.json && Array.isArray(t.json.providers));

  // HEAD: 200, no body
  const h = await call(w, "/api/search", { method: "HEAD", env: { TAVILY_API_KEY: "test-fake-key" } });
  check("HEAD: 200 empty body", h.res.status === 200 && h.text === "", { s: h.res.status, len: h.text.length });
}

/* ---------- 5. Rate limit per IP (10 per minute) ---------- */
{
  const w = await loadWorker();
  let last;
  const statuses = [];
  for (let i = 0; i < 11; i++) {
    last = await call(w, "/api/search", { env: {}, headers: { "CF-Connecting-IP": "198.51.100.5" } });
    statuses.push(last.res.status);
  }
  check("rate limit: first 10 ok, 11th 429", statuses.slice(0, 10).every((s) => s === 200) && statuses[10] === 429, statuses);
  check(
    "rate limit: Persian message + retryAfterSec",
    last.json && /تعداد جستجوهای تو/.test(last.json.message) && last.json.retryAfterSec > 0,
    last.json
  );
  check("rate limit: Retry-After header", Number(last.res.headers.get("retry-after")) > 0, last.res.headers.get("retry-after"));
  const other = await call(w, "/api/search", { env: {}, headers: { "CF-Connecting-IP": "198.51.100.6" } });
  check("rate limit: other IP still ok", other.res.status === 200, other.res.status);
  check("rate limit: static path not limited", (await call(w, "/")).res.status === 200);
}

/* ---------- 6. Bad key ---------- */
{
  const w = await loadWorker();
  badKeyFetch();
  const r = await call(w, "/api/search", { env: { TAVILY_API_KEY: "bad-key" } });
  check("bad key: 200 starter fallback", r.res.status === 200, r.res.status);
  check("bad key: keyInvalid=true", r.json && r.json.meta.keyInvalid === true, r.json && r.json.meta);
  check("bad key: no-store", r.res.headers.get("cache-control") === "no-store", r.res.headers.get("cache-control"));
  check("bad key: starter list shown", r.json && r.json.providers.length === 12);
  check("bad key: key not echoed in body", !JSON.stringify(r.json).includes("bad-key"));
}

/* ---------- 7. Tavily down -> starter fallback (no cache yet) ---------- */
{
  const w = await loadWorker();
  downFetch();
  const r = await call(w, "/api/search", { env: { TAVILY_API_KEY: "test-fake-key" } });
  check("down: 200 fallback", r.res.status === 200);
  check("down: fallback meta + 8 errors", r.json && r.json.meta.fallback === true && r.json.meta.errors.length === 8, r.json && r.json.meta);
  check("down: starter list shown", r.json && r.json.providers.length === 12);
  check("down: no-store (not cached)", r.res.headers.get("cache-control") === "no-store", r.res.headers.get("cache-control"));
}

/* ---------- 8. Live then down -> memory cache serves result ---------- */
{
  const w = await loadWorker();
  okFetch();
  await call(w, "/api/search", { env: { TAVILY_API_KEY: "test-fake-key" } });
  downFetch();
  const before = REQUESTS.length;
  const r = await call(w, "/api/search", { env: { TAVILY_API_KEY: "test-fake-key" } });
  check("live then down: cache serves result", r.res.status === 200 && r.json.meta.cached === true && r.json.meta.live > 0, r.json && r.json.meta);
  check("live then down: no Tavily call", REQUESTS.length === before);
}

/* ---------- 9. Odd header still answers ---------- */
{
  const w = await loadWorker();
  okFetch();
  const r = await call(w, "/api/search", {
    env: { TAVILY_API_KEY: "test-fake-key" },
    headers: { "CF-Connecting-IP": "a,b" },
  });
  check("odd header: still 200", r.res.status === 200, r.res.status);
}

globalThis.fetch = realFetch;
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
