import { spawn } from "node:child_process";
import { SshError, SSH_MESSAGES, assertAllowedCommand, PROBE_COMMAND, MAX_INPUT_BYTES } from "./ssh.js";

export const LOCAL_MESSAGES = Object.freeze({
  local_xray_disabled: "مدیریت Xray محلی غیرفعال است. متغیر TERMINAL_LOCAL_XRAY=1 را روی سرویس تنظیم کن.",
  local_busy: "عملیات این سرور محلی در حال اجراست.",
  local_not_local: "این سرور یک میزبان محلی نیست.",
  local_error: "خطای اجرای محلی رخ داد.",
});

export class LocalRunnerError extends SshError {
  constructor(code, message, options = {}) {
    super(code, message || LOCAL_MESSAGES[code] || LOCAL_MESSAGES.local_error, options);
  }
}

// Fixed argv for the same allowlisted commands used by the SSH layer.
// No shell is ever spawned and no user input is passed as an argument.
const COMMAND_ARGV = Object.freeze({
  "uname -s": ["uname", ["-s"]],
  "uname -m": ["uname", ["-m"]],
  "id -u": ["id", ["-u"]],
  "bash -s": ["bash", ["-s"]],
});

/**
 * Run one allowlisted command locally with a timeout and an output size limit.
 * The result shape matches execOnClient() in ssh.js so XrayService can use both.
 */
export function execLocal(command, { timeoutMs = 10000, maxOutputBytes = 65536, input = null, spawnImpl = spawn } = {}) {
  return new Promise((resolve, reject) => {
    let argv;
    try {
      assertAllowedCommand(command);
      argv = COMMAND_ARGV[command];
      if (!argv) throw new SshError("ssh_command_blocked", null, { status: 400 });
    } catch (err) {
      return reject(err);
    }

    const script = input === null || input === undefined ? null : String(input);
    if (script !== null && Buffer.byteLength(script, "utf8") > MAX_INPUT_BYTES) {
      return reject(new SshError("ssh_command_blocked", null, { status: 400 }));
    }

    let settled = false;
    let total = 0;
    let stderrBytes = 0;
    const stdoutChunks = [];
    const stderrChunks = [];
    let child = null;

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => {
      try {
        if (child) child.kill("SIGKILL");
      } catch {
        /* ignore */
      }
      finish(new SshError("ssh_timeout"));
    }, timeoutMs);

    try {
      child = spawnImpl(argv[0], argv[1], { stdio: ["pipe", "pipe", "pipe"], shell: false });
    } catch {
      return finish(new SshError("ssh_exec_failed"));
    }

    const onData = (chunk, isStderr) => {
      total += chunk.length;
      if (total > maxOutputBytes) {
        try {
          child.kill("SIGKILL");
        } catch {
          /* ignore */
        }
        return finish(new SshError("ssh_output_limit"));
      }
      if (isStderr) {
        // Keep a short stderr tail for safe error markers only. Never sent to clients.
        if (stderrBytes < 4000) {
          stderrChunks.push(chunk);
          stderrBytes += chunk.length;
        }
      } else {
        stdoutChunks.push(chunk);
      }
    };

    if (child.stdout) child.stdout.on("data", (chunk) => onData(chunk, false));
    if (child.stderr) child.stderr.on("data", (chunk) => onData(chunk, true));
    child.on("error", () => finish(new SshError("ssh_exec_failed")));
    child.on("close", (code) => {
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

    if (child.stdin) {
      child.stdin.on("error", () => {});
      child.stdin.end(script === null ? undefined : script);
    }
  });
}

/** Local host runner. Same session contract as SshService.openSession(). */
export class LocalRunner {
  constructor(config, servers, audit, options = {}) {
    this.config = config;
    this.servers = servers;
    this.audit = audit;
    this.execImpl =
      options.execImpl ||
      ((command, opts) => execLocal(command, { ...opts, spawnImpl: options.spawnImpl }));
    this.busy = new Set();
  }

  recordFailure(serverId, actor, ip, err) {
    const code =
      err && err.code && (SSH_MESSAGES[err.code] || LOCAL_MESSAGES[err.code]) ? err.code : "local_error";
    const message =
      (err && err.message) || SSH_MESSAGES[code] || LOCAL_MESSAGES[code] || LOCAL_MESSAGES.local_error;
    this.servers.updateCheck(serverId, "offline", code);
    this.audit.log({
      actor,
      action: "server.test_failed",
      targetType: "server",
      targetId: serverId,
      ip,
      details: { code, transport: "local" },
    });
    return { ok: false, status: "offline", error: { code, message } };
  }

  async openSession(serverId, meta = {}) {
    const server = this.servers.get(serverId);
    if (server.transport !== "local") {
      throw new LocalRunnerError("local_not_local", null, { status: 400 });
    }
    if (!this.config.localXrayEnabled) {
      throw new LocalRunnerError("local_xray_disabled", null, { status: 403 });
    }
    if (this.busy.has(serverId)) throw new LocalRunnerError("local_busy", null, { status: 409 });
    this.busy.add(serverId);
    let closed = false;
    return {
      server: { ...server },
      transport: "local",
      exec: (command, options = {}) =>
        this.execImpl(command, {
          timeoutMs: this.config.sshCommandTimeoutMs,
          maxOutputBytes: this.config.sshMaxOutputBytes,
          ...options,
        }),
      close: () => {
        if (closed) return;
        closed = true;
        this.busy.delete(serverId);
      },
    };
  }

  async testConnection(serverId, actor, ip) {
    let session;
    try {
      session = await this.openSession(serverId, { actor, ip });
    } catch (err) {
      if (err instanceof LocalRunnerError && err.status) throw err;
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
        details: { ok: true, latencyMs, transport: "local" },
      });
      return { ok: true, status: "online", latencyMs, transport: "local" };
    } catch (err) {
      if (err instanceof SshError && err.status) throw err;
      return this.recordFailure(serverId, actor, ip, err);
    } finally {
      session.close();
    }
  }
}
