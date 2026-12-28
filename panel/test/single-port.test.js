import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import tls from "node:tls";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";
import { listRealityRoutes, loadSinglePortCredentials, startPanel } from "../lib/start.js";
import { createSinglePortFront, parseClientHelloSni } from "../lib/single-port.js";
import {
  ensureSelfSignedCertificate,
  generateSelfSignedCertificate,
} from "../lib/tls-cert.js";
import { XRAY_SNI } from "../lib/xray.js";

const require = createRequire(import.meta.url);
const rootEntry = require("../../index.js");
const TEST_KEY = Buffer.alloc(32, 53).toString("base64");
const OWNER = { username: "owner", password: "correct-horse-battery" };
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");

function tempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function listen(server, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, host, () => {
      server.removeListener("error", reject);
      resolve(server.address());
    });
  });
}

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server || !server.listening) return resolve();
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
    server.close(() => resolve());
  });
}

async function freePort() {
  const server = net.createServer();
  const addr = await listen(server);
  await closeServer(server);
  return addr.port;
}

async function freePortPair() {
  const first = net.createServer();
  const second = net.createServer();
  const [a, b] = await Promise.all([listen(first), listen(second)]);
  await Promise.all([closeServer(first), closeServer(second)]);
  return [a.port, b.port];
}

function captureClientHello(servername) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let client = null;
    let conn = null;
    let done = false;
    const timer = setTimeout(() => finish(new Error("Timed out capturing ClientHello")), 3000);
    const finish = (err, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        client?.destroy();
      } catch {
        /* ignore */
      }
      try {
        conn?.destroy();
      } catch {
        /* ignore */
      }
      server.close(() => (err ? reject(err) : resolve(value)));
    };
    const server = net.createServer((socket) => {
      conn = socket;
      socket.on("error", () => {});
      socket.on("data", (chunk) => {
        chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        const parsed = parseClientHelloSni(buffer);
        if (parsed.status === "done") finish(null, buffer);
        else if (parsed.status === "invalid") finish(new Error("Invalid ClientHello captured"));
      });
    });
    server.on("error", finish);
    server.listen(0, "127.0.0.1", () => {
      const options = {
        host: "127.0.0.1",
        port: server.address().port,
        rejectUnauthorized: false,
      };
      if (servername) options.servername = servername;
      client = tls.connect(options);
      client.on("error", () => {});
    });
  });
}

function httpsRequest(port, options = {}) {
  const {
    path: requestPath = "/",
    method = "GET",
    headers = {},
    body = null,
    localAddress,
    servername,
    rejectUnauthorized = false,
    timeout = 5000,
  } = options;
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: "127.0.0.1",
        port,
        path: requestPath,
        method,
        headers,
        localAddress,
        servername,
        rejectUnauthorized,
        agent: false,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            /* non-JSON response */
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    req.setTimeout(timeout, () => req.destroy(new Error("HTTPS request timed out")));
    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

function apiRequest(port, requestPath, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = null;
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  if (options.method && options.method !== "GET") headers["X-Requested-With"] = "terminal";
  if (options.cookie) headers.Cookie = options.cookie;
  return httpsRequest(port, {
    path: requestPath,
    method: options.method || "GET",
    headers,
    body,
    localAddress: options.localAddress,
  });
}

function cookieFrom(res) {
  return (res.headers["set-cookie"] || [""])[0].split(";")[0];
}

function writeFakeXrayBin(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    `#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const net = require("node:net");
const args = process.argv.slice(2);
if (args[0] === "version") {
  console.log("Xray 26.11.9 (Xray, Penetrates Everything.)");
  process.exit(0);
}
if (args[0] === "api") process.exit(0);
if (args[0] === "run" && args[1] === "-test") {
  const cfg = JSON.parse(fs.readFileSync(args[3], "utf8"));
  if (!Array.isArray(cfg.inbounds) || !cfg.inbounds.length) process.exit(1);
  process.exit(0);
}
if (args[0] === "run" && args[1] === "-config") {
  const cfg = JSON.parse(fs.readFileSync(args[2], "utf8"));
  console.log("fake xray started pid=" + process.pid + " config=" + args[2]);
  for (const inbound of cfg.inbounds) {
    const server = net.createServer((socket) => {
      socket.on("error", () => {});
      socket.on("data", () => {
        try {
          socket.write("FAKE_XRAY_" + inbound.port + "\\n");
        } catch {
          /* ignore */
        }
      });
    });
    server.on("error", (err) => {
      console.error("listen error", err.message);
      process.exit(1);
    });
    server.listen(inbound.port, inbound.listen || "0.0.0.0", () => {
      console.log("FAKE_XRAY_READY_" + inbound.port);
    });
  }
  process.on("SIGTERM", () => process.exit(0));
  setInterval(() => {}, 1000);
  return;
}
process.exit(2);
`,
    { mode: 0o755 }
  );
  fs.chmodSync(filePath, 0o755);
}

test("ClientHello SNI parser handles fragmentation, absence, invalid input and non-ASCII bytes", async () => {
  const hello = await captureClientHello("www.microsoft.com");
  const parsed = parseClientHelloSni(hello);
  assert.equal(parsed.status, "done");
  assert.equal(parsed.sni, "www.microsoft.com");

  assert.equal(parseClientHelloSni(hello.subarray(0, 4)).status, "need_more");
  let accumulated = Buffer.alloc(0);
  let last = null;
  for (let i = 0; i < hello.length; i += 3) {
    accumulated = Buffer.concat([accumulated, hello.subarray(i, i + 3)]);
    last = parseClientHelloSni(accumulated);
    if (i + 3 < hello.length) assert.equal(last.status, "need_more");
  }
  assert.equal(last.status, "done");
  assert.equal(last.sni, "www.microsoft.com");

  const noSni = await captureClientHello(null);
  assert.deepEqual(parseClientHelloSni(noSni), { status: "done", sni: null });
  assert.equal(parseClientHelloSni(Buffer.from("GET / HTTP/1.1\r\n\r\n")).status, "invalid");
  assert.equal(parseClientHelloSni(Buffer.from([0x16, 0x03, 0x01, 0x00, 0x00])).status, "invalid");

  const index = hello.indexOf(Buffer.from("www.microsoft.com"));
  assert.ok(index > 0);

  // Route matching is case-insensitive.
  const uppercased = Buffer.from(hello);
  uppercased.write("WWW.Microsoft.COM", index, "latin1");
  const upperParsed = parseClientHelloSni(uppercased);
  assert.equal(upperParsed.status, "done");
  assert.equal(upperParsed.sni, "www.microsoft.com");

  // A high-bit byte in the SNI must not collapse into the ASCII route name.
  const manipulated = Buffer.from(hello);
  manipulated[index] = 0xf7; // latin1 "÷"; Node ascii decoding would mask it to "w".
  const altered = parseClientHelloSni(manipulated);
  assert.equal(altered.status, "done");
  assert.notEqual(altered.sni, "www.microsoft.com");
  assert.ok(altered.sni.startsWith("\u00f7"));
});

test("self-signed certificate generation reuses files, enforces 0600 and rejects incomplete pairs", (t) => {
  const generated = generateSelfSignedCertificate({ commonName: "TERMINAL Test" });
  const x509 = new crypto.X509Certificate(generated.cert);
  assert.match(x509.subject, /CN=TERMINAL Test/);
  assert.ok(x509.checkHost("localhost"));
  assert.ok(x509.checkIP("127.0.0.1"));
  assert.ok(x509.verify(x509.publicKey));
  assert.doesNotThrow(() => tls.createSecureContext({ cert: generated.cert, key: generated.key }));

  const withHosts = generateSelfSignedCertificate({
    commonName: "TERMINAL Test",
    hosts: ["panel.example.test", "203.0.113.10", "2001:db8::1", "localhost"],
  });
  const hostX509 = new crypto.X509Certificate(withHosts.cert);
  assert.ok(hostX509.checkHost("panel.example.test"));
  assert.ok(hostX509.checkIP("203.0.113.10"));
  assert.ok(hostX509.checkIP("2001:db8::1"));
  assert.ok(hostX509.checkHost("localhost"));
  assert.ok(hostX509.checkIP("127.0.0.1"));

  const dir = path.join(tempDir(t, "terminal-tls-"), "tls");
  const first = ensureSelfSignedCertificate(dir);
  assert.equal(first.generated, true);
  assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
  assert.equal(fs.statSync(first.certPath).mode & 0o777, 0o600);
  assert.equal(fs.statSync(first.keyPath).mode & 0o777, 0o600);

  const second = ensureSelfSignedCertificate(dir);
  assert.equal(second.generated, false);
  assert.equal(second.cert, first.cert);
  assert.equal(second.key, first.key);

  // Reusing an existing pair tightens loose permissions back to 0600.
  fs.chmodSync(first.certPath, 0o644);
  fs.chmodSync(first.keyPath, 0o644);
  const reused = ensureSelfSignedCertificate(dir);
  assert.equal(reused.generated, false);
  assert.equal(fs.statSync(first.certPath).mode & 0o777, 0o600);
  assert.equal(fs.statSync(first.keyPath).mode & 0o777, 0o600);

  fs.unlinkSync(first.keyPath);
  assert.throws(() => ensureSelfSignedCertificate(dir), /incomplete/);
  assert.equal(fs.existsSync(first.certPath), true, "incomplete pair must not be overwritten");
  fs.unlinkSync(first.certPath);
  const third = ensureSelfSignedCertificate(dir);
  assert.equal(third.generated, true);
  assert.notEqual(third.cert, first.cert);

  const dataDir = tempDir(t, "terminal-tls-config-");
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    singlePort: true,
    tlsDir: dir,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test" },
  });
  const loaded = loadSinglePortCredentials(config);
  assert.equal(loaded.source, "self-signed");
  assert.equal(loaded.generated, false);

  const hostDir = path.join(tempDir(t, "terminal-tls-hosts-"), "tls");
  const hostLoaded = loadSinglePortCredentials({
    ...config,
    tlsDir: hostDir,
    localXrayPublicHost: "203.0.113.10",
    publicUrl: "https://panel.example.test",
  });
  const hostCert = new crypto.X509Certificate(hostLoaded.cert);
  assert.ok(hostCert.checkIP("203.0.113.10"));
  assert.ok(hostCert.checkHost("panel.example.test"));
  assert.throws(
    () => loadSinglePortCredentials({ ...config, tlsCertPath: third.certPath, tlsKeyPath: "" }),
    /must be set together/
  );
  assert.throws(
    () =>
      loadConfig({
        dataDir,
        dbPath: ":memory:",
        env: {
          TERMINAL_MASTER_KEY: TEST_KEY,
          TERMINAL_SINGLE_PORT: "1",
          TERMINAL_TLS_CERT: third.certPath,
          NODE_ENV: "test",
        },
      }),
    /must be set together/
  );
  assert.throws(
    () =>
      loadSinglePortCredentials({
        ...config,
        tlsCertPath: path.join(dataDir, "missing-cert.pem"),
        tlsKeyPath: path.join(dataDir, "missing-key.pem"),
      }),
    /Unable to read panel TLS certificate/
  );

  const customDir = tempDir(t, "terminal-tls-custom-");
  const customCert = path.join(customDir, "custom-cert.pem");
  const customKey = path.join(customDir, "custom-key.pem");
  fs.writeFileSync(customCert, third.cert);
  fs.writeFileSync(customKey, third.key);
  const fromFiles = loadSinglePortCredentials({
    ...config,
    tlsCertPath: customCert,
    tlsKeyPath: customKey,
  });
  assert.equal(fromFiles.source, "files");
  assert.equal(fromFiles.generated, false);
  assert.equal(fromFiles.cert, third.cert);
  const mismatchedKey = path.join(customDir, "other-key.pem");
  fs.writeFileSync(mismatchedKey, generateSelfSignedCertificate().key);
  assert.throws(
    () =>
      loadSinglePortCredentials({
        ...config,
        tlsCertPath: customCert,
        tlsKeyPath: mismatchedKey,
      }),
    /Invalid panel TLS certificate\/key/
  );
});

test("single-port config defaults preserve separate-port behavior and derive local link settings", (t) => {
  const dataDir = tempDir(t, "terminal-config-sp-");
  const baseEnv = { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test" };

  const separate = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 4100,
    host: "127.0.0.1",
    env: baseEnv,
  });
  assert.equal(separate.singlePort, false);
  assert.equal(separate.secureCookies, false);
  assert.equal(separate.localXrayPort, 443);
  assert.equal(separate.localXrayPublicHost, "");
  assert.equal(separate.localXrayPublicPort, null);
  assert.equal(separate.tlsDir, path.join(dataDir, "tls"));
  assert.equal(separate.backupDir, path.join(dataDir, "backups"));
  assert.equal(separate.localXrayDir, path.join(dataDir, "xray"));

  const single = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 20275,
    host: "0.0.0.0",
    env: {
      ...baseEnv,
      TERMINAL_SINGLE_PORT: "1",
      SERVER_IP: "203.0.113.10",
    },
  });
  assert.equal(single.singlePort, true);
  assert.equal(single.secureCookies, true);
  assert.equal(single.localXrayPort, 20276);
  assert.equal(single.localXrayPublicHost, "203.0.113.10");
  assert.equal(single.localXrayPublicPort, 20275);

  const railway = loadConfig({
    dataDir,
    dbPath: ":memory:",
    singlePort: true,
    port: 20275,
    env: {
      ...baseEnv,
      TERMINAL_SINGLE_PORT: "1",
      RAILWAY_PUBLIC_DOMAIN: "panel.example.test",
    },
  });
  assert.equal(railway.localXrayPublicHost, "panel.example.test");
  assert.equal(railway.localXrayPublicPort, 20275);

  assert.throws(
    () =>
      loadConfig({
        dataDir,
        dbPath: ":memory:",
        singlePort: true,
        port: 20275,
        localXrayEnabled: true,
        localXrayPort: 20275,
        env: { ...baseEnv, TERMINAL_SINGLE_PORT: "1" },
      }),
    /must be different from the public port/
  );
});

test("single-port local node defaults public host/port, stores loopback configs and routes SNI", (t) => {
  const dataDir = tempDir(t, "terminal-single-links-");
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    singlePort: true,
    setupMode: "open",
    port: 20275,
    host: "127.0.0.1",
    env: { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test", TERMINAL_SINGLE_PORT: "1" },
  });
  config.localXrayPublicHost = "203.0.113.20";
  config.localXrayPublicPort = 20275;
  const app = createApp(config);
  t.after(() => app.close());

  const server = app.services.servers.create({ name: "Local", transport: "local" }, null, "test");
  assert.equal(server.host, "203.0.113.20");
  assert.equal(server.publicPort, 20275);
  assert.equal(app.services.servers.get(server.id).publicPort, 20275);

  app.services.core.setMode("pro", null, "test");
  const inbound = app.services.core.createProInbound(
    { serverId: server.id, tag: "single-pro", port: 20276 },
    null,
    "test"
  );
  const decrypted = app.services.core.decryptInboundConfig(app.services.core.rawInboundRow(inbound.id));
  assert.equal(decrypted.inbounds[0].listen, "127.0.0.1");
  assert.equal(decrypted.inbounds[0].port, 20276);
  assert.deepEqual(listRealityRoutes(app), [{ sni: XRAY_SNI, port: 20276 }]);

  let link = new URL(inbound.link);
  assert.equal(link.hostname, "203.0.113.20");
  assert.equal(link.port, "20275");
  let userLink = new URL(app.services.users.list({}, "")[0].link);
  assert.equal(userLink.hostname, "203.0.113.20");
  assert.equal(userLink.port, "20275");

  // Stored separate-port values from an older local row must not override the
  // single shared public port in links or server output.
  app.db.prepare("UPDATE servers SET public_port = 32727 WHERE id = ?").run(server.id);
  assert.equal(app.services.servers.get(server.id).publicPort, 20275);
  assert.equal(
    app.services.servers.list().find((item) => item.id === server.id).publicPort,
    20275
  );
  link = new URL(app.services.core.getInbound(inbound.id).link);
  assert.equal(link.port, "20275");
  userLink = new URL(app.services.users.list({}, "")[0].link);
  assert.equal(userLink.port, "20275");

  app.services.core.updateProInbound(inbound.id, { sni: "cdn.example.test" }, null, "test");
  assert.deepEqual(listRealityRoutes(app), [{ sni: "cdn.example.test", port: 20276 }]);

  // The public panel port cannot also be used as a local Xray loopback port.
  assert.throws(
    () =>
      app.services.core.createProInbound(
        { serverId: server.id, tag: "single-reserved", port: 20275 },
        null,
        "test"
      ),
    (err) => err && err.code === "inbound_port_reserved" && err.status === 409
  );
  assert.throws(
    () => app.services.core.updateProInbound(inbound.id, { port: 20275 }, null, "test"),
    (err) => err && err.code === "inbound_port_reserved" && err.status === 409
  );

  // Duplicate REALITY SNIs cannot be routed through one public port.
  const secondInbound = app.services.core.createProInbound(
    { serverId: server.id, tag: "single-pro-2", port: 20277 },
    null,
    "test"
  );
  assert.deepEqual(listRealityRoutes(app), [
    { sni: "cdn.example.test", port: 20276 },
    { sni: XRAY_SNI, port: 20277 },
  ]);
  assert.throws(
    () =>
      app.services.core.createProInbound(
        { serverId: server.id, tag: "single-pro-3", port: 20278 },
        null,
        "test"
      ),
    (err) => err && err.code === "inbound_sni_in_use" && err.status === 409
  );
  assert.throws(
    () =>
      app.services.core.updateProInbound(
        secondInbound.id,
        { sni: "cdn.example.test" },
        null,
        "test"
      ),
    (err) => err && err.code === "inbound_sni_in_use" && err.status === 409
  );
});

test("single-port front terminates panel TLS on the client socket and routes REALITY SNI raw", async (t) => {
  const pair = generateSelfSignedCertificate();
  const hello = await captureClientHello("www.microsoft.com");

  let targetConnections = 0;
  let targetReceived = Buffer.alloc(0);
  const target = net.createServer((socket) => {
    targetConnections += 1;
    socket.on("error", () => {});
    socket.on("data", (chunk) => {
      targetReceived = Buffer.concat([targetReceived, chunk]);
      if (targetReceived.length >= hello.length) {
        try {
          socket.write("FAKE_XRAY_OK\n");
        } catch {
          /* ignore */
        }
      }
    });
  });
  const targetAddr = await listen(target);
  t.after(() => closeServer(target));

  const panelServer = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        remoteAddress: req.socket.remoteAddress,
        encrypted: req.socket.encrypted === true,
        path: req.url,
      })
    );
  });

  let routes = [{ sni: "www.microsoft.com", port: targetAddr.port }];
  const front = createSinglePortFront({
    panelServer,
    targetHost: "127.0.0.1",
    getRoutes: () => routes,
    cert: pair.cert,
    key: pair.key,
    handshakeTimeoutMs: 3000,
  });
  await front.listen(0, "127.0.0.1");
  const frontPort = front.address().port;
  t.after(async () => {
    await front.close();
    await closeServer(panelServer);
  });

  const fromClient = await httpsRequest(frontPort, {
    path: "/panel-check",
    localAddress: "127.0.0.2",
  });
  assert.equal(fromClient.status, 200);
  assert.equal(fromClient.json.remoteAddress, "127.0.0.2");
  assert.equal(fromClient.json.encrypted, true);
  assert.equal(fromClient.json.path, "/panel-check");

  // Self-signed certificate must not validate without explicitly allowing it.
  await assert.rejects(
    httpsRequest(frontPort, { path: "/", rejectUnauthorized: true }),
    (err) => Boolean(err && err.code)
  );

  async function sendHello(chunks, delayMs = 0) {
    return new Promise((resolve, reject) => {
      const socket = net.connect(
        { host: "127.0.0.1", port: frontPort, localAddress: "127.0.0.3" },
        () => {
          if (!delayMs) {
            socket.write(Buffer.concat(chunks));
            return;
          }
          let index = 0;
          const writeNext = () => {
            if (index >= chunks.length) return;
            socket.write(chunks[index]);
            index += 1;
            if (index < chunks.length) setTimeout(writeNext, delayMs);
          };
          writeNext();
        }
      );
      let received = "";
      let settled = false;
      const finish = (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        if (err) reject(err);
        else resolve(received);
      };
      const timer = setTimeout(() => finish(new Error("Timed out waiting for target response")), 3000);
      socket.on("data", (chunk) => {
        received += chunk.toString("utf8");
        if (received.includes("\n")) finish();
      });
      socket.on("end", () => finish());
      socket.on("error", (err) => finish(err));
    });
  }

  const fragmented = [
    hello.subarray(0, 7),
    hello.subarray(7, Math.floor(hello.length / 2)),
    hello.subarray(Math.floor(hello.length / 2)),
  ];
  targetReceived = Buffer.alloc(0);
  const targetReply = await sendHello(fragmented, 10);
  assert.equal(targetReply, "FAKE_XRAY_OK\n");
  assert.equal(targetConnections, 1);
  assert.ok(targetReceived.equals(hello));

  routes = [];
  const panelAfterRouteRemoval = await httpsRequest(frontPort, {
    path: "/no-route",
    servername: "www.microsoft.com",
    localAddress: "127.0.0.4",
  });
  assert.equal(panelAfterRouteRemoval.status, 200);
  assert.equal(panelAfterRouteRemoval.json.path, "/no-route");
  assert.equal(targetConnections, 1);

  // Duplicate SNI routes deterministically keep the first created entry.
  front.setRoutes([
    { sni: "dup.example.test", port: 1111 },
    { sni: "DUP.example.test", port: 2222 },
  ]);
  assert.equal(front.resolvePort("dup.example.test"), 1111);
  front.setRoutes([]);

  routes = [{ sni: "other.example.test", port: targetAddr.port }];
  const newHello = await captureClientHello("OTHER.example.test");
  targetReceived = Buffer.alloc(0);
  const newReply = await new Promise((resolve, reject) => {
    const socket = net.connect({ host: "127.0.0.1", port: frontPort }, () => socket.write(newHello));
    let text = "";
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("Timed out waiting for dynamic route"));
    }, 3000);
    socket.on("data", (chunk) => {
      text += chunk.toString("utf8");
      if (text.includes("\n")) {
        clearTimeout(timer);
        socket.destroy();
        resolve(text);
      }
    });
    socket.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  assert.equal(newReply, "FAKE_XRAY_OK\n");
  assert.equal(targetConnections, 2);
  assert.ok(targetReceived.equals(newHello));
});

test("startPanel serves panel HTTPS, keeps open setup closed and isolates login lockouts by client IP", async (t) => {
  const dataDir = tempDir(t, "terminal-start-sp-");
  const port = await freePort();
  const config = loadConfig({
    dataDir,
    dbPath: path.join(dataDir, "terminal.db"),
    port,
    host: "127.0.0.1",
    singlePort: true,
    setupMode: "open",
    localXrayEnabled: false,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test", TERMINAL_SINGLE_PORT: "1" },
  });
  const panel = await startPanel(config, { handleSignals: false });
  t.after(async () => {
    await panel.close();
  });

  assert.match(panel.loginUrl, new RegExp(`^https://127\\.0\\.0\\.1:${port}$`));
  assert.equal(panel.tls.generated, true);
  assert.equal(fs.statSync(panel.tls.certPath).mode & 0o777, 0o600);
  assert.equal(fs.statSync(panel.tls.keyPath).mode & 0o777, 0o600);

  let res = await apiRequest(port, "/api/setup/status", { localAddress: "127.0.0.1" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, {
    needsSetup: true,
    setupMode: "open",
    setupRequiresCode: false,
  });

  res = await apiRequest(port, "/api/auth/setup", {
    method: "POST",
    localAddress: "127.0.0.2",
    json: OWNER,
  });
  assert.equal(res.status, 201, res.text);
  assert.equal(res.json.authenticated, true);
  assert.equal(res.json.user.role, "owner");
  const setupCookie = res.headers["set-cookie"][0];
  assert.match(setupCookie, /HttpOnly/);
  assert.match(setupCookie, /Secure/);
  assert.match(setupCookie, /SameSite=Lax/);
  const auditSetup = panel.app.db
    .prepare("SELECT ip FROM audit_logs WHERE action = 'auth.setup'")
    .get();
  assert.equal(auditSetup.ip, "127.0.0.2");

  res = await apiRequest(port, "/api/auth/me", {
    localAddress: "127.0.0.1",
    cookie: cookieFrom(res),
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.username, OWNER.username);

  // Open setup closes permanently after the first owner exists.
  res = await apiRequest(port, "/api/auth/setup", {
    method: "POST",
    localAddress: "127.0.0.3",
    json: { username: "second", password: "correct-horse-battery" },
  });
  assert.equal(res.status, 409);
  res = await apiRequest(port, "/api/setup/status", { localAddress: "127.0.0.3" });
  assert.equal(res.json.needsSetup, false);

  // Failed logins from another IP lock only that IP+username bucket.
  for (let i = 0; i < 8; i += 1) {
    res = await apiRequest(port, "/api/auth/login", {
      method: "POST",
      localAddress: "127.0.0.2",
      json: { username: OWNER.username, password: `wrong-password-${i}` },
    });
    assert.equal(res.status, 401);
  }
  res = await apiRequest(port, "/api/auth/login", {
    method: "POST",
    localAddress: "127.0.0.2",
    json: OWNER,
  });
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers["retry-after"]) > 0);

  res = await apiRequest(port, "/api/auth/login", {
    method: "POST",
    localAddress: "127.0.0.1",
    json: OWNER,
  });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.user.username, OWNER.username);
  assert.match(res.headers["set-cookie"][0], /Secure/);
  const failedLog = panel.app.db
    .prepare("SELECT ip FROM audit_logs WHERE action = 'auth.login_failed' ORDER BY id DESC LIMIT 1")
    .get();
  assert.equal(failedLog.ip, "127.0.0.2");
});

test("startPanel keeps separate-port HTTP behavior when single-port mode is off", async (t) => {
  const dataDir = tempDir(t, "terminal-start-http-");
  const port = await freePort();
  const config = loadConfig({
    dataDir,
    dbPath: path.join(dataDir, "terminal.db"),
    port,
    host: "127.0.0.1",
    localXrayEnabled: false,
    env: {
      TERMINAL_MASTER_KEY: TEST_KEY,
      TERMINAL_SETUP_TOKEN: "separate-setup-code",
      NODE_ENV: "test",
    },
  });
  assert.equal(config.singlePort, false);
  const panel = await startPanel(config, { handleSignals: false });
  t.after(async () => {
    await panel.close();
  });
  assert.equal(panel.front, null);
  assert.equal(panel.tls, null);
  assert.equal(fs.existsSync(path.join(dataDir, "tls")), false);

  const res = await new Promise((resolve, reject) => {
    const req = http.get(
      { host: "127.0.0.1", port, path: "/api/setup/status", agent: false },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: response.statusCode, json: JSON.parse(text) });
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(4000, () => req.destroy(new Error("HTTP request timed out")));
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, {
    needsSetup: true,
    setupMode: "token",
    setupRequiresCode: true,
  });
});

test("startPanel removes signal listeners when closed programmatically", async (t) => {
  const dataDir = tempDir(t, "terminal-signal-sp-");
  const port = await freePort();
  const beforeInt = process.listenerCount("SIGINT");
  const beforeTerm = process.listenerCount("SIGTERM");
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port,
    host: "127.0.0.1",
    singlePort: true,
    localXrayEnabled: false,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, NODE_ENV: "test" },
  });
  const panel = await startPanel(config);
  assert.equal(process.listenerCount("SIGINT"), beforeInt + 1);
  assert.equal(process.listenerCount("SIGTERM"), beforeTerm + 1);
  await panel.close();
  assert.equal(process.listenerCount("SIGINT"), beforeInt);
  assert.equal(process.listenerCount("SIGTERM"), beforeTerm);
});

test("single-port startup auto-provisions loopback Xray and forwards REALITY traffic through the public port", async (t) => {
  const dataDir = tempDir(t, "terminal-e2e-sp-");
  const fakeBin = path.join(dataDir, "fake-bin", "xray");
  writeFakeXrayBin(fakeBin);
  const [publicPort, xrayPort] = await freePortPair();
  const hello = await captureClientHello("www.microsoft.com");
  const originalPath = process.env.PATH;
  process.env.PATH = `${dirnameOfNode()}${path.delimiter}${originalPath}`;
  let panel = null;

  t.after(async () => {
    process.env.PATH = originalPath;
    if (panel) {
      try {
        await panel.app.services.processManager.stopAll();
      } catch {
        /* best effort */
      }
      try {
        await panel.close();
      } catch {
        /* best effort */
      }
    }
  });

  const config = loadConfig({
    dataDir,
    dbPath: path.join(dataDir, "terminal.db"),
    port: publicPort,
    host: "127.0.0.1",
    singlePort: true,
    setupMode: "open",
    localXrayEnabled: true,
    localXrayAutoProvision: true,
    localXrayBin: fakeBin,
    localXrayPort: xrayPort,
    localXrayPublicHost: "203.0.113.30",
    localXrayPublicPort: publicPort,
    localXrayStartCheckMs: 50,
    env: {
      TERMINAL_MASTER_KEY: TEST_KEY,
      NODE_ENV: "test",
      TERMINAL_SINGLE_PORT: "1",
      TERMINAL_LOCAL_XRAY: "1",
      TERMINAL_LOCAL_XRAY_AUTO: "1",
    },
  });
  panel = await startPanel(config, { handleSignals: false });
  await panel.app.localXrayReady;

  const servers = panel.app.services.servers.list();
  assert.equal(servers.length, 1);
  assert.equal(servers[0].name, "Local Node");
  assert.equal(servers[0].host, "203.0.113.30");
  assert.equal(servers[0].publicPort, publicPort);

  const inboundRows = panel.app.services.core.inboundRows(servers[0].id);
  assert.equal(inboundRows.length, 1);
  const stored = panel.app.services.core.decryptInboundConfig(inboundRows[0]);
  assert.equal(stored.inbounds[0].listen, "127.0.0.1");
  assert.equal(stored.inbounds[0].port, xrayPort);
  assert.deepEqual(listRealityRoutes(panel.app), [{ sni: XRAY_SNI, port: xrayPort }]);

  const applied = JSON.parse(
    fs.readFileSync(panel.app.services.processManager.configPath(servers[0].id), "utf8")
  );
  assert.equal(applied.inbounds[0].listen, "127.0.0.1");
  assert.equal(applied.inbounds[0].port, xrayPort);
  assert.equal(panel.app.services.processManager.status(servers[0].id).running, true);

  // Wait until the fake Xray process is actually listening on its loopback port.
  const xrayLog = panel.app.services.processManager.logPath(servers[0].id);
  for (let i = 0; i < 200; i += 1) {
    const text = fs.existsSync(xrayLog) ? fs.readFileSync(xrayLog, "utf8") : "";
    if (text.includes(`FAKE_XRAY_READY_${xrayPort}`)) break;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.match(fs.readFileSync(xrayLog, "utf8"), new RegExp(`FAKE_XRAY_READY_${xrayPort}`));

  const users = panel.app.services.users.list({}, "");
  assert.equal(users.length, 1);
  const link = new URL(users[0].link);
  assert.equal(link.hostname, "203.0.113.30");
  assert.equal(link.port, String(publicPort));

  const status = await apiRequest(publicPort, "/api/setup/status", { localAddress: "127.0.0.5" });
  assert.equal(status.status, 200);
  assert.equal(status.json.setupRequiresCode, false);

  const setup = await apiRequest(publicPort, "/api/auth/setup", {
    method: "POST",
    localAddress: "127.0.0.5",
    json: OWNER,
  });
  assert.equal(setup.status, 201, setup.text);
  const meta = await apiRequest(publicPort, "/api/meta", {
    localAddress: "127.0.0.5",
    cookie: cookieFrom(setup),
  });
  assert.equal(meta.status, 200, meta.text);
  assert.equal(meta.json.singlePort, true);
  assert.equal(Number.isInteger(meta.json.suggestedInboundPort), true);
  assert.notEqual(meta.json.suggestedInboundPort, publicPort);
  assert.notEqual(meta.json.suggestedInboundPort, xrayPort);
  assert.ok(meta.json.suggestedInboundPort >= 1024);

  const reply = await new Promise((resolve, reject) => {
    const socket = net.connect(
      { host: "127.0.0.1", port: publicPort, localAddress: "127.0.0.6" },
      () => socket.write(hello)
    );
    let text = "";
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("Timed out waiting for fake Xray reply"));
    }, 4000);
    socket.on("data", (chunk) => {
      text += chunk.toString("utf8");
      if (text.includes("\n")) {
        clearTimeout(timer);
        socket.destroy();
        resolve(text.trim());
      }
    });
    socket.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  assert.equal(reply, `FAKE_XRAY_${xrayPort}`);
});

test("root Pterodactyl entrypoint validates Node version, sets defaults and writes local data", async (t) => {
  assert.equal(typeof rootEntry.assertNodeVersion, "function");
  assert.throws(() => rootEntry.assertNodeVersion("22.12.9"), /22\.13\.0 or newer/);
  assert.throws(() => rootEntry.assertNodeVersion("20.19.0"), /22\.13\.0 or newer/);
  assert.doesNotThrow(() => rootEntry.assertNodeVersion("22.13.0"));
  assert.doesNotThrow(() => rootEntry.assertNodeVersion("23.0.0"));
  assert.equal(rootEntry.isNodeVersionSupported("22.13.0"), true);
  assert.equal(rootEntry.isNodeVersionSupported("22.12.9"), false);
  assert.equal(rootEntry.isNodeVersionSupported("26.0.0"), true);
  assert.doesNotThrow(() => rootEntry.assertNodeVersion("26.0.0"));

  const defaults = rootEntry.prepareEnvironment({});
  assert.equal(defaults.TERMINAL_SINGLE_PORT, "1");
  assert.equal(defaults.TERMINAL_HOST, "0.0.0.0");
  assert.equal(defaults.TERMINAL_SETUP_MODE, "open");
  assert.equal(defaults.TERMINAL_LOCAL_XRAY, "1");
  assert.equal(defaults.TERMINAL_LOCAL_XRAY_AUTO, "1");
  assert.equal(defaults.TERMINAL_PORT, "20275");
  assert.equal(defaults.TERMINAL_DATA_DIR, path.join(ROOT, "data"));

  const custom = rootEntry.prepareEnvironment({
    SERVER_PORT: "20300",
    TERMINAL_LOCAL_XRAY: "0",
    TERMINAL_DATA_DIR: "custom-data",
    PORT: "8080",
  });
  assert.equal(custom.PORT, "8080");
  assert.equal(custom.TERMINAL_PORT, undefined);
  assert.equal(custom.TERMINAL_LOCAL_XRAY, "0");
  assert.equal(custom.TERMINAL_DATA_DIR, path.resolve(ROOT, "custom-data"));

  const unset = rootEntry.prepareEnvironment({ SERVER_PORT: "20300" });
  assert.equal(unset.TERMINAL_PORT, "20300");

  const checkDir = path.join(tempDir(t, "terminal-root-dir-"), "nested");
  rootEntry.ensureWritableDataDir(checkDir);
  assert.equal(fs.statSync(checkDir).isDirectory(), true);
  const fileInstead = path.join(tempDir(t, "terminal-root-file-"), "not-a-dir");
  fs.writeFileSync(fileInstead, "x");
  assert.throws(() => rootEntry.ensureWritableDataDir(fileInstead), /not writable/);

  const dataDir = tempDir(t, "terminal-root-spawn-");
  const port = await freePort();
  const env = { ...process.env };
  for (const key of [
    "TERMINAL_MASTER_KEY",
    "TERMINAL_SETUP_TOKEN",
    "TERMINAL_SINGLE_PORT",
    "TERMINAL_HOST",
    "TERMINAL_SETUP_MODE",
    "TERMINAL_LOCAL_XRAY_PORT",
    "TERMINAL_LOCAL_PUBLIC_HOST",
    "TERMINAL_LOCAL_PUBLIC_PORT",
    "TERMINAL_PORT",
    "TERMINAL_LOCAL_XRAY_AUTO",
    "SERVER_PORT",
    "SERVER_IP",
    "RAILWAY_PUBLIC_DOMAIN",
    "RAILWAY_TCP_PROXY_DOMAIN",
    "RAILWAY_TCP_PROXY_PORT",
    "TERMINAL_PUBLIC_URL",
  ]) {
    delete env[key];
  }
  Object.assign(env, {
    PORT: String(port),
    TERMINAL_DATA_DIR: dataDir,
    TERMINAL_LOCAL_XRAY: "0",
    TERMINAL_LOCAL_PUBLIC_HOST: "127.0.0.1",
    NODE_ENV: "test",
  });

  const child = spawn(process.execPath, ["index.js"], { cwd: ROOT, env });
  let output = "";
  t.after(() => {
    if (!child.killed) {
      try {
        child.kill("SIGKILL");
      } catch {
        /* already exited */
      }
    }
  });
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Root entrypoint did not start:\n${output}`)),
      12000
    );
    const check = () => {
      if (output.includes(`TERMINAL panel is running at https://127.0.0.1:${port}`)) {
        clearTimeout(timer);
        resolve();
      }
    };
    child.stdout.on("data", (chunk) => {
      output += chunk.toString("utf8");
      check();
    });
    child.stderr.on("data", (chunk) => {
      output += chunk.toString("utf8");
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Root entrypoint exited early (${code}):\n${output}`));
    });
  });
  await ready;

  let res = await apiRequest(port, "/api/setup/status", { localAddress: "127.0.0.1" });
  assert.equal(res.status, 200);
  assert.equal(res.json.setupMode, "open");
  assert.equal(res.json.setupRequiresCode, false);

  res = await apiRequest(port, "/api/auth/setup", {
    method: "POST",
    localAddress: "127.0.0.1",
    json: OWNER,
  });
  assert.equal(res.status, 201, res.text);
  assert.equal(res.json.authenticated, true);

  assert.ok(fs.existsSync(path.join(dataDir, "terminal.db")));
  assert.equal(fs.statSync(path.join(dataDir, "master.key")).mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.join(dataDir, "tls", "cert.pem")).mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.join(dataDir, "tls", "key.pem")).mode & 0o777, 0o600);
  assert.match(output, new RegExp(`Data directory: ${dataDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.doesNotMatch(output, /Installing panel runtime dependencies/);

  const exitPromise = new Promise((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
  child.kill("SIGTERM");
  const exit = await Promise.race([
    exitPromise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("SIGTERM timeout")), 8000)),
  ]);
  assert.equal(exit.code, 0);
});

test("root Pterodactyl entrypoint installs missing panel dependencies on first start", (t) => {
  const fakeRoot = tempDir(t, "terminal-root-deps-");
  const panelDir = path.join(fakeRoot, "panel");
  fs.mkdirSync(panelDir, { recursive: true });
  fs.writeFileSync(path.join(panelDir, "package-lock.json"), "{}\n");
  assert.equal(rootEntry.panelDependenciesReady(fakeRoot), false);

  let call = null;
  const result = rootEntry.ensurePanelDependencies(fakeRoot, {
    npmCommand: "npm",
    spawnSyncImpl(command, args, options) {
      call = { command, args, options };
      const target = path.join(options.cwd, "node_modules", "ssh2", "package.json");
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, "{}\n");
      return { status: 0 };
    },
  });
  assert.equal(result, "installed");
  assert.equal(call.command, "npm");
  assert.deepEqual(call.args, ["ci", "--omit=dev", "--ignore-scripts"]);
  assert.equal(call.options.cwd, panelDir);
  assert.equal(rootEntry.panelDependenciesReady(fakeRoot), true);

  let spawned = 0;
  assert.equal(
    rootEntry.ensurePanelDependencies(fakeRoot, {
      spawnSyncImpl() {
        spawned += 1;
        return { status: 0 };
      },
    }),
    "present"
  );
  assert.equal(spawned, 0);

  const emptyRoot = tempDir(t, "terminal-root-no-lock-");
  assert.throws(
    () => rootEntry.ensurePanelDependencies(emptyRoot, { spawnSyncImpl: () => ({ status: 0 }) }),
    /package-lock\.json/
  );

  const failingRoot = tempDir(t, "terminal-root-npm-fail-");
  fs.mkdirSync(path.join(failingRoot, "panel"), { recursive: true });
  fs.writeFileSync(path.join(failingRoot, "panel", "package-lock.json"), "{}\n");
  assert.throws(
    () => rootEntry.ensurePanelDependencies(failingRoot, { spawnSyncImpl: () => ({ status: 1 }) }),
    /exit code 1/
  );
  const missingNpm = Object.assign(new Error("spawn npm ENOENT"), { code: "ENOENT" });
  assert.throws(
    () =>
      rootEntry.ensurePanelDependencies(failingRoot, {
        spawnSyncImpl: () => ({ error: missingNpm }),
      }),
    /npm was not found/
  );
});

function dirnameOfNode() {
  return path.dirname(process.execPath);
}
