import crypto from "node:crypto";
import { encryptSecret } from "./crypto.js";
import { transaction } from "./db.js";
import { derivePublicKey, buildVlessLink } from "./keys.js";

export const MAX_QUOTA_BYTES = 100 * 1024 ** 4; // 100 TB

export class UserError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const USER_MESSAGES = {
  user_not_found: "کاربر پیدا نشد.",
  user_invalid_name: "نام کاربر لازم است و حداکثر ۴۸ نویسه است.",
  user_invalid_quota: "حجم باید یک عدد مثبت باشد یا خالی (نامحدود).",
  user_invalid_expiry: "تاریخ انقضا درست نیست.",
  user_invalid_enabled: "وضعیت کاربر درست نیست.",
  user_expired: "تاریخ انقضای این کاربر گذشته است. اول تاریخ انقضا را عوض کن.",
  user_quota_exhausted: "حجم این کاربر تمام شده است. اول ترافیک را ریست کن یا حجم را بیشتر کن.",
  inbound_not_found: "اینباند پیدا نشد.",
};

function fail(code, status = 400) {
  return new UserError(status, code, USER_MESSAGES[code] || code);
}

function parseBool(raw) {
  if (raw === true || raw === 1 || raw === "1" || raw === "true") return true;
  if (raw === false || raw === 0 || raw === "0" || raw === "false") return false;
  throw fail("user_invalid_enabled");
}

function parseName(raw) {
  const name = String(raw ?? "").trim();
  if (!name || name.length > 48 || /[\u0000-\u001f\u007f]/.test(name)) throw fail("user_invalid_name");
  return name;
}

/** null/empty/0 means unlimited. Otherwise a positive integer number of bytes. */
function parseQuota(raw) {
  if (raw === null || raw === undefined || raw === "" || raw === 0 || raw === "0") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0 || n > MAX_QUOTA_BYTES) throw fail("user_invalid_quota");
  return n;
}

/** null/empty means no expiry. */
function parseExpiry(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const time = Date.parse(String(raw));
  if (!Number.isFinite(time)) throw fail("user_invalid_expiry");
  return new Date(time).toISOString();
}

export class UserService {
  constructor(db, config, audit, core) {
    this.db = db;
    this.config = config;
    this.audit = audit;
    this.core = core;
  }

  _rowsSql() {
    return `SELECT u.*, i.server_id, i.tag AS inbound_tag, i.protocol, i.listen_port,
                   i.enabled AS inbound_enabled, i.mode_origin,
                   s.name AS server_name, s.host AS server_host, s.public_port AS server_public_port,
                   s.transport AS server_transport
            FROM vpn_users u
            JOIN inbounds i ON i.id = u.inbound_id
            JOIN servers s ON s.id = i.server_id`;
  }

  rawUserRow(id) {
    return this.db
      .prepare(
        `${this._rowsSql()} WHERE u.id = ?`
      )
      .get(String(id || ""));
  }

  /** Build the VLESS REALITY link for one user credential inside one inbound. */
  linkFor(row) {
    let inboundRow;
    try {
      inboundRow = this.core.rawInboundRow(row.inbound_id);
      if (!inboundRow) return null;
      const config = this.core.decryptInboundConfig(inboundRow);
      const inbounds = Array.isArray(config && config.inbounds) ? config.inbounds : [];
      const inbound = inbounds.find((item) => item && item.tag === inboundRow.tag) || inbounds[0];
      if (!inbound || inbound.protocol !== "vless") return null;
      const stream = inbound.streamSettings || {};
      const reality = stream.realitySettings;
      if (stream.security !== "reality" || !reality) return null;
      const publicKey = derivePublicKey(reality.privateKey);
      const sni = Array.isArray(reality.serverNames) && reality.serverNames[0] ? reality.serverNames[0] : "";
      const shortId = Array.isArray(reality.shortIds) && reality.shortIds[0] ? reality.shortIds[0] : "";
      if (!sni || !shortId || !inboundRow.server_host) return null;
      const localSinglePort =
        inboundRow.server_transport === "local" && this.config.singlePort
          ? this.config.localXrayPublicPort
          : null;
      return buildVlessLink({
        host: inboundRow.server_host,
        port: localSinglePort || inboundRow.server_public_port || inbound.port || inboundRow.listen_port,
        uuid: row.uuid,
        publicKey,
        shortId,
        sni,
        flow: "xtls-rprx-vision",
        label: `${row.name} - ${inboundRow.tag}`,
      });
    } catch {
      return null;
    }
  }

  publicUser(row, baseUrl = "") {
    const now = Date.now();
    const expired = row.expires_at ? Date.parse(row.expires_at) <= now : false;
    const overQuota = row.quota_bytes !== null && row.quota_bytes !== undefined && Number(row.used_bytes) >= Number(row.quota_bytes);
    const enabled = Boolean(row.enabled);
    const active = enabled && !expired && !overQuota && Boolean(row.inbound_enabled);
    const subPath = `/sub/${row.sub_token}`;
    return {
      id: row.id,
      inboundId: row.inbound_id,
      serverId: row.server_id,
      serverName: row.server_name || null,
      serverHost: row.server_host || null,
      inboundTag: row.inbound_tag,
      modeOrigin: row.mode_origin,
      protocol: row.protocol,
      listenPort: row.listen_port,
      inboundEnabled: Boolean(row.inbound_enabled),
      name: row.name,
      email: row.email,
      quotaBytes: row.quota_bytes === null || row.quota_bytes === undefined ? null : Number(row.quota_bytes),
      usedBytes: Number(row.used_bytes) || 0,
      expiresAt: row.expires_at || null,
      enabled,
      disabledReason: row.disabled_reason || null,
      expired,
      overQuota,
      active,
      link: this.linkFor(row),
      subscriptionUrl: baseUrl ? `${baseUrl}${subPath}` : subPath,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastSeenAt: row.last_seen_at || null,
    };
  }

  list(filters = {}, baseUrl = "") {
    const params = [];
    const where = [];
    if (filters.inboundId) {
      where.push("u.inbound_id = ?");
      params.push(String(filters.inboundId));
    }
    if (filters.serverId) {
      where.push("i.server_id = ?");
      params.push(String(filters.serverId));
    }
    const sql = `${this._rowsSql()} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY u.created_at ASC`;
    let rows = this.db.prepare(sql).all(...params);
    const search = String(filters.search || "").trim().toLowerCase();
    if (search) {
      rows = rows.filter((row) =>
        [row.name, row.email, row.inbound_tag, row.server_name, row.server_host, row.protocol]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(search))
      );
    }
    return rows.map((row) => this.publicUser(row, baseUrl));
  }

  get(id, baseUrl = "") {
    const row = this.rawUserRow(id);
    return row ? this.publicUser(row, baseUrl) : null;
  }

  /** Find the user behind a public subscription token. */
  findBySubToken(token) {
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(String(token || ""))) return null;
    const row = this.db
      .prepare(`${this._rowsSql()} WHERE u.sub_token = ?`)
      .get(String(token));
    return row ? this.publicUser(row) : null;
  }

  /**
   * Write the active users of one inbound into its encrypted Xray config.
   * Disabled, expired and over-quota users are removed from settings.clients,
   * so the next apply really blocks them on the Xray core.
   */
  syncInboundClients(inboundId, nowIso = new Date().toISOString()) {
    const inboundRow = this.core.rawInboundRow(inboundId);
    if (!inboundRow) return false;
    let config;
    try {
      config = this.core.decryptInboundConfig(inboundRow);
    } catch {
      return false;
    }
    const list = Array.isArray(config && config.inbounds) ? config.inbounds : [];
    const index = list.findIndex((item) => item && item.tag === inboundRow.tag);
    if (index < 0 || !list[index] || typeof list[index] !== "object") return false;
    const current = list[index];
    const active = this.db
      .prepare(
        `SELECT uuid, email FROM vpn_users
         WHERE inbound_id = ? AND enabled = 1
           AND (expires_at IS NULL OR expires_at > ?)
           AND (quota_bytes IS NULL OR used_bytes < quota_bytes)
         ORDER BY created_at ASC`
      )
      .all(String(inboundId), nowIso);
    const clients = active.map((u) => ({ id: u.uuid, flow: "xtls-rprx-vision", email: u.email, level: 0 }));
    const oldClients = current.settings && Array.isArray(current.settings.clients) ? current.settings.clients : [];
    if (JSON.stringify(oldClients) === JSON.stringify(clients)) return false;
    const updated = {
      ...config,
      inbounds: list.map((item, i) =>
        i === index
          ? { ...current, settings: { ...(current.settings || {}), clients } }
          : item
      ),
    };
    const cipherText = encryptSecret(JSON.stringify(updated), this.config.masterKey, this.core.inboundAad(inboundRow.id));
    this.db.prepare("UPDATE inbounds SET config_json = ?, updated_at = ? WHERE id = ?").run(cipherText, nowIso, inboundRow.id);
    return true;
  }

  /** Sync every inbound of one server before an apply. */
  syncServerInbounds(serverId) {
    const rows = this.core.inboundRowsForServer(serverId);
    for (const row of rows) this.syncInboundClients(row.id);
  }

  /** One-time backfill: every existing inbound gets a default user with its current UUID. */
  backfill() {
    const done = this.db.prepare("SELECT value FROM settings WHERE key = 'vpn_users_backfill_v1'").get();
    if (done) return;
    const rows = this.db.prepare("SELECT * FROM inbounds ORDER BY created_at ASC").all();
    const now = new Date().toISOString();
    for (const row of rows) {
      const count = this.db.prepare("SELECT COUNT(*) AS n FROM vpn_users WHERE inbound_id = ?").get(row.id).n;
      if (Number(count) > 0) continue;
      try {
        const config = this.core.decryptInboundConfig(row);
        const inbounds = Array.isArray(config && config.inbounds) ? config.inbounds : [];
        const inbound = inbounds.find((item) => item && item.tag === row.tag) || inbounds[0];
        const first = inbound && inbound.settings && Array.isArray(inbound.settings.clients) ? inbound.settings.clients[0] : null;
        if (first && first.id) {
          transaction(this.db, () => {
            this.core.insertDefaultVpnUser(row.id, row.tag, first.id, row.created_at || now);
            this.syncInboundClients(row.id, now);
          });
        }
      } catch {
        /* skip a row whose config cannot be decrypted */
      }
    }
    this.db
      .prepare("INSERT INTO settings (key, value, updated_at) VALUES ('vpn_users_backfill_v1', '1', ?) ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = excluded.updated_at")
      .run(now);
  }

  create(input, actor, ip, baseUrl = "") {
    const data = input && typeof input === "object" ? input : {};
    const inboundId = String(data.inboundId || "");
    const inboundRow = this.db.prepare("SELECT id, server_id FROM inbounds WHERE id = ?").get(inboundId);
    if (!inboundRow) throw fail("inbound_not_found", 404);
    const name = parseName(data.name);
    const quotaBytes = parseQuota(data.quotaBytes);
    const expiresAt = parseExpiry(data.expiresAt);
    const enabled = data.enabled === undefined ? true : parseBool(data.enabled);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const uuid = crypto.randomUUID();
    const email = "u_" + crypto.randomBytes(8).toString("hex");
    const subToken = crypto.randomBytes(24).toString("base64url");
    const expired = expiresAt !== null && Date.parse(expiresAt) <= Date.now();
    const finalEnabled = enabled && !expired;
    transaction(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO vpn_users (id, inbound_id, name, uuid, email, quota_bytes, used_bytes, expires_at, enabled, disabled_reason, sub_token, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, inboundId, name, uuid, email, quotaBytes, expiresAt, finalEnabled ? 1 : 0, finalEnabled ? null : "expired", subToken, now, now);
      this.syncInboundClients(inboundId, now);
      this.audit.log({
        actor,
        action: "user.create",
        targetType: "user",
        targetId: id,
        ip,
        details: { inboundId, name, quotaBytes, expiresAt, enabled: finalEnabled },
      });
    });
    return this.get(id, baseUrl);
  }

  update(id, input, actor, ip, baseUrl = "") {
    const row = this.rawUserRow(id);
    if (!row) throw fail("user_not_found", 404);
    const data = input && typeof input === "object" ? input : {};
    const hasName = data.name !== undefined;
    const hasQuota = data.quotaBytes !== undefined;
    const hasExpiry = data.expiresAt !== undefined;
    const hasEnabled = data.enabled !== undefined;
    if (!hasName && !hasQuota && !hasExpiry && !hasEnabled) throw fail("user_invalid_name");

    const name = hasName ? parseName(data.name) : row.name;
    const quotaBytes = hasQuota ? parseQuota(data.quotaBytes) : row.quota_bytes === null ? null : Number(row.quota_bytes);
    const expiresAt = hasExpiry ? parseExpiry(data.expiresAt) : row.expires_at || null;
    let enabled = hasEnabled ? parseBool(data.enabled) : Boolean(row.enabled);

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const expired = expiresAt !== null && Date.parse(expiresAt) <= nowMs;
    const overQuota = quotaBytes !== null && Number(row.used_bytes) >= quotaBytes;

    if (hasEnabled && enabled) {
      if (expired) throw fail("user_expired", 409);
      if (overQuota) throw fail("user_quota_exhausted", 409);
    }

    let disabledReason = row.disabled_reason || null;
    if (!enabled) {
      if (hasEnabled) disabledReason = "manual";
    } else if (expired) {
      enabled = false;
      disabledReason = "expired";
    } else if (overQuota) {
      enabled = false;
      disabledReason = "quota";
    } else {
      disabledReason = null;
    }

    transaction(this.db, () => {
      this.db
        .prepare(
          "UPDATE vpn_users SET name = ?, quota_bytes = ?, expires_at = ?, enabled = ?, disabled_reason = ?, updated_at = ? WHERE id = ?"
        )
        .run(name, quotaBytes, expiresAt, enabled ? 1 : 0, disabledReason, now, row.id);
      this.syncInboundClients(row.inbound_id, now);
      this.audit.log({
        actor,
        action: "user.update",
        targetType: "user",
        targetId: row.id,
        ip,
        details: { inboundId: row.inbound_id, name, quotaBytes, expiresAt, enabled },
      });
    });
    return this.get(row.id, baseUrl);
  }

  delete(id, actor, ip) {
    const row = this.rawUserRow(id);
    if (!row) throw fail("user_not_found", 404);
    const now = new Date().toISOString();
    transaction(this.db, () => {
      this.db.prepare("DELETE FROM vpn_users WHERE id = ?").run(row.id);
      this.syncInboundClients(row.inbound_id, now);
      this.audit.log({
        actor,
        action: "user.delete",
        targetType: "user",
        targetId: row.id,
        ip,
        details: { inboundId: row.inbound_id, name: row.name },
      });
    });
    return { ok: true };
  }

  /** Clear used traffic. A user disabled only for quota becomes active again. */
  resetTraffic(id, actor, ip, baseUrl = "") {
    const row = this.rawUserRow(id);
    if (!row) throw fail("user_not_found", 404);
    const now = new Date().toISOString();
    const reEnable =
      row.disabled_reason === "quota" &&
      Boolean(row.enabled) === false &&
      (!row.expires_at || Date.parse(row.expires_at) > Date.now());
    transaction(this.db, () => {
      if (reEnable) {
        this.db
          .prepare("UPDATE vpn_users SET used_bytes = 0, enabled = 1, disabled_reason = NULL, updated_at = ? WHERE id = ?")
          .run(now, row.id);
      } else {
        this.db.prepare("UPDATE vpn_users SET used_bytes = 0, updated_at = ? WHERE id = ?").run(now, row.id);
      }
      this.syncInboundClients(row.inbound_id, now);
      this.audit.log({
        actor,
        action: "user.reset_traffic",
        targetType: "user",
        targetId: row.id,
        ip,
        details: { inboundId: row.inbound_id, name: row.name, reEnabled: reEnable },
      });
    });
    return this.get(row.id, baseUrl);
  }

  /** Build a wallet-style subscription response for an active user. */
  subscription(token) {
    const user = this.findBySubToken(token);
    if (!user || !user.active || !user.link) return null;
    const text = Buffer.from(user.link + "\n", "utf8").toString("base64");
    const expire = user.expiresAt ? Math.floor(Date.parse(user.expiresAt) / 1000) : 0;
    const total = user.quotaBytes === null ? 0 : user.quotaBytes;
    return {
      user,
      body: text,
      userinfo: `upload=0; download=${user.usedBytes}; total=${total}; expire=${expire}`,
    };
  }

  /* ---------- Enforcement helpers (used by the enforcer) ---------- */

  enabledUsersWithQuota() {
    const now = new Date().toISOString();
    return this.db
      .prepare(
        `SELECT u.*, i.server_id, i.tag AS inbound_tag
         FROM vpn_users u JOIN inbounds i ON i.id = u.inbound_id
         WHERE u.enabled = 1 AND u.quota_bytes IS NOT NULL
           AND (u.expires_at IS NULL OR u.expires_at > ?)`
      )
      .all(now);
  }

  enabledUsersWithExpiryAtOrBefore(nowIso) {
    return this.db
      .prepare(
        `SELECT u.*, i.server_id FROM vpn_users u JOIN inbounds i ON i.id = u.inbound_id
         WHERE u.enabled = 1 AND u.expires_at IS NOT NULL AND u.expires_at <= ?`
      )
      .all(nowIso);
  }

  disableForEnforcement(row, reason, nowIso) {
    transaction(this.db, () => {
      this.db
        .prepare("UPDATE vpn_users SET enabled = 0, disabled_reason = ?, updated_at = ? WHERE id = ?")
        .run(reason, nowIso, row.id);
      this.syncInboundClients(row.inbound_id, nowIso);
      this.audit.log({
        actor: { username: "system" },
        action: "user.auto_disable",
        targetType: "user",
        targetId: row.id,
        details: { inboundId: row.inbound_id, serverId: row.server_id, name: row.name, reason },
      });
    });
  }

  addUsageByEmail(email, bytes, nowIso) {
    if (!email || !Number.isFinite(bytes) || bytes <= 0) return null;
    const row = this.db.prepare("SELECT * FROM vpn_users WHERE email = ?").get(String(email));
    if (!row) return null;
    this.db
      .prepare("UPDATE vpn_users SET used_bytes = used_bytes + ?, last_seen_at = ?, updated_at = ? WHERE id = ?")
      .run(Math.floor(bytes), nowIso, nowIso, row.id);
    return { ...row, used_bytes: Number(row.used_bytes) + Math.floor(bytes) };
  }
}
