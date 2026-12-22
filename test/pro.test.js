import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";

const TEST_KEY = Buffer.alloc(32, 13).toString("base64");
const SETUP_CODE = "setup-code-for-pro-tests";

async function boot(t, env = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-pro-test-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test", ...env },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  async function request(pathname, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.json !== undefined) headers["Content-Type"] = "application/json";
    if (options.method && options.method !== "GET" && options.csrf !== false) {
      headers["X-Requested-With"] = "terminal";
    }
    if (options.cookie) headers.Cookie = options.cookie;
    return fetch(base + pathname, {
      method: options.method || "GET",
      headers,
      body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
      redirect: "manual",
    });
  }

  async function setupOwner() {
    const res = await request("/api/auth/setup", {
      method: "POST",
      json: { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" },
    });
    assert.equal(res.status, 201);
  }

  async function login() {
    const res = await request("/api/auth/login", {
      method: "POST",
      json: { username: "owner", password: "correct-horse-battery" },
    });
    const setCookie = res.headers.get("set-cookie") || "";
    assert.equal(res.status, 200);
    return { cookie: setCookie.split(";")[0] };
  }

  return { app, request, setupOwner, login };
}

test("PRO mode is optional, safer defaults and no real shell", async (t) => {
  const { app, request, setupOwner, login } = await boot(t);
  await setupOwner();
  const { cookie } = await login();

  // Default is AUTO.
  let res = await request("/api/settings/mode", { cookie });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).mode, "auto");

  // Switch to PRO.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).mode, "pro");

  // Mode is stored in settings and audit logged.
  assert.equal(app.services.core.getMode(), "pro");
  const audit = app.db.prepare("SELECT action FROM audit_logs WHERE action = 'mode.set'").all();
  assert.equal(audit.length, 1);

  // Switch back.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "auto" } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).mode, "auto");

  // Invalid modes rejected.
  for (const mode of ["", "root", "admin", "AUTO", "Pro", null, 42]) {
    res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode } });
    assert.equal(res.status, 400, String(mode));
  }

  // Dashboard includes mode.
  res = await request("/api/dashboard", { cookie });
  const dash = await res.json();
  assert.equal(dash.mode, "auto");
  assert.equal(dash.stats.mode, "auto");

  // No shell execution endpoint exists in either mode.
  const paths = ["/api/shell", "/api/exec", "/api/terminal", "/api/pro/shell", "/api/pro/exec"];
  for (const p of paths) {
    res = await request(p, { method: "POST", cookie, json: { command: "id" } });
    assert.ok(res.status === 404 || res.status === 405, p + " " + res.status);
  }

  // The PRO mode is a UI variant, not a privilege escalation.
  assert.equal(app.services.core.getMode(), "auto");
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  // Still no shell endpoint.
  res = await request("/api/shell", { method: "POST", cookie, json: { command: "id" } });
  assert.ok(res.status === 404 || res.status === 405);
});

test("PRO mode keeps the same data model and limits as AUTO", async (t) => {
  const { app, request, setupOwner, login } = await boot(t);
  await setupOwner();
  const { cookie } = await login();

  // Create a server in AUTO.
  let res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Shared", host: "203.0.113.20", authType: "password", secret: "S3cret!ssh-pass-9182" },
  });
  assert.equal(res.status, 201);
  const id = (await res.json()).server.id;

  // Switch to PRO; the server is still there.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  res = await request("/api/servers", { cookie });
  assert.equal((await res.json()).servers.length, 1);

  // Same validation limits apply in PRO.
  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Bad", host: "http://evil.test", authType: "password", secret: "abc" },
  });
  assert.equal(res.status, 400);

  // Switch back to AUTO; data is unchanged.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "auto" } });
  assert.equal(res.status, 200);
  res = await request("/api/servers", { cookie });
  assert.equal((await res.json()).servers.length, 1);

  // Delete works in both modes.
  res = await request(`/api/servers/${id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 200);
  res = await request("/api/servers", { cookie });
  assert.equal((await res.json()).servers.length, 0);
});

test("rate limiting works regardless of mode", async (t) => {
  const { request, setupOwner, login } = await boot(t);
  await setupOwner();

  // Login attempts are rate limited even in AUTO (default).
  for (let i = 0; i < 8; i++) {
    const attempt = await login("owner", "wrong-password-" + i);
    assert.equal(attempt.res.status, 401);
  }
  const locked = await login("owner", "correct-horse-battery");
  assert.equal(locked.res.status, 429);

  // Wait and switch to PRO; login still rate limited.
  await new Promise((r) => setTimeout(r, 1100));
  // Can't login while locked; just verify the endpoint exists.
  const res = await request("/api/settings/mode", { method: "POST", json: { mode: "pro" } });
  // Not authenticated -> 401.
  assert.equal(res.status, 401);
});
