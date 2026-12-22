import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import ssh2 from "ssh2";
import { ServerError } from "./servers.js";

const { Client, utils: sshUtils } = ssh2;

export const PROBE_COMMAND = "uname -s";
export const ALLOWED_COMMANDS = Object.freeze([PROBE_COMMAND, "uname -m", "id -u", "bash -s"]);
const MAX_INPUT_BYTES = 262144;

export const SSH_MESSAGES = Object.freeze({
  ssh_target_invalid: "آدرس یا پورت سرور درست نیست.",
  ssh_host_blocked:
    "اتصال به آدرس‌های داخلی، خصوصی یا محلی مجاز نیست. اگر به آن نیاز داری، میزبان را در TERMINAL_SSH_ALLOWED_HOSTS اضافه کن.",
  ssh_credential_missing: "اعتبارنامه SSH این سرور پیدا نشد.",
  ssh_timeout: "اتصال یا پاسخ سرور در زمان مقرر انجام نشد.",
  ssh_connect_failed: "اتصال به سرور برقرار نشد. آدرس، پورت و شبکه را بررسی کن.",
  ssh_auth_failed: "احراز هویت SSH رد شد. نام کاربری، رمز یا کلید را بررسی کن.",
  ssh_host_key_changed: "کلید میزبان با کلید قبلی فرق دارد. اتصال متوقف شد.",
  ssh_exec_failed: "اجرای دستور آزمایشی در سرور ممکن نشد.",
  ssh_output_limit: "خروجی دستور از حد مجاز بزرگ‌تر است.",
  ssh_command_blocked: "این دستور مجاز نیست.",
  ssh_busy: "تست اتصال این سرور در حال اجراست.",
  ssh_error: "خطای SSH رخ داد.",
});

export class SshError extends Error {
  constructor(code, message, options = {}) {
    super(message || SSH_MESSAGES[code] || SSH_MESSAGES.ssh_error);
    this.code = code;
    this.status = options.status || null;
  }
}

const COMMAND_RE = /^[a-z][a-z0-9_.-]*(?: [a-z0-9_.:\/=@%+-]+)*$/;

export function assertSafeCommand(command) {
  if (typeof command !== "string" || command.length === 0 || command.length > 200 || !COMMAND_RE.test(command)) {
    throw new SshError("ssh_command_blocked", null, { status: 400 });
  }
  return command;
}

export function assertAllowedCommand(command) {
  assertSafeCommand(command);
  if (!ALLOWED_COMMANDS.includes(command)) {
    throw new SshError("ssh_command_blocked", null, { status: 400 });
  }
  return command;
}

export function normalizeHost(raw) {
  let host = String(raw || "").trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host.includes(":")) host = host.replace(/\.+$/, "");
  return host;
}

function ipv4ToInt(ip) {
  const parts = String(ip).split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = (value << 8) | n;
  }
  return value >>> 0;
}

const BLOCKED_V4 = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function isBlockedIpv4(ip) {
  const value = ipv4ToInt(ip);
  if (value === null) return true;
  return BLOCKED_V4.some(([base, bits]) => {
    const baseValue = ipv4ToInt(base);
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((value & mask) >>> 0) === ((baseValue & mask) >>> 0);
  });
}

function ipv6ToBigInt(ip) {
  let addr = String(ip).toLowerCase();
  const zone = addr.indexOf("%");
  if (zone >= 0) addr = addr.slice(0, zone);
  const lastColon = addr.lastIndexOf(":");
  if (lastColon < 0) return null;
  const tail = addr.slice(lastColon + 1);
  if (tail.includes(".")) {
    const v4 = ipv4ToInt(tail);
    if (v4 === null) return null;
    addr =
      addr.slice(0, lastColon + 1) +
      ((v4 >>> 16) & 0xffff).toString(16) +
      ":" +
      (v4 & 0xffff).toString(16);
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  let parts;
  if (halves.length === 2) {
    const fill = 8 - head.length - rest.length;
    if (fill < 0) return null;
    parts = [...head, ...Array(fill).fill("0"), ...rest];
  } else {
    parts = head;
  }
  if (parts.length !== 8) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    value = (value << 16n) | BigInt(parseInt(part, 16));
  }
  return value;
}

function isBlockedIpv6(ip) {
  const value = ipv6ToBigInt(ip);
  if (value === null) return true;
  if (value <= 1n) return true;
  if (value >> 121n === 0x7en) return true;
  if (value >> 118n === 0x3fan) return true;
  if (value >> 120n === 0xffn) return true;
  const high = value >> 32n;
  if (high === 0xffffn || high === 0n || high === 0x0064ff9b0000000000000000n) {
    const embedded = [Number((value >> 24n) & 0xffn), Number((value >> 16n) & 0xffn), Number((value >> 8n) & 0xffn), Number(value & 0xffn)].join(".");
    return isBlockedIpv4(embedded);
  }
  return false;
}

export function isBlockedAddress(address) {
  if (net.isIPv4(address)) return isBlockedIpv4(address);
  if (net.isIPv6(address)) return isBlockedIpv6(address);
  return true;
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export async function resolveTarget(server, allowedHosts, timeoutMs = 8000) {
  const host = normalizeHost(server.host);
  const port = Number(server.sshPort);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new SshError("ssh_target_invalid", null, { status: 400 });
  }
  const allowed = allowedHosts.has(host);
  let addresses;
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    try {
      const records = await withTimeout(dns.lookup(host, { all: true, verbatim: true }), timeoutMs);
      addresses = records.map((r) => r.address);
    } catch (err) {
      if (err && err.message === "timeout") throw new SshError("ssh_timeout");
      throw new SshError("ssh_connect_failed");
    }
    if (!addresses.length) throw new SshError("ssh_connect_failed");
  }
  if (!allowed && addresses.some((address) => isBlockedAddress(address))) {
    throw new SshError("ssh_host_blocked", null, { status: 403 });
  }
  return { address: addresses[0], port, allowlisted: allowed };
}

export function fingerprintOfKey(key) {
  const raw = Buffer.isBuffer(key) ? key : Buffer.from(key);
  return "SHA256:" + crypto.createHash("sha256").update(raw).digest("base64").replace(/=+$/, "");
}

function algorithmOfKey(key) {
  try {
    const parsed = sshUtils.parseKey(key);
    const first = Array.isArray(parsed) ? parsed[0] : parsed;
    if (first && typeof first.type === "string") return first.type;
  } catch {
    /* fall through */
  }
  return "unknown";
}

function mapClientError(err, state) {
  if (state.hostKeyMismatch) return new SshError("ssh_host_key_changed");
  const level = err && err.level;
  const message = String((err && err.message) || "");
  if (state.timedOut || level === "client-timeout" || (err && err.code === "ETIMEDOUT")) {
    return new SshError("ssh_timeout");
  }
  if (
    level === "client-authentication" ||
    /authentication methods failed/i.test(message) ||
    /privateKey/i.test(message) ||
    /Cannot parse private key/i.test(message)
  ) {
    return new SshError("ssh_auth_failed");
  }
  return new SshError("ssh_connect_failed");
}

function normalizeSshFailure(err) {
  if (err instanceof SshError && SSH_MESSAGES[err.code]) {
    return { code: err.code, message: err.message };
  }
  return { code: "ssh_error", message: SSH_MESSAGES.ssh_error };
}

function connectClient({ target, server, credential, storedHostKey, connectTimeoutMs }) {
  return new Promise((resolve, reject) => {
    const client = new Client();
    const state = { hostKeyMismatch: false, timedOut: false };
    let pendingHostKey = null;
    let settled = false;

    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        client.destroy();
        reject(mapClientError(err, state));
      } else {
        resolve({ client, pendingHostKey });
      }
    };

    const timer = setTimeout(() => {
      state.timedOut = true;
      finish(new Error("connect timeout"));
    }, connectTimeoutMs);

    client.on("ready", () => finish(null));
    client.on("error", (err) => finish(err));
    client.on("close", () => finish(new Error("closed before ready")));

    const options = {
      host: target.address,
      port: target.port,
      username: server.sshUser,
      readyTimeout: connectTimeoutMs,
      hostVerifier: (key) => {
        const fingerprint = fingerprintOfKey(key);
        if (storedHostKey) {
          if (storedHostKey.fingerprint !== fingerprint) {
            state.hostKeyMismatch = true;
            return false;
          }
          return true;
        }
        pendingHostKey = { algorithm: algorithmOfKey(key), fingerprint };
        return true;
      },
    };
    if (credential.kind === "private_key") options.privateKey = credential.secret;
    else options.password = credential.secret;

    try {
      client.connect(options);
    } catch (err) {
      finish(err);
    }
  });
}

export function execOnClient(client, command, { timeoutMs = 10000, maxOutputBytes = 65536, input = null } = {}) {
  return new Promise((resolve, reject) => {
    const script = input === null || input === undefined ? null : String(input);
    if (script !== null && Buffer.byteLength(script, "utf8") > MAX_INPUT_BYTES) {
      return reject(new SshError("ssh_command_blocked", null, { status: 400 }));
    }

    let settled = false;
    let total = 0;
    const stdoutChunks = [];
    const stderrChunks = [];
    let stderrBytes = 0;

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => finish(new SshError("ssh_timeout")), timeoutMs);

    try {
      client.exec(assertAllowedCommand(command), (err, stream) => {
        if (settled) return;
        if (err) return finish(new SshError("ssh_exec_failed"));
        const onData = (chunk, isStderr) => {
          total += chunk.length;
          if (total > maxOutputBytes) {
            try {
              stream.destroy();
            } catch {
              /* ignore */
            }
            return finish(new SshError("ssh_output_limit"));
          }
          if (isStderr) {
            if (stderrBytes < 4000) {
              stderrChunks.push(chunk);
              stderrBytes += chunk.length;
            }
          } else {
            stdoutChunks.push(chunk);
          }
        };
        stream.on("data", (chunk) => onData(chunk, false));
        stream.stderr.on("data", (chunk) => onData(chunk, true));
        stream.on("close", (code) => {
          const exitCode = typeof code === "number" ? code : 1;
          const stdout = Buffer.concat(stdoutChunks).toString("utf8");
          const stderr = Buffer.concat(stderrChunks).toString("utf8").slice(0, 4000);
          if (exitCode === 0) {
            finish(null, { stdout, stderr, exitCode });
          } else {
            const failure = new SshError("ssh_exec_failed");
            failure.exitCode = exitCode;
            failure.stderr = stderr;
            finish(failure);
          }
        });
        stream.on("error", () => finish(new SshError("ssh_exec_failed")));
        stream.end(script === null ? undefined : script);
      });
    } catch {
      finish(new SshError("ssh_exec_failed"));
    }
  });
}

export class SshService {
  constructor(db, config, audit, servers) {
    this.db = db;
    this.config = config;
    this.audit = audit;
    this.servers = servers;
    this.allowedHosts = new Set((config.sshAllowedHosts || []).map(normalizeHost).filter(Boolean));
    this.busy = new Set();
  }

  recordFailure(serverId, actor, ip, err) {
    const failure = normalizeSshFailure(err);
    const status = failure.code === "ssh_auth_failed" ? "auth_failed" : "offline";
    this.servers.updateCheck(serverId, status, failure.code);
    this.audit.log({
      actor,
      action: "server.test_failed",
      targetType: "server",
      targetId: serverId,
      ip,
      details: { code: failure.code },
    });
    return { ok: false, status, error: failure };
  }

  async openSession(serverId, meta = {}) {
    const server = this.servers.get(serverId);
    if (this.busy.has(serverId)) throw new SshError("ssh_busy", null, { status: 409 });
    this.busy.add(serverId);
    let opened = null;

    try {
      let target;
      try {
        target = await resolveTarget(server, this.allowedHosts, this.config.sshConnectTimeoutMs);
      } catch (err) {
        if (err instanceof SshError && err.status) {
          this.audit.log({
            actor: meta.actor,
            action: "server.test_blocked",
            targetType: "server",
            targetId: serverId,
            ip: meta.ip,
            details: { code: err.code },
          });
        }
        throw err;
      }

      const credential = this.servers.decryptForSsh(serverId);
      if (!credential) throw new SshError("ssh_credential_missing", null, { status: 409 });
      const storedHostKey = this.servers.getHostKey(serverId);
      opened = await connectClient({
        target,
        server,
        credential,
        storedHostKey,
        connectTimeoutMs: this.config.sshConnectTimeoutMs,
      });
      const client = opened.client;

      if (opened.pendingHostKey) {
        this.servers.saveHostKey(serverId, opened.pendingHostKey);
        this.audit.log({
          actor: meta.actor,
          action: "server.host_key_trusted",
          targetType: "server",
          targetId: serverId,
          ip: meta.ip,
          details: opened.pendingHostKey,
        });
      }
      const hostKey = storedHostKey || opened.pendingHostKey;
      let closed = false;
      return {
        server: { ...server },
        hostKey: { algorithm: hostKey.algorithm, fingerprint: hostKey.fingerprint },
        exec: (command, options = {}) =>
          execOnClient(client, command, {
            timeoutMs: this.config.sshCommandTimeoutMs,
            maxOutputBytes: this.config.sshMaxOutputBytes,
            ...options,
          }),
        close: () => {
          if (closed) return;
          closed = true;
          try {
            client.end();
          } catch {
            /* ignore */
          }
          this.busy.delete(serverId);
        },
      };
    } catch (err) {
      if (opened && opened.client) {
        try {
          opened.client.end();
        } catch {
          /* ignore */
        }
      }
      this.busy.delete(serverId);
      throw err;
    }
  }

  async testConnection(serverId, actor, ip) {
    let session;
    try {
      session = await this.openSession(serverId, { actor, ip });
    } catch (err) {
      if (err instanceof ServerError) throw err;
      if (err instanceof SshError && err.status) throw err;
      return this.recordFailure(serverId, actor, ip, err);
    }

    const startedAt = Date.now();
    try {
      await session.exec(PROBE_COMMAND);
      const latencyMs = Math.max(0, Date.now() - startedAt);
      this.servers.updateCheck(serverId, "online", null);
      this.audit.log({
        actor,
        action: "server.test",
        targetType: "server",
        targetId: serverId,
        ip,
        details: { ok: true, latencyMs },
      });
      return { ok: true, status: "online", latencyMs, hostKey: session.hostKey };
    } catch (err) {
      if (err instanceof SshError && err.status) throw err;
      return this.recordFailure(serverId, actor, ip, err);
    } finally {
      session.close();
    }
  }
}
