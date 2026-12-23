import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";

const TEST_KEY = Buffer.alloc(32, 21).toString("base64");
const SETUP_CODE = "setup-code-for-setup-tests";

async function boot(t, { setupToken = SETUP_CODE } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-setup-test-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: setupToken, NODE_ENV: "test" },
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

  return { app, base, request };
}

test("no administrator is created automatically", async (t) => {
  const { app, request } = await boot(t, { setupToken: "" });
  // Even with an empty setup token, no owner exists until setup runs.
  const res = await request("/api/setup/status");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).needsSetup, true);
  assert.equal(app.hasOwner(), false);
  const count = app.db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  assert.equal(count, 0);
});

test("setup requires a valid setup code", async (t) => {
  const { request } = await boot(t);
  let res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: "wrong", username: "owner", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 403);

  res = await request("/api/auth/setup", {
    method: "POST",
    json: { setupCode: SETUP_CODE, username: "owner", password: "short" },
  });
  assert.equal(res.status, 400);
});

test("concurrent setup requests create only one administrator", async (t) => {
  const { request } = await boot(t);
  const body = { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" };
  const [a, b] = await Promise.all([
    request("/api/auth/setup", { method: "POST", json: body }),
    request("/api/auth/setup", { method: "POST", json: { ...body, username: "second" } }),
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409]);
});