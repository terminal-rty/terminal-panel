/**
 * Free VPS Hunter — search flow (cache + coalescing + fallback).
 *
 * getSearchResult(apiKey) does this, in order:
 *   1. No API key?             -> starter list, meta.keyMissing = true
 *   2. Fresh cache (30 min)?   -> cached result, no web search, instant
 *   3. Search already running? -> wait for (or share) that ONE search
 *   4. Old cache exists?       -> send old result NOW, refresh in background
 *   5. Otherwise               -> run one live search and cache it
 *
 * Live search now runs only a small batch of queries (rotated), stores the
 * growing offer list in D1 when available, and stops when the credit cap
 * is reached. If a live search fails or times out, the user gets the last
 * good cached result (meta.stale = true) or the built-in starter list.
 * Never a blank page.
 */

"use strict";

const config = require("./config");
const STARTERS = require("../starters");
const { TtlCache, SingleFlight } = require("./cache");
const { searchAll } = require("./tavily");
const { buildProviders, combine, mergeProviders, toProvider } = require("./providers");
const storage = require("./storage");

const CACHE_KEY = "search";

const cache = new TtlCache({ ttlMs: config.cacheTtlMs, maxEntries: config.cacheMaxEntries });
const flight = new SingleFlight();

let memoryCursor = 0;

function baseMeta(extra) {
  return {
    live: 0,
    starter: STARTERS.length,
    queries: config.queries.length,
    raw: 0,
    errors: [],
    keyMissing: false,
    keyInvalid: false,
    partial: false,
    cached: false,
    stale: false,
    ...extra,
  };
}

/** Response with only the built-in starter list. */
function starterResponse(extraMeta) {
  const { providers } = buildProviders(STARTERS, []);
  return {
    updatedAt: new Date().toISOString(),
    providers,
    meta: baseMeta(extraMeta),
  };
}

/** Take a stored result and mark it as cached / stale. The stored copy is untouched. */
function fromCache(stored, extraMeta) {
  return {
    updatedAt: stored.updatedAt,
    providers: stored.providers,
    meta: { ...stored.meta, cached: true, ...extraMeta },
  };
}

/** True when the errors mean the API key itself is bad. */
function isKeyInvalid(errors) {
  return errors.some((e) => /\b(401|403|422)\b|invalid api key|unauthorized/i.test(e));
}

function cloneProvider(p) {
  return {
    ...p,
    flags: { ...(p.flags || {}) },
    badges: (p.badges || []).map((b) => ({ ...b })),
  };
}

function batchSize() {
  return config.batchSize || 8;
}

function batchCount() {
  return Math.max(1, Math.ceil(config.queries.length / batchSize()));
}

function selectBatch(cursor) {
  const idx = ((cursor % batchCount()) + batchCount()) % batchCount();
  const start = idx * batchSize();
  return config.queries.slice(start, start + batchSize());
}

async function getCursor(db) {
  if (db) {
    try {
      const v = await storage.getMeta(db, "query_cursor");
      if (v == null) return 0;
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? n : 0;
    } catch (e) {
      return 0;
    }
  }
  return memoryCursor;
}

async function setCursor(db, value) {
  if (db) {
    try {
      await storage.setMeta(db, "query_cursor", String(value));
    } catch (e) {
      /* ignore */
    }
  } else {
    memoryCursor = value;
  }
}

/** Run ONE live web search. Never throws. */
async function runLiveSearch(apiKey) {
  const db = storage.getDb();

  let cursor = 0;
  try {
    cursor = await getCursor(db);
  } catch (e) {
    cursor = 0;
  }

  const batch = selectBatch(cursor);
  const batchCredits = batch.length * (config.creditsPerQuery || 2);

  // Credit guard: stop live search when the monthly cap would be exceeded.
  if (db) {
    try {
      const usage = await storage.getCreditUsage(db);
      if (usage.used + batchCredits > (config.creditCap || 900)) {
        const old = cache.get(CACHE_KEY);
        if (old) return fromCache(old.value, { stale: true, source: "cache", creditGuard: true });
        try {
          const d1 = await storage.readOffers(db);
          if (d1 && d1.length) {
            const providers = combine(STARTERS, d1);
            return {
              updatedAt: (await storage.getMeta(db, "last_refresh")) || new Date().toISOString(),
              providers,
              meta: baseMeta({ live: d1.length, cached: true, stale: true, source: "cache", creditGuard: true }),
            };
          }
        } catch (e) {
          /* ignore */
        }
        return starterResponse({ creditGuard: true, fallback: true });
      }
    } catch (e) {
      /* ignore credit errors, continue */
    }
  }

  let raw = [];
  let errors = [];

  try {
    const result = await searchAll(batch, apiKey, config);
    raw = result.raw;
    errors = result.errors;
  } catch (err) {
    errors = [String((err && err.message) || err).slice(0, 140)];
  }

  const keyInvalid = isKeyInvalid(errors);

  const queued = raw.map(toProvider).filter(Boolean);
  const mergedNew = mergeProviders(queued).slice(0, config.maxLiveProviders);

  // Accumulate with previous offers (memory + D1).
  let previousWeb = [];
  const oldCache = cache.get(CACHE_KEY);
  if (oldCache && oldCache.value) {
    previousWeb = (oldCache.value.providers || [])
      .filter((p) => p.source === "web")
      .map(cloneProvider);
  }
  let d1Web = [];
  if (db) {
    try {
      d1Web = await storage.readOffers(db);
    } catch (e) {
      d1Web = [];
    }
  }

  const accumulated = mergeProviders([...d1Web, ...previousWeb, ...mergedNew]).slice(0, config.maxLiveProviders);

  // Bad key: fall back, do not overwrite.
  if (keyInvalid) {
    const old = cache.get(CACHE_KEY);
    if (old) return fromCache(old.value, { stale: true, errors, keyInvalid });
    return starterResponse({ errors, keyInvalid, live: 0, raw: raw.length, fallback: true });
  }

  // Total failure with nothing accumulated: fall back.
  if (errors.length === batch.length && mergedNew.length === 0 && accumulated.length === 0) {
    const old = cache.get(CACHE_KEY);
    if (old) return fromCache(old.value, { stale: true, errors });
    return starterResponse({ errors, live: 0, raw: raw.length, fallback: true });
  }

  // If every query in this batch failed but we have accumulated offers, keep them (stale).
  const allFailed = errors.length === batch.length && mergedNew.length === 0;

  const now = new Date().toISOString();
  // A search snippet does not verify a provider; never stamp it as verified.

  // Update D1 + cursor + credits.
  if (db) {
    try {
      await storage.writeOffers(db, accumulated);
      await setCursor(db, (cursor + 1) % batchCount());
      if (!allFailed) await storage.addCredits(db, batchCredits);
      await storage.setMeta(db, "last_refresh", now);
    } catch (e) {
      console.error("[search-service] D1 write failed:", e);
    }
  } else {
    memoryCursor = (cursor + 1) % batchCount();
  }

  const combinedProviders = combine(STARTERS, accumulated);

  const fresh = {
    updatedAt: now,
    providers: combinedProviders,
    meta: baseMeta({
      live: accumulated.length,
      raw: raw.length,
      errors,
      keyInvalid: false,
      partial: errors.length > 0,
      cached: false,
      stale: allFailed,
      source: "live",
      creditGuard: false,
    }),
  };

  if (!allFailed) cache.set(CACHE_KEY, fresh);
  return fresh;
}

/** Refresh the cache in the background. Errors are already handled inside. */
function refreshInBackground(apiKey) {
  flight
    .run(CACHE_KEY, () => runLiveSearch(apiKey))
    .catch((err) => console.error("[search-service] background refresh failed:", err));
}

/**
 * Main entry. Returns the JSON body for /api/search.
 * Never throws.
 */
async function getSearchResult(apiKey) {
  // 1. No key yet? The page still works with the starter list.
  if (!apiKey) return starterResponse({ keyMissing: true });

  // 2. Fresh cache: most users get this path. No web search is made.
  const entry = cache.get(CACHE_KEY);
  if (entry && entry.fresh) {
    return fromCache(entry.value, { stale: false, source: "cache" });
  }

  // 3. A search is already running: share it. Do not start another one.
  if (flight.has(CACHE_KEY)) {
    if (entry) return fromCache(entry.value, { stale: true, refreshing: true });
    try {
      const shared = await flight.run(CACHE_KEY, () => runLiveSearch(apiKey));
      return { ...shared, meta: { ...shared.meta, cached: true, shared: true } };
    } catch {
      return starterResponse({ fallback: true });
    }
  }

  // 4. Old result exists: send it right away and refresh in the background.
  if (entry) {
    refreshInBackground(apiKey);
    return fromCache(entry.value, { stale: true, refreshing: true });
  }

  // 4b. No memory cache but D1 has offers: serve them, refresh in background.
  const db = storage.getDb();
  if (db) {
    try {
      const d1 = await storage.readOffers(db);
      if (d1 && d1.length) {
        const providers = combine(STARTERS, d1);
        const lastRefresh = await storage.getMeta(db, "last_refresh");
        refreshInBackground(apiKey);
        return {
          updatedAt: lastRefresh || new Date().toISOString(),
          providers,
          meta: baseMeta({ live: d1.length, cached: true, stale: true, source: "cache", refreshing: true }),
        };
      }
    } catch (e) {
      /* ignore */
    }
  }

  // 5. Cold start: run one search. Everyone who comes now shares it (step 3).
  try {
    return await flight.run(CACHE_KEY, () => runLiveSearch(apiKey));
  } catch (err) {
    console.error("[search-service] unexpected search error:", err);
    return starterResponse({ fallback: true });
  }
}

module.exports = {
  getSearchResult,
  starterResponse,
  // For tests only:
  _cache: cache,
  _flight: flight,
};
