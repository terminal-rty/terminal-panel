import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { createBackup, restoreBackup, validateBackup } from "../lib/backup.js";

const SETUP_CODE = "setup-code-persistence";
const OWNER = { username: "owner", password: "correct-horse-battery" };
const SERVER_INPUT = {
  name: "Persisted Edge",
  host: "203.0.113.55",
  sshPort: 22,
  sshUser: "root",
  authType: "password",
  secret: "fictional-persisted-secret",
};

/** Boot the app on a file-backed database in dataDir, using the local master.key file (no env key). */
async function boot(dataDir) {
  const config = loadConfig({
    dataDir,
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test", TERMINAL_MASTER_KEY: "" },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const request = (pathname, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (options.json !== undefined) headers["Content-Type"] = "application/json";
    if (options.method && options.method !== "GET" && options.csrf !== false) headers["X-Requested-With"] = "terminal";
    if (options.cookie) headers.Cookie = options.cookie;
    return fetch(base + pathname, {
      method: options.method || "GET",
      headers,
      body: options.json !== undefined ? JSON.stringify(options.json) : undefined,
    });
  };
  async function stop() {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
  }
  return { app, config, base, request, stop };
}

async function login(request) {
  const res = await request("/api/auth/login", { method: "POST", json: OWNER });
  assert.equal(res.status, 200);
  return (res.headers.get("set-cookie") || "").split(";")[0];
}

test("persistent storage: setup, server, backup and login survive a restart", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-persist-"));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  // First run: no TERMINAL_MASTER_KEY env; a master.key file must be created in dataDir.
  let run = await boot(dataDir);
  try {
    assert.equal(run.config.storage.masterKeySource, "file");
    assert.equal(fs.statSync(path.join(dataDir, "master.key")).mode & 0o777, 0o600);
    const setup = await run.request("/api/auth/setup", {
      method: "POST",
      json: { setupCode: SETUP_CODE, username: OWNER.username, password: OWNER.password },
    });
    assert.equal(setup.status, 201);
    const cookie = await login(run.request);
    const created = await run.request("/api/servers", { method: "POST", cookie, json: SERVER_INPUT });
    assert.equal(created.status, 201);
    const backup = await run.request("/api/backups", { method: "POST", cookie, json: {} });
    assert.equal(backup.status, 201);
    const backupName = (await backup.json()).backup.fileName;
    assert.match(backupName, /^terminal-backup-/);

    await run.stop();

    // Second run: same dataDir and master.key file; no env key.
    run = await boot(dataDir);
    assert.equal(run.config.storage.masterKeySource, "file");
    assert.equal(run.config.storage.databaseExists, true);
    const cookie2 = await login(run.request);
    const servers = await (await run.request("/api/servers", { cookie: cookie2 })).json();
    assert.equal(servers.servers.length, 1);
    assert.equal(servers.servers[0].name, SERVER_INPUT.name);
    const backups = await (await run.request("/api/backups", { cookie: cookie2 })).json();
    assert.equal(backups.backups.length, 1);
    assert.equal(backups.backups[0].fileName, backupName);
    const validated = await (await run.request(`/api/backups/${encodeURIComponent(backupName)}/validate`, { method: "POST", cookie: cookie2, json: {} })).json();
    assert.equal(validated.ok, true);
  } finally {
    await run.stop();
  }
});

test("rollback flow: restore pre-upgrade backup, keep a recovery copy and drop later data", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-rollback-"));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const run = await boot(dataDir);
  let backupPath;
  try {
    await run.request("/api/auth/setup", {
      method: "POST",
      json: { setupCode: SETUP_CODE, username: OWNER.username, password: OWNER.password },
    });
    const cookie = await login(run.request);
    assert.equal((await run.request("/api/servers", { method: "POST", cookie, json: SERVER_INPUT })).status, 201);

    // Pre-upgrade backup.
    backupPath = createBackup(run.app.db, path.join(dataDir, "backups")).path;
    assert.equal(validateBackup(backupPath).ok, true);

    // Post-backup change (simulates data written by the newer version).
    const later = await run.request("/api/servers", {
      method: "POST",
      cookie,
      json: { ...SERVER_INPUT, name: "Added After Backup", host: "203.0.113.56" },
    });
    assert.equal(later.status, 201);
  } finally {
    await run.stop();
  }

  // Rollback with the panel stopped: restore the backup over the live database file.
  const target = path.join(dataDir, "terminal.db");
  const recoveryDir = path.join(dataDir, "recovery");
  const result = restoreBackup(backupPath, target, { overwrite: true, recoveryDir });
  assert.equal(result.ok, true);
  assert.equal(validateBackup(target).ok, true);
  const recoveryFiles = fs.readdirSync(recoveryDir).filter((f) => /^pre-restore-.*\.db$/.test(f));
  assert.equal(recoveryFiles.length, 1);
  assert.equal(validateBackup(path.join(recoveryDir, recoveryFiles[0])).ok, true);

  // Restart: login still works, only the pre-backup server remains.
  const after = await boot(dataDir);
  try {
    const cookie = await login(after.request);
    const servers = await (await after.request("/api/servers", { cookie })).json();
    assert.equal(servers.servers.length, 1);
    assert.equal(servers.servers[0].name, SERVER_INPUT.name);
  } finally {
    await after.stop();
  }
});

test("hosting detection: PORT, Railway/Render public URL, secure cookies override", (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-host-env-"));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  const key = Buffer.alloc(32, 9).toString("base64");
  const baseEnv = { TERMINAL_MASTER_KEY: key, NODE_ENV: "production", TERMINAL_DATA_DIR: dataDir };

  const railway = loadConfig({ env: { ...baseEnv, PORT: "8080", RAILWAY_PUBLIC_DOMAIN: "panel.up.railway.app" } });
  assert.equal(railway.port, 8080);
  assert.equal(railway.host, "127.0.0.1");
  assert.equal(railway.publicUrl, "https://panel.up.railway.app");
  assert.equal(railway.secureCookies, true);
  assert.equal(railway.storage.status, "verified");

  const render = loadConfig({ env: { ...baseEnv, RENDER_EXTERNAL_URL: "https://terminal.onrender.com/" } });
  assert.equal(render.publicUrl, "https://terminal.onrender.com");
  assert.equal(render.secureCookies, true);

  const explicit = loadConfig({
    env: { ...baseEnv, TERMINAL_PUBLIC_URL: "https://panel.example.com", TERMINAL_SECURE_COOKIES: "0" },
  });
  assert.equal(explicit.publicUrl, "https://panel.example.com");
  assert.equal(explicit.secureCookies, false);

  const local = loadConfig({ env: { ...baseEnv } });
  assert.equal(local.port, 4100);
  assert.equal(local.publicUrl, "");
  assert.equal(local.secureCookies, false);
  assert.equal(local.setupMode, "token");
  assert.equal(local.localXrayAutoProvision, false);
  assert.equal(local.localXrayPublicHost, "");
  assert.equal(local.localXrayPublicPort, null);

  const oneClick = loadConfig({
    env: {
      ...baseEnv,
      TERMINAL_SETUP_MODE: "open",
      TERMINAL_LOCAL_XRAY: "1",
      TERMINAL_LOCAL_XRAY_AUTO: "1",
      TERMINAL_LOCAL_XRAY_PORT: "24443",
      PORT: "8080",
      RAILWAY_PUBLIC_DOMAIN: "panel.up.railway.app",
      RAILWAY_TCP_PROXY_DOMAIN: "proxy.up.railway.app",
      RAILWAY_TCP_PROXY_PORT: "32727",
    },
  });
  assert.equal(oneClick.setupMode, "open");
  assert.equal(oneClick.port, 8080);
  assert.equal(oneClick.localXrayEnabled, true);
  assert.equal(oneClick.localXrayAutoProvision, true);
  assert.equal(oneClick.localXrayPort, 24443);
  assert.equal(oneClick.localXrayPublicHost, "proxy.up.railway.app");
  assert.equal(oneClick.localXrayPublicPort, 32727);

  const explicitLocal = loadConfig({
    env: {
      ...baseEnv,
      TERMINAL_LOCAL_PUBLIC_HOST: "node.example.com",
      TERMINAL_LOCAL_PUBLIC_PORT: "8443",
      RAILWAY_TCP_PROXY_DOMAIN: "ignored.example.com",
      RAILWAY_TCP_PROXY_PORT: "1234",
    },
  });
  assert.equal(explicitLocal.localXrayPublicHost, "node.example.com");
  assert.equal(explicitLocal.localXrayPublicPort, 8443);
});
