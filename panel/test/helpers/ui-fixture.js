import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../../lib/config.js";
import { createApp } from "../../lib/app.js";
import { createBackup } from "../../lib/backup.js";

export const SETUP_CODE = "setup-code-ui-tests";
export const OWNER = { username: "owner", password: "correct-horse-battery" };

/**
 * Isolated local test fixture. Uses a temporary folder and an in-memory SQLite
 * database. No external server is contacted. All data is fictional.
 */
export async function startFixture(options = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-ui-"));
  const env = {
    TERMINAL_MASTER_KEY: Buffer.alloc(32, 7).toString("base64"),
    NODE_ENV: "test",
  };
  if (options.setupMode) env.TERMINAL_SETUP_MODE = options.setupMode;
  if (options.setupMode !== "open") env.TERMINAL_SETUP_TOKEN = SETUP_CODE;
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: options.setupMode === "open" ? "" : SETUP_CODE,
    env,
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const actor = { id: 1, username: OWNER.username };

  async function cleanup() {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  if (options.setup === false) {
    return { base, app, dataDir, cleanup };
  }

  const setupRes = await fetch(base + "/api/auth/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ setupCode: SETUP_CODE, username: OWNER.username, password: OWNER.password }),
  });
  if (!setupRes.ok) throw new Error("fixture setup failed: " + setupRes.status);

  let firstInboundId = null;
  if (options.seed !== false) {
    const serverA = app.services.servers.create(
      { name: "Frankfurt Edge", host: "203.0.113.10", sshPort: 22, sshUser: "root", authType: "password", secret: "fictional-test-secret" },
      actor,
      "127.0.0.1"
    );
    const serverB = app.services.servers.create(
      { name: "Amsterdam Core", host: "203.0.113.20", sshPort: 2222, sshUser: "root", authType: "password", secret: "fictional-test-secret" },
      actor,
      "127.0.0.1"
    );
    const now = new Date().toISOString();
    app.db.prepare("UPDATE servers SET status = ?, last_checked_at = ? WHERE id = ?").run("online", now, serverA.id);
    app.db.prepare("UPDATE servers SET status = ? WHERE id = ?").run("offline", serverB.id);

    app.services.core.setMode("pro", actor, "127.0.0.1");
    const inboundA = app.services.core.createProInbound({ serverId: serverA.id, tag: "pro-de-1", port: 443, sni: "www.microsoft.com" }, actor, "127.0.0.1");
    const inboundB = app.services.core.createProInbound({ serverId: serverB.id, tag: "pro-nl-1", port: 8443, sni: "www.cloudflare.com" }, actor, "127.0.0.1");
    firstInboundId = inboundA.id;

    const day = 86400000;
    const userA = app.services.users.create({ inboundId: inboundA.id, name: "amir_vip", quotaBytes: 50 * 1024 * 1024 * 1024, expiresAt: new Date(Date.now() + 20 * day).toISOString() }, actor, "127.0.0.1", base);
    app.services.users.create({ inboundId: inboundA.id, name: "sara_test", quotaBytes: 10 * 1024 * 1024 * 1024, expiresAt: new Date(Date.now() + 2 * day).toISOString() }, actor, "127.0.0.1", base);
    const userC = app.services.users.create({ inboundId: inboundB.id, name: "reza_free", quotaBytes: null, expiresAt: null }, actor, "127.0.0.1", base);
    app.services.users.create({ inboundId: inboundB.id, name: "old_user", quotaBytes: 5 * 1024 * 1024 * 1024, expiresAt: new Date(Date.now() - day).toISOString() }, actor, "127.0.0.1", base);
    // Fictional usage values for visual previews only.
    app.db.prepare("UPDATE vpn_users SET used_bytes = ? WHERE id = ?").run(Math.round(12.4 * 1024 * 1024 * 1024), userA.id);
    app.db.prepare("UPDATE vpn_users SET used_bytes = ? WHERE id = ?").run(Math.round(8.9 * 1024 * 1024 * 1024), userC.id);

    if (options.backup) {
      createBackup(app.db, path.join(dataDir, "backups"), { appVersion: "0.1.0" });
    }
  }

  if (options.auditBulk) {
    // Fictional audit rows spread over past days so the Logs page has more than one page.
    const insertAudit = app.db.prepare(
      "INSERT INTO audit_logs (created_at, actor_user_id, actor_username, action, target_type, target_id, ip, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)"
    );
    for (let i = 0; i < options.auditBulk; i += 1) {
      const createdAt = new Date(Date.now() - i * 86400000 - 60000).toISOString();
      insertAudit.run(createdAt, actor.id, OWNER.username, i % 2 ? "user.update" : "server.test", "user", "bulk-" + i, "198.51.100.7");
    }
  }

  return { base, app, dataDir, firstInboundId, cleanup };
}

/** Cookie for an authenticated browser context (session is created via the real login API). */
export async function loginCookie(base) {
  const res = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify(OWNER),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const match = setCookie.match(/terminal_session=([^;]+)/);
  if (!match) throw new Error("fixture login failed: " + res.status);
  return { name: "terminal_session", value: decodeURIComponent(match[1]), url: base, httpOnly: true, sameSite: "Lax" };
}

export async function chromiumAvailable() {
  try {
    const { chromium } = await import("playwright");
    if (!fs.existsSync(chromium.executablePath())) return { ok: false, reason: "Playwright Chromium is not installed" };
    const browser = await chromium.launch({ headless: true });
    await browser.close();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: (e && e.message) || "Chromium is not available" };
  }
}
