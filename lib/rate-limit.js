/**
 * Free VPS Hunter — rate limiter.
 *
 * Simple fixed window: each key (an IP address) may make `max` requests
 * in `windowMs` milliseconds. After that it gets a 429 answer until the
 * window resets.
 *
 * Note: the counter lives in memory. On Vercel every server instance has
 * its own counter, so the real limit can be a little higher than `max`.
 */

"use strict";

class RateLimiter {
  constructor({ windowMs, max, maxKeys = 10000 }) {
    this.windowMs = windowMs;
    this.max = max;
    this.maxKeys = maxKeys;
    this.map = new Map(); // key -> { count, resetAt }
  }

  /**
   * Count one request for this key.
   * Returns { allowed, limit, remaining, retryAfterSec }.
   */
  check(key) {
    const now = Date.now();
    let entry = this.map.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + this.windowMs };
      this.map.set(key, entry);
    }

    entry.count += 1;
    this.prune(now);

    const allowed = entry.count <= this.max;
    return {
      allowed,
      limit: this.max,
      remaining: Math.max(0, this.max - entry.count),
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  /** Keep memory small: remove expired keys when the map gets big. */
  prune(now) {
    if (this.map.size <= this.maxKeys) return;
    for (const [key, entry] of this.map) {
      if (entry.resetAt <= now) this.map.delete(key);
    }
    // Still too big? Drop the oldest keys (Map keeps insertion order).
    while (this.map.size > this.maxKeys) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }

  clear() {
    this.map.clear();
  }
}

module.exports = { RateLimiter };
