import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { XRAY_API_PORT, parseStatsOutput, statsScript, buildMergedXrayConfig } from "../lib/xray.js";
import { startSshSim } from "./helpers/ssh-sim.js";
import { createFakeXrayServer } from "./helpers/xray-fake.js";

const TEST_KEY = Buffer.alloc(32, 17).toString("base64");
const SETUP_CODE = "setup-code-for-user-tests";
const SIM_PASSWORD = "Sim!users-pass-5541";
const GB = 1024 ** 3;

async function boot(t, { overrides = {} } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-users-test-"));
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

  async function addServer(cookie, sim) {
    const res = await request("/api/servers", {
      method: "POST",
      cookie,
      json: {
        name: "Simulator",
        host: "127.0.0.1",
        sshPort: sim.port,
        sshUser: "root",
        authType: "password",
        secret: SIM_PASSWORD,
      },
    });
    assert.equal(res.status, 201, await res.clone().text());
    return (await res.json()).server;
  }

  return { app, base, request, setupAndLogin, addServer };
}

async function startFakeSim(t, fakeOptions = {}) {
  const fake = createFakeXrayServer(fakeOptions);
  const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
  t.after(() => sim.close());
  return { fake, sim };
}

function vlessInbounds(config) {
  return (config.inbounds || []).filter((i) => i.protocol === "vless");
}

test("AUTO inbound gets a default user, a real subscription and QR-friendly link", async (t) => {
  const { fake, sim } = await startFakeSim(t);
  const { app, base, request, setupAndLogin, addServer } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, sim);
  let res = await request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, json: { port: 24450 } });
  let body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  const inbound = body.inbound;

  // Auth and CSRF gates.
  res = await request("/api/users");
  assert.equal(res.status, 401);
  res = await request("/api/users", { method: "POST", cookie, csrf: false, json: {} });
  assert.equal(res.status, 403);

  res = await request("/api/users", { cookie });
  assert.equal(res.status, 200);
  body = await res.json();
  assert.equal(body.users.length, 1);
  const user = body.users[0];
  assert.equal(user.inboundId, inbound.id);
  assert.equal(user.email.length > 3, true);
  assert.equal(user.enabled, true);
  assert.equal(user.active, true);
  assert.equal(user.quotaBytes, null);
  assert.equal(user.expiresAt, null);
  assert.equal(new URL(user.link).username, new URL(inbound.link).username);
  assert.equal(new URL(user.link).searchParams.get("pbk"), new URL(inbound.link).searchParams.get("pbk"));
  assert.equal(new URL(user.link).port, new URL(inbound.link).port);
  assert.equal(user.subscriptionUrl, `${base}/sub/${user.subscriptionUrl.split("/sub/")[1]}`);

  // Subscription endpoint needs no login and returns the base64 link.
  const token = user.subscriptionUrl.split("/sub/")[1];
  res = await request(`/sub/${token}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") || "", /text\/plain/);
  assert.match(res.headers.get("subscription-userinfo") || "", /total=0; expire=0/);
  const decoded = Buffer.from(await res.text(), "base64").toString("utf8").trim();
  assert.equal(new URL(decoded).username, new URL(inbound.link).username);
  res = await request(`/sub/${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`);
  assert.equal(res.status, 404);
  res = await request("/sub/short");
  assert.equal(res.status, 404);

  // Auto setup without quotas keeps the old config shape (no stats API).
  assert.equal(fake.state.config.inbounds.length, 1);

  // Backfill restores a missing default user from the encrypted inbound config.
  app.db.prepare("DELETE FROM vpn_users WHERE inbound_id = ?").run(inbound.id);
  app.db.prepare("DELETE FROM settings WHERE key = 'vpn_users_backfill_v1'").run();
  app.services.users.backfill();
  res = await request("/api/users", { cookie });
  body = await res.json();
  assert.equal(body.users.length, 1);
  assert.equal(new URL(body.users[0].link).username, new URL(inbound.link).username);
  assert.equal(new URL(body.users[0].link).searchParams.get("pbk"), new URL(inbound.link).searchParams.get("pbk"));

  // No secret material in user API or audit logs.
  const listText = await (await request("/api/users", { cookie })).text();
  const auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  for (const secret of [app.db.prepare("SELECT sub_token FROM vpn_users").get().sub_token, inbound.link, token]) {
    assert.ok(!auditText.includes(secret));
  }
  assert.ok(!listText.includes("config_json"));
  assert.ok(!listText.includes("privateKey"));
  assert.ok(!listText.includes("sub_token"));
});

test("several users per inbound with volume, expiry, toggle, reset and search are enforced on the core", async (t) => {
  const fake = createFakeXrayServer();
  const sim = await startSshSim({ users: { root: { password: SIM_PASSWORD } }, exec: fake.exec });
  t.after(() => sim.close());
  const { app, request, setupAndLogin, addServer } = await boot(t, {
    overrides: { sshAllowedHosts: ["127.0.0.1"] },
  });
  const { cookie } = await setupAndLogin();
  const server = await addServer(cookie, sim);

  let res = await request(`/api/servers/${server.id}/auto-setup`, { method: "POST", cookie, json: { port: 24450 } });
  let body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  const inbound = body.inbound;

  res = await request("/api/settings/mode", { method: "POST", cookie, json: { mode: "pro" } });
  assert.equal(res.status, 200);
  res = await request("/api/inbounds", { method: "POST", cookie, json: { serverId: server.id, tag: "pro-1", port: 24451 } });
  assert.equal(res.status, 201, await res.clone().text());
  const proInbound = (await res.json()).inbound;

  // Create two users on the PRO inbound with a 1 GB quota and future expiry.
  const future = new Date(Date.now() + 10 * 86400000).toISOString();
  res = await request("/api/users", {
    method: "POST",
    cookie,
    json: { inboundId: proInbound.id, name: "amir_vip", quotaBytes: GB, expiresAt: future },
  });
  assert.equal(res.status, 201, await res.clone().text());
  const amir = (await res.json()).user;
  assert.equal(amir.quotaBytes, GB);
  assert.equal(amir.active, true);
  assert.ok(amir.link.startsWith("vless://"));
  assert.match(amir.subscriptionUrl, /\/sub\/[A-Za-z0-9_-]{16,}$/);

  res = await request("/api/users", {
    method: "POST",
    cookie,
    json: { inboundId: proInbound.id, name: "sara", quotaBytes: 2 * GB },
  });
  assert.equal(res.status, 201);
  const sara = (await res.json()).user;

  // Create on the AUTO inbound too: several users on one inbound, including the default.
  res = await request("/api/users", {
    method: "POST",
    cookie,
    json: { inboundId: inbound.id, name: "nima" },
  });
  assert.equal(res.status, 201);
  const nima = (await res.json()).user;

  // Validation errors.
  for (const [payload, status] of [
    [{ inboundId: "00000000-0000-4000-8000-000000000000", name: "x" }, 404],
    [{ inboundId: proInbound.id, name: "" }, 400],
    [{ inboundId: proInbound.id, name: "x", quotaBytes: -5 }, 400],
    [{ inboundId: proInbound.id, name: "x", quotaBytes: "abc" }, 400],
    [{ inboundId: proInbound.id, name: "x", expiresAt: "not-a-date" }, 400],
  ]) {
    res = await request("/api/users", { method: "POST", cookie, json: payload });
    assert.equal(res.status, status, JSON.stringify(payload));
  }

  // Search filters real rows.
  res = await request("/api/users?search=sara", { cookie });
  body = await res.json();
  assert.equal(body.users.length, 1);
  assert.equal(body.users[0].name, "sara");
  res = await request("/api/users?search=pro-1", { cookie });
  body = await res.json();
  assert.deepEqual(body.users.map((u) => u.name).sort(), ["amir_vip", "pro-1", "sara"]);
  res = await request("/api/users?search=Simulator", { cookie });
  assert.equal((await res.json()).users.length, 5);

  // Apply: stats API is added because quota users exist, ports stay the inbound ports only.
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  body = await res.json();
  assert.equal(body.ok, true, JSON.stringify(body));
  assert.equal(body.stats, true);
  assert.deepEqual(body.ports, [24450, 24451]);
  assert.equal(body.inboundCount, 2);
  const config = fake.state.config;
  assert.ok(config.stats);
  assert.equal(config.api.tag, "api");
  assert.ok(config.inbounds.some((i) => i.tag === "api-in" && i.port === XRAY_API_PORT && i.listen === "127.0.0.1"));
  assert.ok(config.routing.rules.some((r) => r.outboundTag === "api"));
  const proConfig = vlessInbounds(config).find((i) => i.tag === "pro-1");
  const proClients = proConfig.settings.clients;
  assert.equal(proClients.length, 3, "default + amir + sara on the same inbound");
  const proEmails = proClients.map((c) => c.email).sort();
  assert.equal(new Set(proEmails).size, 3);
  assert.ok(proEmails.includes(amir.email));
  assert.ok(proEmails.includes(sara.email));
  for (const client of proClients) {
    assert.equal(client.flow, "xtls-rprx-vision");
    assert.equal(client.level, 0);
    assert.match(client.email, /^u_[0-9a-f]{16}$/);
    assert.match(client.id, /^[0-9a-f-]{36}$/);
  }
  const autoConfig = vlessInbounds(config).find((i) => i.tag === "auto-vless-reality");
  assert.equal(autoConfig.settings.clients.length, 2, "default + nima on the AUTO inbound");

  // Toggle a user off: apply removes only that client.
  res = await request(`/api/users/${sara.id}`, { method: "PUT", cookie, json: { enabled: false } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).user.enabled, false);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal((await res.json()).ok, true);
  const afterOff = vlessInbounds(fake.state.config).find((i) => i.tag === "pro-1");
  assert.equal(afterOff.settings.clients.length, 2);
  assert.ok(!afterOff.settings.clients.some((c) => c.email === sara.email));
  res = await request(`/api/users/${sara.id}`, { method: "PUT", cookie, json: { enabled: true } });
  assert.equal(res.status, 200);

  // Edit user name, quota and expiry; UUID and link stay the same.
  const newExpiry = new Date(Date.now() + 30 * 86400000).toISOString();
  res = await request(`/api/users/${amir.id}`, {
    method: "PUT",
    cookie,
    json: { name: "amir", quotaBytes: GB, expiresAt: newExpiry },
  });
  assert.equal(res.status, 200);
  const edited = (await res.json()).user;
  assert.equal(edited.name, "amir");
  assert.equal(new URL(edited.link).username, new URL(amir.link).username);
  assert.equal(edited.expiresAt, newExpiry);

  // Quota enforcement: Xray reports 1.2 GB for amir, the enforcer disables and applies.
  fake.state.userUsage[amir.email] = { uplink: 700 * 1024 * 1024, downlink: 600 * 1024 * 1024 };
  const result = await app.services.enforcer.runOnce();
  assert.equal(result.quotaDisabled, 1, JSON.stringify(result));
  assert.deepEqual(result.applied, [server.id]);
  res = await request(`/api/users/${amir.id}`, { cookie });
  body = (await res.json()).user;
  assert.equal(body.enabled, false);
  assert.equal(body.disabledReason, "quota");
  assert.equal(body.overQuota, true);
  assert.ok(body.usedBytes >= GB, "usage from the core is stored");
  assert.ok(!vlessInbounds(fake.state.config).find((i) => i.tag === "pro-1").settings.clients.some((c) => c.email === amir.email));

  // Subscription and enabling are blocked while over quota.
  const token = amir.subscriptionUrl.split("/sub/")[1];
  res = await request(`/sub/${token}`);
  assert.equal(res.status, 404);
  res = await request(`/api/users/${amir.id}`, { method: "PUT", cookie, json: { enabled: true } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "user_quota_exhausted");

  // Reset traffic clears usage, re-enables the user and resets the core counter.
  res = await request(`/api/users/${amir.id}/reset-traffic`, { method: "POST", cookie, json: {} });
  assert.equal(res.status, 200, await res.clone().text());
  body = await res.json();
  assert.equal(body.statsReset, true);
  assert.equal(body.user.usedBytes, 0);
  assert.equal(body.user.enabled, true);
  assert.equal(body.user.disabledReason, null);
  assert.deepEqual(fake.state.userUsage[amir.email], { uplink: 0, downlink: 0 });
  res = await request(`/sub/${token}`);
  assert.equal(res.status, 200);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal((await res.json()).ok, true);
  assert.ok(vlessInbounds(fake.state.config).find((i) => i.tag === "pro-1").settings.clients.some((c) => c.email === amir.email));

  // Expiry enforcement: a user whose time has passed is disabled and removed from the core.
  app.db.prepare("UPDATE vpn_users SET expires_at = ? WHERE id = ?").run(new Date(Date.now() - 1000).toISOString(), amir.id);
  const expiredResult = await app.services.enforcer.runOnce();
  assert.equal(expiredResult.expired, 1, JSON.stringify(expiredResult));
  res = await request(`/api/users/${amir.id}`, { cookie });
  body = (await res.json()).user;
  assert.equal(body.enabled, false);
  assert.equal(body.disabledReason, "expired");
  assert.equal(body.expired, true);
  assert.ok(!vlessInbounds(fake.state.config).find((i) => i.tag === "pro-1").settings.clients.some((c) => c.email === amir.email));
  res = await request(`/api/users/${amir.id}`, { method: "PUT", cookie, json: { enabled: true } });
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error, "user_expired");

  // Delete removes the user and its client on the next apply.
  res = await request(`/api/users/${sara.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 200);
  res = await request(`/api/users/${sara.id}`, { method: "DELETE", cookie });
  assert.equal(res.status, 404);
  res = await request(`/api/servers/${server.id}/apply`, { method: "POST", cookie, json: {} });
  assert.equal((await res.json()).ok, true);
  assert.ok(!vlessInbounds(fake.state.config).find((i) => i.tag === "pro-1").settings.clients.some((c) => c.email === sara.email));

  // Every audit row stays free of links, tokens and UUIDs.
  const secrets = [amir.link, sara.link, nima.link, amir.email, sara.email, token];
  const auditText = JSON.stringify(app.db.prepare("SELECT * FROM audit_logs").all());
  for (const secret of secrets) assert.ok(!auditText.includes(secret), "audit leaked " + secret);
  const actions = app.db.prepare("SELECT DISTINCT action FROM audit_logs").all().map((r) => r.action);
  for (const action of ["user.create", "user.update", "user.reset_traffic", "user.auto_disable", "user.delete"]) {
    assert.ok(actions.includes(action), action);
  }
});

test("stats script, parser and merged config stay strict", () => {
  const script = statsScript("user>>>");
  assert.ok(script.includes("terminal-action: query-xray-stats"));
  assert.ok(script.includes(`--server="127.0.0.1:${XRAY_API_PORT}"`));
  assert.ok(script.includes("-reset"));
  assert.throws(() => statsScript("user>>>bad'pattern"));
  const emailScript = statsScript("user>>>u_abc>>>traffic>>>");
  assert.ok(emailScript.includes("PATTERN='user>>>u_abc>>>traffic>>>'"));

  const json = parseStatsOutput('noise\nTERMINAL_STATS_BEGIN\n{"stat":[{"name":"user>>>a@b>>>traffic>>>uplink","value":"10"},{"name":"user>>>a@b>>>traffic>>>downlink","value":"5"}]}\nTERMINAL_STATS_END\n');
  assert.deepEqual(json.get("a@b"), { up: 10, down: 5 });
  const proto = parseStatsOutput('TERMINAL_STATS_BEGIN\nstat: <\n  name: "user>>>x>>>traffic>>>uplink"\n  value: 7\n>\nstat: <\n  name: "user>>>x>>>traffic>>>downlink"\n  value: 3\n>\nTERMINAL_STATS_END\n');
  assert.deepEqual(proto.get("x"), { up: 7, down: 3 });

  const base = {
    tag: "pro-a",
    port: 8443,
    protocol: "vless",
    settings: { clients: [{ id: "u", flow: "xtls-rprx-vision", email: "e", level: 0 }], decryption: "none" },
    streamSettings: { network: "tcp", security: "none" },
  };
  const plain = buildMergedXrayConfig([base]);
  assert.equal(plain.config.inbounds.length, 1);
  assert.equal(plain.config.stats, undefined);
  assert.equal(plain.config.api, undefined);
  const withStats = buildMergedXrayConfig([base], { stats: true });
  assert.equal(withStats.config.inbounds.length, 2);
  assert.equal(withStats.config.inbounds[1].tag, "api-in");
  assert.equal(withStats.config.inbounds[1].port, XRAY_API_PORT);
  assert.deepEqual(withStats.ports, [8443]);
  assert.deepEqual(withStats.config.policy.levels["0"], { statsUserUplink: true, statsUserDownlink: true });
});
