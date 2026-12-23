import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";

const TEST_KEY = Buffer.alloc(32, 31).toString("base64");

test("missing master key with existing database fails safely", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-storage-test-"));
  const dbPath = path.join(dataDir, "terminal.db");
  // Create a database file to simulate existing data.
  fs.writeFileSync(dbPath, "not-a-real-db-but-exists");
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  assert.throws(() => {
    loadConfig({
      dataDir,
      dbPath,
      port: 0,
      host: "127.0.0.1",
      setupToken: "code",
      env: { NODE_ENV: "test" },
    });
  }, /Refusing to generate a replacement key/);
});

test("storage diagnostics endpoint reports status", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-storage-diag-"));
  const code = "setup-code-storage";
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: code,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: code, NODE_ENV: "test" },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  // setup owner first
  await fetch(base + "/api/auth/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ setupCode: "setup-code-storage", username: "owner", password: "correct-horse-battery" }),
  });
  const login = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ username: "owner", password: "correct-horse-battery" }),
  });
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  const res = await fetch(base + "/api/storage", { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.storage);
  assert.ok(["verified", "unverified", "problem"].includes(body.storage.status));
  // env key provided -> verified
  assert.equal(body.storage.status, "verified");
});