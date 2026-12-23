import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import {
  XRAY_SNI,
  AUTO_INBOUND_TAG,
  MAX_INBOUNDS_PER_SERVER,
  XrayError,
  applyScript,
  buildMergedXrayConfig,
  buildVlessRealityInbound,
  buildXrayConfig,
} from "../lib/xray.js";
import { derivePublicKey, generateRealityKeys } from "../lib/keys.js";
import { startSshSim } from "./helpers/ssh-sim.js";
import { createFakeXrayServer } from "./helpers/xray-fake.js";

const TEST_KEY = Buffer.alloc(32, 13).toString("base64");
const SETUP_CODE = "setup-code-for-pro-tests";
const SIM_PASSWORD = "Sim!pro-pass-7781";

async function boot(t, { overrides = {} } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-pro-test-"));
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

  return { app, request, setupAndLogin, addServer };
}

async function startFakeSim(t, fakeOptions = {}) {
  const fake = createFakeXrayServer(fakeOptions);
  const sim = await startSshSim({
    users: { root: { password: SIM_PASSWORD } },
    exec: fake.exec,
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

async function switchMode(request, cookie, mode) {
  const res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode } });
  assert.equal(res.status, 200, await res.clone().text());
}

test("PRO mode manages manual inbounds on the shared core and database", async (t) => {
  const { fake, sim } = await startFakeSim(t);
  const { app, request, setupAndLogin, addServer } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, simServerInput(sim));

  // Auth, CSRF and mode gates come before any database change or SSH connection.
  let res = await request("/api/inbounds", {
    method: "POST",
    json: { serverId: server.id, tag: "pro-1", port: 24443 },
  });
  assert.equal(res.status, 401);
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    csrf: false,
    json: { serverId: server.id, tag: "pro-1", port: 24443 },
  });
  assert.equal(res.status, 403);
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-1", port: 24443 },
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "pro_mode_required");
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "pro_mode_required");
  assert.equal(sim.state.connections, 0);

  await switchMode(request, cookie, "pro");

  // Validation errors never open an SSH connection.
  const invalidCases = [
    [{ serverId: server.id, tag: "", port: 24443 }, 400, "inbound_invalid_tag"],
    [{ serverId: server.id, tag: "bad tag!", port: 24443 }, 400, "inbound_invalid_tag"],
    [{ serverId: server.id, tag: AUTO_INBOUND_TAG, port: 24443 }, 400, "inbound_tag_reserved"],
    [{ serverId: server.id, tag: "pro-x", port: 0 }, 400, "xray_invalid_port"],
    [{ serverId: server.id, tag: "pro-x", port: 70000 }, 400, "xray_invalid_port"],
    [{ serverId: server.id, tag: "pro-x", port: 24443, sni: "https://example.com" }, 400, "inbound_invalid_sni"],
    [{ serverId: server.id, tag: "pro-x", port: 24443, sni: "bad sni" }, 400, "inbound_invalid_sni"],
    [{ serverId: "00000000-0000-4000-8000-000000000000", tag: "pro-x", port: 24443 }, 404, "not_found"],
  ];
  for (const [payload, status, code] of invalidCases) {
    res = await request("/api/inbounds", { method: "POST", cookie, json: payload });
    assert.equal(res.status, status, JSON.stringify(payload));
    assert.equal((await res.json()).error, code, JSON.stringify(payload));
  }
  assert.equal(sim.state.connections, 0);

  // Create two manual inbounds.
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-de-1", port: 24443, sni: "www.example.com" },
  });
  assert.equal(res.status, 201, await res.clone().text());
  let text = await res.text();
  assert.ok(!text.includes("privateKey"));
  assert.ok(!text.includes("config_json"));
  const first = JSON.parse(text).inbound;
  assert.equal(first.serverId, server.id);
  assert.equal(first.modeOrigin, "pro");
  assert.equal(first.protocol, "vless");
  assert.equal(first.tag, "pro-de-1");
  assert.equal(first.listenPort, 24443);
  assert.equal(first.enabled, true);
  const firstLink = new URL(first.link);
  assert.equal(firstLink.protocol, "vless:");
  assert.equal(firstLink.hostname, "127.0.0.1");
  assert.equal(firstLink.port, "24443");
  assert.equal(firstLink.searchParams.get("security"), "reality");
  assert.equal(firstLink.searchParams.get("sni"), "www.example.com");
  assert.equal(firstLink.searchParams.get("pbk").length, 43);
  assert.match(firstLink.searchParams.get("sid"), /^[0-9a-f]{16}$/);
  assert.match(firstLink.username, /^[0-9a-f-]{36}$/);

  // Duplicate tag and port are rejected.
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-de-1", port: 24450 },
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_tag_in_use");
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-other", port: 24443 },
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_port_in_use");

  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-de-2", port: 24444 },
  });
  assert.equal(res.status, 201, await res.clone().text());
  const second = (await res.json()).inbound;
  const secondLink = new URL(second.link);
  assert.equal(secondLink.port, "24444");
  assert.equal(secondLink.searchParams.get("sni"), XRAY_SNI);
  assert.equal(sim.state.connections, 0, "inbound CRUD must not contact the server");

  // At rest: encrypted config only. Collect every REALITY private key and client id.
  const rows = app.db.prepare("SELECT * FROM inbounds WHERE server_id = ?").all(server.id);
  assert.equal(rows.length, 2);
  const secrets = [];
  const keyById = new Map();
  const rawText = JSON.stringify(rows);
  for (const row of rows) {
    assert.match(row.config_json, /^v1:/);
    const config = app.services.core.decryptInboundConfig(row);
    const inb = config.inbounds[0];
    const key = inb.streamSettings.realitySettings.privateKey;
    const clientId = inb.settings.clients[0].id;
    keyById.set(row.id, key);
    secrets.push(key, clientId);
    assert.ok(!row.config_json.includes(key));
    assert.ok(!rawText.includes(key));
    assert.ok(!rawText.includes(clientId));
    assert.equal(derivePublicKey(key).length, 43);
  }
  let auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  for (const secret of secrets) assert.ok(!auditText.includes(secret));

  // Apply: one merged config with both inbounds, two ports opened for ufw, one script.
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  text = await res.text();
  let body = JSON.parse(text);
  assert.equal(body.ok, true, text);
  assert.equal(body.inboundCount, 2);
  assert.deepEqual(body.ports, [24443, 24444]);
  for (const secret of secrets) assert.ok(!text.includes(secret));
  assert.deepEqual(fake.state.calls, ["id -u", "bash -s"]);
  assert.deepEqual(fake.state.ports, [24443, 24444]);
  assert.equal(fake.state.active, true);
  assert.equal(fake.state.scripts.length, 1);
  assert.ok(fake.state.scripts[0].includes("PORTS='24443 24444'"));
  assert.ok(fake.state.scripts[0].includes('ufw allow "${inbound_port}/tcp"'));
  const bashCheck = spawnSync("bash", ["-n"], { input: fake.state.scripts[0], encoding: "utf8" });
  assert.equal(bashCheck.status, 0, bashCheck.stderr);
  let config = fake.state.config;
  assert.equal(config.inbounds.length, 2);
  assert.deepEqual(
    config.inbounds.map((i) => i.tag).sort(),
    ["pro-de-1", "pro-de-2"]
  );
  assert.equal(config.inbounds.find((i) => i.tag === "pro-de-1").port, 24443);
  assert.equal(config.inbounds.find((i) => i.tag === "pro-de-2").port, 24444);
  assert.equal(config.inbounds.find((i) => i.tag === "pro-de-1").streamSettings.realitySettings.serverNames[0], "www.example.com");
  assert.ok(config.outbounds.some((o) => o.protocol === "freedom"));
  assert.ok(config.outbounds.some((o) => o.protocol === "blackhole"));
  const actions = app.db.prepare("SELECT action, details_json FROM audit_logs").all().map((r) => r.action);
  assert.equal(actions.filter((a) => a === "inbound.create").length, 2);
  assert.ok(actions.includes("xray.config_apply"));
  auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  for (const secret of secrets) assert.ok(!auditText.includes(secret));
  assert.ok(!auditText.includes(first.link));
  assert.ok(!auditText.includes(second.link));

  // Edit the first inbound: tag, port and SNI change; UUID and REALITY key stay.
  res = await request(`/api/inbounds/${first.id}`, {
    method: "PUT",
    cookie,
    json: { tag: "pro-de-renamed", port: 24445, sni: XRAY_SNI, enabled: true },
  });
  assert.equal(res.status, 200, await res.clone().text());
  const edited = (await res.json()).inbound;
  assert.equal(edited.tag, "pro-de-renamed");
  assert.equal(edited.listenPort, 24445);
  const editedLink = new URL(edited.link);
  assert.equal(editedLink.username, firstLink.username);
  assert.equal(editedLink.searchParams.get("pbk"), firstLink.searchParams.get("pbk"));
  assert.equal(editedLink.port, "24445");
  assert.equal(editedLink.searchParams.get("sni"), XRAY_SNI);
  const editedRow = app.db.prepare("SELECT * FROM inbounds WHERE id = ?").get(first.id);
  assert.match(editedRow.config_json, /^v1:/);
  const editedConfig = app.services.core.decryptInboundConfig(editedRow);
  assert.equal(editedConfig.inbounds[0].tag, "pro-de-renamed");
  assert.equal(editedConfig.inbounds[0].port, 24445);
  assert.equal(editedConfig.inbounds[0].streamSettings.realitySettings.privateKey, keyById.get(first.id));
  assert.deepEqual(editedConfig.inbounds[0].streamSettings.realitySettings.serverNames, [XRAY_SNI]);
  assert.ok(!editedRow.config_json.includes(keyById.get(first.id)));

  // Edit conflicts and bad input.
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: { port: 24445 } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_port_in_use");
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: { tag: "pro-de-renamed" } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_tag_in_use");
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: { enabled: "maybe" } });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "inbound_invalid");
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: {} });
  assert.equal(res.status, 400);
  res = await request("/api/inbounds/00000000-0000-4000-8000-000000000000", { method: "PUT", cookie, json: { enabled: false } });
  assert.equal(res.status, 404);
  res = await request("/api/inbounds/00000000-0000-4000-8000-000000000000", { method: "DELETE", cookie });
  assert.equal(res.status, 404);

  // Apply after edit.
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.inboundCount, 2);
  assert.deepEqual(fake.state.ports, [24444, 24445]);
  config = fake.state.config;
  assert.equal(config.inbounds.find((i) => i.tag === "pro-de-renamed").port, 24445);
  assert.equal(config.inbounds.find((i) => i.tag === "pro-de-renamed").streamSettings.realitySettings.serverNames[0], XRAY_SNI);
  assert.ok(!config.inbounds.some((i) => i.tag === "pro-de-1"));

  // Disable the second inbound: apply leaves it out, then enable it back.
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: { enabled: false } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).inbound.enabled, false);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  body = await res.json();
  assert.equal(body.inboundCount, 1);
  assert.deepEqual(body.ports, [24445]);
  assert.deepEqual(fake.state.config.inbounds.map((i) => i.tag), ["pro-de-renamed"]);
  res = await request(`/api/inbounds/${second.id}`, { method: "PUT", cookie, json: { enabled: true } });
  assert.equal(res.status, 200);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  body = await res.json();
  assert.equal(body.inboundCount, 2);
  assert.deepEqual(body.ports, [24444, 24445]);

  // AUTO setup on the same server keeps the enabled PRO inbounds in the applied config.
  res = await request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, json: { port: 24450 } });
  assert.equal(res.status, 200, await res.clone().text());
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  const autoInbound = body.inbound;
  assert.equal(autoInbound.modeOrigin, "auto");
  assert.equal(autoInbound.tag, AUTO_INBOUND_TAG);
  assert.equal(fake.state.config.inbounds.length, 3);
  assert.deepEqual(fake.state.ports, [24444, 24445, 24450]);
  assert.ok(fake.state.config.inbounds.some((i) => i.tag === AUTO_INBOUND_TAG));
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 3);
  const autoSecrets = [];
  for (const row of app.db.prepare("SELECT * FROM inbounds WHERE server_id = ?").all(server.id)) {
    const cfg = app.services.core.decryptInboundConfig(row);
    autoSecrets.push(cfg.inbounds[0].streamSettings.realitySettings.privateKey, cfg.inbounds[0].settings.clients[0].id);
  }

  // AUTO inbound is locked in PRO mode.
  res = await request(`/api/inbounds/${autoInbound.id}`, { method: "PUT", cookie, json: { tag: "hijack" } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_auto_locked");
  res = await request(`/api/inbounds/${autoInbound.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_auto_locked");

  // Switching mode keeps all rows; PRO actions are blocked in AUTO mode.
  await switchMode(request, cookie, "auto");
  const commandsBefore = fake.state.calls.length;
  res = await request("/api/inbounds", { cookie });
  assert.equal((await res.json()).inbounds.length, 3);
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 3);
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-blocked", port: 24460 },
  });
  assert.equal(res.status, 409);
  res = await request(`/api/inbounds/${first.id}`, { method: "PUT", cookie, json: { tag: "blocked" } });
  assert.equal(res.status, 409);
  res = await request(`/api/inbounds/${first.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 409);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 409);
  assert.equal(fake.state.calls.length, commandsBefore);
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 3);

  await switchMode(request, cookie, "pro");
  res = await request("/api/inbounds", { cookie });
  assert.equal((await res.json()).inbounds.length, 3);

  // Delete a PRO inbound (CSRF enforced), apply and confirm it is gone from the config.
  res = await request(`/api/inbounds/${second.id}`, { method: "DELETE", cookie, csrf: false });
  assert.equal(res.status, 403);
  res = await request(`/api/inbounds/${second.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds").get().n, 2);
  res = await request(`/api/inbounds/${second.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 404);
  res = await request("/api/inbounds", { cookie });
  assert.equal((await res.json()).inbounds.length, 2);
  res = await request(`/api/inbounds?serverId=${server.id}`, { cookie });
  assert.equal((await res.json()).inbounds.length, 2);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.inboundCount, 2);
  assert.deepEqual(body.ports, [24445, 24450]);
  assert.deepEqual(
    fake.state.config.inbounds.map((i) => i.tag).sort(),
    [AUTO_INBOUND_TAG, "pro-de-renamed"].sort()
  );
  assert.ok(!fake.state.config.inbounds.some((i) => i.tag === "pro-de-2"));

  // Audit logs never hold private keys, client IDs or share links.
  auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  for (const secret of [...secrets, ...autoSecrets, first.link, edited.link, autoInbound.link]) {
    assert.ok(!auditText.includes(secret));
  }
  const deleteAudit = app.db.prepare("SELECT details_json FROM audit_logs WHERE action = 'inbound.delete'").get();
  assert.ok(deleteAudit && JSON.parse(deleteAudit.details_json).tag === "pro-de-2");
});

test("PRO apply validates before SSH and reports safe failures", async (t) => {
  const { fake, sim } = await startFakeSim(t);
  const { app, request, setupAndLogin, addServer } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, simServerInput(sim));
  await switchMode(request, cookie, "pro");

  // No enabled inbounds and unknown servers are rejected before any connection.
  let res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "xray_no_inbounds");
  res = await request("/api/servers/00000000-0000-4000-8000-000000000000/apply", { method: "POST", cookie, json: {} });
  assert.equal(res.status, 404);
  assert.equal(sim.state.connections, 0);

  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: server.id, tag: "pro-fail", port: 24443 },
  });
  assert.equal(res.status, 201, await res.clone().text());

  // Remote failure codes are mapped and never leak raw stderr or credentials.
  const scenarios = [
    {
      applyResult: { stderr: "TERMINAL_ERROR=xray_not_installed\n", exitCode: 30 },
      code: "xray_not_installed",
    },
    {
      applyResult: { stderr: "TERMINAL_ERROR=service_not_active\n", exitCode: 32 },
      code: "xray_service_failed",
    },
    {
      applyResult: { stderr: "TERMINAL_ERROR=config_invalid\n", exitCode: 31 },
      code: "xray_config_invalid",
    },
  ];
  for (const scenario of scenarios) {
    fake.state.applyResult = scenario.applyResult;
    res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
    assert.equal(res.status, 200, scenario.code);
    const text = await res.text();
    const body = JSON.parse(text);
    assert.equal(body.ok, false, scenario.code);
    assert.equal(body.error.code, scenario.code);
    assert.equal(body.status, "online");
    assert.ok(!text.includes("TERMINAL_ERROR"));
    assert.ok(!text.includes(SIM_PASSWORD));
    const row = app.db.prepare("SELECT status, last_error_code FROM servers WHERE id = ?").get(server.id);
    assert.equal(row.status, "online");
    assert.equal(row.last_error_code, scenario.code);
  }
  const failedAudit = app.db.prepare("SELECT details_json FROM audit_logs WHERE action = 'xray.config_apply_failed'").all();
  assert.equal(failedAudit.length, scenarios.length);
  const failedText = JSON.stringify(failedAudit);
  assert.ok(!failedText.includes("TERMINAL_ERROR"));
  assert.ok(!failedText.includes(SIM_PASSWORD));
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds WHERE server_id = ?").get(server.id).n, 1);

  // Reset the fake failure and apply successfully.
  fake.state.applyResult = null;
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal((await res.json()).ok, true);
  assert.equal(fake.state.active, true);

  // Non-root server stops after the fixed preflight command.
  const rootFake = createFakeXrayServer({ root: false });
  const rootSim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: rootFake.exec });
  t.after(() => rootSim.close());
  const rootServer = await addServer(cookie, simServerInput(rootSim, { name: "Non root" }));
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: rootServer.id, tag: "pro-root", port: 24443 },
  });
  assert.equal(res.status, 201);
  res = await request(`/api/servers/${rootServer.id}/apply`, { method: "POST", cookie, json: {} });
  const rootBody = await res.json();
  assert.equal(res.status, 200);
  assert.equal(rootBody.ok, false);
  assert.equal(rootBody.error.code, "xray_root_required");
  assert.deepEqual(rootFake.state.calls, ["id -u"]);
  assert.equal(rootFake.state.scripts.length, 0);
  assert.equal(rootFake.state.active, false);
  assert.equal(app.db.prepare("SELECT last_error_code FROM servers WHERE id = ?").get(rootServer.id).last_error_code, "xray_root_required");

  // The per-server inbound limit is enforced in the shared core.
  const limitServer = await addServer(cookie, simServerInput(sim, { name: "Limit" }));
  for (let i = 0; i < MAX_INBOUNDS_PER_SERVER; i += 1) {
    res = await request("/api/inbounds", {
      method: "POST",
      cookie,
      json: { serverId: limitServer.id, tag: "limit-" + i, port: 25000 + i },
    });
    assert.equal(res.status, 201, "limit create " + i);
  }
  res = await request("/api/inbounds", {
    method: "POST",
    cookie,
    json: { serverId: limitServer.id, tag: "limit-over", port: 25100 },
  });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "inbound_limit");
  assert.equal(app.db.prepare("SELECT COUNT(*) AS n FROM inbounds WHERE server_id = ?").get(limitServer.id).n, MAX_INBOUNDS_PER_SERVER);

  // SSH policy blocks loopback before a connection when no allowlist is set.
  const blockedFake = createFakeXrayServer();
  const blockedSim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: blockedFake.exec });
  t.after(() => blockedSim.close());
  const blocked = await boot(t);
  const blockedLogin = await blocked.setupAndLogin();
  const blockedServer = await blocked.addServer(blockedLogin.cookie, simServerInput(blockedSim, { name: "Blocked" }));
  await switchMode(blocked.request, blockedLogin.cookie, "pro");
  res = await blocked.request("/api/inbounds", {
    method: "POST",
    cookie: blockedLogin.cookie,
    json: { serverId: blockedServer.id, tag: "pro-blocked", port: 24443 },
  });
  assert.equal(res.status, 201);
  res = await blocked.request(`/api/servers/${blockedServer.id}/apply`, {
    method: "POST",
    cookie: blockedLogin.cookie,
    json: {},
  });
  assert.equal(res.status, 403);
  assert.equal((await res.json()).error, "ssh_host_blocked");
  assert.equal(blockedSim.state.connections, 0);
  assert.equal(
    blocked.app.db.prepare("SELECT last_error_code FROM servers WHERE id = ?").get(blockedServer.id).last_error_code,
    null
  );
});

test("shared config builder, inbound builder and apply script are safe", () => {
  const firstKeys = generateRealityKeys();
  const secondKeys = generateRealityKeys();
  const first = buildXrayConfig({
    tag: "pro-a",
    port: 8443,
    uuid: "11111111-2222-4333-8444-555555555555",
    privateKey: firstKeys.privateKey,
    shortId: "0123456789abcdef",
    sni: "www.example.com",
  });
  const second = buildXrayConfig({
    tag: "pro-b",
    port: 9443,
    uuid: "22222222-3333-4444-8555-666666666666",
    privateKey: secondKeys.privateKey,
    shortId: "fedcba9876543210",
  });
  assert.equal(first.inbounds[0].streamSettings.realitySettings.dest, "www.example.com:443");
  assert.equal(second.inbounds[0].streamSettings.realitySettings.dest, `${XRAY_SNI}:443`);

  const merged = buildMergedXrayConfig([first.inbounds[0], second.inbounds[0]]);
  assert.equal(merged.config.inbounds.length, 2);
  assert.deepEqual(merged.config.inbounds.map((i) => i.tag), ["pro-a", "pro-b"]);
  assert.deepEqual(merged.ports, [8443, 9443]);
  assert.deepEqual(merged.config.outbounds.map((o) => o.protocol), ["freedom", "blackhole"]);
  assert.equal(merged.config.log.loglevel, "warning");
  assert.deepEqual(merged.config.inbounds.map((i) => i.settings.clients[0].id), [
    "11111111-2222-4333-8444-555555555555",
    "22222222-3333-4444-8555-666666666666",
  ]);

  const expectCode = (fn, code, status) => {
    assert.throws(fn, (err) => err instanceof XrayError && err.code === code && err.status === status);
  };
  expectCode(() => buildMergedXrayConfig([]), "xray_no_inbounds", 409);
  expectCode(() => buildMergedXrayConfig("nope"), "xray_no_inbounds", 409);
  expectCode(() => buildMergedXrayConfig([null]), "inbound_config_invalid", 409);
  expectCode(() => buildMergedXrayConfig([{ ...second.inbounds[0], tag: "bad tag" }]), "inbound_config_invalid", 409);
  expectCode(() => buildMergedXrayConfig([{ ...second.inbounds[0], port: 0 }]), "inbound_config_invalid", 409);
  expectCode(
    () => buildMergedXrayConfig([first.inbounds[0], { ...second.inbounds[0], tag: "pro-a" }]),
    "inbound_tag_in_use",
    409
  );
  expectCode(
    () => buildMergedXrayConfig([first.inbounds[0], { ...second.inbounds[0], port: 8443 }]),
    "inbound_port_in_use",
    409
  );

  // The inbound builder validates tag, port and SNI.
  const base = {
    tag: "pro-c",
    port: 10443,
    uuid: "33333333-4444-4555-8666-777777777777",
    privateKey: firstKeys.privateKey,
    shortId: "0011223344556677",
  };
  assert.equal(buildVlessRealityInbound(base).tag, "pro-c");
  expectCode(() => buildVlessRealityInbound({ ...base, tag: "bad tag" }), "inbound_invalid_tag", 400);
  expectCode(() => buildVlessRealityInbound({ ...base, port: 70000 }), "xray_invalid_port", 400);
  expectCode(() => buildVlessRealityInbound({ ...base, sni: "https://example.com" }), "inbound_invalid_sni", 400);
  expectCode(() => buildVlessRealityInbound({ ...base, sni: "localhost:443" }), "inbound_invalid_sni", 400);

  // Apply script handles one or more ports, dedupes them and passes bash syntax check.
  const single = applyScript(8443, first);
  assert.ok(single.includes("PORTS='8443'"));
  assert.ok(single.includes('ufw allow "${inbound_port}/tcp"'));
  const multi = applyScript([443, 8443, 443], first);
  assert.ok(multi.includes("PORTS='443 8443'"));
  assert.ok(multi.includes(JSON.stringify(first)));
  for (const script of [single, multi]) {
    const check = spawnSync("bash", ["-n"], { input: script, encoding: "utf8" });
    assert.equal(check.status, 0, check.stderr);
  }
  assert.throws(() => applyScript([], first));
  assert.throws(() => applyScript([0], first));
  assert.throws(() => applyScript([80.5], first));
  assert.throws(() => applyScript(Array.from({ length: 101 }, (_, i) => 1000 + i), first));
});
