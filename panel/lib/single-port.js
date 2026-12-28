import net from "node:net";
import tls from "node:tls";

const MAX_CLIENT_HELLO_BYTES = 64 * 1024;

function normalizeSni(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
}

/**
 * Parse the TLS ClientHello from one or more buffered chunks.
 *
 * Returns:
 *   { status: "need_more" }             more TCP bytes are needed
 *   { status: "invalid" }               not a TLS ClientHello / malformed
 *   { status: "done", sni: string|null } parsed, SNI may be absent
 */
export function parseClientHelloSni(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  let offset = 0;
  let handshake = Buffer.alloc(0);
  let messageLength = null;

  while (true) {
    if (messageLength !== null && handshake.length >= 4 + messageLength) break;
    if (offset + 5 > buffer.length) return { status: "need_more" };
    const contentType = buffer[offset];
    const majorVersion = buffer[offset + 1];
    const recordLength = buffer.readUInt16BE(offset + 3);
    if (contentType !== 0x16 || majorVersion !== 0x03) return { status: "invalid" };
    if (recordLength < 1 || recordLength > 18432) return { status: "invalid" };
    if (offset + 5 + recordLength > buffer.length) return { status: "need_more" };
    const recordPayload = buffer.subarray(offset + 5, offset + 5 + recordLength);
    handshake = handshake.length
      ? Buffer.concat([handshake, recordPayload])
      : Buffer.from(recordPayload);
    offset += 5 + recordLength;

    if (handshake.length >= 4) {
      if (handshake[0] !== 0x01) return { status: "invalid" }; // ClientHello
      messageLength = (handshake[1] << 16) | (handshake[2] << 8) | handshake[3];
      if (messageLength < 34 || messageLength > MAX_CLIENT_HELLO_BYTES) {
        return { status: "invalid" };
      }
    }
  }

  const hello = handshake.subarray(4, 4 + messageLength);
  let pos = 2 + 32; // legacy_version + random
  if (pos + 1 > hello.length) return { status: "invalid" };
  const sessionLength = hello[pos];
  pos += 1 + sessionLength;
  if (pos + 2 > hello.length) return { status: "invalid" };
  const cipherLength = hello.readUInt16BE(pos);
  pos += 2 + cipherLength;
  if (pos + 1 > hello.length) return { status: "invalid" };
  const compressionLength = hello[pos];
  pos += 1 + compressionLength;
  if (pos > hello.length) return { status: "invalid" };
  if (pos === hello.length) return { status: "done", sni: null };
  if (pos + 2 > hello.length) return { status: "invalid" };
  const extensionsLength = hello.readUInt16BE(pos);
  pos += 2;
  const extensionsEnd = pos + extensionsLength;
  if (extensionsEnd > hello.length) return { status: "invalid" };

  let sni = null;
  while (pos + 4 <= extensionsEnd) {
    const type = hello.readUInt16BE(pos);
    const length = hello.readUInt16BE(pos + 2);
    pos += 4;
    if (pos + length > extensionsEnd) return { status: "invalid" };
    if (type === 0 && sni === null) {
      let cursor = pos;
      const end = pos + length;
      if (cursor + 2 > end) return { status: "invalid" };
      const listLength = hello.readUInt16BE(cursor);
      cursor += 2;
      if (cursor + listLength !== end) return { status: "invalid" };
      while (cursor + 3 <= end) {
        const nameType = hello[cursor];
        const nameLength = hello.readUInt16BE(cursor + 1);
        cursor += 3;
        if (cursor + nameLength > end) return { status: "invalid" };
        if (nameType === 0 && sni === null && nameLength > 0) {
          // latin1 preserves every input byte so non-ASCII SNI values can never
          // collapse into an ASCII route name.
          const name = normalizeSni(hello.subarray(cursor, cursor + nameLength).toString("latin1"));
          if (name) sni = name;
        }
        cursor += nameLength;
      }
      if (cursor !== end) return { status: "invalid" };
    }
    pos += length;
  }
  if (pos !== extensionsEnd) return { status: "invalid" };
  return { status: "done", sni: sni || null };
}

function normalizeRoutes(input) {
  const map = new Map();
  let list = [];
  if (Array.isArray(input)) {
    list = input;
  } else if (input && typeof input === "object") {
    list = Object.entries(input).map(([sni, port]) => ({ sni, port }));
  }
  for (const entry of list) {
    if (!entry) continue;
    const sni = normalizeSni(entry.sni);
    const port = Number(entry.port);
    if (!sni || !Number.isInteger(port) || port < 1 || port > 65535) continue;
    // First inbound for an SNI wins; the panel uses deterministic creation order.
    if (!map.has(sni)) map.set(sni, port);
  }
  return map;
}

/**
 * Single public TCP port front:
 *   - REALITY SNI TLS connections are forwarded raw to the matching loopback
 *     Xray inbound port; Xray terminates REALITY itself.
 *   - every other connection (including no SNI and plain HTTP) is handled by
 *     the panel's HTTPS server using the local certificate.
 *
 * Terminating panel TLS on the original client socket preserves the real
 * remote address for login rate limiting and keeps the loopback Xray bind
 * unreachable from the public interface.
 */
export function createSinglePortFront({
  panelServer,
  targetHost = "127.0.0.1",
  targetPort = null,
  routes = [],
  realitySnis = [],
  getRoutes = null,
  cert,
  key,
  handshakeTimeoutMs = 10000,
}) {
  if (!panelServer) throw new Error("panelServer is required.");
  if (!cert || !key) throw new Error("TLS certificate and key are required.");
  if (targetPort !== null) {
    const port = Number(targetPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("A valid loopback Xray target port is required.");
    }
  }
  const target = { host: String(targetHost || "127.0.0.1") };
  const secureContext = tls.createSecureContext({ key, cert });
  let routeMap = normalizeRoutes(routes);
  if (targetPort !== null) {
    const port = Number(targetPort);
    for (const entry of Array.isArray(realitySnis) ? realitySnis : [realitySnis]) {
      const sni = normalizeSni(entry);
      if (sni && !routeMap.has(sni)) routeMap.set(sni, port);
    }
  }
  const active = new Set();

  function track(socket) {
    active.add(socket);
    socket.once("close", () => active.delete(socket));
  }

  function refreshRoutes() {
    if (typeof getRoutes !== "function") return;
    try {
      routeMap = normalizeRoutes(getRoutes());
    } catch {
      routeMap = new Map();
    }
  }

  function routeToPanel(client, initialBuffer) {
    if (client.destroyed) return;
    client.setTimeout(0);
    client.pause();
    try {
      if (initialBuffer.length) client.unshift(initialBuffer);
    } catch {
      client.destroy();
      return;
    }
    let tlsSocket;
    try {
      tlsSocket = new tls.TLSSocket(client, {
        isServer: true,
        secureContext,
      });
    } catch {
      client.destroy();
      return;
    }
    tlsSocket.setTimeout(handshakeTimeoutMs, () => tlsSocket.destroy());
    tlsSocket.once("secure", () => tlsSocket.setTimeout(0));
    tlsSocket.on("error", () => {
      try {
        tlsSocket.destroy();
      } catch {
        /* ignore */
      }
    });
    track(tlsSocket);
    try {
      panelServer.emit("connection", tlsSocket);
    } catch {
      tlsSocket.destroy();
    }
  }

  function routeToXray(client, initialBuffer, port) {
    client.setTimeout(0);
    client.pause();
    const upstream = net.connect({ host: target.host, port });
    track(upstream);
    upstream.once("error", () => {
      upstream.destroy();
      client.destroy();
    });
    upstream.once("connect", () => {
      if (initialBuffer.length) upstream.write(initialBuffer);
      if (client.destroyed) {
        upstream.destroy();
        return;
      }
      if (client.readableEnded) upstream.end();
      else client.pipe(upstream);
      upstream.pipe(client);
    });
    upstream.once("close", () => {
      if (!client.destroyed) client.destroy();
    });
    client.once("close", () => {
      if (!upstream.destroyed) upstream.destroy();
    });
  }

  const server = net.createServer((client) => {
    track(client);
    client.on("error", () => {
      /* connection resets and port scans are normal on a public port */
    });
    refreshRoutes();
    let buffered = Buffer.alloc(0);
    let decided = false;
    client.setTimeout(handshakeTimeoutMs, () => {
      if (!decided) client.destroy();
    });

    function decide(route, routePort) {
      if (decided) return;
      decided = true;
      client.removeListener("data", onData);
      client.removeListener("end", onEnd);
      if (route === "xray" && routePort) routeToXray(client, buffered, routePort);
      else routeToPanel(client, buffered);
    }

    function onData(chunk) {
      if (decided) return;
      buffered = buffered.length ? Buffer.concat([buffered, chunk]) : Buffer.from(chunk);
      if (buffered.length > MAX_CLIENT_HELLO_BYTES) {
        decided = true;
        client.destroy();
        return;
      }
      const parsed = parseClientHelloSni(buffered);
      if (parsed.status === "need_more") return;
      if (parsed.status === "done" && parsed.sni) {
        const port = routeMap.get(normalizeSni(parsed.sni));
        if (port) {
          decide("xray", port);
          return;
        }
      }
      decide("panel");
    }

    function onEnd() {
      if (!decided) decide("panel");
    }

    client.on("data", onData);
    client.on("end", onEnd);
  });

  return {
    server,
    target,
    resolvePort(sni) {
      return routeMap.get(normalizeSni(sni)) || null;
    },
    setRoutes(nextRoutes) {
      routeMap = normalizeRoutes(nextRoutes);
    },
    listen(port, host) {
      return new Promise((resolve, reject) => {
        const onError = (err) => {
          server.removeListener("listening", onListening);
          reject(err);
        };
        const onListening = () => {
          server.removeListener("error", onError);
          resolve(server.address());
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, host);
      });
    },
    address() {
      return server.address();
    },
    close() {
      return new Promise((resolve) => {
        for (const socket of active) {
          try {
            socket.destroy();
          } catch {
            /* ignore */
          }
        }
        active.clear();
        if (!server.listening) return resolve();
        server.close(() => resolve());
      });
    },
  };
}
