import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { ProcessManager, ProcessManagerError } from "../lib/process-manager.js";

function makeBaseConfig(t, overrides = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-pm-test-"));
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));
  const localXrayDir = path.join(dataDir, "xray");
  const localXrayBin = path.join(localXrayDir, "bin", "xray");
  const config = {
    dataDir,
    localXrayDir,
    localXrayBin,
    localXrayEnabled: true,
    localXrayMaxRestarts: 2,
    localXrayRestartDelayMs: 10,
    localXrayStartCheckMs: 5,
    ...overrides,
  };
  return config;
}

function installFakeBinary(config) {
  fs.mkdirSync(path.dirname(config.localXrayBin), { recursive: true });
  fs.writeFileSync(config.localXrayBin, "#!/bin/sh\nexit 0\n", { mode: 0o755 });
}

function createFakeRuntime() {
  const alive = new Set();
  const cmdlines = new Map();
  const spawns = [];
  let nextPid = 41000;

  function spawnImpl(bin, args, opts) {
    const child = new EventEmitter();
    child.pid = nextPid++;
    child.unref = () => {};
    alive.add(child.pid);
    const configIdx = args.indexOf("-config");
    cmdlines.set(child.pid, `${bin}\0${args.slice(0, configIdx + 2).join("\0")}`);
    spawns.push({ bin, args, opts, child });
    child.kill = (signal) => {
      if (!alive.has(child.pid)) return false;
      alive.delete(child.pid);
      process.nextTick(() => child.emit("exit", 0, signal));
      return true;
    };
    return child;
  }

  function killImpl(pid, signal) {
    if (signal === 0) {
      if (!alive.has(pid)) {
        const err = new Error("not running");
        err.code = "ESRCH";
        throw err;
      }
      return true;
    }
    alive.delete(pid);
    return true;
  }

  function readCmdlineImpl(pid) {
    return cmdlines.get(pid) || null;
  }

  return { alive, cmdlines, spawns, spawnImpl, killImpl, readCmdlineImpl };
}

function prepareConfigFile(pm, serverId = "local-1") {
  pm.ensureServerDir(serverId);
  fs.writeFileSync(pm.configPath(serverId), '{"inbounds":[]}');
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeoutMs = 3000, intervalMs = 15) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await wait(intervalMs);
  }
  return predicate();
}

test("ProcessManager starts, writes PID/log files, reuses, restarts and stops", async (t) => {
  const config = makeBaseConfig(t);
  installFakeBinary(config);
  const runtime = createFakeRuntime();
  const pm = new ProcessManager(config, runtime);
  prepareConfigFile(pm);
  t.after(() => pm.close());

  assert.deepEqual(pm.status("local-1"), { serverId: "local-1", running: false, pid: null });
  const started = await pm.start("local-1");
  assert.equal(started.running, true);
  assert.equal(started.pid, 41000);
  assert.equal(Number(fs.readFileSync(pm.pidPath("local-1"), "utf8").trim()), 41000);
  assert.equal(fs.existsSync(pm.logPath("local-1")), true);
  assert.equal(fs.existsSync(pm.configPath("local-1")), true);
  assert.equal(runtime.spawns.length, 1);
  assert.equal(runtime.spawns[0].bin, config.localXrayBin);
  assert.deepEqual(runtime.spawns[0].args, ["run", "-config", pm.configPath("local-1")]);
  assert.equal(runtime.spawns[0].opts.detached, true);
  assert.equal(runtime.spawns[0].opts.shell, false);
  assert.equal(runtime.spawns[0].opts.cwd, pm.serverDir("local-1"));
  assert.equal(runtime.spawns[0].opts.env.TERMINAL_MASTER_KEY, undefined);
  assert.equal(runtime.spawns[0].opts.env.XRAY_LOCATION_ASSET, path.join(config.localXrayDir, "share"));

  // Starting a running server reuses the same process.
  const again = await pm.start("local-1");
  assert.equal(again.pid, 41000);
  assert.equal(runtime.spawns.length, 1);

  // Restart stops the old process and starts a new PID.
  const restarted = await pm.restart("local-1");
  assert.equal(restarted.running, true);
  assert.notEqual(restarted.pid, 41000);
  assert.equal(runtime.alive.has(41000), false);
  assert.equal(runtime.spawns.length, 2);
  assert.equal(Number(fs.readFileSync(pm.pidPath("local-1"), "utf8").trim()), restarted.pid);

  const stopped = await pm.stop("local-1");
  assert.deepEqual(stopped, { serverId: "local-1", running: false, pid: null });
  assert.equal(runtime.alive.has(restarted.pid), false);
  assert.equal(fs.existsSync(pm.pidPath("local-1")), false);
  // Stopping again is safe.
  assert.equal((await pm.stop("local-1")).running, false);
});

test("ProcessManager restarts with backoff, stops at the limit and cancels on stop", async (t) => {
  const config = makeBaseConfig(t, { localXrayMaxRestarts: 2, localXrayRestartDelayMs: 10 });
  installFakeBinary(config);
  const runtime = createFakeRuntime();
  const pm = new ProcessManager(config, runtime);
  prepareConfigFile(pm, "crash-1");
  t.after(() => pm.close());

  const first = await pm.start("crash-1");
  assert.equal(runtime.spawns.length, 1);

  // First crash -> one restart.
  runtime.alive.delete(first.pid);
  runtime.spawns[0].child.emit("exit", 1, null);
  assert.equal(await waitFor(() => runtime.spawns.length >= 2), true, "first restart did not happen");
  // Let the restart's start-check delay finish before simulating the next crash.
  await wait(30);
  assert.equal(pm.status("crash-1").running, true);

  // Second crash -> second restart.
  const second = pm.status("crash-1");
  runtime.alive.delete(second.pid);
  runtime.spawns[1].child.emit("exit", 1, null);
  assert.equal(await waitFor(() => runtime.spawns.length >= 3), true, "second restart did not happen");
  await wait(30);
  const third = pm.status("crash-1");
  assert.equal(third.running, true);

  // Third crash reaches maxRestarts=2: no new process, stale PID removed.
  runtime.alive.delete(third.pid);
  runtime.spawns[2].child.emit("exit", 1, null);
  await wait(80);
  assert.equal(runtime.spawns.length, 3);
  assert.equal(pm.status("crash-1").running, false);
  assert.equal(fs.existsSync(pm.pidPath("crash-1")), false);

  // Stopping while a restart is pending cancels the retry.
  const delayed = new ProcessManager(
    { ...config, localXrayRestartDelayMs: 250 },
    runtime
  );
  prepareConfigFile(delayed, "crash-2");
  const started = await delayed.start("crash-2");
  const before = runtime.spawns.length;
  runtime.alive.delete(started.pid);
  runtime.spawns.at(-1).child.emit("exit", 1, null);
  await delayed.stop("crash-2");
  await wait(350);
  assert.equal(runtime.spawns.length, before);
  delayed.close();
});

test("ProcessManager reattaches after panel restart and removes stale PID files safely", async (t) => {
  const config = makeBaseConfig(t);
  installFakeBinary(config);
  const runtime = createFakeRuntime();
  const first = new ProcessManager(config, runtime);
  prepareConfigFile(first, "local-1");
  const started = await first.start("local-1");
  // Simulate a panel restart: close() leaves detached children alive.
  first.close();

  // A new manager adopts the running PID after verifying its config path.
  const second = new ProcessManager(config, runtime);
  const adopted = second.reattach("local-1");
  assert.equal(adopted.running, true);
  assert.equal(adopted.pid, started.pid);
  assert.equal(adopted.reattached, true);
  assert.equal(second.status("local-1").pid, started.pid);
  // Restarting the panel can still stop the adopted process through the PID file.
  await second.stop("local-1");
  assert.equal(runtime.alive.has(started.pid), false);
  assert.equal(fs.existsSync(second.pidPath("local-1")), false);
  second.close();

  // Dead PID in a stale file is cleaned up.
  const third = new ProcessManager(config, runtime);
  fs.writeFileSync(third.pidPath("local-1"), "999999\n");
  assert.equal(third.status("local-1").running, false);
  assert.equal(fs.existsSync(third.pidPath("local-1")), false);

  // Live PID with a different cmdline is not adopted and is never signalled.
  runtime.alive.add(77777);
  runtime.cmdlines.set(77777, "/usr/bin/unrelated\0process\0");
  fs.writeFileSync(third.pidPath("local-1"), "77777\n");
  assert.equal(third.status("local-1").running, false);
  assert.equal(runtime.alive.has(77777), true);
  assert.equal(fs.existsSync(third.pidPath("local-1")), false);
  runtime.alive.delete(77777);
  third.close();
});

test("ProcessManager restarts configured servers on startup and adopts live ones", async (t) => {
  const config = makeBaseConfig(t);
  installFakeBinary(config);
  const runtime = createFakeRuntime();
  const first = new ProcessManager(config, runtime);
  prepareConfigFile(first, "live-1");
  prepareConfigFile(first, "stopped-1");
  const live = await first.start("live-1");
  first.close();

  const second = new ProcessManager(config, runtime);
  t.after(async () => {
    await second.stopAll(["live-1", "stopped-1"]);
    second.close();
  });
  const results = await second.reconcileOrStart(["live-1", "stopped-1", "unconfigured-1"]);
  assert.equal(results[0].running, true);
  assert.equal(results[0].pid, live.pid);
  assert.equal(results[1].running, true);
  assert.notEqual(results[1].pid, live.pid);
  assert.equal(results[2].running, false);
  assert.equal(runtime.spawns.length, 2);
  assert.equal(second.status("stopped-1").running, true);
});

test("ProcessManager validates ids and reports missing binary, config and disabled mode", async (t) => {
  const config = makeBaseConfig(t);
  const runtime = createFakeRuntime();

  const disabled = new ProcessManager({ ...config, localXrayEnabled: false }, runtime);
  await assert.rejects(
    () => disabled.start("local-1"),
    (err) => err instanceof ProcessManagerError && err.code === "local_xray_disabled" && err.status === 403
  );

  const pm = new ProcessManager(config, runtime);
  prepareConfigFile(pm);
  await assert.rejects(
    () => pm.start("local-1"),
    (err) => err instanceof ProcessManagerError && err.code === "xray_not_installed" && err.status === 409
  );

  installFakeBinary(config);
  fs.rmSync(pm.configPath("local-1"));
  await assert.rejects(
    () => pm.start("local-1"),
    (err) => err instanceof ProcessManagerError && err.code === "xray_config_missing" && err.status === 409
  );

  assert.throws(
    () => pm.status("../escape"),
    (err) => err instanceof ProcessManagerError && err.code === "invalid_server_id" && err.status === 400
  );

  // Spawn failure is reported safely.
  prepareConfigFile(pm);
  const failing = new ProcessManager(config, {
    ...runtime,
    spawnImpl: () => {
      throw new Error("spawn failed");
    },
  });
  await assert.rejects(
    () => failing.start("local-1"),
    (err) => err instanceof ProcessManagerError && err.code === "xray_service_failed" && err.status === 500
  );
  pm.close();
});
