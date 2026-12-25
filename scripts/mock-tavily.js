/**
 * Tiny stand-in for the Tavily search API, used only for local tests.
 * Start:  node scripts/mock-tavily.js [port]
 * Then set TAVILY_ENDPOINT=http://127.0.0.1:<port>/search
 *
 * Behavior:
 *   Authorization: Bearer bad-key   -> HTTP 401
 *   Authorization: Bearer slow-key  -> never answers fast (timeout test)
 *   anything else                   -> 6 fake web results per query
 */

"use strict";

const http = require("node:http");

const port = Number(process.argv[2] || 8799);

const RESULTS = [
  {
    url: "https://www.example-vps.com/free-trial?utm_source=test",
    title: "ExampleVPS - Free VPS Trial | 1GB RAM",
    content:
      "Get a free VPS trial with 1GB RAM, 1 vCPU and 20GB SSD for 24 hours. No credit card required.",
  },
  {
    url: "https://cloud.demo-host.io/pricing",
    title: "DemoHost Cloud",
    content:
      "Start with $100 free credits and a free tier cloud server. Credit card required for signup.",
  },
  {
    url: "https://www.reddit.com/r/selfhosted/comments/abc/free_vps",
    title: "Free VPS list : selfhosted",
    content: "A reddit thread about free VPS offers and cheap cloud servers. ".repeat(2),
  },
  {
    url: "https://cheapbox.net/vps",
    title: "CheapBox VPS",
    content:
      "Free VPS 1GB RAM for 1 hour, then $1 VPS plans with 2 vCPU and 40GB NVMe disk. No credit card needed.",
  },
  {
    url: "https://news.site.org/article",
    title: "Best free VPS deals in 2026",
    content:
      "A review of free cloud server trials: 2GB RAM, 1 vCPU, free forever tier and free credits worth $200.",
  },
];

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || !req.url.startsWith("/search")) {
    res.writeHead(404, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "not found" }));
  }

  const auth = String(req.headers.authorization || "");
  if (auth === "Bearer bad-key") {
    res.writeHead(401, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ detail: "Invalid API key" }));
  }

  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    let query = "";
    try {
      query = JSON.parse(body).query || "";
    } catch {
      /* ignore */
    }

    if (auth === "Bearer slow-key") {
      // Hold the request open so the client timeout kicks in.
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ query, results: RESULTS }));
      }, 60000).unref();
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ query, results: RESULTS }));
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`mock tavily on http://127.0.0.1:${port}/search`);
});
