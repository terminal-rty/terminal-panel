/**
 * Free VPS Hunter — small local server (no packages needed).
 *
 * What it does:
 *   - Serves the static files (index.html, styles.css, app.js, starters.js)
 *     with gzip / brotli compression, ETag and Cache-Control headers.
 *   - Runs api/search.js at /api/search, so the site works the same way
 *     locally and on Vercel.
 *
 * Start it with:  npm start   (or: node server.js)
 */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

/* Load .env (if it exists) into process.env. Existing values win. */
try {
  const lines = fs.readFileSync(path.join(ROOT, ".env"), "utf8").split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  /* No .env file. That is fine: the page falls back to the starter list. */
}

const searchHandler = require("./api/search.js");

/* Only these file types are served. Everything else is 404. */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

/* Text files are compressed. Images and fonts are already compressed. */
const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".svg", ".txt"]);
const MIN_COMPRESS_BYTES = 512;

/* Static file cache: filePath -> { mtimeMs, raw, etag, gzip, br } */
const files = new Map();

function notFound(res) {
  res.statusCode = 404;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end("404 — Not found");
}

/** Read a file once and keep it in memory. Reload if the file changes. */
function loadFile(filePath) {
  const mtimeMs = fs.statSync(filePath).mtimeMs;
  let entry = files.get(filePath);
  if (entry && entry.mtimeMs === mtimeMs) return entry;

  const raw = fs.readFileSync(filePath);
  entry = {
    mtimeMs,
    raw,
    etag: '"' + crypto.createHash("sha1").update(raw).digest("base64url") + '"',
    gzip: null,
    br: null,
  };
  files.set(filePath, entry);
  return entry;
}

/** Pick brotli or gzip from the Accept-Encoding header, or "" for none. */
function pickEncoding(req, ext, size) {
  if (!COMPRESSIBLE.has(ext) || size < MIN_COMPRESS_BYTES) return "";
  const accept = String(req.headers["accept-encoding"] || "");
  if (/\bbr\b/.test(accept)) return "br";
  if (/\bgzip\b/.test(accept)) return "gzip";
  return "";
}

/** Compress once and remember the result. */
function compressed(entry, encoding) {
  if (encoding === "br") {
    if (!entry.br) entry.br = zlib.brotliCompressSync(entry.raw);
    return entry.br;
  }
  if (!entry.gzip) entry.gzip = zlib.gzipSync(entry.raw);
  return entry.gzip;
}

function serveStatic(req, res, filePath, ext) {
  let entry;
  try {
    entry = loadFile(filePath);
  } catch {
    return notFound(res);
  }

  // Browser already has this exact version? Send 304 without the body.
  res.setHeader("ETag", entry.etag);
  res.setHeader("Vary", "Accept-Encoding");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", MIME[ext]);
  res.setHeader("Cache-Control", ext === ".html" ? "no-cache" : "public, max-age=86400");

  if (req.headers["if-none-match"] === entry.etag) {
    res.statusCode = 304;
    return res.end();
  }

  const encoding = pickEncoding(req, ext, entry.raw.length);
  const body = encoding ? compressed(entry, encoding) : entry.raw;
  if (encoding) res.setHeader("Content-Encoding", encoding);
  res.setHeader("Content-Length", String(body.length));
  res.statusCode = 200;
  res.end(req.method === "HEAD" ? undefined : body);
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return notFound(res);
  }

  /* API route */
  if (pathname === "/api/search") {
    try {
      await searchHandler(req, res);
    } catch (err) {
      console.error("[server] API error:", err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ error: "server_error", message: "Unexpected server error." }));
      }
    }
    return;
  }

  /* Static files */
  if (req.method !== "GET" && req.method !== "HEAD") return notFound(res);
  if (pathname === "/") pathname = "/index.html";

  const filePath = path.join(ROOT, pathname);

  // Stay inside the project folder and only serve safe file types.
  if (!filePath.startsWith(ROOT + path.sep) || path.basename(filePath).startsWith(".")) {
    return notFound(res);
  }
  const ext = path.extname(filePath).toLowerCase();
  if (!MIME[ext]) return notFound(res);

  serveStatic(req, res, filePath, ext);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Free VPS Hunter is running at http://localhost:${PORT}`);
});
