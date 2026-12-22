import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { decryptSecret, encryptSecret } from "../lib/crypto.js";

const TEST_KEY = Buffer.alloc(32, 7).toString("base64");
const SETUP_CODE = "setup-code-for-tests";
const TEST_SECRET = "S3cret!ssh-pass-9182";

async function boot(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-test-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test" },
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

  async function login(username = "owner", password = "correct-horse-battery") {
    const res = await request("/api/auth/login", { method: "POST", json: { username, password } });
    const setCookie = res.headers.get("set-cookie") || "";
    return { res, setCookie, cookie: setCookie.split(";")[0] };
  }

  async function setupOwner() {
    const res = await request("/api/auth/setup", {
      method: "POST",
      json: { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" },
    });
    assert.equal(res.status, 201);
  }

  return { app, base, request, login, setupOwner };
}

test("first-run setup, login, session and logout", async (t) => {
  const { app, request, login } = await boot(t);

  let res = await request("/api/setup/status");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).needsSetup, true);

  res = await request("/api/auth/me");
  assert.equal(res.status, 401);

  // Missing CSRF header is rejected.
  res = await request("/api/auth/setup", {
    method: "POST",
    csrf: false,
    json: { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 403);

  // Wrong setup code.
  res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: "wrong-code", username: "owner", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 403);

  // Weak password.
  res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: SETUP_CODE, username: "owner", password: "short" },
  });
  assert.equal(res.status, 400);

  res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 201);
  const setupBody = await res.json();
  assert.equal(setupBody.user.username, "owner");
  assert.equal(setupBody.user.role, "owner");

  // Setup cannot run twice.
  res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: SETUP_CODE, username: "second", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 409);

  // Password is stored as a scrypt hash, never plaintext.
  const rawUser = app.db.prepare("SELECT password_hash FROM users WHERE username = 'owner'").get();
  assert.match(rawUser.password_hash, /^scrypt\$/);
  assert.ok(!rawUser.password_hash.includes("correct-horse-battery"));

  // Wrong password.
  let attempt = await login("owner", "wrong-password-123");
  assert.equal(attempt.res.status, 401);

  // Correct password.
  attempt = await login();
  assert.equal(attempt.res.status, 200);
  assert.match(attempt.setCookie, /HttpOnly/i);
  assert.match(attempt.setCookie, /SameSite=Lax/i);
  assert.match(attempt.setCookie, /Path=\//);
  const loginText = await attempt.res.text();
  assert.ok(!loginText.includes("correct-horse-battery"));
  assert.ok(!loginText.includes("scrypt$"));

  res = await request("/api/auth/me", { cookie: attempt.cookie });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).user.username, "owner");

  // Authenticated root serves the dashboard; anonymous root redirects to login.
  res = await request("/", { cookie: attempt.cookie });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /TERMINAL/);

  res = await request("/");
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "/login.html");

  // Logout revokes the session.
  res = await request("/api/auth/logout", { method: "POST", cookie: attempt.cookie, json: {} });
  assert.equal(res.status, 200);
  res = await request("/api/auth/me", { cookie: attempt.cookie });
  assert.equal(res.status, 401);
});

test("server secrets are validated, encrypted at rest and never returned", async (t) => {
  const { app, request, login, setupOwner } = await boot(t);
  await setupOwner();
  const { cookie } = await login();

  let res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Frankfurt", host: "203.0.113.10", sshPort: 2222, sshUser: "root", authType: "password", secret: TEST_SECRET },
  });
  assert.equal(res.status, 201);
  const created = await res.json();
  const bodyText = JSON.stringify(created);
  assert.ok(!bodyText.includes(TEST_SECRET));
  assert.equal(created.server.hasCredential, true);
  assert.equal(created.server.status, "pending");
  const id = created.server.id;

  // At rest: ciphertext only, with no plaintext secret.
  const row = app.db.prepare("SELECT kind, cipher_text FROM server_credentials WHERE server_id = ?").get(id);
  assert.equal(row.kind, "password");
  assert.match(row.cipher_text, /^v1:/);
  assert.ok(!row.cipher_text.includes(TEST_SECRET));

  // Internal decryption works and is bound to this server and field.
  assert.equal(app.services.servers.decryptForSsh(id).secret, TEST_SECRET);
  const wrongAad = app.services.servers.aad("other-server", "password");
  assert.throws(() => decryptSecret(row.cipher_text, app.config.masterKey, wrongAad));

  // Listing never includes secrets.
  res = await request("/api/servers", { cookie });
  assert.equal(res.status, 200);
  const listText = await res.text();
  assert.ok(!listText.includes(TEST_SECRET));
  assert.ok(!listText.includes("cipher_text"));

  // Key auth with a valid key marker works.
  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: {
      name: "Key server",
      host: "vps.example.com",
      sshUser: "deploy",
      authType: "key",
      secret: "-----BEGIN OPENSSH PRIVATE KEY-----\nFAKEKEYFORTESTS\n-----END OPENSSH PRIVATE KEY-----",
    },
  });
  assert.equal(res.status, 201);

  // Bad inputs.
  const badInputs = [
    { name: "x", host: "http://evil.test", authType: "password", secret: "abc" },
    { name: "x", host: "has space.com", authType: "password", secret: "abc" },
    { name: "x", host: "203.0.113.11", sshPort: 70000, authType: "password", secret: "abc" },
    { name: "x", host: "203.0.113.11", sshUser: "bad user", authType: "password", secret: "abc" },
    { name: "x", host: "203.0.113.11", authType: "password", secret: "" },
    { name: "x", host: "203.0.113.11", authType: "key", secret: "not-a-key" },
    { name: "", host: "203.0.113.11", authType: "password", secret: "abc" },
  ];
  for (const input of badInputs) {
    res = await request("/api/servers", { method: "POST", cookie, json: input });
    assert.equal(res.status, 400, JSON.stringify(input));
  }

  // Encryption sanity: different AAD cannot decrypt.
  const payload = encryptSecret("hello", app.config.masterKey, "a");
  assert.equal(decryptSecret(payload, app.config.masterKey, "a"), "hello");
  assert.throws(() => decryptSecret(payload, app.config.masterKey, "b"));
});

test("AUTO and PRO share one core, and audit logs are complete but clean", async (t) => {
  const { request, login, setupOwner } = await boot(t);
  await setupOwner();
  const { cookie } = await login();

  let res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Shared", host: "198.51.100.20", authType: "password", secret: TEST_SECRET },
  });
  assert.equal(res.status, 201);

  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).mode, "pro");

  res = await request("/api/dashboard", { cookie });
  let dash = await res.json();
  assert.equal(dash.mode, "pro");
  assert.equal(dash.stats.mode, "pro");
  assert.equal(dash.stats.servers, 1);
  assert.equal(dash.servers.length, 1);
  assert.ok(dash.logs.some((l) => l.action === "mode.set"));
  assert.ok(dash.logs.some((l) => l.action === "server.create"));
  assert.ok(!JSON.stringify(dash).includes(TEST_SECRET));

  // Switch back: data is unchanged.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "auto" } });
  assert.equal(res.status, 200);
  res = await request("/api/dashboard", { cookie });
  dash = await res.json();
  assert.equal(dash.mode, "auto");
  assert.equal(dash.servers.length, 1);

  // Invalid mode.
  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "root" } });
  assert.equal(res.status, 400);

  // Audit endpoint does not expose secrets.
  res = await request("/api/audit", { cookie });
  assert.equal(res.status, 200);
  const auditText = await res.text();
  assert.ok(!auditText.includes(TEST_SECRET));
  assert.ok(JSON.parse(auditText).logs.length >= 4);
});

test("login failures are rate limited", async (t) => {
  const { request, login, setupOwner } = await boot(t);
  await setupOwner();

  for (let i = 0; i < 8; i++) {
    const attempt = await login("owner", "wrong-password-" + i);
    assert.equal(attempt.res.status, 401);
  }
  const locked = await login("owner", "correct-horse-battery");
  assert.equal(locked.res.status, 429);
  assert.ok(Number(locked.res.headers.get("retry-after")) > 0);
});

test("static serving and security headers are strict", async (t) => {
  const { request } = await boot(t);

  let res = await request("/login.html");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy") || "", /frame-ancestors 'none'/);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");

  for (const p of ["/panel.css", "/panel.js", "/login.js", "/assets/terminal-logo.webp"]) {
    res = await request(p);
    assert.equal(res.status, 200, p);
  }

  for (const p of ["/.env", "/data/terminal.db", "/server.js", "/lib/app.js", "/../package.json", "/%2e%2e/package.json"]) {
    res = await request(p);
    assert.equal(res.status, 404, p);
  }

  res = await request("/login.html", { method: "POST" });
  assert.equal(res.status, 405);

  res = await request("/api/dashboard");
  assert.equal(res.status, 401);

  res = await request("/api/nope");
  assert.equal(res.status, 401);
});
