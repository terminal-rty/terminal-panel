import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadConfig } from "../lib/config.js";
import { openDb } from "../lib/db.js";
import { createApp } from "../lib/app.js";
import { SshError, MAX_INPUT_BYTES } from "../lib/ssh.js";
import { LocalRunner, LocalRunnerError, execLocal } from "../lib/local-runner.js";

const TEST_KEY = Buffer.alloc(32, 21).toString("base64");
const SETUP_CODE = "setup-code-local-runner";

async function boot(t, overrides = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-runner-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    ...overrides,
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
  async function setupAndLogin() {
    const res = await request("/api/auth/setup", {
      method: "POST",
      json: { setupCode: SETUP_CODE, username: "owner", password: "correct-horse-battery" },
    });
    assert.equal(res.status, 201);
    const login = await request("/api/auth/login", {
      method: "POST",
      json: { username: "owner", password: "correct-horse-battery" },
    });
    assert.equal(login.status, 200);
    return { cookie: (login.headers.get("set-cookie") || "").split(";")[0] };
  }
  return { app, config, request, setupAndLogin };
}

test("migration adds transport to an existing v3 database and keeps old servers on ssh", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-migration-v3-"));
  const dbPath = path.join(dir, "terminal.db");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const old = new DatabaseSync(dbPath);
  old.exec(`
    CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);
    CREATE TABLE servers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      host TEXT NOT NULL,
      ssh_port INTEGER NOT NULL DEFAULT 22 CHECK (ssh_port BETWEEN 1 AND 65535),
      ssh_user TEXT NOT NULL,
      auth_type TEXT NOT NULL CHECK (auth_type IN ('password', 'key')),
      status TEXT NOT NULL DEFAULT 'pending',
      created_by INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_checked_at TEXT,
      last_error_code TEXT
    );
    INSERT INTO schema_migrations (version, name, applied_at) VALUES
      (1, 'foundation', '2026-01-01T00:00:00.000Z'),
      (2, 'ssh_layer', '2026-01-01T00:00:00.000Z'),
      (3, 'vpn_users', '2026-01-01T00:00:00.000Z');
    INSERT INTO servers (id, name, host, ssh_port, ssh_user, auth_type, status, created_at, updated_at)
      VALUES ('old-server', 'Legacy', '203.0.113.9', 22, 'root', 'password', 'online', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
  `);
  old.close();

  const db = openDb(dbPath);
  t.after(() => db.close());
  const version = db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get().v;
  assert.equal(version, 5);
  const row = db.prepare("SELECT transport, public_port FROM servers WHERE id = 'old-server'").get();
  assert.equal(row.transport, "ssh");
  assert.equal(row.public_port, null);
  assert.throws(() => db.prepare("UPDATE servers SET transport = 'telnet' WHERE id = 'old-server'").run());
  assert.throws(() => db.prepare("UPDATE servers SET public_port = 0 WHERE id = 'old-server'").run());
});

test("local server is created without SSH credentials and transport is returned", async (t) => {
  const { app, request, setupAndLogin } = await boot(t, {
    publicUrl: "https://panel.up.railway.app",
  });
  const { cookie } = await setupAndLogin();

  let res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "This host", transport: "local" },
  });
  assert.equal(res.status, 201, await res.clone().text());
  const created = (await res.json()).server;
  assert.equal(created.transport, "local");
  assert.equal(created.host, "panel.up.railway.app");
  assert.equal(created.sshPort, null);
  assert.equal(created.sshUser, null);
  assert.equal(created.authType, null);
  assert.equal(created.hasCredential, false);
  const cred = app.db.prepare("SELECT COUNT(*) AS n FROM server_credentials WHERE server_id = ?").get(created.id);
  assert.equal(cred.n, 0);

  // Optional public host override for TCP proxy links.
  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Local with host", transport: "local", host: "203.0.113.44", publicPort: 32727 },
  });
  assert.equal(res.status, 201);
  const withHost = (await res.json()).server;
  assert.equal(withHost.host, "203.0.113.44");
  assert.equal(withHost.publicPort, 32727);
  assert.equal(app.services.servers.get(withHost.id).publicPort, 32727);

  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Bad port", transport: "local", publicPort: 70000 },
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "invalid_public_port");

  // Normal SSH servers remain the default.
  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: {
      name: "Remote",
      host: "203.0.113.10",
      sshUser: "root",
      authType: "password",
      secret: "fictional-secret-value",
    },
  });
  assert.equal(res.status, 201);
  const remote = (await res.json()).server;
  assert.equal(remote.transport, "ssh");
  assert.equal(remote.hasCredential, true);
  assert.equal(app.db.prepare("SELECT transport FROM servers WHERE id = ?").get(remote.id).transport, "ssh");

  res = await request("/api/servers", { cookie });
  assert.equal(res.status, 200);
  const list = (await res.json()).servers;
  assert.equal(list.length, 3);
  assert.ok(list.every((s) => s.transport === "ssh" || s.transport === "local"));
  assert.equal(list.find((s) => s.id === created.id).publicPort, null);
  assert.equal(list.find((s) => s.id === withHost.id).publicPort, 32727);
  assert.equal(app.services.servers.get(created.id).transport, "local");
  assert.equal(app.services.servers.get(created.id).publicPort, null);

  // Unknown transport is rejected.
  res = await request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Bad", transport: "telnet", host: "203.0.113.11" },
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "invalid_transport");
});

test("LocalRunner uses the session contract, enforces local mode and locks per server", async (t) => {
  const calls = [];
  const checks = [];
  const audits = [];
  const servers = {
    local: { id: "local", name: "Local", host: "panel.example.com", transport: "local" },
    remote: { id: "remote", name: "Remote", host: "203.0.113.9", transport: "ssh" },
    get(id) {
      if (!this[id]) {
        const err = new Error("not found");
        err.status = 404;
        err.code = "not_found";
        throw err;
      }
      return { ...this[id] };
    },
    updateCheck(serverId, status, errorCode) {
      checks.push({ serverId, status, errorCode });
    },
  };
  const audit = { log(entry) { audits.push(entry); } };

  const config = { localXrayEnabled: true, sshCommandTimeoutMs: 250, sshMaxOutputBytes: 2048 };
  const runner = new LocalRunner(config, servers, audit, {
    execImpl: async (command, options) => {
      calls.push({ command, options });
      return { stdout: "Linux\n", stderr: "", exitCode: 0 };
    },
  });

  const session = await runner.openSession("local", {});
  assert.equal(session.transport, "local");
  assert.equal(session.server.id, "local");
  const result = await session.exec("uname -s");
  assert.equal(result.stdout, "Linux\n");
  assert.equal(calls[0].command, "uname -s");
  assert.equal(calls[0].options.timeoutMs, 250);
  assert.equal(calls[0].options.maxOutputBytes, 2048);

  // The per-server lock rejects a concurrent session and is released by close().
  await assert.rejects(
    () => runner.openSession("local", {}),
    (err) => err instanceof LocalRunnerError && err.status === 409 && err.code === "local_busy"
  );
  session.close();
  session.close();
  const again = await runner.openSession("local", {});
  again.close();

  // Non-local servers are rejected by this runner.
  await assert.rejects(
    () => runner.openSession("remote", {}),
    (err) => err instanceof LocalRunnerError && err.status === 400 && err.code === "local_not_local"
  );

  // Policy failures throw with an HTTP status; normal failures record status.
  const testResult = await runner.testConnection("local", { id: 1, username: "owner" }, "127.0.0.1");
  assert.equal(testResult.ok, true);
  assert.equal(testResult.status, "online");
  assert.equal(testResult.transport, "local");
  assert.equal(checks.at(-1).serverId, "local");
  assert.equal(checks.at(-1).status, "online");
  assert.equal(checks.at(-1).errorCode, null);
  assert.equal(audits.at(-1).action, "server.test");
  assert.equal(audits.at(-1).details.transport, "local");

  const failing = new LocalRunner(
    config,
    servers,
    audit,
    (() => {
      const failing = {
        execImpl: async () => {
          throw new SshError("ssh_timeout");
        },
      };
      return failing;
    })()
  );
  const failed = await failing.testConnection("local", null, null);
  assert.equal(failed.ok, false);
  assert.equal(failed.status, "offline");
  assert.equal(failed.error.code, "ssh_timeout");
  assert.equal(checks.at(-1).errorCode, "ssh_timeout");
  assert.equal(audits.at(-1).action, "server.test_failed");

  // Disabled local Xray is an API-level policy error, not a test result.
  const disabled = new LocalRunner(
    { ...config, localXrayEnabled: false },
    servers,
    audit,
    { execImpl: async () => ({ stdout: "", stderr: "", exitCode: 0 }) }
  );
  await assert.rejects(
    () => disabled.testConnection("local", null, null),
    (err) => err instanceof LocalRunnerError && err.status === 403 && err.code === "local_xray_disabled"
  );
  await assert.rejects(
    () => disabled.openSession("local", {}),
    (err) => err instanceof LocalRunnerError && err.status === 403
  );
});

test("execLocal allows only fixed commands without a shell and enforces limits", async () => {
  await assert.rejects(
    () => execLocal("rm -rf /"),
    (err) => err instanceof SshError && err.code === "ssh_command_blocked" && err.status === 400
  );
  await assert.rejects(
    () => execLocal("uname -s; id"),
    (err) => err instanceof SshError && err.code === "ssh_command_blocked"
  );
  await assert.rejects(
    () => execLocal("bash -s", { input: "x".repeat(MAX_INPUT_BYTES + 1) }),
    (err) => err instanceof SshError && err.code === "ssh_command_blocked"
  );

  const uname = await execLocal("uname -s");
  assert.equal(uname.exitCode, 0);
  assert.match(uname.stdout, /Linux|Darwin|FreeBSD/);

  await assert.rejects(
    () => execLocal("bash -s", { input: "while :; do :; done", timeoutMs: 30 }),
    (err) => err instanceof SshError && err.code === "ssh_timeout"
  );

  await assert.rejects(
    () => execLocal("bash -s", { input: "printf '%02000d' 0", maxOutputBytes: 100 }),
    (err) => err instanceof SshError && err.code === "ssh_output_limit"
  );

  await assert.rejects(
    () => execLocal("bash -s", { input: "echo TERMINAL_ERROR=config_invalid >&2; exit 31" }),
    (err) =>
      err instanceof SshError &&
      err.code === "ssh_exec_failed" &&
      err.exitCode === 31 &&
      err.stderr.includes("TERMINAL_ERROR=config_invalid")
  );
});

test("config parses local Xray flags and default port", (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-config-"));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  const base = { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test", TERMINAL_DATA_DIR: dataDir };

  const off = loadConfig({ env: { ...base } });
  assert.equal(off.localXrayEnabled, false);
  assert.equal(off.localXrayPort, 443);
  assert.equal(off.localXrayDir, path.join(dataDir, "xray"));
  assert.equal(off.localXrayBin, path.join(dataDir, "xray", "bin", "xray"));

  const on = loadConfig({
    env: { ...base, TERMINAL_LOCAL_XRAY: "1", TERMINAL_LOCAL_XRAY_PORT: "24443" },
  });
  assert.equal(on.localXrayEnabled, true);
  assert.equal(on.localXrayPort, 24443);

  const customDir = path.join(dataDir, "custom-xray");
  const custom = loadConfig({ env: { ...base, TERMINAL_LOCAL_XRAY_DIR: customDir } });
  assert.equal(custom.localXrayDir, customDir);
  assert.equal(custom.localXrayBin, path.join(customDir, "bin", "xray"));

  const invalidPort = loadConfig({ env: { ...base, TERMINAL_LOCAL_XRAY_PORT: "70000" } });
  assert.equal(invalidPort.localXrayPort, 443);
});
