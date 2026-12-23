import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function decodeMasterKey(raw) {
  const key = Buffer.from(String(raw || "").trim(), "base64");
  if (key.length !== 32) {
    throw new Error("TERMINAL_MASTER_KEY must be a base64 value of exactly 32 bytes.");
  }
  return key;
}

/** Load the local development master key, or create it once with mode 0600. */
function localMasterKey(dataDir) {
  const keyPath = path.join(dataDir, "master.key");
  if (fs.existsSync(keyPath)) {
    return decodeMasterKey(fs.readFileSync(keyPath, "utf8"));
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(keyPath, key.toString("base64") + "\n", { mode: 0o600, flag: "wx" });
  return key;
}

function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function hostList(value) {
  const items = Array.isArray(value) ? value : String(value || "").split(",");
  return items.map((item) => String(item || "").trim()).filter(Boolean);
}

export function loadConfig(overrides = {}) {
  const env = { ...process.env, ...(overrides.env || {}) };
  const isProd = env.NODE_ENV === "production";

  const dataDir = overrides.dataDir || env.TERMINAL_DATA_DIR || path.join(ROOT, "data");
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

  let masterKey;
  if (env.TERMINAL_MASTER_KEY) {
    masterKey = decodeMasterKey(env.TERMINAL_MASTER_KEY);
  } else {
    // No key in the environment: create one in the data folder once and reuse it.
    // With a persistent volume at /data the same key survives redeploys.
    masterKey = localMasterKey(dataDir);
  }

  // Public base URL. Hosts like Railway and Render expose the domain automatically.
  const hostDomain = String(env.RAILWAY_PUBLIC_DOMAIN || env.RENDER_EXTERNAL_URL || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const envPublicUrl = String(env.TERMINAL_PUBLIC_URL || "").trim();
  const publicUrl = String(
    overrides.publicUrl !== undefined
      ? overrides.publicUrl
      : envPublicUrl || (hostDomain ? `https://${hostDomain}` : "")
  )
    .trim()
    .replace(/\/+$/, "");

  // Secure cookies: explicit env wins; otherwise turn on for an HTTPS public URL.
  const secureEnv = String(env.TERMINAL_SECURE_COOKIES || "").trim();
  const secureCookies = secureEnv !== "" ? secureEnv === "1" : /^https:\/\//i.test(publicUrl);

  return {
    root: ROOT,
    publicDir: path.join(ROOT, "public"),
    logoPath: path.resolve(ROOT, "..", "terminal-logo.webp"),
    dataDir,
    dbPath: overrides.dbPath || env.TERMINAL_DB_PATH || path.join(dataDir, "terminal.db"),
    masterKey,
    isProd,
    secureCookies,
    port: positiveInt(overrides.port || env.PORT || env.TERMINAL_PORT, 4100),
    host: overrides.host || env.TERMINAL_HOST || "127.0.0.1",
    sessionTtlMs: positiveInt(env.TERMINAL_SESSION_TTL_MS, 12 * 60 * 60 * 1000),
    setupToken: overrides.setupToken || env.TERMINAL_SETUP_TOKEN || "",
    // SSH layer. Private and local addresses are blocked unless listed here.
    sshAllowedHosts: hostList(
      overrides.sshAllowedHosts !== undefined ? overrides.sshAllowedHosts : env.TERMINAL_SSH_ALLOWED_HOSTS
    ),
    sshConnectTimeoutMs: positiveInt(overrides.sshConnectTimeoutMs || env.TERMINAL_SSH_CONNECT_TIMEOUT_MS, 8000),
    sshCommandTimeoutMs: positiveInt(overrides.sshCommandTimeoutMs || env.TERMINAL_SSH_COMMAND_TIMEOUT_MS, 10000),
    sshMaxOutputBytes: positiveInt(overrides.sshMaxOutputBytes || env.TERMINAL_SSH_MAX_OUTPUT_BYTES, 65536),
    // Xray install and config apply can take a few minutes on a slow server.
    xrayInstallTimeoutMs: positiveInt(overrides.xrayInstallTimeoutMs || env.TERMINAL_XRAY_INSTALL_TIMEOUT_MS, 180000),
    // Public base URL used to build subscription links. Empty means use the request host.
    publicUrl,
    // How often expired or over-quota users are enforced on the Xray core. 0 disables the timer.
    enforceIntervalMs:
      overrides.enforceIntervalMs !== undefined
        ? Math.max(0, Number(overrides.enforceIntervalMs) || 0)
        : env.TERMINAL_ENFORCE_INTERVAL_MS !== undefined
          ? Math.max(0, Number(env.TERMINAL_ENFORCE_INTERVAL_MS) || 0)
          : env.NODE_ENV === "test"
            ? 0
            : 60000,
  };
}

export { ROOT };
