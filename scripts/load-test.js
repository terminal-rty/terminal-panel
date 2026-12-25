/**
 * Free VPS Hunter — load test (100 users at the same time).
 *
 * Run:  npm run load-test
 *
 * What it does:
 *   1. Starts a fake Tavily server on a random local port. It counts every
 *      web search call, so we can prove the real API is not called 100 times.
 *   2. Starts the real app server (server.js) pointed at the fake Tavily.
 *   3. Runs these scenarios and prints a short report:
 *        - 100 users at once with an empty cache (cold)
 *        - 100 users at once with a warm cache (cached, instant)
 *        - 100 users at once after the cache expires (one refresh, shared)
 *        - 11 searches from one IP (rate limit: 10 pass, 11th gets 429)
 *        - slow search API (timeout): old cached result is returned fast
 *   4. Exits with code 1 if any scenario fails.
 *
 * Zero packages. Node 18+.
 */

"use strict";

const http = require("http");
const { spawn } = require("child_process");
const path = require("path");
const { queries, batchSize } = require("../lib/config");

const ROOT = path.resolve(__dirname, "..");
const PORT = 3210;
const CACHE_TTL_MS = 1500; // short TTL, so the test runs fast
const TAVILY_TIMEOUT_MS = 700;
const SEARCH_DEADLINE_MS = 900;
const USERS = 100;

/* ------------------------------------------------------------------ */
/* Fake Tavily server                                                  */
/* ------------------------------------------------------------------ */

let mockMode = "ok"; // "ok" | "hang"
let upstreamCalls = 0;

function mockResults(query) {
  const qi = Math.max(0, queries.indexOf(query));
  const results = [];
  for (let i = 0; i < 6; i++) {
    const domain = `prov${qi}x${i}.com`;
    results.push({
      title: `Prov${qi}${i} - Free VPS Trial`,
      url: `https://www.${domain}/free-vps-trial`,
      content:
        `Prov${qi}${i} offers a free VPS trial with 1GB RAM, 1 vCPU and 20GB SSD. ` +
        "No credit card required. Free trial for 1 hour.",
    });
  }
  return results;
}

const mockServer = http.createServer((req, res) => {
  upstreamCalls += 1;
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    if (mockMode === "hang") {
      // Never answers in time: simulates a very slow web search API.
      setTimeout(() => {
        try {
          res.end("{}");
        } catch {
          /* ignore */
        }
      }, 30000).unref();
      return;
    }

    let query = "";
    try {
      query = JSON.parse(body).query || "";
    } catch {
      /* ignore */
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ results: mockResults(query) }));
  });
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const agent = new http.Agent({ keepAlive: true, maxSockets: 200 });

function requestSearch(ip) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const req = http.get(
      {
        host: "127.0.0.1",
        port: PORT,
        path: "/api/search",
        agent,
        headers: { "X-Forwarded-For": ip, Accept: "application/json" },
      },
      (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          let body = null;
          try {
            body = JSON.parse(text);
          } catch {
            /* not JSON */
          }
          resolve({ status: res.statusCode, ms, body });
        });
      }
    );
    req.on("error", (err) => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ status: 0, ms, error: err.message, body: null });
    });
    req.setTimeout(15000, () => req.destroy(new Error("client timeout")));
  });
}

/** Fire `count` searches at the same moment, each from a different IP. */
function burst(count, ipPrefix) {
  const jobs = [];
  for (let i = 0; i < count; i++) jobs.push(requestSearch(`${ipPrefix}.${i + 1}`));
  return Promise.all(jobs);
}

function stats(results) {
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const sum = times.reduce((a, b) => a + b, 0);
  const pick = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))];
  return {
    min: times[0] || 0,
    avg: times.length ? sum / times.length : 0,
    p95: pick(0.95),
    max: times[times.length - 1] || 0,
    ok: results.filter((r) => r.status === 200 && r.body && Array.isArray(r.body.providers)).length,
    failed: results.filter((r) => r.status !== 200 || !r.body || !Array.isArray(r.body.providers)).length,
  };
}

const ms = (n) => `${Math.round(n)}ms`;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    console.log(`  PASS  ${name}${detail ? " — " + detail : ""}`);
  } else {
    console.log(`  FAIL  ${name}${detail ? " — " + detail : ""}`);
    failures.push(name);
  }
}

function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let log = "";
    const timer = setTimeout(() => reject(new Error("App server did not start:\n" + log)), 10000);
    const onData = (chunk) => {
      log += chunk.toString();
      if (log.includes("is running at")) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", (chunk) => (log += chunk.toString()));
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`App server exited early (${code}):\n${log}`));
    });
  });
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  await new Promise((resolve) => mockServer.listen(0, "127.0.0.1", resolve));
  const mockPort = mockServer.address().port;

  const app = spawn(process.execPath, ["server.js"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      TAVILY_API_KEY: "test-key",
      TAVILY_ENDPOINT: `http://127.0.0.1:${mockPort}/search`,
      TAVILY_TIMEOUT_MS: String(TAVILY_TIMEOUT_MS),
      SEARCH_DEADLINE_MS: String(SEARCH_DEADLINE_MS),
      SEARCH_CACHE_TTL_MS: String(CACHE_TTL_MS),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(app);
    console.log(`\nLoad test: ${USERS} simultaneous users, cache TTL ${CACHE_TTL_MS}ms\n`);

    /* 1. Cold cache: 100 users at once ------------------------------- */
    console.log("1) Empty cache, 100 users at the same time (first search)");
    let before = upstreamCalls;
    let results = await burst(USERS, "10.0.1");
    let s = stats(results);
    let calls = upstreamCalls - before;
    console.log(
      `   ${s.ok}/${USERS} ok, failed ${s.failed} | avg ${ms(s.avg)}, p95 ${ms(s.p95)}, max ${ms(s.max)} | web API calls: ${calls}`
    );
    check("all 100 users got results", s.failed === 0);
    check("web API was called only once (shared search)", calls === batchSize, `${calls} calls (${batchSize} queries x 1 search)`);
    check("all users waited less than 3 seconds", s.max < 3000);

    /* 2. Warm cache: 100 users at once ------------------------------- */
    console.log("\n2) Warm cache, 100 more users (should be instant, no web API call)");
    before = upstreamCalls;
    results = await burst(USERS, "10.0.2");
    s = stats(results);
    calls = upstreamCalls - before;
    const cached = results.filter((r) => r.body && r.body.meta && r.body.meta.cached).length;
    console.log(
      `   ${s.ok}/${USERS} ok, failed ${s.failed} | avg ${ms(s.avg)}, p95 ${ms(s.p95)}, max ${ms(s.max)} | web API calls: ${calls} | from cache: ${cached}`
    );
    check("all 100 users got results", s.failed === 0);
    check("web API was NOT called", calls === 0, `${calls} calls`);
    check("all 100 users got the cached copy", cached === USERS, `${cached}/${USERS}`);
    check("p95 is under 500ms", s.p95 < 500);

    /* 3. Cache expired: 100 users at once ---------------------------- */
    console.log("\n3) Cache expired, 100 users at the same time (one shared refresh)");
    await sleep(CACHE_TTL_MS + 250);
    before = upstreamCalls;
    results = await burst(USERS, "10.0.3");
    s = stats(results);
    const staleServed = results.filter((r) => r.body && r.body.meta && r.body.meta.cached).length;
    console.log(
      `   ${s.ok}/${USERS} ok, failed ${s.failed} | avg ${ms(s.avg)}, p95 ${ms(s.p95)}, max ${ms(s.max)} | users served from old cache: ${staleServed}`
    );
    await sleep(400); // let the one background refresh finish
    calls = upstreamCalls - before;
    console.log(`   web API calls for the refresh: ${calls}`);
    check("all 100 users got results", s.failed === 0);
    check("old cache was used, nobody waited for the web", staleServed === USERS, `${staleServed}/${USERS}`);
    check("web API was called only once for the refresh", calls === batchSize, `${calls} calls`);
    check("all users answered under 500ms", s.max < 500, `max ${ms(s.max)}`);

    /* 4. Rate limit: one IP, 11 searches ----------------------------- */
    console.log("\n4) Rate limit: 11 searches from the same IP in one minute");
    const singles = [];
    for (let i = 0; i < 11; i++) singles.push(await requestSearch("10.9.9.9"));
    const okCount = singles.filter((r) => r.status === 200).length;
    const limited = singles.filter((r) => r.status === 429);
    const faMessage = limited[0] && limited[0].body && limited[0].body.message;
    console.log(`   ${okCount} allowed, ${limited.length} blocked with 429 | message: ${faMessage || "(none)"}`);
    check("first 10 searches are allowed", okCount === 10);
    check("the 11th search gets 429", limited.length === 1);
    check("the 429 answer has a Persian message", Boolean(faMessage) && /[\u0600-\u06FF]/.test(faMessage));

    /* 5. Slow web API (timeout): stale cache fallback ---------------- */
    console.log("\n5) Very slow web API (timeout): user must get the old cached result, fast");
    await sleep(CACHE_TTL_MS + 250);
    mockMode = "hang";
    before = upstreamCalls;
    const slow = await requestSearch("10.0.5.1");
    const meta = (slow.body && slow.body.meta) || {};
    const providerCount = (slow.body && slow.body.providers && slow.body.providers.length) || 0;
    console.log(
      `   status ${slow.status}, ${ms(slow.ms)} | stale: ${Boolean(meta.stale)}, providers: ${providerCount} | web API attempts: ${upstreamCalls - before}`
    );
    check("user got 200 with providers", slow.status === 200 && providerCount >= 8);
    check("answer was the old cached result", meta.stale === true);
    check("answer came fast (under 1 second)", slow.ms < 1000, ms(slow.ms));

    // The background refresh hits the slow API and must time out.
    await sleep(TAVILY_TIMEOUT_MS + 600);
    const failingCalls = upstreamCalls - before;
    const after = await requestSearch("10.0.5.2");
    const afterMeta = (after.body && after.body.meta) || {};
    const afterCount = (after.body && after.body.providers && after.body.providers.length) || 0;
    console.log(
      `   after the timeout: refresh attempts ${failingCalls}, timeout errors ${afterMeta.errors ? afterMeta.errors.length : 0} | next user: status ${after.status}, ${ms(after.ms)}, providers ${afterCount}, stale ${Boolean(afterMeta.stale)}`
    );
    check("the refresh did call the web API and timed out", failingCalls === batchSize, `${failingCalls} calls`);
    check("the next user still gets the old result (fast, not broken)", after.status === 200 && afterCount >= 8 && afterMeta.stale === true && after.ms < 1000);
    mockMode = "ok";

    console.log("\n" + (failures.length ? `RESULT: ${failures.length} check(s) FAILED:\n - ${failures.join("\n - ")}` : "RESULT: ALL CHECKS PASSED"));
    process.exitCode = failures.length ? 1 : 0;
  } finally {
    app.kill();
    agent.destroy();
    mockServer.close();
  }
}

main().catch((err) => {
  console.error("Load test crashed:", err);
  process.exitCode = 1;
});
