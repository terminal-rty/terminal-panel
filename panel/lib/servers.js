import crypto from "node:crypto";
import { encryptSecret, decryptSecret } from "./crypto.js";
import { transaction } from "./db.js";

const NAME_MAX = 80;
const HOST_RE = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const SSH_USER_RE = /^[a-zA-Z0-9_.-]{1,64}$/;
const IPV6_RE = /^[0-9a-fA-F:]{2,45}$/;

export class ServerError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function validateHost(raw) {
  const host = String(raw || "").trim().toLowerCase();
  if (!host || host.length > 253) throw new ServerError(400, "invalid_host", "آدرس سرور درست نیست.");
  if (host.includes("://") || /[\s/\\@]/.test(host)) throw new ServerError(400, "invalid_host", "آدرس سرور درست نیست. فقط نام دامنه یا IP را بنویس.");
  if (host.includes(":")) {
    if (!IPV6_RE.test(host)) throw new ServerError(400, "invalid_host", "آدرس IPv6 درست نیست.");
    return host;
  }
  if (!HOST_RE.test(host) || host.startsWith(".") || host.endsWith(".")) {
    throw new ServerError(400, "invalid_host", "آدرس سرور درست نیست.");
  }
  return host;
}

function validatePort(raw) {
  const port = Number(raw === undefined || raw === null || raw === "" ? 22 : raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ServerError(400, "invalid_port", "پورت SSH باید عددی بین ۱ تا ۶۵۵۳۵ باشد.");
  }
  return port;
}

function validatePublicPort(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ServerError(400, "invalid_public_port", "پورت عمومی باید عددی بین ۱ تا ۶۵۵۳۵ باشد.");
  }
  return port;
}

function validateTransport(raw) {
  const transport = String(raw === undefined || raw === null || raw === "" ? "ssh" : raw).trim().toLowerCase();
  if (transport !== "ssh" && transport !== "local") {
    throw new ServerError(400, "invalid_transport", "نوع اتصال باید ssh یا local باشد.");
  }
  return transport;
}

/** Public hostname used for local-node links when the owner leaves it empty. */
function localPublicHost(config) {
  if (config && config.localXrayPublicHost) {
    return String(config.localXrayPublicHost).trim().toLowerCase();
  }
  try {
    if (config && config.publicUrl) {
      const url = new URL(config.publicUrl);
      if (url.hostname) return url.hostname.toLowerCase();
    }
  } catch {
    /* fall through */
  }
  return "127.0.0.1";
}

/**
 * Public port used for local-node links when the owner leaves it empty.
 * Single-port deployments always expose Xray behind the panel's public port
 * while the local process listens on a loopback-only port.
 */
function localPublicPort(config, raw) {
  const parsed = validatePublicPort(raw);
  if (config && config.singlePort) {
    // There is one shared public port in single-port mode; ignore stale
    // separate-port values stored on older local node rows.
    return config.localXrayPublicPort || config.port || parsed || null;
  }
  return parsed;
}

/** Shared server registry. Both AUTO and PRO modes use this same service and data. */
export class ServerService {
  constructor(db, config, audit) {
    this.db = db;
    this.config = config;
    this.audit = audit;
  }

  aad(serverId, kind) {
    return `terminal:server:${serverId}:${kind}`;
  }

  list() {
    const rows = this.db
      .prepare(
        `SELECT s.id, s.name, s.host, s.public_port, s.ssh_port, s.ssh_user, s.auth_type, s.status, s.transport,
                s.created_at, s.updated_at, s.last_checked_at, s.last_error_code,
                c.kind AS credential_kind, k.algorithm AS host_key_algorithm, k.fingerprint AS host_key_fingerprint
         FROM servers s
         LEFT JOIN server_credentials c ON c.server_id = s.id
         LEFT JOIN server_host_keys k ON k.server_id = s.id
         ORDER BY s.created_at DESC`
      )
      .all();
    return rows.map((r) => {
      const transport = r.transport === "local" ? "local" : "ssh";
      return {
        id: r.id,
        name: r.name,
        host: r.host,
        transport,
        publicPort:
          transport === "local" ? localPublicPort(this.config, r.public_port) : null,
        sshPort: transport === "local" ? null : r.ssh_port,
        sshUser: transport === "local" ? null : r.ssh_user,
        authType: transport === "local" ? null : r.auth_type,
        status: r.status,
        hasCredential: Boolean(r.credential_kind),
        hostKeyFingerprint: r.host_key_fingerprint || null,
        hostKeyAlgorithm: r.host_key_algorithm || null,
        lastCheckedAt: r.last_checked_at || null,
        lastErrorCode: r.last_error_code || null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });
  }

  /** Internal lookup. Throws 404 when the server does not exist. */
  get(serverId) {
    const row = this.db
      .prepare("SELECT id, name, host, public_port, ssh_port, ssh_user, auth_type, status, transport FROM servers WHERE id = ?")
      .get(String(serverId || ""));
    if (!row) throw new ServerError(404, "not_found", "سرور پیدا نشد.");
    const transport = row.transport === "local" ? "local" : "ssh";
    return {
      id: row.id,
      name: row.name,
      host: row.host,
      transport,
      publicPort:
        transport === "local" ? localPublicPort(this.config, row.public_port) : null,
      sshPort: transport === "local" ? null : row.ssh_port,
      sshUser: transport === "local" ? null : row.ssh_user,
      authType: transport === "local" ? null : row.auth_type,
      status: row.status,
    };
  }

  /** Trusted host key for a server, or null before the first successful check. */
  getHostKey(serverId) {
    const row = this.db
      .prepare("SELECT algorithm, fingerprint FROM server_host_keys WHERE server_id = ?")
      .get(String(serverId || ""));
    return row ? { algorithm: row.algorithm, fingerprint: row.fingerprint } : null;
  }

  /** Store the first trusted host key. An existing key is never overwritten. */
  saveHostKey(serverId, { algorithm, fingerprint }) {
    const now = new Date().toISOString();
    this.db
      .prepare(
        "INSERT INTO server_host_keys (server_id, algorithm, fingerprint, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(server_id) DO NOTHING"
      )
      .run(serverId, String(algorithm || "unknown"), String(fingerprint), now, now);
    const stored = this.getHostKey(serverId);
    if (!stored || stored.fingerprint !== fingerprint) {
      throw new Error("Stored host key does not match.");
    }
    return stored;
  }

  /** Store the result of the latest connection test. */
  updateCheck(serverId, status, errorCode = null) {
    this.db
      .prepare("UPDATE servers SET status = ?, last_error_code = ?, last_checked_at = ? WHERE id = ?")
      .run(String(status), errorCode || null, new Date().toISOString(), String(serverId));
  }

  create(input, actor, ip) {
    const data = input && typeof input === "object" ? input : {};
    const name = String(data.name || "").trim();
    if (!name || name.length > NAME_MAX) {
      throw new ServerError(400, "invalid_name", "نام سرور لازم است و حداکثر ۸۰ نویسه است.");
    }
    const transport = validateTransport(data.transport);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    if (transport === "local") {
      // Local node: no SSH host/port/user/credential is required. The optional host is
      // the public address clients use in share links (Railway/Lucity domain or TCP proxy host).
      const hostInput = String(data.host || "").trim();
      const host = hostInput ? validateHost(hostInput) : localPublicHost(this.config);
      const publicPort = localPublicPort(this.config, data.publicPort);
      transaction(this.db, () => {
        this.db
          .prepare(
            "INSERT INTO servers (id, name, host, public_port, ssh_port, ssh_user, auth_type, status, transport, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 22, 'local', 'password', 'pending', 'local', ?, ?, ?)"
          )
          .run(id, name, host, publicPort, actor ? actor.id : null, now, now);
      });
      this.audit.log({
        actor,
        action: "server.create",
        targetType: "server",
        targetId: id,
        ip,
        details: { name, host, publicPort, transport: "local" },
      });
      return {
        id,
        name,
        host,
        transport: "local",
        publicPort,
        sshPort: null,
        sshUser: null,
        authType: null,
        status: "pending",
        hasCredential: false,
        createdAt: now,
        updatedAt: now,
      };
    }

    const host = validateHost(data.host);
    const sshPort = validatePort(data.sshPort);
    const sshUser = String(data.sshUser || "root").trim();
    if (!SSH_USER_RE.test(sshUser)) throw new ServerError(400, "invalid_user", "نام کاربری SSH درست نیست.");

    const authType = String(data.authType || "password").toLowerCase();
    if (authType !== "password" && authType !== "key") {
      throw new ServerError(400, "invalid_auth_type", "روش ورود باید رمز یا کلید خصوصی باشد.");
    }
    const secret = typeof data.secret === "string" ? data.secret : "";
    if (!secret.trim()) {
      throw new ServerError(400, "missing_secret", authType === "key" ? "کلید خصوصی SSH لازم است." : "رمز SSH لازم است.");
    }
    if (authType === "password" && secret.length > 1000) {
      throw new ServerError(400, "invalid_secret", "رمز SSH خیلی طولانی است.");
    }
    if (authType === "key" && secret.length > 20000) {
      throw new ServerError(400, "invalid_secret", "کلید خصوصی خیلی بزرگ است.");
    }
    if (authType === "key" && !/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(secret)) {
      throw new ServerError(400, "invalid_secret", "فرمت کلید خصوصی SSH درست نیست.");
    }

    const kind = authType === "key" ? "private_key" : "password";
    const cipherText = encryptSecret(secret, this.config.masterKey, this.aad(id, kind));

    transaction(this.db, () => {
      this.db
        .prepare(
          "INSERT INTO servers (id, name, host, ssh_port, ssh_user, auth_type, status, transport, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', 'ssh', ?, ?, ?)"
        )
        .run(id, name, host, sshPort, sshUser, authType, actor ? actor.id : null, now, now);
      this.db
        .prepare("INSERT INTO server_credentials (server_id, kind, cipher_text, key_version, created_at) VALUES (?, ?, ?, 1, ?)")
        .run(id, kind, cipherText, now);
    });

    this.audit.log({
      actor,
      action: "server.create",
      targetType: "server",
      targetId: id,
      ip,
      details: { name, host, sshPort, sshUser, authType, transport: "ssh" },
    });

    return {
      id,
      name,
      host,
      transport: "ssh",
      sshPort,
      sshUser,
      authType,
      status: "pending",
      hasCredential: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  /** Internal only. Never expose the result through an API response. */
  decryptForSsh(serverId) {
    const row = this.db
      .prepare(
        `SELECT c.kind, c.cipher_text FROM server_credentials c WHERE c.server_id = ?`
      )
      .get(serverId);
    if (!row) return null;
    return {
      kind: row.kind,
      secret: decryptSecret(row.cipher_text, this.config.masterKey, this.aad(serverId, row.kind)),
    };
  }
}

export { validateHost, validatePort };
