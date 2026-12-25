import fs from "node:fs";
import path from "node:path";
import { spawn as nodeSpawn } from "node:child_process";

const SERVER_ID_RE = /^[a-zA-Z0-9-]{1,64}$/;

export class ProcessManagerError extends Error {
  constructor(code, message, options = {}) {
    super(message || code);
    this.code = code;
    this.status = options.status || null;
  }
}

function defaultReadCmdline(pid) {
  try {
    return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8");
  } catch {
    return null;
  }
}

/**
 * Manages local Xray child processes for the panel host (PaaS/Railway/Lucity).
 * All files live under the persistent data directory:
 *   <localXrayDir>/<serverId>/config.json
 *   <localXrayDir>/<serverId>/xray.pid
 *   <localXrayDir>/<serverId>/xray.log
 */
export class ProcessManager {
  constructor(config, options = {}) {
    this.config = config;
    this.baseDir = config.localXrayDir || path.join(config.dataDir, "xray");
    this.binPath = config.localXrayBin || path.join(this.baseDir, "bin", "xray");
    this.spawnImpl = options.spawnImpl || nodeSpawn;
    this.killImpl = options.killImpl || ((pid, signal) => process.kill(pid, signal));
    this.readCmdlineImpl = options.readCmdlineImpl || defaultReadCmdline;
    this.maxRestarts = options.maxRestarts ?? config.localXrayMaxRestarts ?? 3;
    this.restartDelayMs = options.restartDelayMs ?? config.localXrayRestartDelayMs ?? 1000;
    this.startCheckDelayMs = options.startCheckDelayMs ?? config.localXrayStartCheckMs ?? 150;
    this.stopTimeoutMs = options.stopTimeoutMs ?? 2000;
    this.children = new Map();
    this.restartTimers = new Map();
    this.stopping = new Set();
    this.closing = false;
  }

  assertServerId(serverId) {
    const id = String(serverId || "");
    if (!SERVER_ID_RE.test(id)) {
      throw new ProcessManagerError("invalid_server_id", "شناسه سرور درست نیست.", { status: 400 });
    }
    return id;
  }

  serverDir(serverId) {
    return path.join(this.baseDir, this.assertServerId(serverId));
  }

  configPath(serverId) {
    return path.join(this.serverDir(serverId), "config.json");
  }

  pidPath(serverId) {
    return path.join(this.serverDir(serverId), "xray.pid");
  }

  logPath(serverId) {
    return path.join(this.serverDir(serverId), "xray.log");
  }

  ensureServerDir(serverId) {
    const dir = this.serverDir(serverId);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      fs.chmodSync(dir, 0o700);
    } catch {
      /* best effort */
    }
    return dir;
  }

  readPid(serverId) {
    try {
      const raw = fs.readFileSync(this.pidPath(serverId), "utf8").trim();
      const pid = Number(raw);
      return Number.isInteger(pid) && pid > 0 ? pid : null;
    } catch {
      return null;
    }
  }

  writePid(serverId, pid) {
    fs.writeFileSync(this.pidPath(serverId), String(pid) + "\n", { mode: 0o600 });
    try {
      fs.chmodSync(this.pidPath(serverId), 0o600);
    } catch {
      /* best effort */
    }
  }

  removePid(serverId) {
    try {
      fs.unlinkSync(this.pidPath(serverId));
    } catch {
      /* already gone */
    }
  }

  isAlive(pid, serverId) {
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try {
      this.killImpl(pid, 0);
    } catch (err) {
      if (!err || err.code !== "EPERM") return false;
    }
    // On Linux, verify the PID belongs to this server's xray config to avoid
    // adopting a reused PID or a process from another local node.
    const cmdline = this.readCmdlineImpl(pid);
    if (typeof cmdline === "string" && cmdline.length > 0) {
      const expected = this.configPath(serverId);
      if (!cmdline.includes(expected)) return false;
    }
    return true;
  }

  /**
   * Adopt a process left running by a previous panel run when its PID still
   * points at this server's config. A stale PID file is removed without
   * signalling an unrelated process.
   */
  reattach(serverId) {
    const id = this.assertServerId(serverId);
    const pid = this.readPid(id);
    if (pid && this.isAlive(pid, id)) {
      return { serverId: id, running: true, pid, reattached: true };
    }
    if (pid) this.removePid(id);
    return { serverId: id, running: false, pid: null, reattached: false };
  }

  status(serverId) {
    const state = this.reattach(serverId);
    return { serverId: state.serverId, running: state.running, pid: state.pid };
  }

  reconcile(serverIds = []) {
    return serverIds.map((id) => this.reattach(id));
  }

  /**
   * Adopt running local Xray processes and restart configured nodes whose
   * process disappeared with a previous container (for example on redeploy).
   * Servers without a persisted config or installed binary are left alone.
   */
  async reconcileOrStart(serverIds = []) {
    const results = [];
    for (const serverId of serverIds) {
      const id = this.assertServerId(serverId);
      const current = this.reattach(id);
      if (
        current.running ||
        this.closing ||
        !this.config.localXrayEnabled ||
        !fs.existsSync(this.binPath) ||
        !fs.existsSync(this.configPath(id))
      ) {
        results.push(current);
        continue;
      }
      try {
        results.push(await this.start(id));
      } catch (err) {
        results.push({
          ...current,
          error: err && err.code ? err.code : "xray_service_failed",
        });
      }
    }
    return results;
  }

  cancelRestart(serverId) {
    const entry = this.restartTimers.get(serverId);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.restartTimers.delete(serverId);
  }

  async start(serverId, options = {}) {
    const id = this.assertServerId(serverId);
    if (!this.config.localXrayEnabled) {
      throw new ProcessManagerError("local_xray_disabled", "مدیریت Xray محلی غیرفعال است.", { status: 403 });
    }
    this.stopping.delete(id);
    const current = this.status(id);
    if (current.running) return current;
    if (!fs.existsSync(this.binPath)) {
      throw new ProcessManagerError("xray_not_installed", "باینری Xray پیدا نشد.", { status: 409 });
    }
    const cfg = this.configPath(id);
    if (!fs.existsSync(cfg)) {
      throw new ProcessManagerError("xray_config_missing", "پیکربندی Xray پیدا نشد.", { status: 409 });
    }
    this.ensureServerDir(id);

    const logFd = fs.openSync(this.logPath(id), "a", 0o600);
    // Keep panel secrets out of the long-lived child environment and point
    // Xray at the geoip/geosite assets installed next to the local binary tree.
    const childEnv = {
      PATH: process.env.PATH || "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      LANG: process.env.LANG || "C.UTF-8",
      XRAY_LOCATION_ASSET: path.join(path.dirname(path.dirname(this.binPath)), "share"),
    };
    let child;
    try {
      child = this.spawnImpl(this.binPath, ["run", "-config", cfg], {
        cwd: this.serverDir(id),
        detached: true,
        stdio: ["ignore", logFd, logFd],
        env: childEnv,
        shell: false,
      });
    } catch {
      throw new ProcessManagerError("xray_service_failed", "اجرای Xray ممکن نشد.", { status: 500 });
    } finally {
      try {
        fs.closeSync(logFd);
      } catch {
        /* ignore */
      }
    }
    if (child && typeof child.on === "function") {
      child.on("error", () => {
        /* the exit handler or the status check reports the failure */
      });
    }
    if (!child || !Number.isInteger(child.pid)) {
      throw new ProcessManagerError("xray_service_failed", "اجرای Xray ممکن نشد.", { status: 500 });
    }

    this.writePid(id, child.pid);
    this.children.set(id, child);
    if (typeof child.unref === "function") child.unref();
    child.on("exit", () => {
      if (this.children.get(id) === child) this.children.delete(id);
      // On panel shutdown the detached child may be adopted by the next run;
      // do not delete its PID file from this closing manager.
      if (this.closing) return;
      if (this.stopping.has(id)) {
        this.removePid(id);
        return;
      }
      const alive = this.status(id);
      if (alive.running) return;
      const restarts = Number(options.restarts) || 0;
      if (restarts >= this.maxRestarts) {
        this.removePid(id);
        return;
      }
      const next = restarts + 1;
      const delay = this.restartDelayMs * Math.pow(2, next - 1);
      const timer = setTimeout(() => {
        this.restartTimers.delete(id);
        if (this.closing || this.stopping.has(id)) return;
        this.start(id, { restarts: next }).catch(() => {});
      }, delay);
      if (typeof timer.unref === "function") timer.unref();
      this.restartTimers.set(id, { timer, restarts: next });
    });

    if (this.startCheckDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.startCheckDelayMs));
    }
    const after = this.status(id);
    if (!after.running) {
      this.cancelRestart(id);
      this.removePid(id);
      throw new ProcessManagerError("xray_service_failed", "پروسه Xray اجرا نشد.", { status: 500 });
    }
    return after;
  }

  async stop(serverId) {
    const id = this.assertServerId(serverId);
    this.stopping.add(id);
    this.cancelRestart(id);
    const child = this.children.get(id);
    const pid = (child && child.pid) || this.readPid(id);
    if (pid && this.isAlive(pid, id)) {
      try {
        if (child && typeof child.kill === "function") child.kill("SIGTERM");
        else this.killImpl(pid, "SIGTERM");
      } catch {
        /* ignore */
      }
      const deadline = Date.now() + this.stopTimeoutMs;
      while (Date.now() < deadline && this.isAlive(pid, id)) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      if (this.isAlive(pid, id)) {
        try {
          this.killImpl(pid, "SIGKILL");
        } catch {
          /* ignore */
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    }
    if (child && this.children.get(id) === child) this.children.delete(id);
    this.removePid(id);
    return { serverId: id, running: false, pid: null };
  }

  async restart(serverId) {
    await this.stop(serverId);
    return this.start(serverId);
  }

  statusAll(serverIds = []) {
    return serverIds.map((id) => this.status(id));
  }

  async stopAll(serverIds = null) {
    let ids = Array.isArray(serverIds) ? serverIds : null;
    if (!ids) {
      ids = [];
      try {
        for (const name of fs.readdirSync(this.baseDir)) {
          if (SERVER_ID_RE.test(name)) ids.push(name);
        }
      } catch {
        /* no local xray directory yet */
      }
    }
    const results = [];
    for (const id of ids) results.push(await this.stop(id));
    return results;
  }

  /**
   * Called when the panel shuts down. Children stay alive (detached) so a
   * restart can adopt them through the PID file and config path check.
   */
  close() {
    this.closing = true;
    for (const id of [...this.restartTimers.keys()]) this.cancelRestart(id);
    this.children.clear();
  }
}
