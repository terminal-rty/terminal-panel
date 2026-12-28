import fs from "node:fs";
import tls from "node:tls";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { createSinglePortFront } from "./single-port.js";
import { ensureSelfSignedCertificate } from "./tls-cert.js";

function formatHostForUrl(host) {
  const value = String(host || "").trim();
  if (value.includes(":") && !value.startsWith("[")) return `[${value}]`;
  return value;
}

function certificateHosts(config) {
  const hosts = [];
  if (config.localXrayPublicHost) hosts.push(config.localXrayPublicHost);
  if (config.publicUrl) {
    try {
      hosts.push(new URL(config.publicUrl).hostname.replace(/^\[|\]$/g, ""));
    } catch {
      /* ignore invalid public URL; config already normalizes common cases */
    }
  }
  const host = String(config.host || "").trim();
  if (host && !["0.0.0.0", "::", "0:0:0:0:0:0:0:0"].includes(host)) hosts.push(host);
  return hosts;
}

/**
 * Load the panel HTTPS certificate for single-port mode. Custom cert/key files
 * must be supplied together; otherwise a self-signed pair is created once in
 * the data directory and reused on later restarts.
 */
export function loadSinglePortCredentials(config) {
  if (Boolean(config.tlsCertPath) !== Boolean(config.tlsKeyPath)) {
    throw new Error("TERMINAL_TLS_CERT and TERMINAL_TLS_KEY must be set together.");
  }
  let credentials;
  if (config.tlsCertPath && config.tlsKeyPath) {
    try {
      credentials = {
        cert: fs.readFileSync(config.tlsCertPath, "utf8"),
        key: fs.readFileSync(config.tlsKeyPath, "utf8"),
        certPath: config.tlsCertPath,
        keyPath: config.tlsKeyPath,
        source: "files",
        generated: false,
      };
    } catch (err) {
      throw new Error(
        `Unable to read panel TLS certificate/key files (${config.tlsCertPath}, ${config.tlsKeyPath}): ${err.message}`
      );
    }
  } else {
    credentials = {
      ...ensureSelfSignedCertificate(config.tlsDir, { hosts: certificateHosts(config) }),
      source: "self-signed",
    };
  }
  try {
    tls.createSecureContext({ cert: credentials.cert, key: credentials.key });
  } catch (err) {
    throw new Error(`Invalid panel TLS certificate/key: ${err.message}`);
  }
  return credentials;
}

/**
 * Map each enabled local REALITY inbound SNI to its loopback listen port. The
 * single-port front consults this list for every connection, so PRO inbound
 * changes take effect without restarting the public listener.
 */
export function listRealityRoutes(app) {
  const transports = new Map(
    app.services.servers.list().map((server) => [server.id, server.transport])
  );
  const routes = [];
  for (const row of app.services.core.inboundRows()) {
    if (!row || !row.enabled) continue;
    if (transports.get(row.server_id) !== "local") continue;
    let config;
    try {
      config = app.services.core.decryptInboundConfig(row);
    } catch {
      continue;
    }
    const inbounds = Array.isArray(config && config.inbounds) ? config.inbounds : [];
    const inbound = inbounds.find((item) => item && item.tag === row.tag) || inbounds[0];
    if (!inbound || inbound.protocol !== "vless") continue;
    const stream = inbound.streamSettings || {};
    if (stream.security !== "reality") continue;
    const reality = stream.realitySettings || {};
    const names = Array.isArray(reality.serverNames) ? reality.serverNames : [];
    const port = Number(inbound.port || row.listen_port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) continue;
    for (const sni of names) {
      if (sni) routes.push({ sni, port });
    }
  }
  return routes;
}

export async function startPanel(config = loadConfig(), options = {}) {
  const app = createApp(config);
  let front = null;
  let tlsCredentials = null;

  try {
    if (config.singlePort) {
      tlsCredentials = loadSinglePortCredentials(config);
      front = createSinglePortFront({
        panelServer: app.server,
        targetHost: "127.0.0.1",
        routes: [],
        getRoutes: () => listRealityRoutes(app),
        cert: tlsCredentials.cert,
        key: tlsCredentials.key,
      });
      await front.listen(config.port, config.host);
    } else {
      await new Promise((resolve, reject) => {
        const onError = (err) => {
          app.server.removeListener("listening", onListening);
          reject(err);
        };
        const onListening = () => {
          app.server.removeListener("error", onError);
          resolve();
        };
        app.server.once("error", onError);
        app.server.once("listening", onListening);
        app.server.listen(config.port, config.host);
      });
    }
  } catch (err) {
    if (front) {
      try {
        await front.close();
      } catch {
        /* ignore startup failure cleanup */
      }
    }
    try {
      app.close();
    } catch {
      /* ignore startup failure cleanup */
    }
    throw err;
  }

  const loginHost =
    config.localXrayPublicHost ||
    (config.host === "0.0.0.0" || config.host === "::" ? "127.0.0.1" : config.host);
  const loginUrl =
    config.publicUrl ||
    `${config.singlePort ? "https" : "http"}://${formatHostForUrl(loginHost)}:${config.port}`;

  if (config.singlePort) {
    console.log(
      `TERMINAL panel is running at https://${formatHostForUrl(loginHost)}:${config.port} (single-port mode)`
    );
    if (config.localXrayEnabled) {
      console.log(
        `Single port ${config.port}: panel HTTPS and VLESS + REALITY share the public port; REALITY traffic forwards to loopback Xray port ${config.localXrayPort}.`
      );
    } else {
      console.log(`Single port ${config.port}: serving the panel over HTTPS only.`);
    }
    const certSource =
      tlsCredentials.source === "files"
        ? "custom certificate files"
        : tlsCredentials.generated
          ? "self-signed, generated on first start"
          : "self-signed, reused";
    console.log(`Panel TLS certificate: ${tlsCredentials.certPath} (${certSource}).`);
    if (!config.localXrayEnabled) {
      console.warn(
        "Single-port mode is enabled but local Xray management is disabled (TERMINAL_LOCAL_XRAY=0); only the panel HTTPS endpoint is served."
      );
    } else if (!config.localXrayPublicHost) {
      console.warn(
        "No public host is known for the panel URL or local Xray links. Set TERMINAL_LOCAL_PUBLIC_HOST to your server IP or domain, or enter it when creating the local server in the panel."
      );
    }
  } else {
    console.log(`TERMINAL panel is running at http://${formatHostForUrl(config.host)}:${config.port}`);
  }
  if (config.publicUrl) console.log(`Public URL: ${config.publicUrl}`);
  console.log(`Data directory: ${config.dataDir}`);

  // Warn if a legacy instance still uses the unsafe default admin/admin password.
  try {
    const unsafe = await app.services.auth.hasUnsafeDefaultAdmin();
    if (unsafe) {
      console.warn(
        "WARNING: an account named 'admin' still uses the default password. Change it immediately via settings or recovery."
      );
    }
  } catch {
    /* ignore legacy warning failures */
  }
  if (!app.hasOwner()) {
    if (config.setupMode === "open") {
      console.log(
        `Open ${loginUrl}/login.html to create the owner account (no setup code; setup closes permanently after the first owner is created).`
      );
    } else {
      console.log(`First-run setup code: ${app.setupToken}`);
      console.log(`Open ${loginUrl}/login.html and enter this code to create the owner account.`);
    }
  }

  let closing = null;
  let signalHandlers = null;
  function detachSignals() {
    if (!signalHandlers) return;
    process.removeListener("SIGINT", signalHandlers);
    process.removeListener("SIGTERM", signalHandlers);
    signalHandlers = null;
  }
  function close() {
    if (closing) return closing;
    detachSignals();
    closing = (async () => {
      if (front) await front.close();
      if (app.server.listening) {
        await new Promise((resolve) => app.server.close(() => resolve()));
      } else if (typeof app.server.closeAllConnections === "function") {
        try {
          app.server.closeAllConnections();
        } catch {
          /* ignore */
        }
      }
      app.close();
    })();
    return closing;
  }

  const result = {
    app,
    config,
    front,
    tls: tlsCredentials,
    addrs: () => (front ? front.address() : app.server.address()),
    loginUrl,
    close,
  };

  if (options.handleSignals !== false) {
    let shuttingDown = false;
    const shutdown = () => {
      if (shuttingDown) return;
      shuttingDown = true;
      // Force exit if an open connection keeps the server from closing.
      const force = setTimeout(() => {
        try {
          app.close();
        } catch {
          /* ignore */
        }
        process.exit(1);
      }, 10000);
      force.unref();
      close()
        .then(() => {
          clearTimeout(force);
          process.exit(0);
        })
        .catch(() => {
          clearTimeout(force);
          process.exit(1);
        });
    };
    result.shutdown = shutdown;
    signalHandlers = shutdown;
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  }

  return result;
}
