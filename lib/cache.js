/**
 * Free VPS Hunter — small in-memory helpers.
 *
 * TtlCache:     stores a value for a limited time (the 30 minute result cache).
 * SingleFlight: runs one async job per key. If 100 users ask for the same
 *               job at the same time, all 100 wait for the SAME promise and
 *               the job runs only once (request coalescing).
 */

"use strict";

class TtlCache {
  constructor({ ttlMs, maxEntries = 20 }) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
    this.map = new Map(); // key -> { value, expiresAt }
  }

  /**
   * Returns { value, fresh } or null when the key is unknown.
   * Old (expired) entries are kept, so the caller can use them as a fallback.
   */
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    return { value: entry.value, fresh: entry.expiresAt > Date.now() };
  }

  /** Save a value. The entry is fresh for ttlMs milliseconds. */
  set(key, value) {
    this.prune();
    this.map.delete(key); // re-insert, so the oldest key is always first
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  /** Drop expired entries, then the oldest ones if the cache is too big. */
  prune() {
    const now = Date.now();
    for (const [key, entry] of this.map) {
      if (entry.expiresAt <= now) this.map.delete(key);
    }
    while (this.map.size >= this.maxEntries) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }

  clear() {
    this.map.clear();
  }
}

class SingleFlight {
  constructor() {
    this.running = new Map(); // key -> Promise
  }

  /** Is a job with this key running right now? */
  has(key) {
    return this.running.has(key);
  }

  /**
   * Run fn(key) once. Everyone who calls run(key) while it is running gets
   * the same promise. The key is removed when the job finishes (pass or fail).
   */
  run(key, fn) {
    if (this.running.has(key)) return this.running.get(key);

    const promise = Promise.resolve()
      .then(fn)
      .finally(() => {
        if (this.running.get(key) === promise) this.running.delete(key);
      });

    this.running.set(key, promise);
    return promise;
  }
}

module.exports = { TtlCache, SingleFlight };
