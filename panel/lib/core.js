import crypto from "node:crypto";
import { encryptSecret, decryptSecret } from "./crypto.js";
import { transaction } from "./db.js";
import { derivePublicKey, buildVlessLink, generateRealityKeys } from "./keys.js";
import {
  XrayError,
  AUTO_INBOUND_TAG,
  MAX_INBOUNDS_PER_SERVER,
  INBOUND_TAG_RE,
  INBOUND_SNI_RE,
  XRAY_SNI,
  buildXrayConfig,
} from "./xray.js";

const DEFAULT_SNI = XRAY_SNI;

function parseEnabled(raw) {
  if (raw === true || raw === 1 || raw === "1" || raw === "true") return 1;
  if (raw === false || raw === 0 || raw === "0" || raw === "false") return 0;
  throw new XrayError("inbound_invalid", null, { status: 400 });
}

function validateTag(raw) {
  const tag = String(raw ?? "").trim();
  if (!INBOUND_TAG_RE.test(tag)) throw new XrayError("inbound_invalid_tag", null, { status: 400 });
  if (tag.toLowerCase() === AUTO_INBOUND_TAG) throw new XrayError("inbound_tag_reserved", null, { status: 400 });
  return tag;
}

function validatePort(raw) {
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new XrayError("xray_invalid_port", null, { status: 400 });
  }
  return port;
}

function validateSni(raw) {
  const sni = String(raw ?? "").trim().toLowerCase();
  if (!INBOUND_SNI_RE.test(sni)) throw new XrayError("inbound_invalid_sni", null, { status: 400 });
  return sni;
}

function requestedPort(input) {
  if (!input || typeof input !== "object") return undefined;
  return input.port !== undefined ? input.port : input.listenPort;
}

/** Shared management core used by both AUTO and PRO modes. */
export class TerminalCore {
  constructor(db, audit, config) {
    this.db = db;
    this.audit = audit;
    this.config = config;
  }

  getMode() {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = 'mode'").get();
    return row && (row.value === "auto" || row.value === "pro") ? row.value : "auto";
  }

  setMode(mode, actor, ip) {
    const value = String(mode || "").toLowerCase();
    if (value !== "auto" && value !== "pro") {
      throw new Error("invalid_mode");
    }
    const now = new Date().toISOString();
    this.db
      .prepare("INSERT INTO settings (key, value, updated_at) VALUES ('mode', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
      .run(value, now);
    this.audit.log({ actor, action: "mode.set", targetType: "setting", targetId: "mode", ip, details: { mode: value } });
    return value;
  }

  stats() {
    const servers = this.db.prepare("SELECT COUNT(*) AS count FROM servers").get().count;
    const inbounds = this.db.prepare("SELECT COUNT(*) AS count FROM inbounds").get().count;
    const users = this.db.prepare("SELECT COUNT(*) AS count FROM vpn_users").get().count;
    const logs = this.db.prepare("SELECT COUNT(*) AS count FROM audit_logs").get().count;
    return { servers, inbounds, users, logs, mode: this.getMode() };
  }

  /** True when any user of this server has a volume limit, so Xray stats are needed. */
  serverNeedsStats(serverId) {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS n FROM vpn_users u JOIN inbounds i ON i.id = u.inbound_id
         WHERE i.server_id = ? AND u.quota_bytes IS NOT NULL`
      )
      .get(String(serverId || ""));
    return Number(row && row.n) > 0;
  }

  /** Insert the default VPN user that owns the inbound's first client credential. */
  insertDefaultVpnUser(inboundId, name, uuid, now) {
    const id = crypto.randomUUID();
    const email = "u_" + crypto.randomBytes(8).toString("hex");
    const subToken = crypto.randomBytes(24).toString("base64url");
    const label = String(name || "default").slice(0, 48);
    this.db
      .prepare(
        `INSERT INTO vpn_users (id, inbound_id, name, uuid, email, quota_bytes, used_bytes, expires_at, enabled, disabled_reason, sub_token, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, NULL, 0, NULL, 1, NULL, ?, ?, ?)`
      )
      .run(id, inboundId, label, String(uuid), email, subToken, now, now);
    return id;
  }

  inboundAad(inboundId) {
    return `terminal:inbound:${inboundId}:config`;
  }

  /** Internal only: decrypt the stored config of an inbound row. */
  decryptInboundConfig(row) {
    return JSON.parse(decryptSecret(row.config_json, this.config.masterKey, this.inboundAad(row.id)));
  }

  /**
   * In single-port mode the public front routes REALITY connections by SNI, so
   * each enabled local inbound needs its own SNI. Reject a duplicate before it
   * can make one of the two inbounds unreachable through the shared port.
   */
  assertUniqueSinglePortSni(serverTransport, sni, enabled = true, selfId = null) {
    if (!this.config.singlePort || serverTransport !== "local" || !enabled) return;
    const target = String(sni || "").trim().toLowerCase();
    if (!target) return;
    const rows = this.db
      .prepare(
        `SELECT i.id, i.tag, i.config_json
         FROM inbounds i JOIN servers s ON s.id = i.server_id
         WHERE i.enabled = 1 AND s.transport = 'local'`
      )
      .all();
    for (const row of rows) {
      if (row.id === selfId) continue;
      let config;
      try {
        config = this.decryptInboundConfig(row);
      } catch {
        continue;
      }
      const list = Array.isArray(config && config.inbounds) ? config.inbounds : [];
      const inbound = list.find((item) => item && item.tag === row.tag) || list[0];
      const stream = inbound && inbound.streamSettings ? inbound.streamSettings : {};
      const reality = stream.realitySettings || {};
      const names = Array.isArray(reality.serverNames) ? reality.serverNames : [];
      if (names.some((name) => String(name || "").trim().toLowerCase() === target)) {
        throw new XrayError("inbound_sni_in_use", null, { status: 409 });
      }
    }
  }

  /** Internal only: raw inbound rows for one server (includes encrypted config). */
  inboundRowsForServer(serverId) {
    return this.db
      .prepare("SELECT * FROM inbounds WHERE server_id = ? ORDER BY created_at ASC, rowid ASC")
      .all(String(serverId || ""));
  }

  rawInboundRow(inboundId) {
    return this.db
      .prepare(
        `SELECT i.*, s.name AS server_name, s.host AS server_host, s.public_port AS server_public_port,
                s.transport AS server_transport
         FROM inbounds i JOIN servers s ON s.id = i.server_id WHERE i.id = ?`
      )
      .get(String(inboundId || ""));
  }

  /** Build the client link from the stored config. Returns null when unsupported. */
  linkFromRow(row, serverHost, serverName, publicPort = null) {
    let config;
    try {
      config = this.decryptInboundConfig(row);
    } catch {
      return null;
    }
    const inbounds = Array.isArray(config && config.inbounds) ? config.inbounds : [];
    const inbound = inbounds.find((item) => item && item.tag === row.tag) || inbounds[0];
    if (!inbound) return null;
    if (inbound.protocol !== "vless") return null;
    const stream = inbound.streamSettings || {};
    const reality = stream.realitySettings;
    const client = inbound.settings && Array.isArray(inbound.settings.clients) ? inbound.settings.clients[0] : null;
    if (stream.security !== "reality" || !reality || !client || !client.id) return null;
    let publicKey;
    try {
      publicKey = derivePublicKey(reality.privateKey);
    } catch {
      return null;
    }
    const sni = Array.isArray(reality.serverNames) && reality.serverNames[0] ? reality.serverNames[0] : "";
    const shortId = Array.isArray(reality.shortIds) && reality.shortIds[0] ? reality.shortIds[0] : "";
    if (!sni || !shortId || !serverHost) return null;
    const localSinglePort =
      row.server_transport === "local" && this.config.singlePort ? this.config.localXrayPublicPort : null;
    return buildVlessLink({
      host: serverHost,
      // Single-port local nodes share the public panel port; an old stored
      // separate-port value must not override it.
      port: localSinglePort || publicPort || inbound.port || row.listen_port,
      uuid: client.id,
      publicKey,
      shortId,
      sni,
      flow: client.flow || "xtls-rprx-vision",
      label: `${serverName || "TERMINAL"} - ${row.tag}`,
    });
  }

  /** Public shape of an inbound row. Never includes config_json or private keys. */
  publicInbound(row) {
    return {
      id: row.id,
      serverId: row.server_id,
      serverName: row.server_name || null,
      serverHost: row.server_host || null,
      modeOrigin: row.mode_origin,
      protocol: row.protocol,
      tag: row.tag,
      listenPort: row.listen_port,
      enabled: Boolean(row.enabled),
      link: this.linkFromRow(row, row.server_host, row.server_name, row.server_public_port),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  inboundRows(serverId = null) {
    const base = `SELECT i.*, s.name AS server_name, s.host AS server_host, s.public_port AS server_public_port,
                         s.transport AS server_transport
                  FROM inbounds i JOIN servers s ON s.id = i.server_id`;
    if (serverId) {
      return this.db
        .prepare(`${base} WHERE i.server_id = ? ORDER BY i.created_at ASC, i.rowid ASC`)
        .all(String(serverId));
    }
    return this.db.prepare(`${base} ORDER BY i.created_at ASC, i.rowid ASC`).all();
  }

  listInbounds(serverId = null) {
    return this.inboundRows(serverId).map((row) => this.publicInbound(row));
  }

  getInbound(inboundId) {
    const row = this.rawInboundRow(inboundId);
    return row ? this.publicInbound(row) : null;
  }

  getInboundByServerTag(serverId, tag) {
    const row = this.db
      .prepare(
        `SELECT i.*, s.name AS server_name, s.host AS server_host, s.public_port AS server_public_port,
                s.transport AS server_transport
         FROM inbounds i JOIN servers s ON s.id = i.server_id WHERE i.server_id = ? AND i.tag = ?`
      )
      .get(String(serverId), String(tag));
    return row ? this.publicInbound(row) : null;
  }

  /** Store an inbound. The Xray config is encrypted at rest (it holds the REALITY private key). */
  createInbound(input, actor, ip) {
    const id = input.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const cipherText = encryptSecret(JSON.stringify(input.config), this.config.masterKey, this.inboundAad(id));
    const firstClient = input.config && Array.isArray(input.config.inbounds) && input.config.inbounds[0] && input.config.inbounds[0].settings && Array.isArray(input.config.inbounds[0].settings.clients) ? input.config.inbounds[0].settings.clients[0] : null;
    transaction(this.db, () => {
      this.db
        .prepare(
          `INSERT INTO inbounds (id, server_id, mode_origin, protocol, tag, listen_port, config_json, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(id, input.serverId, input.modeOrigin, input.protocol, input.tag, input.listenPort, cipherText, now, now);
      if (firstClient && firstClient.id) {
        this.insertDefaultVpnUser(id, input.tag, firstClient.id, now);
      }
      this.audit.log({
        actor,
        action: "inbound.create",
        targetType: "inbound",
        targetId: id,
        ip,
        details: {
          serverId: input.serverId,
          modeOrigin: input.modeOrigin,
          protocol: input.protocol,
          tag: input.tag,
          listenPort: input.listenPort,
        },
      });
    });
    return this.getInbound(id);
  }

  assertUniqueInbound(serverId, tag, port, selfId = null) {
    const rows = this.db
      .prepare("SELECT id, tag, listen_port FROM inbounds WHERE server_id = ?")
      .all(String(serverId));
    for (const row of rows) {
      if (row.id === selfId) continue;
      if (row.tag === tag) throw new XrayError("inbound_tag_in_use", null, { status: 409 });
      if (Number(row.listen_port) === Number(port)) throw new XrayError("inbound_port_in_use", null, { status: 409 });
    }
    return rows.length;
  }

  /** PRO mode: create a manual VLESS REALITY inbound in the shared table. */
  createProInbound(input, actor, ip) {
    if (this.getMode() !== "pro") throw new XrayError("pro_mode_required", null, { status: 409 });
    const data = input && typeof input === "object" ? input : {};
    const serverId = String(data.serverId || "");
    const serverRow = this.db.prepare("SELECT id, name, transport FROM servers WHERE id = ?").get(serverId);
    if (!serverRow) throw new XrayError("not_found", "سرور پیدا نشد.", { status: 404 });

    const tag = validateTag(data.tag);
    const port = validatePort(requestedPort(data));
    if (serverRow.transport === "local" && this.config.singlePort && port === Number(this.config.port)) {
      throw new XrayError("inbound_port_reserved", null, { status: 409 });
    }
    const sni = validateSni(data.sni === undefined || data.sni === null || data.sni === "" ? DEFAULT_SNI : data.sni);

    const id = crypto.randomUUID();
    const uuid = crypto.randomUUID();
    const pair = generateRealityKeys();
    const shortId = crypto.randomBytes(8).toString("hex");
    const config = buildXrayConfig({
      tag,
      port,
      uuid,
      privateKey: pair.privateKey,
      shortId,
      sni,
      listen: serverRow.transport === "local" && this.config.singlePort ? "127.0.0.1" : "0.0.0.0",
    });
    const cipherText = encryptSecret(JSON.stringify(config), this.config.masterKey, this.inboundAad(id));
    const now = new Date().toISOString();

    transaction(this.db, () => {
      const count = this.assertUniqueInbound(serverId, tag, port);
      if (count >= MAX_INBOUNDS_PER_SERVER) throw new XrayError("inbound_limit", null, { status: 409 });
      this.assertUniqueSinglePortSni(serverRow.transport, sni, true, null);
      this.db
        .prepare(
          `INSERT INTO inbounds (id, server_id, mode_origin, protocol, tag, listen_port, config_json, enabled, created_at, updated_at)
           VALUES (?, ?, 'pro', 'vless', ?, ?, ?, 1, ?, ?)`
        )
        .run(id, serverId, tag, port, cipherText, now, now);
      this.insertDefaultVpnUser(id, tag, uuid, now);
      this.audit.log({
        actor,
        action: "inbound.create",
        targetType: "inbound",
        targetId: id,
        ip,
        details: { serverId, modeOrigin: "pro", protocol: "vless", tag, listenPort: port, sni },
      });
    });
    return this.getInbound(id);
  }

  /** PRO mode: edit tag, port, SNI or enabled state of a manual inbound. */
  updateProInbound(inboundId, input, actor, ip) {
    if (this.getMode() !== "pro") throw new XrayError("pro_mode_required", null, { status: 409 });
    const row = this.rawInboundRow(inboundId);
    if (!row) throw new XrayError("not_found", "اتصال پیدا نشد.", { status: 404 });
    if (row.mode_origin === "auto") throw new XrayError("inbound_auto_locked", null, { status: 409 });
    const data = input && typeof input === "object" ? input : {};

    let config;
    try {
      config = this.decryptInboundConfig(row);
    } catch {
      throw new XrayError("inbound_config_invalid", null, { status: 409 });
    }
    const list = Array.isArray(config && config.inbounds) ? config.inbounds : [];
    const index = Math.max(
      0,
      list.findIndex((item) => item && item.tag === row.tag)
    );
    const current = list[index];
    if (!current || typeof current !== "object") throw new XrayError("inbound_config_invalid", null, { status: 409 });
    const stream = current.streamSettings && typeof current.streamSettings === "object" ? current.streamSettings : {};
    const reality = stream.realitySettings && typeof stream.realitySettings === "object" ? stream.realitySettings : {};

    const hasTag = data.tag !== undefined;
    const hasPort = requestedPort(data) !== undefined;
    const hasSni = data.sni !== undefined;
    const hasEnabled = data.enabled !== undefined;
    if (!hasTag && !hasPort && !hasSni && !hasEnabled) {
      throw new XrayError("inbound_invalid", null, { status: 400 });
    }

    const tag = hasTag ? validateTag(data.tag) : row.tag;
    const port = hasPort ? validatePort(requestedPort(data)) : row.listen_port;
    if (row.server_transport === "local" && this.config.singlePort && Number(port) === Number(this.config.port)) {
      throw new XrayError("inbound_port_reserved", null, { status: 409 });
    }
    const currentSni = Array.isArray(reality.serverNames) && reality.serverNames[0] ? reality.serverNames[0] : DEFAULT_SNI;
    const sni = hasSni ? validateSni(data.sni) : currentSni;
    const enabled = hasEnabled ? parseEnabled(data.enabled) : Number(row.enabled);

    const updatedInbound = {
      ...current,
      tag,
      port,
      ...(row.server_transport === "local" && this.config.singlePort ? { listen: "127.0.0.1" } : {}),
      streamSettings: {
        ...stream,
        realitySettings: {
          ...reality,
          dest: `${sni}:443`,
          serverNames: [sni],
        },
      },
    };
    const updatedConfig = {
      ...config,
      inbounds: list.map((item, i) => (i === index ? updatedInbound : item)),
    };
    const cipherText = encryptSecret(JSON.stringify(updatedConfig), this.config.masterKey, this.inboundAad(row.id));
    const now = new Date().toISOString();

    transaction(this.db, () => {
      this.assertUniqueInbound(row.server_id, tag, port, row.id);
      this.assertUniqueSinglePortSni(row.server_transport, sni, Boolean(enabled), row.id);
      this.db
        .prepare(
          "UPDATE inbounds SET tag = ?, listen_port = ?, config_json = ?, enabled = ?, updated_at = ? WHERE id = ?"
        )
        .run(tag, port, cipherText, enabled, now, row.id);
      this.audit.log({
        actor,
        action: "inbound.update",
        targetType: "inbound",
        targetId: row.id,
        ip,
        details: { serverId: row.server_id, tag, listenPort: port, sni, enabled: Boolean(enabled) },
      });
    });
    return this.getInbound(row.id);
  }

  /** PRO mode: delete a manual inbound. AUTO inbounds cannot be deleted here. */
  deleteProInbound(inboundId, actor, ip) {
    if (this.getMode() !== "pro") throw new XrayError("pro_mode_required", null, { status: 409 });
    const row = this.rawInboundRow(inboundId);
    if (!row) throw new XrayError("not_found", "اتصال پیدا نشد.", { status: 404 });
    if (row.mode_origin === "auto") throw new XrayError("inbound_auto_locked", null, { status: 409 });
    transaction(this.db, () => {
      this.db.prepare("DELETE FROM inbounds WHERE id = ?").run(row.id);
      this.audit.log({
        actor,
        action: "inbound.delete",
        targetType: "inbound",
        targetId: row.id,
        ip,
        details: {
          serverId: row.server_id,
          tag: row.tag,
          protocol: row.protocol,
          listenPort: row.listen_port,
          modeOrigin: row.mode_origin,
        },
      });
    });
    return { ok: true };
  }
}
