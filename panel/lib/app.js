import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { openDb } from "./db.js";
import { AuditService } from "./audit.js";
import { AuthService, AuthError } from "./auth.js";
import { ServerService, ServerError } from "./servers.js";
import { SshService, SshError } from "./ssh.js";
import { LocalRunner, LocalRunnerError } from "./local-runner.js";
import { ProcessManager, ProcessManagerError } from "./process-manager.js";
import { RunnerService } from "./runner.js";
import { XrayService, XrayError } from "./xray.js";
import { TerminalCore } from "./core.js";
import { UserService, UserError } from "./users.js";
import { Enforcer } from "./enforcer.js";
import { getSystemMetrics } from "./system.js";
import { createBackup, validateBackup } from "./backup.js";
import { randomToken } from "./crypto.js";

const SESSION_COOKIE = "terminal_session";
const MAX_BODY_BYTES = 64 * 1024;

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function setSecurityHeaders(res) {
  const allowIframe = process.env.TERMINAL_ALLOW_IFRAME === "1";
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": allowIframe ? "SAMEORIGIN" : "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors " +
      (allowIframe ? "'self'" : "'none'") +
      "; base-uri 'none'; form-action 'self'",
  };
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
}

function sendJson(res, status, body, extraHeaders = {}) {
  const text = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Length", Buffer.byteLength(text));
  for (const [name, value] of Object.entries(extraHeaders)) res.setHeader(name, value);
  res.end(text);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function clientIp(req) {
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

function readJson(req) {
  const type = String(req.headers["content-type"] || "").toLowerCase();
  if (!type.startsWith("application/json")) {
    throw new HttpError(415, "unsupported_media_type", "درخواست باید JSON باشد.");
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new HttpError(413, "payload_too_large", "حجم درخواست زیاد است."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          return reject(new HttpError(400, "invalid_json", "ساختار درخواست درست نیست."));
        }
        resolve(data);
      } catch {
        reject(new HttpError(400, "invalid_json", "JSON درست نیست."));
      }
    });
    req.on("error", () => reject(new HttpError(400, "bad_request", "خواندن درخواست ممکن نشد.")));
  });
}

export function createApp(config) {
  const db = openDb(config.dbPath);
  const audit = new AuditService(db);
  const auth = new AuthService(db, config, audit);
  const servers = new ServerService(db, config, audit);
  const ssh = new SshService(db, config, audit, servers);
  const localRunner = new LocalRunner(config, servers, audit);
  const processManager = new ProcessManager(config);
  const runner = new RunnerService(servers, ssh, localRunner);
  const core = new TerminalCore(db, audit, config);
  const xray = new XrayService(db, config, audit, servers, runner, core, processManager);
  const users = new UserService(db, config, audit, core);
  xray.users = users;
  users.backfill();
  // Adopt running local Xray processes, restart configured nodes after a full
  // container replacement, and optionally provision a one-click local node.
  const localXrayReady = (async () => {
    try {
      if (config.localXrayEnabled && config.localXrayAutoProvision) {
        const hasLocal = servers.list().some((server) => server.transport === "local");
        const provisioned = db
          .prepare("SELECT value FROM settings WHERE key = 'local_xray_auto_provisioned_v1'")
          .get();
        if (!hasLocal && !provisioned) {
          if (!config.localXrayPublicHost) {
            console.error(
              "[panel] local Xray auto-provision skipped: no public TCP host (set TERMINAL_LOCAL_PUBLIC_HOST or attach a Railway TCP proxy)."
            );
          } else {
            const created = servers.create(
              {
                name: "Local Node",
                transport: "local",
                host: config.localXrayPublicHost,
                publicPort: config.localXrayPublicPort,
              },
              null,
              "startup"
            );
            db.prepare(
              "INSERT INTO settings (key, value, updated_at) VALUES ('local_xray_auto_provisioned_v1', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
            ).run(created.id, new Date().toISOString());
            console.log(`[panel] local Xray node provisioned: ${created.id}`);
          }
        }
      }

      const localIds = servers
        .list()
        .filter((server) => server.transport === "local")
        .map((server) => server.id);
      if (!localIds.length) return [];

      // Existing local nodes created before single-port mode may still have
      // configs bound to 0.0.0.0. Re-apply them on loopback before starting so
      // Xray is only reachable through the public SNI front.
      if (config.singlePort && config.localXrayEnabled) {
        for (const serverId of localIds) {
          const cfgPath = processManager.configPath(serverId);
          if (!fs.existsSync(cfgPath) || !fs.existsSync(config.localXrayBin)) continue;
          let parsed;
          try {
            parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
          } catch {
            continue;
          }
          const inbounds = Array.isArray(parsed && parsed.inbounds) ? parsed.inbounds : [];
          const needsLoopback = inbounds.some(
            (item) => item && String(item.listen || "") !== "127.0.0.1"
          );
          if (!needsLoopback) continue;
          if (!core.listInbounds(serverId).some((item) => item.enabled)) continue;
          try {
            const migrated = await xray.applyServerConfig(serverId, null, "startup", {
              internal: true,
            });
            if (!migrated || !migrated.ok) {
              const code =
                migrated && migrated.error && migrated.error.code ? migrated.error.code : "xray_error";
              console.error(
                `[panel] single-port loopback migration failed for ${serverId}: ${code}`
              );
            }
          } catch (err) {
            console.error(
              `[panel] single-port loopback migration failed for ${serverId}:`,
              err && err.message ? err.message : err
            );
          }
        }
      }

      const results = await processManager.reconcileOrStart(localIds);
      for (const result of results) {
        if (result && result.error) {
          console.error(`[panel] local Xray startup failed for ${result.serverId}: ${result.error}`);
        }
      }

      if (config.localXrayEnabled && config.localXrayAutoProvision) {
        for (const server of servers.list().filter((item) => item.transport === "local")) {
          // Only bootstrap an empty local node. Once it has an inbound (AUTO or
          // PRO), later restarts must not add or overwrite configuration.
          if (core.listInbounds(server.id).length > 0) continue;
          try {
            const setup = await xray.autoSetup(server.id, { port: config.localXrayPort }, null, "startup");
            if (!setup || !setup.ok) {
              const code = setup && setup.error && setup.error.code ? setup.error.code : "xray_error";
              console.error(`[panel] local Xray auto-setup failed for ${server.id}: ${code}`);
            }
          } catch (err) {
            console.error(
              `[panel] local Xray auto-setup failed for ${server.id}:`,
              err && err.message ? err.message : err
            );
          }
        }
      }
      return results;
    } catch (err) {
      console.error("[panel] local Xray reconcile failed:", err && err.message ? err.message : err);
      return [];
    }
  })();
  const enforcer = new Enforcer({ users, xray, config, audit });
  enforcer.start();
  const setupToken = config.setupToken || randomToken(24);
  config.setupToken = setupToken;

  const staticFiles = new Map([
    ["/login.html", path.join(config.publicDir, "login.html")],
    ["/index.html", path.join(config.publicDir, "index.html")],
    ["/panel.css", path.join(config.publicDir, "panel.css")],
    ["/panel.js", path.join(config.publicDir, "panel.js")],
    ["/login.js", path.join(config.publicDir, "login.js")],
    ["/i18n.js", path.join(config.publicDir, "i18n.js")],
    ["/qr.js", path.join(config.publicDir, "qr.js")],
    ["/fonts.css", path.join(config.publicDir, "fonts.css")],
    ["/assets/terminal-logo.webp", config.logoPath],
  ]);

  // Local, self-hosted WOFF2 fonts (Vazirmatn, Space Grotesk, Space Mono — all SIL OFL).
  try {
    const fontsDir = path.join(config.publicDir, "fonts");
    for (const name of fs.readdirSync(fontsDir)) {
      if (/^[a-z0-9-]+\.woff2$/.test(name)) staticFiles.set("/fonts/" + name, path.join(fontsDir, name));
    }
  } catch { /* fonts folder is optional */ }

  let appVersion = "0.0.0";
  try {
    appVersion = JSON.parse(fs.readFileSync(path.join(config.root, "package.json"), "utf8")).version || appVersion;
  } catch { /* keep default */ }

  function backupDir() {
    return config.backupDir || path.join(config.dataDir, "backups");
  }

  const BACKUP_NAME_RE = /^terminal-backup-[0-9A-Za-z-]+\.db$/;

  function backupInfo(name) {
    const full = path.join(backupDir(), name);
    let stat;
    try { stat = fs.statSync(full); } catch { return null; }
    if (!stat.isFile()) return null;
    let metadata = null;
    try { metadata = JSON.parse(fs.readFileSync(full + ".json", "utf8")); } catch { /* metadata optional */ }
    return {
      fileName: name,
      createdAt: (metadata && metadata.createdAt) || stat.mtime.toISOString(),
      sizeBytes: stat.size,
      appVersion: metadata && metadata.appVersion ? metadata.appVersion : null,
      schemaVersion: metadata && metadata.schemaVersion !== undefined ? metadata.schemaVersion : null,
    };
  }

  function listBackups() {
    let names = [];
    try {
      names = fs
        .readdirSync(backupDir())
        .filter((n) => BACKUP_NAME_RE.test(n))
        .map((n) => backupInfo(n))
        .filter(Boolean);
    } catch { /* no backup folder yet */ }
    names.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.fileName.localeCompare(a.fileName));
    return names;
  }

  function backupSummary() {
    const backups = listBackups();
    const latest = backups[0] || null;
    return { count: backups.length, latest };
  }

  const setupAttempts = new Map();

  function sessionCookie(token, maxAgeSec) {
    const parts = [
      `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      `Max-Age=${maxAgeSec}`,
    ];
    if (config.secureCookies) parts.push("Secure");
    return parts.join("; ");
  }

  function clearCookie() {
    const parts = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
    if (config.secureCookies) parts.push("Secure");
    return parts.join("; ");
  }

  function currentUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    return auth.getUserByToken(cookies[SESSION_COOKIE] || "");
  }

  function sessionToken(req) {
    return parseCookies(req.headers.cookie)[SESSION_COOKIE] || "";
  }

  function requireUser(req) {
    const user = currentUser(req);
    if (!user) throw new HttpError(401, "unauthorized", "ابتدا وارد شو.");
    return user;
  }

  function requireCsrf(req) {
    if (String(req.headers["x-requested-with"] || "") !== "terminal") {
      throw new HttpError(403, "csrf_check_failed", "درخواست رد شد.");
    }
  }

  /** Public base URL for subscription links: config override or the request host. */
  function publicBase(req) {
    if (config.publicUrl) return config.publicUrl;
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
    if (!/^[a-zA-Z0-9.\-:[\]]+$/.test(host)) return "";
    const forwarded = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    const proto = forwarded === "https" || forwarded === "http" ? forwarded : req.socket && req.socket.encrypted ? "https" : "http";
    return `${proto}://${host}`;
  }

  function serveStatic(req, res, pathname) {
    const filePath = staticFiles.get(pathname);
    if (!filePath) return false;
    let data;
    try {
      data = fs.readFileSync(filePath);
    } catch {
      res.statusCode = 404;
      res.end("Not found");
      return true;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    res.setHeader("Cache-Control", ext === ".html" ? "no-store" : "no-cache");
    res.setHeader("Content-Length", data.length);
    res.end(req.method === "HEAD" ? undefined : data);
    return true;
  }

  async function handleApi(req, res, url) {
    const method = (req.method || "GET").toUpperCase();
    const route = url.pathname;
    const ip = clientIp(req);
    const baseUrl = publicBase(req);

    if (method !== "GET" && method !== "HEAD") requireCsrf(req);

    if (method === "GET" && route === "/api/setup/status") {
      const setupMode = config.setupMode === "open" ? "open" : "token";
      return sendJson(res, 200, {
        needsSetup: !auth.hasOwner(),
        setupMode,
        setupRequiresCode: setupMode !== "open",
      });
    }

    if (method === "POST" && route === "/api/auth/setup") {
      const now = Date.now();
      const entry = setupAttempts.get(ip);
      if (!entry || entry.resetAt <= now) setupAttempts.set(ip, { count: 0, resetAt: now + 10 * 60 * 1000 });
      const current = setupAttempts.get(ip);
      if (current.count >= 10) throw new HttpError(429, "rate_limited", "تلاش‌های زیاد. کمی بعد دوباره امتحان کن.");
      current.count += 1;
      const body = await readJson(req);
      const user = await auth.setup(body, { ip });
      setupAttempts.delete(ip);
      if (config.setupMode === "open") {
        const result = await auth.login(
          { username: body.username, password: body.password },
          { ip, userAgent: req.headers["user-agent"] }
        );
        return sendJson(
          res,
          201,
          { user, authenticated: true, expiresInSec: result.maxAgeSec },
          { "Set-Cookie": sessionCookie(result.token, result.maxAgeSec) }
        );
      }
      return sendJson(res, 201, { user });
    }

    if (method === "POST" && route === "/api/auth/login") {
      const body = await readJson(req);
      const result = await auth.login(body, { ip, userAgent: req.headers["user-agent"] });
      return sendJson(
        res,
        200,
        { user: result.user, expiresInSec: result.maxAgeSec },
        { "Set-Cookie": sessionCookie(result.token, result.maxAgeSec) }
      );
    }

    if (method === "POST" && route === "/api/auth/logout") {
      auth.logout(sessionToken(req), { ip });
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearCookie() });
    }

    if (method === "GET" && route === "/api/auth/me") {
      return sendJson(res, 200, { user: requireUser(req) });
    }

    const user = requireUser(req);
    // A one-click deployment provisions and installs the local node in the
    // background. Wait for that work before serving node/user data so the first
    // dashboard load already includes the node instead of an empty state. Keep
    // storage, system, audit and backup endpoints responsive while it runs.
    if (/^\/api\/(dashboard|servers|inbounds|users|meta)(\/|$)/.test(route)) {
      await localXrayReady;
    }

    if (method === "GET" && route === "/api/dashboard") {
      return sendJson(res, 200, {
        stats: core.stats(),
        mode: core.getMode(),
        servers: servers.list(),
        inbounds: core.listInbounds(),
        logs: audit.list(20),
        needsSetup: false,
      });
    }

    if (method === "GET" && route === "/api/servers") {
      return sendJson(res, 200, { servers: servers.list() });
    }

    if (method === "GET" && route === "/api/inbounds") {
      const serverId = url.searchParams.get("serverId");
      return sendJson(res, 200, { inbounds: core.listInbounds(serverId || null) });
    }

    if (method === "GET" && route === "/api/users") {
      return sendJson(res, 200, {
        users: users.list(
          {
            search: url.searchParams.get("search") || "",
            inboundId: url.searchParams.get("inboundId") || "",
            serverId: url.searchParams.get("serverId") || "",
          },
          baseUrl
        ),
      });
    }

    if (method === "POST" && route === "/api/users") {
      const body = await readJson(req);
      const created = users.create(body, user, ip, baseUrl);
      return sendJson(res, 201, { user: created });
    }

    const userMatch = route.match(/^\/api\/users\/([a-zA-Z0-9-]{1,64})(\/reset-traffic)?$/);
    if (userMatch && !userMatch[2] && method === "GET") {
      const found = users.get(userMatch[1], baseUrl);
      if (!found) throw new UserError(404, "user_not_found", "کاربر پیدا نشد.");
      return sendJson(res, 200, { user: found });
    }
    if (userMatch && !userMatch[2] && method === "PUT") {
      const body = await readJson(req);
      const updated = users.update(userMatch[1], body, user, ip, baseUrl);
      return sendJson(res, 200, { user: updated });
    }
    if (userMatch && !userMatch[2] && method === "DELETE") {
      users.delete(userMatch[1], user, ip);
      return sendJson(res, 200, { ok: true });
    }
    if (userMatch && userMatch[2] && method === "POST") {
      await readJson(req);
      const updated = users.resetTraffic(userMatch[1], user, ip, baseUrl);
      let statsReset = false;
      if (updated && updated.serverId && updated.email) {
        statsReset = await xray.resetUserStats(updated.serverId, updated.email, user, ip);
      }
      return sendJson(res, 200, { user: updated, statsReset });
    }

    if (method === "POST" && route === "/api/inbounds") {
      const body = await readJson(req);
      const inbound = core.createProInbound(body, user, ip);
      return sendJson(res, 201, { inbound });
    }

    const inboundMatch = route.match(/^\/api\/inbounds\/([a-zA-Z0-9-]{1,64})$/);
    if (inboundMatch && method === "PUT") {
      const body = await readJson(req);
      const inbound = core.updateProInbound(inboundMatch[1], body, user, ip);
      return sendJson(res, 200, { inbound });
    }
    if (inboundMatch && method === "DELETE") {
      core.deleteProInbound(inboundMatch[1], user, ip);
      return sendJson(res, 200, { ok: true });
    }

    if (method === "POST" && route === "/api/servers") {
      const body = await readJson(req);
      const server = servers.create(body, user, ip);
      return sendJson(res, 201, { server });
    }

    const applyMatch = method === "POST" ? route.match(/^\/api\/servers\/([a-zA-Z0-9-]{1,64})\/apply$/) : null;
    if (applyMatch) {
      await readJson(req);
      const result = await xray.applyServerConfig(applyMatch[1], user, ip);
      return sendJson(res, 200, result);
    }

    const actionMatch = method === "POST" ? route.match(/^\/api\/servers\/([a-zA-Z0-9-]{1,64})\/(test|auto-setup)$/) : null;
    if (actionMatch) {
      const body = await readJson(req);
      if (actionMatch[2] === "test") {
        const result = await runner.testConnection(actionMatch[1], user, ip);
        return sendJson(res, 200, result);
      }
      const result = await xray.autoSetup(actionMatch[1], body, user, ip);
      return sendJson(res, 200, result);
    }

    if (method === "GET" && route === "/api/settings/mode") {
      return sendJson(res, 200, { mode: core.getMode() });
    }

    if (method === "POST" && route === "/api/settings/mode") {
      const body = await readJson(req);
      let mode;
      try {
        mode = core.setMode(body.mode, user, ip);
      } catch {
        throw new HttpError(400, "invalid_mode", "حالت باید auto یا pro باشد.");
      }
      return sendJson(res, 200, { mode });
    }

    if (method === "POST" && route === "/api/settings/password") {
      const body = await readJson(req);
      const result = await auth.changePassword(user.id, body.currentPassword, body.newPassword, { ip });
      return sendJson(res, 200, result);
    }

    if (method === "POST" && route === "/api/settings/username") {
      const body = await readJson(req);
      const result = await auth.changeUsername(user.id, body.currentPassword, body.newUsername, { ip });
      return sendJson(res, 200, result);
    }

    if (method === "GET" && route === "/api/system") {
      return sendJson(res, 200, getSystemMetrics());
    }

    if (method === "GET" && route === "/api/storage") {
      requireUser(req);
      return sendJson(res, 200, { storage: config.storage || {} });
    }

    if (method === "GET" && route === "/api/meta") {
      const unsafeDefaultAdmin = await auth.hasUnsafeDefaultAdmin();
      const localProcesses = [];
      for (const server of servers.list()) {
        if (server.transport !== "local") continue;
        let state = { running: false, pid: null };
        try {
          state = processManager.status(server.id);
        } catch { /* missing/invalid local directory */ }
        localProcesses.push({
          serverId: server.id,
          name: server.name,
          running: Boolean(state.running),
          pid: state.pid || null,
        });
      }
      const localXray = {
        enabled: Boolean(config.localXrayEnabled),
        port: config.localXrayPort,
        binaryInstalled: fs.existsSync(config.localXrayBin),
        processes: localProcesses,
      };
      let suggestedInboundPort = null;
      if (config.singlePort) {
        const used = new Set([Number(config.port)]);
        for (const item of core.listInbounds()) {
          const usedPort = Number(item.listenPort);
          if (Number.isInteger(usedPort)) used.add(usedPort);
        }
        let candidate = Math.max(1024, Number(config.localXrayPort || 20276) + 1);
        if (candidate > 65535) candidate = 1024;
        const start = candidate;
        while (candidate <= 65535 && used.has(candidate)) candidate += 1;
        if (candidate > 65535) {
          candidate = 1024;
          while (candidate < start && used.has(candidate)) candidate += 1;
        }
        if (candidate <= 65535 && !used.has(candidate)) suggestedInboundPort = candidate;
      }
      return sendJson(res, 200, {
        version: appVersion,
        backup: backupSummary(),
        unsafeDefaultAdmin,
        localXray,
        singlePort: Boolean(config.singlePort),
        suggestedInboundPort,
      });
    }

    if (method === "GET" && route === "/api/audit") {
      return sendJson(
        res,
        200,
        audit.query({
          limit: url.searchParams.get("limit") || url.searchParams.get("pageSize") || 25,
          page: url.searchParams.get("page") || 1,
          category: url.searchParams.get("category") || "",
          from: url.searchParams.get("from") || "",
          to: url.searchParams.get("to") || "",
        })
      );
    }

    if (method === "GET" && route === "/api/backups") {
      return sendJson(res, 200, { backups: listBackups(), backupDir: backupDir() });
    }

    if (method === "POST" && route === "/api/backups") {
      await readJson(req);
      let created;
      try {
        created = createBackup(db, backupDir(), { appVersion });
      } catch (err) {
        throw new HttpError(500, "backup_failed", "ساخت بکاپ انجام نشد.");
      }
      audit.log({
        actor: user,
        action: "backup.create",
        targetType: "backup",
        targetId: path.basename(created.path),
        ip,
        details: { schemaVersion: created.metadata.schemaVersion },
      });
      return sendJson(res, 201, { backup: backupInfo(path.basename(created.path)) });
    }

    const backupMatch = method === "POST" ? route.match(/^\/api\/backups\/([0-9A-Za-z.-]{1,120})\/validate$/) : null;
    if (backupMatch) {
      await readJson(req);
      const name = backupMatch[1];
      if (!BACKUP_NAME_RE.test(name)) throw new HttpError(400, "invalid_backup_name", "نام بکاپ درست نیست.");
      const full = path.join(backupDir(), name);
      if (!fs.existsSync(full)) throw new HttpError(404, "backup_not_found", "بکاپ پیدا نشد.");
      let result;
      try {
        result = validateBackup(full);
      } catch {
        result = { ok: false, schemaVersion: 0 };
      }
      audit.log({
        actor: user,
        action: "backup.validate",
        targetType: "backup",
        targetId: name,
        ip,
        details: { ok: !!result.ok, schemaVersion: result.schemaVersion },
      });
      return sendJson(res, 200, { fileName: name, ok: !!result.ok, schemaVersion: result.schemaVersion });
    }

    throw new HttpError(404, "not_found", "مسیر پیدا نشد.");
  }

  const server = http.createServer(async (req, res) => {
    setSecurityHeaders(res);
    let url;
    try {
      url = new URL(req.url, "http://localhost");
    } catch {
      return sendJson(res, 400, { error: "bad_request", message: "آدرس درست نیست." });
    }
    const pathname = url.pathname;

    if (pathname === "/api" || pathname.startsWith("/api/")) {
      try {
        await handleApi(req, res, url);
      } catch (err) {
        if (res.headersSent) return res.end();
        if (
          err instanceof AuthError ||
          err instanceof ServerError ||
          err instanceof SshError ||
          err instanceof LocalRunnerError ||
          err instanceof ProcessManagerError ||
          err instanceof XrayError ||
          err instanceof UserError ||
          err instanceof HttpError
        ) {
          if (
            (err instanceof SshError || err instanceof LocalRunnerError || err instanceof ProcessManagerError || err instanceof XrayError) &&
            !err.status
          ) {
            return sendJson(res, 400, { error: err.code, message: err.message });
          }
          const headers = {};
          if (err.retryAfterSec) headers["Retry-After"] = String(err.retryAfterSec);
          return sendJson(res, err.status, { error: err.code, message: err.message }, headers);
        }
        console.error("[panel] unexpected API error:", err);
        return sendJson(res, 500, { error: "server_error", message: "خطای داخلی سرور." });
      }
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.statusCode = 405;
      res.setHeader("Allow", "GET, HEAD");
      return res.end("Method not allowed");
    }

    // Public subscription endpoint: token-authenticated, read-only, one active user.
    const subMatch = req.method === "GET" ? pathname.match(/^\/sub\/([A-Za-z0-9_-]{16,128})$/) : null;
    if (subMatch) {
      const sub = users.subscription(subMatch[1]);
      if (!sub) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        return res.end("Not found");
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Subscription-Userinfo", sub.userinfo);
      res.setHeader("Content-Length", Buffer.byteLength(sub.body));
      return res.end(sub.body);
    }

    if (pathname === "/") {
      if (!currentUser(req)) {
        res.statusCode = 302;
        res.setHeader("Location", "/login.html");
        return res.end();
      }
      serveStatic(req, res, "/index.html");
      return;
    }

    if (serveStatic(req, res, pathname)) return;

    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
  });

  return {
    server,
    db,
    config,
    setupToken,
    localXrayReady,
    hasOwner: () => auth.hasOwner(),
    services: { auth, servers, ssh, localRunner, processManager, runner, xray, audit, core, users, enforcer },
    close: () => {
      enforcer.stop();
      processManager.close();
      db.close();
    },
  };
}
