#!/usr/bin/env node
"use strict";

// Pterodactyl / KataBump Node.js egg entrypoint. Railway, Docker, the VPS
// installer and local development keep using `node panel/server.js`.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");

const ROOT = __dirname;
const MIN_NODE = [22, 13, 0];
const DEFAULT_PUBLIC_PORT = 20275;
const PANEL_DIR = path.join(ROOT, "panel");
const START_MODULE = path.join(PANEL_DIR, "lib", "start.js");

function parseNodeVersion(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(version || "").trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function isNodeVersionSupported(version) {
  const parts = parseNodeVersion(version);
  if (!parts) return false;
  for (let i = 0; i < 3; i += 1) {
    if (parts[i] > MIN_NODE[i]) return true;
    if (parts[i] < MIN_NODE[i]) return false;
  }
  return true;
}

function assertNodeVersion(version = process.versions.node) {
  if (!isNodeVersionSupported(version)) {
    throw new Error(
      `Node.js ${MIN_NODE.join(".")} or newer is required (current: ${version ? "v" + version : "unknown"}). ` +
        "Switch the egg/container runtime to Node.js 22.13+ and start with: node index.js"
    );
  }
}

function resolveDataDir(env = process.env) {
  const raw = String(env.TERMINAL_DATA_DIR || "").trim();
  if (!raw) return path.join(ROOT, "data");
  return path.resolve(ROOT, raw);
}

/**
 * Apply Pterodactyl single-port defaults without overriding explicit values.
 * The public port defaults to Pterodactyl's allocation (SERVER_PORT) and then
 * to 20275; local Xray listens on port + 1 on loopback in single-port mode.
 */
function prepareEnvironment(env = process.env) {
  if (!String(env.TERMINAL_SINGLE_PORT || "").trim()) env.TERMINAL_SINGLE_PORT = "1";
  if (!String(env.TERMINAL_HOST || "").trim()) env.TERMINAL_HOST = "0.0.0.0";
  if (!String(env.TERMINAL_SETUP_MODE || "").trim()) env.TERMINAL_SETUP_MODE = "open";
  if (!String(env.TERMINAL_LOCAL_XRAY || "").trim()) env.TERMINAL_LOCAL_XRAY = "1";
  if (!String(env.TERMINAL_LOCAL_XRAY_AUTO || "").trim()) env.TERMINAL_LOCAL_XRAY_AUTO = "1";
  if (!String(env.PORT || "").trim() && !String(env.TERMINAL_PORT || "").trim()) {
    const serverPort = String(env.SERVER_PORT || "").trim();
    env.TERMINAL_PORT = serverPort || String(DEFAULT_PUBLIC_PORT);
  }
  env.TERMINAL_DATA_DIR = resolveDataDir(env);
  return env;
}

/**
 * Verify that the local data folder (database, master.key, backups, TLS and
 * Xray files) is writable before importing the panel.
 */
function ensureWritableDataDir(dataDir) {
  let probe = "";
  try {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    probe = path.join(
      dataDir,
      `.terminal-write-test-${process.pid}-${crypto.randomBytes(4).toString("hex")}`
    );
    fs.writeFileSync(probe, "ok", { mode: 0o600, flag: "wx" });
  } catch (err) {
    throw new Error(
      `Data directory is not writable: ${dataDir} (${err && err.message ? err.message : "permission denied"}). ` +
        "Set TERMINAL_DATA_DIR to a writable folder on persistent storage."
    );
  } finally {
    if (probe) {
      try {
        fs.unlinkSync(probe);
      } catch {
        /* best effort cleanup */
      }
    }
  }
  return dataDir;
}

function panelDependenciesReady(root = ROOT) {
  return fs.existsSync(path.join(root, "panel", "node_modules", "ssh2", "package.json"));
}

/**
 * Install production panel dependencies on first start when the upload does
 * not include panel/node_modules. Pterodactyl/KataBump file uploads usually
 * omit node_modules; the panel only needs the pinned ssh2 runtime dependency.
 */
function ensurePanelDependencies(root = ROOT, options = {}) {
  if (panelDependenciesReady(root)) return "present";
  const panelDir = path.join(root, "panel");
  if (!fs.existsSync(path.join(panelDir, "package-lock.json"))) {
    throw new Error(
      `Panel dependencies are missing and panel/package-lock.json was not found in ${panelDir}. ` +
        "Upload the complete panel folder."
    );
  }
  const runner = options.spawnSyncImpl || spawnSync;
  const npmCommand = options.npmCommand || (process.platform === "win32" ? "npm.cmd" : "npm");
  const args = ["ci", "--omit=dev", "--ignore-scripts"];
  console.log("[terminal] Installing panel runtime dependencies with npm ci --omit=dev --ignore-scripts ...");
  const result = runner(npmCommand, args, {
    cwd: panelDir,
    stdio: "inherit",
    env: process.env,
  });
  if (result && result.error) {
    const reason = result.error.code === "ENOENT" ? "npm was not found in PATH" : result.error.message;
    throw new Error(
      `Panel dependencies are missing and npm ci failed (${reason}). ` +
        "Run manually once: cd panel && npm ci --omit=dev --ignore-scripts"
    );
  }
  if (!result || result.status !== 0) {
    const code = result && result.status !== null ? result.status : "unknown";
    throw new Error(
      `Panel dependency install failed with exit code ${code}. ` +
        "Run manually in the server console: cd panel && npm ci --omit=dev --ignore-scripts"
    );
  }
  if (!panelDependenciesReady(root)) {
    throw new Error(
      "Panel dependency install finished but panel/node_modules/ssh2 is still missing. " +
        "Run manually in the server console: cd panel && npm ci --omit=dev --ignore-scripts"
    );
  }
  return "installed";
}

async function main() {
  assertNodeVersion();
  prepareEnvironment(process.env);
  const dataDir = ensureWritableDataDir(process.env.TERMINAL_DATA_DIR);
  ensurePanelDependencies();
  console.log(`[terminal] Starting TERMINAL Panel (data: ${dataDir})`);
  let startPanel;
  try {
    ({ startPanel } = await import(pathToFileURL(START_MODULE).href));
  } catch (err) {
    const detail = err && err.message ? err.message : String(err);
    throw new Error(
      `Unable to load panel modules: ${detail}. ` +
        "Upload the complete panel folder and retry node index.js. " +
        "If panel/node_modules is incomplete, run: cd panel && npm ci --omit=dev --ignore-scripts"
    );
  }
  await startPanel();
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[terminal] startup failed:", err && err.message ? err.message : err);
    process.exit(1);
  });
}

module.exports = {
  DEFAULT_PUBLIC_PORT,
  MIN_NODE,
  assertNodeVersion,
  ensurePanelDependencies,
  ensureWritableDataDir,
  isNodeVersionSupported,
  panelDependenciesReady,
  prepareEnvironment,
  resolveDataDir,
};
