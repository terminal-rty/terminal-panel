/**
 * Free VPS Hunter — build the Freebuff Sites bundle.
 *
 * What it does:
 *   1. Copies ONLY the public site files (index.html, styles.css, app.js,
 *      starters.js) into sites-dist/public/.
 *   2. Bundles sites/worker.js + api/search.js + lib/*.js into one Worker
 *      file: sites-dist/worker.js. No Node built-ins, no source map.
 *   3. Writes deploy.json (the Sites manifest) at the project root.
 *
 * Nothing else is uploaded: no .env, no key, no docs, no scripts, no deps.
 *
 * Run:  npm run build:sites
 */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "sites-dist");
const PUBLIC_DIR = path.join(OUT, "public");
const PUBLIC_FILES = ["index.html", "styles.css", "app.js", "starters.js", "terminal-logo.webp", "free-vps-hunter-tutorial.mp4"];

function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  // 1. Public files (exact copies — the design and Persian text do not change).
  for (const name of PUBLIC_FILES) {
    fs.copyFileSync(path.join(ROOT, name), path.join(PUBLIC_DIR, name));
  }

  // 2. Worker bundle. `process.env` becomes a small build-time object because
  //    Workers has no Node process; real values come from the Sites environment.
  esbuild.buildSync({
    entryPoints: [path.join(ROOT, "sites", "worker.js")],
    outfile: path.join(OUT, "worker.js"),
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    legalComments: "none",
    sourcemap: false,
    define: { "process.env": "__vpsEnv" },
    banner: {
      js: 'var __vpsEnv = { SEARCH_DEADLINE_MS: "12000", TAVILY_TIMEOUT_MS: "10000" };',
    },
  });

  // 3. Manifest used by the Sites deploy tool. Paths are relative to this file.
  const manifest = {
    entrypoint: "worker.js",
    compatibilityDate: "2026-12-01",
    modules: [{ name: "worker.js", type: "esm", path: "./sites-dist/worker.js" }],
    assetsDirectory: "./sites-dist/public",
    spa: false,
  };
  fs.writeFileSync(path.join(ROOT, "deploy.json"), JSON.stringify(manifest, null, 2) + "\n");

  const size = fs.statSync(path.join(OUT, "worker.js")).size;
  console.log(`sites-dist ready: worker.js ${size} bytes, public files: ${PUBLIC_FILES.join(", ")}`);
}

main();
