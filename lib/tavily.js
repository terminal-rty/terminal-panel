/**
 * Free VPS Hunter — Tavily web search client.
 *
 * Sends all queries at the same time. Every call has a timeout, and the
 * whole search has a deadline too, so a slow API can never freeze the page.
 * A failed or slow call becomes an entry in `errors`; it never throws.
 */

"use strict";

function shortError(err) {
  if (err && err.name === "AbortError") return "timeout";
  return String((err && err.message) || err || "unknown error").slice(0, 140);
}

/** One query -> list of results. Throws on HTTP error or timeout. */
async function searchTavily(query, apiKey, cfg) {
  const controller = new AbortController();
  const timeoutMs = Math.min(cfg.tavilyTimeoutMs, cfg.searchDeadlineMs);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(cfg.tavilyEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        topic: "general",
        search_depth: "advanced",
        max_results: cfg.maxResultsPerQuery,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      // Do not echo provider response bodies: they could contain credentials.
      throw new Error(`Tavily HTTP ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Run all queries in parallel and wait until every one settles or the
 * overall deadline passes.
 * Returns { raw: [...results], errors: ["query: reason", ...] }.
 */
async function searchAll(queries, apiKey, cfg) {
  const slots = new Array(queries.length).fill(null);

  const tasks = queries.map((query, i) =>
    searchTavily(query, apiKey, cfg).then(
      (value) => {
        slots[i] = { ok: true, value };
      },
      (reason) => {
        slots[i] = { ok: false, reason };
      }
    )
  );

  let deadlineTimer;
  const deadline = new Promise((resolve) => {
    deadlineTimer = setTimeout(resolve, cfg.searchDeadlineMs);
  });

  await Promise.race([Promise.all(tasks), deadline]);
  clearTimeout(deadlineTimer);

  const raw = [];
  const errors = [];
  slots.forEach((slot, i) => {
    if (!slot) errors.push(`${queries[i]}: deadline reached`);
    else if (slot.ok) raw.push(...slot.value);
    else errors.push(`${queries[i]}: ${shortError(slot.reason)}`);
  });

  return { raw, errors };
}

module.exports = { searchTavily, searchAll, shortError };
