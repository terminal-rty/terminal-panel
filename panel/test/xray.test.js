import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { ALLOWED_COMMANDS } from "../lib/ssh.js";
import {
  XRAY_VERSION,
  XRAY_SNI,
  AUTO_INBOUND_TAG,
  applyScript,
  buildXrayConfig,
  installScript,
  xrayAssetArch,
} from "../lib/xray.js";
import { derivePublicKey, generateRealityKeys } from "../lib/keys.js";
import { startSshSim } from "./helpers/ssh-sim.js";
import { createFakeXrayServer } from "./helpers/xray-fake.js";

const TEST_KEY = Buffer.alloc(32, 11).toString("base64");
const SETUP_CODE = "setup-code-for-xray-tests";
const SIM_PASSWORD = "Sim!xray-pass-4431";

async function boot(t, { overrides = {} } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-xray-test-"));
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
    const setCookie = login.headers.get("set-cookie") || "";
    assert.equal(login.status, 200);
    return { cookie: setCookie.split(";")[0] };
  }

  async function addServer(cookie, input) {
    const res = await request("/api/servers", { method: "POST", cookie, json: input });
    assert.equal(res.status, 201, await res.clone().text());
    return (await res.json()).server;
  }

  async function autoSetup(cookie, id, body = {}, options = {}) {
    const res = await request(`/api/servers/${id}/auto-setup`, { method: "POST", cookie, json: body, ...options });
    return { res, body: await res.json() };
  }

  return { app, request, setupAndLogin, addServer, autoSetup };
}

async function startFakeSim(t, fakeOptions = {}, simOptions = {}) {
  const fake = createFakeXrayServer(fakeOptions);
  const sim = await startSshSim({
    users: { root: { password: SIM_PASSWORD } },
    exec: fake.exec,
    ...simOptions,
  });
  t.after(() => sim.close());
  return { fake, sim };
}

function simServerInput(sim, extra = {}) {
  return {
    name: "Simulator",
    host: "127.0.0.1",
    sshPort: sim.port,
    sshUser: "root",
    authType: "password",
    secret: SIM_PASSWORD,
    ...extra,
  };
}

test("AUTO setup installs Xray and creates one shared VLESS REALITY inbound", async (t) => {
  const { fake, sim } = await startFakeSim(t);
  const { app, request, setupAndLogin, addServer, autoSetup } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, simServerInput(sim));

  let { res, body } = await autoSetup(cookie, server.id, { port: 24443 });
  assert.equal(res.status, 200);
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.version, XRAY_VERSION);
  assert.equal(body.installSkipped, false);
  const inbound = body.inbound;
  assert.equal(inbound.serverId, server.id);
  assert.equal(inbound.modeOrigin, "auto");
  assert.equal(inbound.protocol, "vless");
  assert.equal(inbound.tag, AUTO_INBOUND_TAG);
  assert.equal(inbound.listenPort, 24443);
  assert.equal(inbound.enabled, true);

  // Commands and generated scripts.
  assert.deepEqual(fake.state.calls, ["id -u", "uname -s", "uname -m", "bash -s", "bash -s"]);
  assert.equal(fake.state.installedVersion, XRAY_VERSION);
  assert.equal(fake.state.active, true);
  assert.equal(fake.state.port, 24443);
  assert.equal(fake.state.scripts.length, 2);
  assert.match(fake.state.scripts[0], /terminal-action: install-xray/);
  assert.ok(fake.state.scripts[0].includes(`VERSION='${XRAY_VERSION}'`));
  assert.ok(fake.state.scripts[0].includes("ARCH='64'"));
  assert.match(fake.state.scripts[1], /terminal-action: apply-xray-config/);

  // Real bash syntax check for both generated scripts.
  for (const script of fake.state.scripts) {
    const check = spawnSync("bash", ["-n"], { input: script, encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr);
  }

  // Xray config: VLESS + REALITY, one client, one inbound.
  const config = fake.state.config;
  assert.equal(config.inbounds.length, 1);
  const inb = config.inbounds[0];
  assert.equal(inb.port, 24443);
  assert.equal(inb.protocol, "vless");
  assert.equal(inb.settings.decryption, "none");
  const client = inb.settings.clients[0];
  assert.equal(client.flow, "xtls-rprx-vision");
  assert.equal(inb.streamSettings.network, "tcp");
  assert.equal(inb.streamSettings.security, "reality");
  const reality = inb.streamSettings.realitySettings;
  assert.deepEqual(reality.serverNames, [XRAY_SNI]);
  assert.deepEqual(reality.shortIds, [reality.shortIds[0]]);
  assert.match(reality.shortIds[0], /^[0-9a-f]{16}$/);
  assert.equal(derivePublicKey(reality.privateKey).length, 43);
  assert.ok(config.outbounds.some((o) => o.protocol === "freedom"));

  // Share link uses only public parameters and matches the config.
  const link = new URL(inbound.link);
  assert.equal(link.protocol, "vless:");
  assert.equal(link.username, client.id);
  assert.equal(link.hostname, "127.0.0.1");
  assert.equal(link.port, "24443");
  assert.equal(link.searchParams.get("encryption"), "none");
  assert.equal(link.searchParams.get("flow"), "xtls-rprx-vision");
  assert.equal(link.searchParams.get("security"), "reality");
  assert.equal(link.searchParams.get("sni"), XRAY_SNI);
  assert.equal(link.searchParams.get("type"), "tcp");
  assert.equal(link.searchParams.get("pbk"), derivePublicKey(reality.privateKey));
  assert.equal(link.searchParams.get("sid"), reality.shortIds[0]);

  // Response, audit, dashboard and inbound API never include the private key or raw config.
  const responseText = JSON.stringify(body);
  for (const secret of [reality.privateKey, "privateKey", "config_json"]) {
    assert.ok(!responseText.includes(secret), "response leaked " + secret);
  }
  const auditRows = app.db.prepare("SELECT action, details_json FROM audit_logs").all();
  const auditText = JSON.stringify(auditRows);
  assert.ok(!auditText.includes(reality.privateKey));
  assert.ok(!auditText.includes(client.id));
  assert.ok(!auditText.includes(inbound.link));
  const actions = auditRows.map((r) => r.action);
  for (const action of ["server.host_key_trusted", "inbound.create", "xray.auto_setup"]) {
    assert.ok(actions.includes(action), action);
  }

  // At rest: the stored config is encrypted and contains no plaintext credentials.
  const row = app.db.prepare("SELECT * FROM inbounds WHERE id = ?").get(inbound.id);
  assert.equal(row.mode_origin, "auto");
  assert.equal(row.protocol, "vless");
  assert.match(row.config_json, /^v1:/);
  assert.ok(!row.config_json.includes(reality.privateKey));
  assert.ok(!row.config_json.includes(client.id));
  assert.ok(!JSON.stringify(row).includes(reality.privateKey));

  // Server is online; dashboard and inbounds API expose the link but not secrets.
  res = await request("/api/dashboard", { cookie });
  assert.equal(res.status, 200);
  let dashText = await res.text();
  let dash = JSON.parse(dashText);
  assert.equal(dash.stats.inbounds, 1);
  assert.equal(dash.stats.servers, 1);
  assert.equal(dash.inbounds.length, 1);
  assert.equal(dash.inbounds[0].link, inbound.link);
  assert.ok(!dashText.includes(reality.privateKey));
  assert.ok(!dashText.includes("privateKey"));
  assert.ok(!dashText.includes("config_json"));
  assert.equal(dash.servers[0].status, "online");
  assert.equal(dash.servers[0].lastErrorCode, null);

  res = await request("/api/inbounds", { cookie });
  assert.equal(res.status, 200);
  const listText = await res.text();
  assert.equal(JSON.parse(listText).inbounds.length, 1);
  assert.ok(!listText.includes(reality.privateKey));

  // AUTO setup cannot run twice for the same server.
  const callsBefore = fake.state.calls.length;
  ({ res, body } = await autoSetup(cookie, server.id, { port: 24444 }));
  assert.equal(res.status, 409);
  assert.equal(body.error, "xray_already_configured");
  assert.equal(fake.state.calls.length, callsBefore);
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 1);

  // AUTO and PRO share the same data: switching modes keeps the inbound.
  for (const mode of ["pro", "auto"]) {
    res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode } });
    assert.equal(res.status, 200);
    res = await request("/api/inbounds", { cookie });
    assert.equal((await res.json()).inbounds.length, 1);
  }

  // Inbounds API requires login.
  res = await request("/api/inbounds");
  assert.equal(res.status, 401);
  res = await request(`/api/servers/${server.id}/auto-setup`, { method: "POST", json: {} });
  assert.equal(res.status, 401);
  res = await request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, csrf: false, json: {} });
  assert.equal(res.status, 403);
});

test("AUTO setup skips the Xray download when the pinned version is already installed", async (t) => {
  const { fake, sim } = await startFakeSim(t, { installedVersion: XRAY_VERSION, arch: "aarch64" });
  const { setupAndLogin, addServer, autoSetup } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, simServerInput(sim));

  const { res, body } = await autoSetup(cookie, server.id, {});
  assert.equal(res.status, 200);
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.installSkipped, true);
  assert.equal(body.inbound.listenPort, 443, "default port must be 443");
  assert.ok(fake.state.scripts[0].includes(`VERSION='${XRAY_VERSION}'`));
  assert.ok(fake.state.scripts[0].includes("ARCH='arm64-v8a'"));
});

test("AUTO setup checks root, OS, arch and port before changing anything", async (t) => {
  const cases = [
    { fakeOptions: { root: false }, expected: "xray_root_required", calls: ["id -u"] },
    { fakeOptions: { os: "FreeBSD" }, expected: "xray_unsupported_os", calls: ["id -u", "uname -s"] },
    { fakeOptions: { arch: "mips64" }, expected: "xray_unsupported_arch", calls: ["id -u", "uname -s", "uname -m"] },
  ];
  const { app, setupAndLogin, addServer, autoSetup } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();

  for (const item of cases) {
    const fake = createFakeXrayServer(item.fakeOptions);
    const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
    t.after(() => sim.close());
    const server = await addServer(cookie, simServerInput(sim, { name: "Case " + item.expected }));
    const { res, body } = await autoSetup(cookie, server.id, { port: 24443 });
    assert.equal(res.status, 200, item.expected);
    assert.equal(body.ok, false);
    assert.equal(body.error.code, item.expected);
    assert.equal(body.status, "online");
    assert.deepEqual(fake.state.calls, item.calls, item.expected);
    assert.equal(fake.state.scripts.length, 0, "no script may run for " + item.expected);
    const row = app.db.prepare("SELECT status, last_error_code FROM servers WHERE id = ?").get(server.id);
    assert.equal(row.status, "online");
    assert.equal(row.last_error_code, item.expected);
  }
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 0);
  const failed = app.db.prepare("SELECT details_json FROM audit_logs WHERE action = 'xray.auto_setup_failed'").all();
  assert.equal(failed.length, cases.length);

  // Invalid ports are rejected before any connection.
  const fake = createFakeXrayServer();
  const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
  t.after(() => sim.close());
  const server = await addServer(cookie, simServerInput(sim, { name: "Port check" }));
  for (const port of [0, 65536, -1, "abc", 80.5]) {
    const { res, body } = await autoSetup(cookie, server.id, { port });
    assert.equal(res.status, 400, String(port));
    assert.equal(body.error, "xray_invalid_port");
  }
  assert.equal(sim.state.connections, 0, "invalid input must not open an SSH connection");

  // Unknown server.
  let result = await autoSetup(cookie, "00000000-0000-4000-8000-000000000000", {});
  assert.equal(result.res.status, 404);
  assert.equal(result.body.error, "not_found");
});

test("AUTO setup reports remote failures safely and stops before saving", async (t) => {
  const scenarios = [
    {
      name: "checksum",
      fakeOptions: { installResult: { stderr: "TERMINAL_ERROR=checksum_mismatch\n", exitCode: 22 } },
      expected: "xray_checksum_failed",
      scriptsRun: 1,
    },
    {
      name: "install generic",
      fakeOptions: { installResult: { stderr: "curl: (6) Could not resolve host\n", exitCode: 6 } },
      expected: "xray_install_failed",
      scriptsRun: 1,
    },
    {
      name: "missing dependency",
      fakeOptions: { installResult: { stderr: "TERMINAL_ERROR=missing_dependency\n", exitCode: 20 } },
      expected: "xray_missing_dependency",
      scriptsRun: 1,
    },
    {
      name: "service",
      fakeOptions: { applyResult: { stderr: "TERMINAL_ERROR=service_not_active\n", exitCode: 32 } },
      expected: "xray_service_failed",
      scriptsRun: 2,
    },
    {
      name: "bad config",
      fakeOptions: { applyResult: { stderr: "TERMINAL_ERROR=config_invalid\n", exitCode: 31 } },
      expected: "xray_config_invalid",
      scriptsRun: 2,
    },
  ];

  const { app, request, setupAndLogin, addServer, autoSetup } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();

  for (const scenario of scenarios) {
    const fake = createFakeXrayServer(scenario.fakeOptions);
    const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
    t.after(() => sim.close());
    const server = await addServer(cookie, simServerInput(sim, { name: "Fail " + scenario.name }));
    const { res, body } = await autoSetup(cookie, server.id, { port: 24443 });
    assert.equal(res.status, 200, scenario.name);
    assert.equal(body.ok, false, scenario.name);
    assert.equal(body.error.code, scenario.expected, scenario.name);
    assert.equal(body.status, "online", scenario.name);
    assert.equal(fake.state.scripts.length, scenario.scriptsRun, scenario.name);
    const row = app.db.prepare("SELECT status, last_error_code FROM servers WHERE id = ?").get(server.id);
    assert.equal(row.last_error_code, scenario.expected, scenario.name);
    assert.equal(row.status, "online", scenario.name);
    // No raw stderr or credentials in the response.
    assert.ok(!JSON.stringify(body).includes("TERMINAL_ERROR"));
    assert.ok(!JSON.stringify(body).includes("curl:"));
    assert.ok(!JSON.stringify(body).includes(SIM_PASSWORD));
  }
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 0);
  const auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  assert.ok(!auditText.includes("TERMINAL_ERROR"));
  assert.ok(!auditText.includes(SIM_PASSWORD));
  const failed = app.db.prepare("SELECT details_json FROM audit_logs WHERE action = 'xray.auto_setup_failed'").all();
  assert.equal(failed.length, scenarios.length);

  // After a failed apply, a retry on the same server is allowed and succeeds.
  const retryFake = createFakeXrayServer();
  const retrySim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: retryFake.exec });
  t.after(() => retrySim.close());
  const retryServer = await addServer(cookie, simServerInput(retrySim, { name: "Retry" }));
  retryFake.state.applyResult = { stderr: "TERMINAL_ERROR=service_not_active\n", exitCode: 32 };
  let result = await autoSetup(cookie, retryServer.id, { port: 24443 });
  assert.equal(result.body.ok, false);
  retryFake.state.applyResult = null;
  result = await autoSetup(cookie, retryServer.id, { port: 24443 });
  assert.equal(result.body.ok, true, JSON.stringify(result.body));
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds WHERE server_id = ?").get(retryServer.id).n, 1);
});

test("AUTO setup enforces the SSH policy and network errors", async (t) => {
  const fake = createFakeXrayServer();
  const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
  t.after(() => sim.close());

  // Without an allowlist, loopback is blocked before any connection.
  const blocked = await boot(t);
  let { cookie } = await blocked.setupAndLogin();
  let server = await blocked.addServer(cookie, simServerInput(sim, { name: "Blocked" }));
  let { res, body } = await blocked.autoSetup(cookie, server.id, {});
  assert.equal(res.status, 403);
  assert.equal(body.error, "ssh_host_blocked");
  assert.equal(sim.state.connections, 0);
  assert.equal(blocked.app.db.prepare("SELECT status FROM servers WHERE id = ?").get(server.id).status, "pending");

  // Wrong password and unreachable port are normal results with safe codes.
  const allowed = await boot(t, { overrides: { sshAllowedHosts: ["127.0.0.1"] } });
  ({ cookie } = await allowed.setupAndLogin());
  server = await allowed.addServer(cookie, simServerInput(sim, { name: "Wrong password", secret: "Wrong!pass-0000" }));
  ({ res, body } = await allowed.autoSetup(cookie, server.id, {}));
  assert.equal(res.status, 200);
  assert.equal(body.ok, false);
  assert.equal(body.error.code, "ssh_auth_failed");
  assert.equal(body.status, "auth_failed");
  assert.ok(!JSON.stringify(body).includes("Wrong!pass-0000"));

  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const closedPort = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  server = await allowed.addServer(cookie, simServerInput(sim, { name: "Closed port", sshPort: closedPort }));
  ({ res, body } = await allowed.autoSetup(cookie, server.id, {}));
  assert.equal(res.status, 200);
  assert.equal(body.ok, false);
  assert.equal(body.error.code, "ssh_connect_failed");
  assert.equal(body.status, "offline");
  assert.equal(allowed.app.db.prepare("SELECT status FROM servers WHERE id = ?").get(server.id).status, "offline");
  assert.equal(allowed.app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 0);
});

test("REALITY keys, link builder, config builder and command allowlist are sound", () => {
  const first = generateRealityKeys();
  const second = generateRealityKeys();
  for (const pair of [first, second]) {
    assert.match(pair.privateKey, /^[A-Za-z0-9_-]{43}$/);
    assert.match(pair.publicKey, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(derivePublicKey(pair.privateKey), pair.publicKey);
  }
  assert.notEqual(first.privateKey, second.privateKey);
  assert.throws(() => derivePublicKey("short"));

  const config = buildXrayConfig({
    port: 8443,
    uuid: "11111111-2222-4333-8444-555555555555",
    privateKey: first.privateKey,
    shortId: "0123456789abcdef",
  });
  const inbound = config.inbounds[0];
  assert.equal(inbound.port, 8443);
  assert.equal(inbound.settings.clients[0].id, "11111111-2222-4333-8444-555555555555");
  assert.equal(inbound.streamSettings.realitySettings.privateKey, first.privateKey);
  assert.equal(config.log.loglevel, "warning");

  // Script builders validate their inputs and pass bash syntax check.
  assert.equal(xrayAssetArch("x86_64"), "64");
  assert.equal(xrayAssetArch("aarch64"), "arm64-v8a");
  assert.equal(xrayAssetArch("armv7l"), "arm32-v7a");
  assert.equal(xrayAssetArch("riscv64"), null);
  assert.throws(() => installScript("v1.0.0; rm -rf /", "64"));
  assert.throws(() => installScript(XRAY_VERSION, "64; rm -rf /"));
  assert.throws(() => applyScript(0, config));
  for (const script of [installScript(XRAY_VERSION, "64"), applyScript(8443, config)]) {
    const check = spawnSync("bash", ["-n"], { input: script, encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr);
  }
  const apply = applyScript(8443, config);
  assert.ok(apply.includes(JSON.stringify(config)));
  assert.ok(apply.includes("ufw allow"));
  assert.ok(installScript(XRAY_VERSION, "64").includes("SHA2-256="));

  // The only commands the panel can run are fixed and safe.
  assert.deepEqual([...ALLOWED_COMMANDS], ["uname -s", "uname -m", "id -u", "bash -s"]);
});
