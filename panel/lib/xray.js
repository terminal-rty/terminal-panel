import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SshError, SSH_MESSAGES } from "./ssh.js";
import { ProcessManagerError } from "./process-manager.js";
import { generateRealityKeys } from "./keys.js";

export const XRAY_VERSION = "v26.11.9";
export const XRAY_SNI = "www.microsoft.com";
export const XRAY_REALITY_DEST = "www.microsoft.com:443";
export const AUTO_INBOUND_TAG = "auto-vless-reality";
export const DEFAULT_AUTO_PORT = 443;
export const MAX_INBOUNDS_PER_SERVER = 20;
export const XRAY_API_PORT = 10085;
export const XRAY_STATS_PATTERN_ALL = "user>>>";
export const XRAY_STATS_PATTERN_EMAIL_RE = /^user>>>(?:([a-zA-Z0-9_.-]{1,64})>>>traffic>>>)?$/;
export const INBOUND_TAG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,47}$/;
export const INBOUND_SNI_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

const ARCH_MAP = Object.freeze({
  x86_64: "64",
  amd64: "64",
  aarch64: "arm64-v8a",
  arm64: "arm64-v8a",
  armv7l: "arm32-v7a",
  armv7: "arm32-v7a",
  i386: "32",
  i686: "32",
});

export const XRAY_MESSAGES = Object.freeze({
  xray_invalid_port: "پورت باید عددی بین ۱ تا ۶۵۵۳۵ باشد.",
  xray_already_configured: "این سرور قبلاً با حالت AUTO راه‌اندازی شده است.",
  xray_root_required: "نصب Xray باید با کاربر root انجام شود.",
  xray_unsupported_os: "نصب خودکار Xray فقط روی لینوکس ممکن است.",
  xray_unsupported_arch: "معماری پردازنده این سرور پشتیبانی نمی‌شود.",
  xray_missing_dependency: "curl، unzip یا sha256sum روی سرور نیست و نصب خودکار آن‌ها ممکن نشد.",
  xray_checksum_failed: "بررسی سلامت فایل دانلودشده Xray ناموفق بود. نصب متوقف شد.",
  xray_install_failed: "دانلود یا نصب Xray روی سرور انجام نشد.",
  xray_not_installed: "Xray روی سرور نصب نیست. اول راه‌اندازی AUTO را اجرا کن.",
  xray_config_missing: "پیکربندی Xray پیدا نشد.",
  xray_config_invalid: "Xray پیکربندی ساخته‌شده را نپذیرفت.",
  xray_service_failed: "سرویس Xray اجرا نشد. احتمالاً پورت اشغال است یا systemd فعال نیست.",
  xray_preflight_failed: "بررسی اولیه سرور برای نصب Xray ممکن نشد.",
  xray_no_inbounds: "هیچ اتصال فعالی برای این سرور نیست. اول یک اتصال فعال بساز.",
  xray_error: "راه‌اندازی Xray انجام نشد.",
  local_xray_disabled: "مدیریت Xray محلی غیرفعال است. متغیر TERMINAL_LOCAL_XRAY=1 را روی سرویس تنظیم کن.",
  pro_mode_required: "مدیریت دستی اتصال‌ها فقط در حالت PRO فعال است.",
  inbound_invalid: "اطلاعات اتصال درست نیست.",
  inbound_invalid_tag: "برچسب اتصال باید با حرف یا عدد شروع شود و فقط شامل حرف، عدد، نقطه، خط تیره و زیرخط باشد (حداکثر ۴۸ نویسه).",
  inbound_invalid_sni: "دامنه SNI درست نیست. یک دامنه معتبر بدون پروتکل بنویس.",
  inbound_tag_reserved: "این برچسب برای حالت AUTO رزرو شده است.",
  inbound_tag_in_use: "این برچسب برای این سرور قبلاً استفاده شده است.",
  inbound_port_in_use: "این پورت برای این سرور قبلاً استفاده شده است.",
  inbound_port_reserved: "این پورت برای پنل HTTPS در حالت تک‌پورت رزرو شده است. پورت دیگری انتخاب کن.",
  inbound_sni_in_use: "این دامنه SNI در حالت تک‌پورت برای یک اتصال محلی دیگر استفاده شده است. یک دامنه SNI دیگر انتخاب کن.",
  inbound_limit: "حداکثر ۲۰ اتصال برای هر سرور مجاز است.",
  inbound_auto_locked: "اتصال ساخته‌شده با AUTO را نمی‌توان در حالت PRO ویرایش یا حذف کرد.",
  inbound_config_invalid: "پیکربندی ذخیره‌شده اتصال معتبر نیست.",
});

export class XrayError extends Error {
  constructor(code, message, options = {}) {
    super(message || XRAY_MESSAGES[code] || XRAY_MESSAGES.xray_error);
    this.code = code;
    this.status = options.status || null;
  }
}

const SCRIPTS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "scripts");
const INSTALL_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-install.sh"), "utf8");
const APPLY_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-apply.sh"), "utf8");
const STATS_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-stats.sh"), "utf8");
const INSTALL_LOCAL_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-install-local.sh"), "utf8");
const APPLY_LOCAL_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-apply-local.sh"), "utf8");
const STATS_LOCAL_TEMPLATE = fs.readFileSync(path.join(SCRIPTS_DIR, "xray-stats-local.sh"), "utf8");

function assertSafePath(value, label) {
  const p = String(value || "");
  if (!p || p.length > 512 || !/^\/[a-zA-Z0-9_./-]+$/.test(p) || p.includes("..")) {
    throw new Error("Invalid " + label + " path.");
  }
  return p;
}

/** Map a Linux machine type (uname -m) to the official Xray release asset arch. */
export function xrayAssetArch(machine) {
  return ARCH_MAP[String(machine || "").trim().toLowerCase()] || null;
}

export function installScript(version = XRAY_VERSION, arch) {
  if (!/^v\d+\.\d+\.\d+$/.test(version)) throw new Error("Invalid Xray version.");
  if (!/^[a-z0-9-]+$/.test(String(arch || ""))) throw new Error("Invalid Xray arch.");
  return INSTALL_TEMPLATE.replaceAll("@@VERSION@@", version).replaceAll("@@ARCH@@", arch);
}

function validPortList(ports) {
  const list = Array.isArray(ports) ? ports : [ports];
  if (!list.length || list.length > 100) throw new Error("Invalid port.");
  const unique = [];
  for (const raw of list) {
    const portNumber = Number(raw);
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) throw new Error("Invalid port.");
    if (!unique.includes(portNumber)) unique.push(portNumber);
  }
  return unique;
}

/** Build the fixed apply script for one or more inbound ports. */
export function applyScript(ports, config) {
  const unique = validPortList(ports);
  const json = JSON.stringify(config);
  if (typeof json !== "string" || json.includes("\n") || json.includes("TERMINAL_CONFIG_EOF")) {
    throw new Error("Invalid config JSON.");
  }
  return APPLY_TEMPLATE.replaceAll("@@PORTS@@", unique.join(" ")).replaceAll("@@CONFIG@@", json);
}

/** Build the fixed stats query script. Pattern is validated before use. */
export function statsScript(pattern = XRAY_STATS_PATTERN_ALL) {
  const value = String(pattern ?? "");
  if (!XRAY_STATS_PATTERN_EMAIL_RE.test(value)) throw new Error("Invalid stats pattern.");
  return STATS_TEMPLATE.replaceAll("@@PORT@@", String(XRAY_API_PORT)).replaceAll("@@PATTERN@@", value);
}

/** Local/PaaS install script (no systemd, writable persistent binary path). */
export function installLocalScript(version = XRAY_VERSION, arch, binPath) {
  if (!/^v\d+\.\d+\.\d+$/.test(version)) throw new Error("Invalid Xray version.");
  if (!/^[a-z0-9-]+$/.test(String(arch || ""))) throw new Error("Invalid Xray arch.");
  const bin = assertSafePath(binPath, "xray binary");
  return INSTALL_LOCAL_TEMPLATE.replaceAll("@@VERSION@@", version)
    .replaceAll("@@ARCH@@", arch)
    .replaceAll("@@BIN@@", bin);
}

/** Local/PaaS apply script. ProcessManager restarts the process after TERMINAL_APPLY_OK. */
export function applyLocalScript(ports, config, binPath, configPath) {
  const unique = validPortList(ports);
  const json = JSON.stringify(config);
  if (typeof json !== "string" || json.includes("\n") || json.includes("TERMINAL_CONFIG_EOF")) {
    throw new Error("Invalid config JSON.");
  }
  const bin = assertSafePath(binPath, "xray binary");
  const cfg = assertSafePath(configPath, "xray config");
  return APPLY_LOCAL_TEMPLATE.replaceAll("@@PORTS@@", unique.join(" "))
    .replaceAll("@@BIN@@", bin)
    .replaceAll("@@CONFIG_PATH@@", cfg)
    .replaceAll("@@CONFIG@@", json);
}

/** Local/PaaS stats script. Pattern is validated before use. */
export function statsLocalScript(pattern = XRAY_STATS_PATTERN_ALL, binPath) {
  const value = String(pattern ?? "");
  if (!XRAY_STATS_PATTERN_EMAIL_RE.test(value)) throw new Error("Invalid stats pattern.");
  const bin = assertSafePath(binPath, "xray binary");
  return STATS_LOCAL_TEMPLATE.replaceAll("@@PORT@@", String(XRAY_API_PORT))
    .replaceAll("@@PATTERN@@", value)
    .replaceAll("@@BIN@@", bin);
}

/** Parse `xray api statsquery` output (JSON or text proto) into per-email usage. */
export function parseStatsOutput(stdout) {
  const text = String(stdout || "");
  const begin = text.indexOf("TERMINAL_STATS_BEGIN");
  const end = text.indexOf("TERMINAL_STATS_END");
  const body = begin >= 0 && end > begin ? text.slice(begin + "TERMINAL_STATS_BEGIN".length, end) : text;
  const entries = [];
  const trimmed = body.trim();
  let parsedJson = null;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      parsedJson = JSON.parse(trimmed);
    } catch {
      parsedJson = null;
    }
  }
  if (parsedJson) {
    const list = Array.isArray(parsedJson) ? parsedJson : Array.isArray(parsedJson.stat) ? parsedJson.stat : [];
    for (const item of list) {
      if (!item || typeof item.name !== "string") continue;
      const value = Number(item.value);
      if (Number.isFinite(value)) entries.push([item.name, value]);
    }
  } else {
    const re = /name:\s*"([^"]+)"[\s\S]*?value:\s*"?(\d+)"?/g;
    let match;
    while ((match = re.exec(body))) entries.push([match[1], Number(match[2])]);
  }
  const usage = new Map();
  for (const [name, value] of entries) {
    const match = /^user>>>(.+)>>>traffic>>>(uplink|downlink)$/.exec(name);
    if (!match) continue;
    const email = match[1];
    const current = usage.get(email) || { up: 0, down: 0 };
    current[match[2] === "uplink" ? "up" : "down"] += value;
    usage.set(email, current);
  }
  return usage;
}

/** Build one VLESS + REALITY inbound. Shared by AUTO mode and PRO mode. */
export function buildVlessRealityInbound({
  tag = AUTO_INBOUND_TAG,
  port,
  uuid,
  privateKey,
  shortId,
  sni = XRAY_SNI,
  flow = "xtls-rprx-vision",
  listen = "0.0.0.0",
}) {
  const tagValue = String(tag ?? "");
  if (!INBOUND_TAG_RE.test(tagValue)) throw new XrayError("inbound_invalid_tag", null, { status: 400 });
  const portNumber = Number(port);
  if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
    throw new XrayError("xray_invalid_port", null, { status: 400 });
  }
  const sniValue = String(sni ?? "").trim().toLowerCase();
  if (!INBOUND_SNI_RE.test(sniValue)) throw new XrayError("inbound_invalid_sni", null, { status: 400 });
  return {
    tag: tagValue,
    listen: String(listen || "0.0.0.0"),
    port: portNumber,
    protocol: "vless",
    settings: {
      clients: [{ id: uuid, flow }],
      decryption: "none",
    },
    streamSettings: {
      network: "tcp",
      security: "reality",
      realitySettings: {
        show: false,
        dest: `${sniValue}:443`,
        xver: 0,
        serverNames: [sniValue],
        privateKey,
        shortIds: [shortId],
      },
    },
    sniffing: { enabled: true, destOverride: ["http", "tls", "quic"] },
  };
}

/** Full Xray config with one inbound. */
export function buildXrayConfig({
  tag = AUTO_INBOUND_TAG,
  port,
  uuid,
  privateKey,
  shortId,
  sni = XRAY_SNI,
  flow = "xtls-rprx-vision",
  listen = "0.0.0.0",
}) {
  return {
    log: { loglevel: "warning" },
    inbounds: [
      buildVlessRealityInbound({ tag, port, uuid, privateKey, shortId, sni, flow, listen }),
    ],
    outbounds: [
      { tag: "direct", protocol: "freedom" },
      { tag: "block", protocol: "blackhole" },
    ],
  };
}

/**
 * Merge enabled inbound objects from the shared table into one Xray config.
 * Tags and ports must be unique. The result is used by both AUTO and PRO apply.
 * When stats is true, a loopback stats API is added for per-user traffic accounting.
 */
export function buildMergedXrayConfig(inbounds, options = {}) {
  if (!Array.isArray(inbounds) || inbounds.length === 0) {
    throw new XrayError("xray_no_inbounds", null, { status: 409 });
  }
  if (inbounds.length > 100) throw new XrayError("inbound_limit", null, { status: 409 });
  const tags = new Set();
  const ports = new Set();
  const list = [];
  const listenHost = options.listenHost ? String(options.listenHost).trim() : "";
  for (const item of inbounds) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new XrayError("inbound_config_invalid", null, { status: 409 });
    }
    if (typeof item.tag !== "string" || !INBOUND_TAG_RE.test(item.tag)) {
      throw new XrayError("inbound_config_invalid", null, { status: 409 });
    }
    const port = Number(item.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new XrayError("inbound_config_invalid", null, { status: 409 });
    }
    if (tags.has(item.tag)) throw new XrayError("inbound_tag_in_use", null, { status: 409 });
    if (ports.has(port)) throw new XrayError("inbound_port_in_use", null, { status: 409 });
    tags.add(item.tag);
    ports.add(port);
    // In single-port mode local Xray inbounds bind loopback only; the public
    // port is owned by the SNI front that forwards REALITY traffic to it.
    list.push(listenHost ? { ...item, listen: listenHost } : item);
  }
  const config = {
    log: { loglevel: "warning" },
    inbounds: list,
    outbounds: [
      { tag: "direct", protocol: "freedom" },
      { tag: "block", protocol: "blackhole" },
    ],
  };
  if (options.stats === true) {
    config.stats = {};
    config.policy = { levels: { "0": { statsUserUplink: true, statsUserDownlink: true } } };
    config.api = { tag: "api", services: ["StatsService"] };
    config.inbounds = [
      ...list,
      {
        tag: "api-in",
        listen: "127.0.0.1",
        port: XRAY_API_PORT,
        protocol: "dokodemo-door",
        settings: { address: "127.0.0.1", network: "tcp", timeout: 0 },
      },
    ];
    config.routing = {
      rules: [{ type: "field", inboundTag: ["api-in"], outboundTag: "api" }],
    };
  }
  return {
    config,
    ports: [...ports].sort((a, b) => a - b),
  };
}

const REMOTE_ERROR_MAP = Object.freeze({
  missing_dependency: "xray_missing_dependency",
  checksum_missing: "xray_checksum_failed",
  checksum_mismatch: "xray_checksum_failed",
  xray_not_installed: "xray_not_installed",
  config_invalid: "xray_config_invalid",
  service_not_active: "xray_service_failed",
});

function failure(code) {
  return { code, message: XRAY_MESSAGES[code] || SSH_MESSAGES[code] || XRAY_MESSAGES.xray_error };
}

function failureFromSession(err) {
  if (err instanceof SshError && SSH_MESSAGES[err.code]) return failure(err.code);
  return failure("ssh_error");
}

function failureFromScript(err, fallbackCode) {
  if (err instanceof SshError) {
    if (err.code === "ssh_exec_failed") {
      const match = /TERMINAL_ERROR=([a-z_]+)/.exec(String(err.stderr || ""));
      if (match && REMOTE_ERROR_MAP[match[1]]) return failure(REMOTE_ERROR_MAP[match[1]]);
      return failure(fallbackCode);
    }
    if (SSH_MESSAGES[err.code] && err.code !== "ssh_error") return failure(err.code);
  }
  return failure(fallbackCode);
}

/** Xray installation, AUTO setup and PRO config apply. Shared by both modes. */
function localFailure(err) {
  const code = err && err.code;
  if (code === "local_xray_disabled") return failure("local_xray_disabled");
  if (code === "xray_not_installed") return failure("xray_not_installed");
  if (code === "xray_config_missing") return failure("xray_config_missing");
  return failure("xray_service_failed");
}

export class XrayService {
  constructor(db, config, audit, servers, runner, core, processManager = null) {
    this.db = db;
    this.config = config;
    this.audit = audit;
    this.servers = servers;
    this.runner = runner;
    this.core = core;
    this.processManager = processManager;
    this.users = null;
  }

  isLocal(server) {
    return Boolean(server && server.transport === "local");
  }

  openSession(serverId, actor, ip) {
    return this.runner.openSession(serverId, { actor, ip });
  }

  localConfigPath(serverId) {
    if (!this.processManager) throw new ProcessManagerError("xray_service_failed", null, { status: 500 });
    return this.processManager.configPath(serverId);
  }

  async restartLocalProcess(serverId) {
    if (!this.processManager) throw new ProcessManagerError("xray_service_failed", null, { status: 500 });
    return this.processManager.restart(serverId);
  }

  installScriptFor(server, arch) {
    return this.isLocal(server)
      ? installLocalScript(XRAY_VERSION, arch, this.config.localXrayBin)
      : installScript(XRAY_VERSION, arch);
  }

  applyScriptFor(server, serverId, ports, config) {
    return this.isLocal(server)
      ? applyLocalScript(ports, config, this.config.localXrayBin, this.localConfigPath(serverId))
      : applyScript(ports, config);
  }

  statsScriptFor(server, pattern) {
    return this.isLocal(server)
      ? statsLocalScript(pattern, this.config.localXrayBin)
      : statsScript(pattern);
  }

  recordFailure(serverId, actor, ip, fail, action = "xray.auto_setup_failed") {
    const status =
      fail.code === "ssh_auth_failed" ? "auth_failed" : String(fail.code).startsWith("ssh_") ? "offline" : "online";
    this.servers.updateCheck(serverId, status, fail.code);
    this.audit.log({
      actor,
      action,
      targetType: "server",
      targetId: serverId,
      ip,
      details: { code: fail.code },
    });
    return { ok: false, status, error: fail };
  }

  /** Decrypt and return the inbound objects of all enabled rows for one server. */
  enabledInboundInputs(serverId) {
    if (this.users) this.users.syncServerInbounds(serverId);
    const rows = this.core.inboundRowsForServer(serverId).filter((row) => Boolean(row.enabled));
    return rows.map((row) => {
      let config;
      try {
        config = this.core.decryptInboundConfig(row);
      } catch {
        throw new XrayError("inbound_config_invalid", null, { status: 409 });
      }
      const list = Array.isArray(config && config.inbounds) ? config.inbounds : [];
      const inbound = list.find((item) => item && item.tag === row.tag) || list[0];
      if (!inbound) throw new XrayError("inbound_config_invalid", null, { status: 409 });
      return inbound;
    });
  }

  /**
   * One-click AUTO setup: install pinned Xray (checksum verified), write one
   * VLESS REALITY inbound, start the service and save the inbound in the shared core.
   * Enabled PRO inbounds on the same server are kept in the applied config.
   */
  async autoSetup(serverId, input = {}, actor, ip) {
    const server = this.servers.get(serverId);
    const local = this.isLocal(server);
    if (this.core.getInboundByServerTag(serverId, AUTO_INBOUND_TAG)) {
      throw new XrayError("xray_already_configured", null, { status: 409 });
    }
    const hasPort = input && input.port !== undefined && input.port !== null && input.port !== "";
    const defaultPort = local ? this.config.localXrayPort : DEFAULT_AUTO_PORT;
    const port = Number(hasPort ? input.port : defaultPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new XrayError("xray_invalid_port", null, { status: 400 });
    }
    if (local && this.config.singlePort && port === Number(this.config.port)) {
      throw new XrayError("inbound_port_reserved", null, { status: 409 });
    }

    // Build the AUTO inbound and merge it with enabled PRO inbounds before connecting.
    const inboundId = crypto.randomUUID();
    const uuid = crypto.randomUUID();
    const keys = generateRealityKeys();
    const shortId = crypto.randomBytes(8).toString("hex");
    const singlePortLocal = Boolean(local && this.config.singlePort);
    const autoConfig = buildXrayConfig({
      port,
      uuid,
      privateKey: keys.privateKey,
      shortId,
      listen: singlePortLocal ? "127.0.0.1" : "0.0.0.0",
    });
    if (singlePortLocal) {
      const autoSni = autoConfig.inbounds[0].streamSettings.realitySettings.serverNames[0];
      this.core.assertUniqueSinglePortSni(server.transport, autoSni, true, null);
    }
    const merged = buildMergedXrayConfig([...this.enabledInboundInputs(serverId), autoConfig.inbounds[0]], {
      listenHost: singlePortLocal ? "127.0.0.1" : null,
    });

    let session;
    try {
      session = await this.openSession(serverId, actor, ip);
    } catch (err) {
      if (err instanceof SshError && err.status) throw err;
      return this.recordFailure(serverId, actor, ip, failureFromSession(err));
    }

    try {
      // Preflight: local hosts run as the container user (no root/systemd check);
      // remote servers still require root. Both need a supported Linux arch.
      if (!local) {
        let uid;
        try {
          uid = (await session.exec("id -u")).stdout.trim();
        } catch (err) {
          return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_preflight_failed"));
        }
        if (uid !== "0") return this.recordFailure(serverId, actor, ip, failure("xray_root_required"));
      }

      let osName;
      try {
        osName = (await session.exec("uname -s")).stdout.trim();
      } catch (err) {
        return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_preflight_failed"));
      }
      if (osName.toLowerCase() !== "linux") return this.recordFailure(serverId, actor, ip, failure("xray_unsupported_os"));

      let machine;
      try {
        machine = (await session.exec("uname -m")).stdout.trim();
      } catch (err) {
        return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_preflight_failed"));
      }
      const assetArch = xrayAssetArch(machine);
      if (!assetArch) return this.recordFailure(serverId, actor, ip, failure("xray_unsupported_arch"));

      // Install or reuse the pinned Xray release.
      let installOutput;
      try {
        const result = await session.exec("bash -s", {
          input: this.installScriptFor(server, assetArch),
          timeoutMs: this.config.xrayInstallTimeoutMs,
        });
        installOutput = result.stdout;
      } catch (err) {
        return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_install_failed"));
      }
      if (!installOutput.includes(`TERMINAL_INSTALL_OK=${XRAY_VERSION}`)) {
        return this.recordFailure(serverId, actor, ip, failure("xray_install_failed"));
      }
      const installSkipped = installOutput.includes("TERMINAL_INSTALL_SKIPPED=1");

      // Apply the merged config. The AUTO row is saved only after apply (and local start) succeeds.
      try {
        const result = await session.exec("bash -s", {
          input: this.applyScriptFor(server, serverId, merged.ports, merged.config),
          timeoutMs: this.config.xrayInstallTimeoutMs,
        });
        if (!result.stdout.includes("TERMINAL_APPLY_OK")) {
          return this.recordFailure(serverId, actor, ip, failure("xray_error"));
        }
      } catch (err) {
        return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_error"));
      }

      if (local) {
        try {
          await this.restartLocalProcess(serverId);
        } catch (err) {
          const fail = localFailure(err);
          return this.recordFailure(serverId, actor, ip, fail);
        }
      }

      const inbound = this.core.createInbound(
        {
          id: inboundId,
          serverId,
          modeOrigin: "auto",
          protocol: "vless",
          tag: AUTO_INBOUND_TAG,
          listenPort: port,
          config: autoConfig,
        },
        actor,
        ip
      );
      this.servers.updateCheck(serverId, "online", null);
      this.audit.log({
        actor,
        action: "xray.auto_setup",
        targetType: "server",
        targetId: serverId,
        ip,
        details: {
          ok: true,
          version: XRAY_VERSION,
          arch: assetArch,
          port,
          inboundId,
          tag: AUTO_INBOUND_TAG,
          installSkipped,
          transport: local ? "local" : "ssh",
        },
      });
      return { ok: true, version: XRAY_VERSION, installSkipped, inbound, serverName: server.name };
    } catch (err) {
      return this.recordFailure(serverId, actor, ip, failure("xray_error"));
    } finally {
      session.close();
    }
  }

  /**
   * PRO mode: apply the merged config of all enabled inbounds for one server.
   * Xray must already be installed (AUTO setup installs it).
   */
  async applyServerConfig(serverId, actor, ip, options = {}) {
    if (!options.internal && this.core.getMode() !== "pro") throw new XrayError("pro_mode_required", null, { status: 409 });
    const server = this.servers.get(serverId);
    const local = this.isLocal(server);
    const stats = this.core.serverNeedsStats(serverId);
    const merged = buildMergedXrayConfig(this.enabledInboundInputs(serverId), {
      stats,
      listenHost: local && this.config.singlePort ? "127.0.0.1" : null,
    });

    let session;
    try {
      session = await this.openSession(serverId, actor, ip);
    } catch (err) {
      if (err instanceof SshError && err.status) throw err;
      return this.recordFailure(serverId, actor, ip, failureFromSession(err), "xray.config_apply_failed");
    }

    try {
      if (!local) {
        let uid;
        try {
          uid = (await session.exec("id -u")).stdout.trim();
        } catch (err) {
          return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_error"), "xray.config_apply_failed");
        }
        if (uid !== "0") {
          return this.recordFailure(serverId, actor, ip, failure("xray_root_required"), "xray.config_apply_failed");
        }
      }

      try {
        const result = await session.exec("bash -s", {
          input: this.applyScriptFor(server, serverId, merged.ports, merged.config),
          timeoutMs: this.config.xrayInstallTimeoutMs,
        });
        if (!result.stdout.includes("TERMINAL_APPLY_OK")) {
          return this.recordFailure(serverId, actor, ip, failure("xray_error"), "xray.config_apply_failed");
        }
      } catch (err) {
        return this.recordFailure(serverId, actor, ip, failureFromScript(err, "xray_error"), "xray.config_apply_failed");
      }

      if (local) {
        try {
          await this.restartLocalProcess(serverId);
        } catch (err) {
          return this.recordFailure(serverId, actor, ip, localFailure(err), "xray.config_apply_failed");
        }
      }

      this.servers.updateCheck(serverId, "online", null);
      this.audit.log({
        actor,
        action: "xray.config_apply",
        targetType: "server",
        targetId: serverId,
        ip,
        details: {
          ok: true,
          inboundCount: merged.config.inbounds.length,
          ports: merged.ports,
          transport: local ? "local" : "ssh",
        },
      });
      return {
        ok: true,
        inboundCount: merged.ports.length,
        ports: merged.ports,
        stats,
        serverName: server.name,
      };
    } catch (err) {
      return this.recordFailure(serverId, actor, ip, failure("xray_error"), "xray.config_apply_failed");
    } finally {
      session.close();
    }
  }

  /**
   * Read and reset per-user traffic counters from the Xray stats API.
   * Returns a Map of email -> { up, down } bytes for the delta since the last call.
   */
  async collectUsage(serverId, actor, ip) {
    const session = await this.openSession(serverId, actor, ip);
    try {
      const result = await session.exec("bash -s", {
        input: this.statsScriptFor(session.server, XRAY_STATS_PATTERN_ALL),
        timeoutMs: this.config.sshCommandTimeoutMs,
      });
      if (!result.stdout.includes("TERMINAL_STATS_BEGIN")) {
        throw new SshError("ssh_exec_failed");
      }
      return parseStatsOutput(result.stdout);
    } finally {
      session.close();
    }
  }

  /** Reset traffic counters of one user on the core. Returns true on success. */
  async resetUserStats(serverId, email, actor, ip) {
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(String(email || ""))) return false;
    let session;
    try {
      session = await this.openSession(serverId, actor, ip);
    } catch {
      return false;
    }
    try {
      const result = await session.exec("bash -s", {
        input: this.statsScriptFor(session.server, `user>>>${email}>>>traffic>>>`),
        timeoutMs: this.config.sshCommandTimeoutMs,
      });
      return result.stdout.includes("TERMINAL_STATS_BEGIN");
    } catch {
      return false;
    } finally {
      session.close();
    }
  }
}
