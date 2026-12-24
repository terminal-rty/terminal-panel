import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { AuditService } from "../lib/audit.js";

const TEST_KEY = Buffer.alloc(32, 9).toString("base64");
const SETUP_CODE = "setup-code-audit-backup";

test("audit query paginates and filters without losing rows", () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-audit-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test", TERMINAL_ENFORCE_INTERVAL_MS: "0" },
  });
  const app = createApp(config);
  try {
    const audit = new AuditService(app.db);
    for (let i = 0; i < 7; i += 1) audit.log({ action: "auth.login", targetType: "user", targetId: String(i), ip: "127.0.0.1" });
    for (let i = 0; i < 3; i += 1) audit.log({ action: "user.create", targetType: "user", targetId: "u" + i, ip: "127.0.0.1" });

    const page1 = audit.query({ limit: 5, page: 1 });
    assert.equal(page1.total, 10);
    assert.equal(page1.page, 1);
    assert.equal(page1.logs.length, 5);
    assert.equal(page1.hasMore, true);
    const page2 = audit.query({ limit: 5, page: 2 });
    assert.equal(page2.logs.length, 5);
    assert.equal(page2.hasMore, false);
    const ids = new Set([...page1.logs, ...page2.logs].map((l) => l.id));
    assert.equal(ids.size, 10);

    const users = audit.query({ category: "user" });
    assert.equal(users.total, 3);
    assert.ok(users.logs.every((l) => l.action === "user.create"));

    const auth = audit.query({ category: "auth", limit: 2, page: 2 });
    assert.equal(auth.total, 7);
    assert.equal(auth.logs.length, 2);
    assert.equal(auth.hasMore, true);

    const future = audit.query({ from: new Date(Date.now() + 3600_000).toISOString() });
    assert.equal(future.total, 0);

    const past = audit.query({ to: new Date(Date.now() + 3600_000).toISOString() });
    assert.equal(past.total, 10);

    // Legacy list(limit) still returns an array.
    assert.equal(audit.list(4).length, 4);
  } finally {
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("backup API lists, creates and validates backups with auth protection", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-backup-api-"));
  const config = loadConfig({
    dataDir,
    dbPath: path.join(dataDir, "terminal.db"),
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test", TERMINAL_ENFORCE_INTERVAL_MS: "0" },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  const setup = await fetch(base + "/api/auth/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" }),
  });
  assert.equal(setup.status, 201);
  const login = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ username: "owner", password: "correct-horse-battery" }),
  });
  assert.equal(login.status, 200);
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];

  // Authentication required.
  let res = await fetch(base + "/api/backups");
  assert.equal(res.status, 401);

  res = await fetch(base + "/api/backups", { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).backups, []);

  // Create backup (CSRF header required).
  res = await fetch(base + "/api/backups", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" }, body: "{}" });
  assert.equal(res.status, 403);

  res = await fetch(base + "/api/backups", {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: "{}",
  });
  assert.equal(res.status, 201);
  const created = (await res.json()).backup;
  assert.match(created.fileName, /^terminal-backup-[0-9A-Za-z-]+\.db$/);
  assert.ok(created.sizeBytes > 0);
  assert.ok(fs.existsSync(path.join(dataDir, "backups", created.fileName)));

  res = await fetch(base + "/api/backups", { headers: { Cookie: cookie } });
  const list = (await res.json()).backups;
  assert.equal(list.length, 1);
  assert.equal(list[0].fileName, created.fileName);

  // Validate.
  res = await fetch(base + "/api/backups/" + created.fileName + "/validate", {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: "{}",
  });
  assert.equal(res.status, 200);
  const check = await res.json();
  assert.equal(check.ok, true);
  assert.ok(check.schemaVersion >= 1);

  // Rejects path traversal and missing backups.
  res = await fetch(base + "/api/backups/..%2Fterminal.db/validate", {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: "{}",
  });
  assert.ok([400, 404].includes(res.status));

  res = await fetch(base + "/api/backups/terminal-backup-missing.db/validate", {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: "{}",
  });
  assert.equal(res.status, 404);

  // Creating twice never overwrites an existing backup.
  res = await fetch(base + "/api/backups", {
    method: "POST",
    headers: { Cookie: cookie, "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: "{}",
  });
  assert.equal(res.status, 201);
  res = await fetch(base + "/api/backups", { headers: { Cookie: cookie } });
  assert.equal((await res.json()).backups.length, 2);

  // Meta summary reflects the real backup count.
  res = await fetch(base + "/api/meta", { headers: { Cookie: cookie } });
  const meta = await res.json();
  assert.equal(meta.backup.count, 2);
  assert.ok(meta.backup.latest);

  // Audit log records backup actions without secrets; pagination fields exist.
  res = await fetch(base + "/api/audit?category=backup&limit=10&page=1", { headers: { Cookie: cookie } });
  const audit = await res.json();
  assert.equal(audit.page, 1);
  assert.equal(audit.pageSize, 10);
  assert.equal(audit.total, 3);
  assert.ok(audit.logs.every((l) => l.action === "backup.create" || l.action === "backup.validate"));
});
