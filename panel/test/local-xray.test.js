import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import {
  XRAY_VERSION,
  AUTO_INBOUND_TAG,
  XRAY_API_PORT,
  applyLocalScript,
  installLocalScript,
  statsLocalScript,
} from "../lib/xray.js";

const TEST_KEY = Buffer.alloc(32, 41).toString("base64");
const SETUP_CODE = "setup-code-local-xray";
const OWNER = { username: "owner", password: "correct-horse-battery" };

function makeFakeXray(binDir, statsFile) {
  fs.mkdirSync(binDir, { recursive: true });
  const scriptPath = path.join(binDir, "xray");
  const script = `#!/usr/bin/env bash
set -u
STATS_FILE='${statsFile}'
case "\${1:-}" in
  version)
    echo "Xray ${XRAY_VERSION.replace(/^v/, "")} (Xray, Penetrates Everything.)"
    exit 0
    ;;
  run)
    if [ "\${2:-}" = "-test" ]; then
      CONFIG="\${4:-}"
      case "$CONFIG" in *.json) ;; *) exit 23 ;; esac
      [ -n "$CONFIG" ] && [ -s "$CONFIG" ] && grep -q '"inbounds"' "$CONFIG"
      exit $?
    fi
    if [ "\${2:-}" = "-config" ]; then
      echo "fake xray started pid=$$ config=\${3:-}"
      trap 'exit 0' TERM INT
      while true; do sleep 0.2; done
    fi
    exit 2
    ;;
  api)
    if [ -f "$STATS_FILE" ]; then cat "$STATS_FILE"; fi
    exit 0
    ;;
esac
exit 2
`;
  fs.writeFileSync(scriptPath, script, { mode: 0o755 });
  return scriptPath;
}

async function createPanel(dataDir, envOverrides = {}) {
  const config = loadConfig({
    dataDir,
    dbPath: path.join(dataDir, "terminal.db"),
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: {
      TERMINAL_MASTER_KEY: TEST_KEY,
      TERMINAL_SETUP_TOKEN: SETUP_CODE,
      NODE_ENV: "test",
      ...envOverrides,
    },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const panel = { app, config, base, closed: false };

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
      json: { setupCode: SETUP_CODE, username: OWNER.username, password: OWNER.password },
    });
    assert.equal(res.status, 201);
    const login = await request("/api/auth/login", {
      method: "POST",
      json: OWNER,
    });
    assert.equal(login.status, 200);
    return { cookie: (login.headers.get("set-cookie") || "").split(";")[0] };
  }

  async function login() {
    const res = await request("/api/auth/login", { method: "POST", json: OWNER });
    assert.equal(res.status, 200);
    return { cookie: (res.headers.get("set-cookie") || "").split(";")[0] };
  }

  async function stop() {
    if (panel.closed) return;
    panel.closed = true;
    if (app.server.listening) {
      if (typeof app.server.closeAllConnections === "function") app.server.closeAllConnections();
      await new Promise((resolve) => app.server.close(resolve));
    }
    app.close();
  }

  return { ...panel, localXrayReady: app.localXrayReady, request, setupAndLogin, login, stop };
}

test("local AUTO setup installs, applies, starts Xray, collects stats and survives panel restart", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-xray-"));
  const fakeBinDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-bin-"));
  const statsFile = path.join(dataDir, "stats.json");
  const originalPath = process.env.PATH;
  makeFakeXray(fakeBinDir, statsFile);
  process.env.PATH = `${fakeBinDir}${path.delimiter}${originalPath}`;

  const panels = [];
  t.after(async () => {
    for (const panel of panels) {
      try {
        await panel.app.services.processManager.stopAll();
      } catch { /* best effort */ }
      try {
        await panel.stop();
      } catch { /* best effort */ }
    }
    process.env.PATH = originalPath;
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(fakeBinDir, { recursive: true, force: true });
  });

  const env = {
    TERMINAL_LOCAL_XRAY: "1",
    TERMINAL_LOCAL_XRAY_PORT: "24443",
    TERMINAL_LOCAL_XRAY_START_CHECK_MS: "25",
    TERMINAL_LOCAL_XRAY_RESTART_DELAY_MS: "25",
    TERMINAL_LOCAL_XRAY_MAX_RESTARTS: "1",
  };
  let panel = await createPanel(dataDir, env);
  panels.push(panel);
  let { cookie } = await panel.setupAndLogin();

  // Create the local node without SSH credentials.
  let res = await panel.request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Local Railway", transport: "local", host: "maglev.proxy.rlwy.net", publicPort: 32727 },
  });
  assert.equal(res.status, 201, await res.clone().text());
  const server = (await res.json()).server;
  assert.equal(server.transport, "local");
  assert.equal(server.hasCredential, false);
  assert.equal(server.host, "maglev.proxy.rlwy.net");
  assert.equal(server.publicPort, 32727);

  // Connection test runs locally, not over SSH.
  res = await panel.request(`/api/servers/${server.id}/test`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  let body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "online");
  assert.equal(body.transport, "local");

  // AUTO setup uses the configured local default port and starts the process.
  res = await panel.request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.version, XRAY_VERSION);
  assert.equal(body.installSkipped, true);
  assert.equal(body.inbound.tag, AUTO_INBOUND_TAG);
  assert.equal(body.inbound.listenPort, 24443);
  assert.equal(new URL(body.inbound.link).hostname, "maglev.proxy.rlwy.net");
  assert.equal(new URL(body.inbound.link).port, "32727");

  const pm = panel.app.services.processManager;
  const running = pm.status(server.id);
  assert.equal(running.running, true);
  assert.ok(Number.isInteger(running.pid));
  assert.equal(Number(fs.readFileSync(pm.pidPath(server.id), "utf8").trim()), running.pid);
  assert.equal(fs.existsSync(pm.logPath(server.id)), true);
  let logText = "";
  for (let i = 0; i < 100; i++) {
    logText = fs.readFileSync(pm.logPath(server.id), "utf8");
    if (/fake xray started pid=/.test(logText)) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.match(logText, /fake xray started pid=/);
  assert.ok(fs.existsSync(panel.config.localXrayBin));
  assert.ok(fs.existsSync(pm.configPath(server.id)));
  const writtenConfig = JSON.parse(fs.readFileSync(pm.configPath(server.id), "utf8"));
  assert.equal(writtenConfig.inbounds.length, 1);
  assert.equal(writtenConfig.inbounds[0].port, 24443);
  assert.equal(writtenConfig.inbounds[0].protocol, "vless");
  assert.equal(writtenConfig.inbounds[0].streamSettings.security, "reality");
  assert.equal(fs.statSync(pm.configPath(server.id)).mode & 0o777, 0o600);

  // Local process status is exposed to the UI.
  res = await panel.request("/api/meta", { cookie });
  assert.equal(res.status, 200);
  let meta = await res.json();
  assert.equal(meta.localXray.enabled, true);
  assert.equal(meta.localXray.port, 24443);
  assert.equal(meta.localXray.binaryInstalled, true);
  assert.equal(meta.localXray.processes.length, 1);
  assert.equal(meta.localXray.processes[0].serverId, server.id);
  assert.equal(meta.localXray.processes[0].running, true);
  assert.equal(meta.localXray.processes[0].pid, running.pid);

  // Stats collection and reset use the local binary.
  res = await panel.request("/api/users", { cookie });
  assert.equal(res.status, 200);
  const user = (await res.json()).users[0];
  const prefix = `user>>>${user.email}>>>traffic>>>`;
  fs.writeFileSync(
    statsFile,
    JSON.stringify({
      stat: [
        { name: prefix + "uplink", value: "123" },
        { name: prefix + "downlink", value: "456" },
      ],
    })
  );
  const usage = await panel.app.services.xray.collectUsage(server.id, { username: "test" }, "127.0.0.1");
  assert.equal(usage.get(user.email).up, 123);
  assert.equal(usage.get(user.email).down, 456);
  res = await panel.request(`/api/users/${user.id}/reset-traffic`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal((await res.json()).statsReset, true);

  // PRO apply works on the local node and restarts the process.
  res = await panel.request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  res = await panel.request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "local-pro", port: 24451 },
  });
  assert.equal(res.status, 201, await res.clone().text());
  res = await panel.request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.inboundCount, 2);
  assert.deepEqual(body.ports, [24443, 24451]);
  const afterApply = pm.status(server.id);
  assert.equal(afterApply.running, true);
  assert.notEqual(afterApply.pid, running.pid);
  const appliedConfig = JSON.parse(fs.readFileSync(pm.configPath(server.id), "utf8"));
  assert.deepEqual(appliedConfig.inbounds.map((i) => i.port).sort((a, b) => a - b), [24443, 24451]);

  // Simulate a panel restart without stopping the detached Xray process.
  const livePid = afterApply.pid;
  await panel.stop();
  assert.doesNotThrow(() => process.kill(livePid, 0));

  panel = await createPanel(dataDir, env);
  panels.push(panel);
  ({ cookie } = await panel.login());
  res = await panel.request("/api/servers", { cookie });
  assert.equal(res.status, 200);
  const listed = (await res.json()).servers;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].transport, "local");

  const pm2 = panel.app.services.processManager;
  const adopted = pm2.status(server.id);
  assert.equal(adopted.running, true);
  assert.equal(adopted.pid, livePid);
  res = await panel.request("/api/meta", { cookie });
  meta = await res.json();
  assert.equal(meta.localXray.processes[0].running, true);
  assert.equal(meta.localXray.processes[0].pid, livePid);

  res = await panel.request(`/api/servers/${server.id}/test`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);

  // Applying after the restart adopts, stops and replaces the old process.
  res = await panel.request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal((await res.json()).ok, true);
  const finalState = pm2.status(server.id);
  assert.equal(finalState.running, true);
  assert.notEqual(finalState.pid, livePid);
  assert.throws(() => process.kill(livePid, 0));

  const stopped = await pm2.stop(server.id);
  assert.equal(stopped.running, false);
  await panel.stop();

  // A fresh panel/container starts the persisted local node even when no
  // previous Xray process survived (for example after a PaaS redeploy).
  panel = await createPanel(dataDir, env);
  panels.push(panel);
  await panel.localXrayReady;
  ({ cookie } = await panel.login());
  const pm3 = panel.app.services.processManager;
  const restored = pm3.status(server.id);
  assert.equal(restored.running, true);
  assert.notEqual(restored.pid, finalState.pid);
  res = await panel.request("/api/meta", { cookie });
  meta = await res.json();
  assert.equal(meta.localXray.processes[0].running, true);
  assert.equal(meta.localXray.processes[0].pid, restored.pid);
  const restoredConfig = JSON.parse(fs.readFileSync(pm3.configPath(server.id), "utf8"));
  assert.deepEqual(restoredConfig.inbounds.map((i) => i.port).sort((a, b) => a - b), [24443, 24451]);
  assert.equal((await pm3.stop(server.id)).running, false);
  await panel.stop();
});

test("local server is rejected safely when TERMINAL_LOCAL_XRAY is disabled", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-disabled-"));
  const panel = await createPanel(dataDir);
  t.after(async () => {
    await panel.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  const { cookie } = await panel.setupAndLogin();

  let res = await panel.request("/api/servers", {
    method: "POST",
    cookie,
    json: { name: "Local disabled", transport: "local" },
  });
  assert.equal(res.status, 201);
  const server = (await res.json()).server;

  res = await panel.request(`/api/servers/${server.id}/test`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, "local_xray_disabled");

  res = await panel.request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, "local_xray_disabled");

  res = await panel.request("/api/meta", { cookie });
  const meta = await res.json();
  assert.equal(meta.localXray.enabled, false);
  assert.equal(meta.localXray.processes.length, 1);
  assert.equal(meta.localXray.processes[0].running, false);
  assert.equal(panel.app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 0);
  assert.equal(fs.existsSync(panel.app.services.processManager.configPath(server.id)), false);
});

test("one-click PaaS deploy auto-provisions the local node and runs AUTO setup", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-auto-"));
  const fakeBinDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-local-auto-bin-"));
  const statsFile = path.join(dataDir, "stats.json");
  const originalPath = process.env.PATH;
  makeFakeXray(fakeBinDir, statsFile);
  process.env.PATH = `${fakeBinDir}${path.delimiter}${originalPath}`;
  let panel;
  t.after(async () => {
    if (panel) {
      try {
        await panel.app.services.processManager.stopAll();
      } catch { /* best effort */ }
      try {
        await panel.stop();
      } catch { /* best effort */ }
    }
    process.env.PATH = originalPath;
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(fakeBinDir, { recursive: true, force: true });
  });

  const env = {
    TERMINAL_SETUP_MODE: "open",
    TERMINAL_LOCAL_XRAY: "1",
    TERMINAL_LOCAL_XRAY_PORT: "24443",
    TERMINAL_LOCAL_XRAY_AUTO: "1",
    TERMINAL_LOCAL_XRAY_START_CHECK_MS: "25",
    TERMINAL_LOCAL_XRAY_RESTART_DELAY_MS: "25",
    TERMINAL_LOCAL_XRAY_MAX_RESTARTS: "1",
    RAILWAY_PUBLIC_DOMAIN: "panel.example.test",
    RAILWAY_TCP_PROXY_DOMAIN: "edge.example.test",
    RAILWAY_TCP_PROXY_PORT: "32727",
  };
  panel = await createPanel(dataDir, env);
  await panel.localXrayReady;

  // The first visitor claims the panel without a setup code and is signed in.
  let res = await panel.request("/api/setup/status");
  assert.equal(res.status, 200);
  let status = await res.json();
  assert.equal(status.setupRequiresCode, false);
  assert.equal(status.needsSetup, true);

  res = await panel.request("/api/auth/setup", {
    method: "POST",
    json: { username: OWNER.username, password: OWNER.password },
  });
  assert.equal(res.status, 201, await res.clone().text());
  const setupBody = await res.json();
  assert.equal(setupBody.authenticated, true);
  const cookie = (res.headers.get("set-cookie") || "").split(";")[0];
  assert.match(cookie, /terminal_session=/);

  // The local node and its AUTO inbound/default user are ready without any manual setup.
  res = await panel.request("/api/servers", { cookie });
  assert.equal(res.status, 200);
  const servers = (await res.json()).servers;
  assert.equal(servers.length, 1);
  const server = servers[0];
  assert.equal(server.name, "Local Node");
  assert.equal(server.transport, "local");
  assert.equal(server.host, "edge.example.test");
  assert.equal(server.publicPort, 32727);
  assert.equal(server.status, "online");

  res = await panel.request("/api/users", { cookie });
  assert.equal(res.status, 200);
  const users = (await res.json()).users;
  assert.equal(users.length, 1);
  const link = new URL(users[0].link);
  assert.equal(link.hostname, "edge.example.test");
  assert.equal(link.port, "32727");
  assert.equal(users[0].inboundTag, AUTO_INBOUND_TAG);

  const pm = panel.app.services.processManager;
  assert.equal(pm.status(server.id).running, true);
  res = await panel.request("/api/meta", { cookie });
  const meta = await res.json();
  assert.equal(meta.localXray.processes.length, 1);
  assert.equal(meta.localXray.processes[0].running, true);
  assert.equal(fs.existsSync(pm.configPath(server.id)), true);

  // A restart keeps the existing local node/inbound and does not duplicate them.
  await panel.app.services.processManager.stopAll();
  await panel.stop();
  panel = await createPanel(dataDir, env);
  await panel.localXrayReady;
  assert.equal(panel.app.services.servers.list().length, 1);
  assert.equal(panel.app.services.core.listInbounds(server.id).length, 1);
  assert.equal(panel.app.services.users.list({}, panel.base).length, 1);

  // The one-time marker prevents recreating a local node that was deleted later.
  await panel.app.services.processManager.stopAll();
  panel.app.db.prepare("DELETE FROM servers WHERE id = ?").run(server.id);
  await panel.stop();
  panel = await createPanel(dataDir, env);
  await panel.localXrayReady;
  assert.equal(panel.app.services.servers.list().length, 0);
});

test("local script builders validate inputs and contain no systemd", () => {
  const scripts = [
    installLocalScript(XRAY_VERSION, "64", "/data/xray/bin/xray"),
    applyLocalScript([24443, 24444], { inbounds: [] }, "/data/xray/bin/xray", "/data/xray/server-1/config.json"),
    statsLocalScript("user>>>", "/data/xray/bin/xray"),
  ];
  for (const script of scripts) {
    assert.equal(script.includes("systemctl"), false);
    assert.equal(script.includes("systemd-run"), false);
    const check = spawnSync("bash", ["-n"], { input: script, encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr);
  }
  assert.ok(scripts[0].includes("terminal-action: install-xray-local"));
  assert.ok(scripts[0].includes("BIN='/data/xray/bin/xray'"));
  assert.ok(scripts[0].includes("SHA2-256="));
  assert.ok(scripts[1].includes("terminal-action: apply-xray-config-local"));
  assert.ok(scripts[1].includes("run -test -config"));
  assert.ok(scripts[1].includes('TMP_CONFIG="$TMP_DIR/config.json"'));
  assert.ok(scripts[1].includes("CONFIG='/data/xray/server-1/config.json'"));
  assert.ok(scripts[2].includes("terminal-action: query-xray-stats-local"));
  assert.ok(scripts[2].includes(`--server="127.0.0.1:${XRAY_API_PORT}"`));
  assert.ok(scripts[2].includes("api statsquery"));

  assert.throws(() => installLocalScript(XRAY_VERSION, "64; rm -rf /", "/data/xray/bin/xray"));
  assert.throws(() => installLocalScript(XRAY_VERSION, "64", "/data/../etc/xray"));
  assert.throws(() => applyLocalScript(0, { inbounds: [] }, "/data/xray/bin/xray", "/data/xray/c.json"));
  assert.throws(() => applyLocalScript([24443], { inbounds: [] }, "/data/xray/bin/xray", "relative/config.json"));
  assert.throws(() => statsLocalScript("user>>>bad'pattern", "/data/xray/bin/xray"));
});
