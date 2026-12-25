/**
 * Free VPS Hunter — serverless search endpoint (GET /api/search).
 *
 * Thin layer only: method check, rate limit per IP, then call the search
 * service and send JSON. All the real work lives in lib/:
 *
 *   lib/config.js         settings (timeouts, TTL, rate limit)
 *   lib/rate-limit.js     per-IP limit (10 searches per minute)
 *   lib/search-service.js cache, request coalescing, fallback
 *   lib/tavily.js         web search API client (with timeouts)
 *   lib/providers.js      extract offers, remove duplicates, merge starters
 *
 * Runs on Vercel and behind the local server (server.js). The API key is
 * read from process.env.TAVILY_API_KEY and never sent to the browser.
 */

"use strict";

const config = require("../lib/config");
const { RateLimiter } = require("../lib/rate-limit");
const { getSearchResult } = require("../lib/search-service");

const limiter = new RateLimiter({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
});

const RATE_LIMIT_MESSAGE =
  "تعداد جستجوهای تو در یک دقیقه زیاد شد. لطفاً کمی صبر کن و بعد دوباره امتحان کن.";

/** The visitor's IP address. Vercel sets X-Forwarded-For. */
function clientIp(req) {
  const forwarded = req.headers && req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  if (Array.isArray(forwarded) && forwarded.length) return String(forwarded[0]).split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

/** Send a JSON response. Values that contain live results may be cached by the CDN. */
function sendJson(res, status, body, headers) {
  const meta = body && body.meta;
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (status === 200 && meta && (meta.source === "live" || (meta.cached && meta.live > 0))) {
    // Same 30 minute window as the server cache.
    const ttlSec = Math.max(1, Math.round(config.cacheTtlMs / 1000));
    res.setHeader("Cache-Control", `public, s-maxage=${ttlSec}, stale-while-revalidate=300`);
  } else {
    res.setHeader("Cache-Control", "no-store");
  }
  if (headers) {
    for (const name of Object.keys(headers)) res.setHeader(name, headers[name]);
  }
  res.end(JSON.stringify(body));
}

async function handler(req, res) {
  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "method_not_allowed", message: "Use GET." });
  }

  // Rate limit: 10 searches per minute for each IP address.
  const limit = limiter.check(clientIp(req));
  if (!limit.allowed) {
    return sendJson(
      res,
      429,
      { error: "rate_limited", message: RATE_LIMIT_MESSAGE, retryAfterSec: limit.retryAfterSec },
      { "Retry-After": String(limit.retryAfterSec) }
    );
  }

  const apiKey = String(process.env.TAVILY_API_KEY || "").trim();

  try {
    const body = await getSearchResult(apiKey);
    return sendJson(res, 200, body);
  } catch (err) {
    // The service already catches errors, so this is a last safety net.
    // The user still gets the starter list, never a blank page.
    console.error("[api/search] unexpected error:", err);
    const { starterResponse } = require("../lib/search-service");
    return sendJson(res, 200, starterResponse({ fallback: true }));
  }
}

module.exports = handler;

// Vercel reads this (in seconds). The search deadline keeps us under it.
module.exports.config = { maxDuration: 15 };

/* Exposed only for local tests. */
module.exports._internals = { clientIp };
