/**
 * Free VPS Hunter — Freebuff Sites Worker.
 *
 * Small adapter around the same api/search.js + lib/ code that runs on Vercel,
 * Netlify and the local server. It does three jobs:
 *
 *   1. GET /api/search  -> run api/search.js (fake req / res, like the Netlify
 *      adapter) and answer with JSON.
 *   2. Other paths      -> hand over to the static files (env.ASSETS).
 *   3. Cache            -> keep a good live answer in the Cloudflare edge cache
 *      for the same 30 minutes as the in-memory cache, so many visitors do not
 *      each pay for a new web search.
 *
 * The Tavily key comes only from the Sites secret TAVILY_API_KEY (env binding).
 * It is never stored in this file or sent to the browser.
 *
 * Built by scripts/build-sites.js into sites-dist/worker.js.
 * `process.env` below is replaced by a small local object at build time
 * (see define in the build script), because Workers has no Node process.
 */

import handler from "../api/search.js";
import config from "../lib/config.js";
import { starterResponse } from "../lib/search-service.js";

const API_PATH = "/api/search";

// Internal cache key. It never leaves the Worker.
const API_CACHE_KEY = "https://free-vps-hunter.internal/api/search?v=6";

const JSON_TYPE = "application/json; charset=utf-8";
const NO_STORE = "no-store";

/** Worker request headers -> the plain lower-case object api/search.js expects. */
function lowerHeaders(request) {
  const out = {};
  for (const [name, value] of request.headers) out[name.toLowerCase()] = value;
  return out;
}

/** Copy the runtime settings from the Sites environment into the shared modules. */
function applyEnv(env) {
  env = env || {};

  // The secret. Empty when it is not set yet.
  process.env.TAVILY_API_KEY = typeof env.TAVILY_API_KEY === "string" ? env.TAVILY_API_KEY : "";

  // D1 binding (preview/production), if present.
  globalThis.__VPS_DB = env && env.DB ? env.DB : null;

  // Optional settings (only used when set in the Sites environment).
  config.tavilyEndpoint = env.TAVILY_ENDPOINT || "https://api.tavily.com/search";
  const deadline = Number(env.SEARCH_DEADLINE_MS);
  if (Number.isFinite(deadline) && deadline > 0) config.searchDeadlineMs = Math.floor(deadline);
  const timeout = Number(env.TAVILY_TIMEOUT_MS);
  if (Number.isFinite(timeout) && timeout > 0) config.tavilyTimeoutMs = Math.floor(timeout);
}

/** Run api/search.js with the little req / res shape it expects. */
async function runApi(request) {
  const headers = lowerHeaders(request);

  // Cloudflare puts the real visitor IP in CF-Connecting-IP.
  // api/search.js uses X-Forwarded-For for the rate limit, so copy it there.
  const forwarded = String(headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = headers["cf-connecting-ip"] || forwarded || "unknown";
  headers["x-forwarded-for"] = ip;

  const req = {
    method: (request.method || "GET").toUpperCase(),
    headers,
    socket: { remoteAddress: ip },
  };

  const out = { statusCode: 200, headers: {}, chunks: [] };
  const decoder = new TextDecoder();
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) {
      out.headers[name] = String(value);
    },
    getHeader(name) {
      return out.headers[name];
    },
    end(chunk) {
      if (chunk !== undefined && chunk !== null) {
        out.chunks.push(typeof chunk === "string" ? chunk : decoder.decode(chunk));
      }
      out.statusCode = res.statusCode;
      res.headersSent = true;
    },
  };

  await handler(req, res);
  return { status: out.statusCode, headers: out.headers, body: out.chunks.join("") };
}

/** Edge cache helpers. Silently off if the runtime has no Cache API. */
function edgeCache() {
  try {
    if (typeof caches !== "undefined" && caches && caches.default) return caches.default;
  } catch {
    /* ignore */
  }
  return null;
}

async function handleApi(request, ctx) {
  const method = (request.method || "GET").toUpperCase();
  const cache = method === "GET" ? edgeCache() : null;
  const cacheKey = new Request(API_CACHE_KEY, { method: "GET" });

  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch {
      /* cache must never break the search */
    }
  }

  let result;
  try {
    result = await runApi(request);
  } catch (err) {
    // Last safety net: the visitor still gets the starter list, never a blank page.
    console.error("[sites/worker] unexpected error:", err);
    result = {
      status: 200,
      headers: { "Content-Type": JSON_TYPE, "Cache-Control": NO_STORE },
      body: JSON.stringify(starterResponse({ fallback: true })),
    };
  }

  const headers = new Headers();
  for (const name of Object.keys(result.headers)) headers.set(name, result.headers[name]);

  const body = method === "HEAD" ? null : result.body;
  const response = new Response(body, { status: result.status, headers });

  // Store only good, public answers (live results). Same 30 minute window.
  const cacheControl = String(result.headers["Cache-Control"] || result.headers["cache-control"] || "");
  if (cache && result.status === 200 && cacheControl.includes("public")) {
    try {
      const put = cache.put(cacheKey, response.clone());
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
      else await put;
    } catch {
      /* ignore cache write errors */
    }
  }

  return response;
}

export default {
  async fetch(request, env, ctx) {
    applyEnv(env);

    const url = new URL(request.url);
    if (url.pathname === API_PATH || url.pathname === API_PATH + "/") {
      return handleApi(request, ctx);
    }

    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
