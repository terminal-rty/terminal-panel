/**
 * Free VPS Hunter — Netlify Functions adapter.
 *
 * Netlify calls this function for /api/search (see netlify.toml redirect).
 * It gives api/search.js the small req / res shape that file expects, so the
 * search logic in lib/ stays exactly the same as on Vercel and locally.
 *
 * Setup on Netlify:
 *   - Function URL:  /.netlify/functions/search
 *   - Public URL:    /api/search  (rewritten by netlify.toml and _redirects)
 *   - Secret:        add TAVILY_API_KEY in Site settings -> Environment
 *                    variables, then deploy again. Never put it in a file.
 */

"use strict";

// Netlify stops a function after 10 seconds on the free plan.
// Keep the whole search inside that limit. Real env vars still win.
if (!process.env.SEARCH_DEADLINE_MS) process.env.SEARCH_DEADLINE_MS = "8000";
if (!process.env.TAVILY_TIMEOUT_MS) process.env.TAVILY_TIMEOUT_MS = "6500";

const handler = require("../../api/search.js");

/** Netlify headers can be any case. Make them lower case, like Node does. */
function lowerHeaders(raw) {
  const out = {};
  if (!raw) return out;
  for (const name of Object.keys(raw)) out[name.toLowerCase()] = raw[name];
  return out;
}

exports.handler = async function (event) {
  const headers = lowerHeaders(event && event.headers);

  // Netlify sets the real visitor IP in this header.
  // api/search.js uses X-Forwarded-For for the rate limit, so copy it there.
  const clientIp = headers["x-nf-client-connection-ip"];
  if (clientIp) headers["x-forwarded-for"] = clientIp;

  // Minimal fake of Node's req / res objects.
  const req = {
    method: (event && event.httpMethod) || "GET",
    headers,
    socket: { remoteAddress: clientIp || "unknown" },
  };

  const out = { statusCode: 200, headers: {}, chunks: [] };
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
        out.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8"));
      }
      out.statusCode = res.statusCode;
      res.headersSent = true;
    },
  };

  await handler(req, res);

  return {
    statusCode: out.statusCode,
    headers: out.headers,
    body: Buffer.concat(out.chunks).toString("utf8"),
    isBase64Encoded: false,
  };
};
