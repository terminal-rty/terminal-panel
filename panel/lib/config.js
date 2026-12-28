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
function localMasterKey(dataDir, dbPath) {
  const keyPath = path.join(dataDir, "master.key");
  if (fs.existsSync(keyPath)) {
    return decodeMasterKey(fs.readFileSync(keyPath, "utf8"));
  }
  // Never generate a replacement key when an existing database depends on one.
  const dbExists =
    fs.existsSync(dbPath) ||
    fs.existsSync(dbPath + "-wal") ||
    fs.existsSync(dbPath + "-shm") ||
    fs.existsSync(dbPath + "-journal");
  if (dbExists) {
    throw new Error(
      "TERMINAL_MASTER_KEY is missing but an existing database was found at " +
        dbPath +
        ". Provide the original key via TERMINAL_MASTER_KEY or restore master.key. " +
        "Refusing to generate a replacement key to avoid data loss."
    );
  }
  const key = crypto.randomBytes(32);
  try {
    fs.writeFileSync(keyPath, key.toString("base64") + "\n", { mode: 0o600, flag: "wx" });
  } catch (err) {
    if (err && err.code === "EEXIST") {
      return decodeMasterKey(fs.readFileSync(keyPath, "utf8"));
    }
    throw err;
  }
  return key;
}

function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function portNumber(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : fallback;
}

function boolFlag(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  const text = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(text)) return true;
  if (["0", "false", "no", "off"].includes(text)) return false;
  return fallback;
}

function setupMode(value) {
  const mode = String(value || "").trim().toLowerCase();
  return mode === "open" ? "open" : "token";
}

function hostList(value) {
  const items = Array.isArray(value) ? value : String(value || "").split(",");
  return items.map((item) => String(item || "").trim()).filter(Boolean);
}

function hostFromUrl(value) {
  try {
    return new URL(String(value)).hostname.replace(/^\[|\]$/g, "");
  } catch {
    return "";
  }
}

export function loadConfig(overrides = {}) {
  const env = { ...process.env, ...(overrides.env || {}) };
  const isProd = env.NODE_ENV === "production";
  const singlePort =
    overrides.singlePort !== undefined
      ? Boolean(overrides.singlePort)
      : boolFlag(env.TERMINAL_SINGLE_PORT, false);

  const dataDir = overrides.dataDir || env.TERMINAL_DATA_DIR || path.join(ROOT, "data");
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

  // Check data directory accessibility and permissions.
  let dataDirWritable = false;
  let dataDirError = "";
  try {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const probe = path.join(dataDir, ".terminal-write-test");
    fs.writeFileSync(probe, "ok", { mode: 0o600, flag: "wx" });
    fs.unlinkSync(probe);
    dataDirWritable = true;
  } catch (err) {
    dataDirError = (err && err.message) || "not writable";
    try { fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 }); } catch {}
  }

  let masterKey;
  let masterKeySource = "generated";
  if (env.TERMINAL_MASTER_KEY) {
    masterKey = decodeMasterKey(env.TERMINAL_MASTER_KEY);
    masterKeySource = "env";
  } else {
    // No key in the environment: create one in the data folder once and reuse it.
    // With a persistent volume at /data the same key survives redeploys.
    masterKey = localMasterKey(dataDir, overrides.dbPath || env.TERMINAL_DB_PATH || path.join(dataDir, "terminal.db"));
    const keyPath = path.join(dataDir, "master.key");
    masterKeySource = fs.existsSync(keyPath) ? "file" : "generated";
  }

  const dbPath = overrides.dbPath || env.TERMINAL_DB_PATH || path.join(dataDir, "terminal.db");
  const databaseExists =
    fs.existsSync(dbPath) ||
    fs.existsSync(dbPath + "-wal") ||
    fs.existsSync(dbPath + "-shm");
  const keyExists = fs.existsSync(path.join(dataDir, "master.key"));

  // Storage diagnostics: distinguish verified, unverified and problem states.
  let storageStatus = "unverified";
  const storageMessages = [];
  if (!dataDirWritable) {
    storageStatus = "problem";
    storageMessages.push("Data directory is not writable: " + dataDirError);
  }
  if (masterKeySource === "env") {
    storageStatus = "verified";
    storageMessages.push("Master key is provided by the environment (survives redeployments).");
  } else if (masterKeySource === "file") {
    storageStatus = "unverified";
    storageMessages.push(
      "Master key is stored in data/master.key. Persistence depends on a mounted volume at the data directory."
    );
  } else {
    storageStatus = databaseExists ? "problem" : "unverified";
    storageMessages.push(
      "Master key was generated locally. Mount a persistent volume to keep data across redeployments."
    );
  }
  if (!databaseExists) {
    storageMessages.push("No existing database found; a new one will be created.");
  } else {
    storageMessages.push("Existing database found.");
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

  // Secure cookies: explicit env wins; otherwise turn on for HTTPS. Single-port
  // mode always terminates HTTPS for the panel, so secure cookies default on.
  const secureEnv = String(env.TERMINAL_SECURE_COOKIES || "").trim();
  const secureCookies =
    overrides.secureCookies !== undefined
      ? Boolean(overrides.secureCookies)
      : secureEnv !== ""
        ? secureEnv === "1"
        : singlePort || /^https:\/\//i.test(publicUrl);

  const port = positiveInt(overrides.port || env.PORT || env.TERMINAL_PORT, 4100);
  const localXrayEnabled =
    overrides.localXrayEnabled !== undefined
      ? Boolean(overrides.localXrayEnabled)
      : boolFlag(env.TERMINAL_LOCAL_XRAY, false);
  const localXrayDefaultPort = singlePort ? (port < 65535 ? port + 1 : port - 1) : 443;
  const localXrayPort = portNumber(
    overrides.localXrayPort !== undefined ? overrides.localXrayPort : env.TERMINAL_LOCAL_XRAY_PORT,
    localXrayDefaultPort
  );
  if (singlePort && localXrayEnabled && localXrayPort === port) {
    throw new Error(
      "TERMINAL_LOCAL_XRAY_PORT must be different from the public port when TERMINAL_SINGLE_PORT=1."
    );
  }

  const localXrayDir = overrides.localXrayDir || env.TERMINAL_LOCAL_XRAY_DIR || path.join(dataDir, "xray");
  let localXrayPublicHost = String(
    overrides.localXrayPublicHost !== undefined
      ? overrides.localXrayPublicHost
      : env.TERMINAL_LOCAL_PUBLIC_HOST ||
          env.RAILWAY_TCP_PROXY_DOMAIN ||
          ""
  ).trim();
  if (!localXrayPublicHost && singlePort) {
    const serverIp = String(env.SERVER_IP || "").trim();
    if (serverIp && !["0.0.0.0", "::", "0:0:0:0:0:0:0:0"].includes(serverIp)) {
      localXrayPublicHost = serverIp;
    } else if (publicUrl) {
      localXrayPublicHost = hostFromUrl(publicUrl);
    }
  }
  const localXrayPublicPort = portNumber(
    overrides.localXrayPublicPort !== undefined
      ? overrides.localXrayPublicPort
      : env.TERMINAL_LOCAL_PUBLIC_PORT || env.RAILWAY_TCP_PROXY_PORT,
    singlePort ? port : null
  );

  const tlsCertPathRaw = String(
    overrides.tlsCertPath !== undefined ? overrides.tlsCertPath : env.TERMINAL_TLS_CERT || ""
  ).trim();
  const tlsKeyPathRaw = String(
    overrides.tlsKeyPath !== undefined ? overrides.tlsKeyPath : env.TERMINAL_TLS_KEY || ""
  ).trim();
  if (Boolean(tlsCertPathRaw) !== Boolean(tlsKeyPathRaw)) {
    throw new Error("TERMINAL_TLS_CERT and TERMINAL_TLS_KEY must be set together.");
  }

  return {
    root: ROOT,
    publicDir: path.join(ROOT, "public"),
    logoPath: path.resolve(ROOT, "..", "terminal-logo.webp"),
    dataDir,
    dbPath,
    backupDir: overrides.backupDir || env.TERMINAL_BACKUP_DIR || path.join(dataDir, "backups"),
    masterKey,
    isProd,
    singlePort,
    secureCookies,
    port,
    host: overrides.host || env.TERMINAL_HOST || "127.0.0.1",
    sessionTtlMs: positiveInt(env.TERMINAL_SESSION_TTL_MS, 12 * 60 * 60 * 1000),
    setupToken: overrides.setupToken || env.TERMINAL_SETUP_TOKEN || "",
    // "token" (default) requires the one-time setup code. "open" allows the
    // first visitor to create the owner account, for one-click cloud deploys.
    setupMode:
      overrides.setupMode !== undefined ? setupMode(overrides.setupMode) : setupMode(env.TERMINAL_SETUP_MODE),
    // SSH layer. Private and local addresses are blocked unless listed here.
    sshAllowedHosts: hostList(
      overrides.sshAllowedHosts !== undefined ? overrides.sshAllowedHosts : env.TERMINAL_SSH_ALLOWED_HOSTS
    ),
    sshConnectTimeoutMs: positiveInt(overrides.sshConnectTimeoutMs || env.TERMINAL_SSH_CONNECT_TIMEOUT_MS, 8000),
    sshCommandTimeoutMs: positiveInt(overrides.sshCommandTimeoutMs || env.TERMINAL_SSH_COMMAND_TIMEOUT_MS, 10000),
    sshMaxOutputBytes: positiveInt(overrides.sshMaxOutputBytes || env.TERMINAL_SSH_MAX_OUTPUT_BYTES, 65536),
    // Local Xray host (PaaS/Railway/Pterodactyl). Disabled by default; opt in with TERMINAL_LOCAL_XRAY=1.
    localXrayEnabled,
    localXrayDir,
    localXrayBin:
      overrides.localXrayBin || env.TERMINAL_LOCAL_XRAY_BIN || path.join(localXrayDir, "bin", "xray"),
    localXrayPort,
    localXrayMaxRestarts: positiveInt(
      overrides.localXrayMaxRestarts !== undefined ? overrides.localXrayMaxRestarts : env.TERMINAL_LOCAL_XRAY_MAX_RESTARTS,
      3
    ),
    localXrayRestartDelayMs: positiveInt(
      overrides.localXrayRestartDelayMs !== undefined ? overrides.localXrayRestartDelayMs : env.TERMINAL_LOCAL_XRAY_RESTART_DELAY_MS,
      1000
    ),
    localXrayStartCheckMs: positiveInt(
      overrides.localXrayStartCheckMs !== undefined ? overrides.localXrayStartCheckMs : env.TERMINAL_LOCAL_XRAY_START_CHECK_MS,
      150
    ),
    // Optional one-click provisioning: create the local node from the provider's
    // public TCP endpoint env vars and run AUTO setup on start.
    localXrayAutoProvision:
      overrides.localXrayAutoProvision !== undefined
        ? Boolean(overrides.localXrayAutoProvision)
        : boolFlag(env.TERMINAL_LOCAL_XRAY_AUTO, false),
    localXrayPublicHost,
    localXrayPublicPort,
    // Panel HTTPS certificate in single-port mode. Empty paths create and reuse
    // a self-signed pair under tlsDir; both custom paths must be supplied together.
    tlsDir: overrides.tlsDir || env.TERMINAL_TLS_DIR || path.join(dataDir, "tls"),
    tlsCertPath: tlsCertPathRaw ? path.resolve(tlsCertPathRaw) : "",
    tlsKeyPath: tlsKeyPathRaw ? path.resolve(tlsKeyPathRaw) : "",
    // Xray install and config apply can take a few minutes on a slow server.
    xrayInstallTimeoutMs: positiveInt(overrides.xrayInstallTimeoutMs || env.TERMINAL_XRAY_INSTALL_TIMEOUT_MS, 180000),
    // Public base URL used to build subscription links. Empty means use the request host.
    publicUrl,
    storage: {
      status: storageStatus,
      dataDir,
      dataDirWritable,
      masterKeySource,
      databaseExists,
      keyExists,
      messages: storageMessages,
    },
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
