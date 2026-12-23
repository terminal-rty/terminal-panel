/**
 * Fake Xray host for the local SSH simulator.
 * It mimics the remote results of the panel's fixed scripts. It runs no real
 * commands and changes nothing on this machine.
 *
 * Usage: startSshSim({ users, exec: fake.exec })
 */
export function createFakeXrayServer(options = {}) {
  const state = {
    root: options.root !== false,
    os: options.os || "Linux",
    arch: options.arch || "x86_64",
    installedVersion: options.installedVersion || null,
    config: null,
    port: null,
    ports: [],
    active: false,
    calls: [],
    scripts: [],
    installResult: options.installResult || null,
    applyResult: options.applyResult || null,
    userUsage: options.userUsage || {},
  };

  function exec(command, { input = "" } = {}) {
    state.calls.push(command);
    if (input) state.scripts.push(input);

    if (command === "id -u") return { stdout: state.root ? "0\n" : "1000\n" };
    if (command === "uname -s") return { stdout: `${state.os}\n` };
    if (command === "uname -m") return { stdout: `${state.arch}\n` };
    if (command === "xray version") {
      if (!state.installedVersion) return { stderr: "xray: not found\n", exitCode: 127 };
      return { stdout: `Xray ${String(state.installedVersion).replace(/^v/, "")} (Xray, Penetrates Everything.)\n` };
    }

    if (command === "bash -s") {
      if (input.includes("terminal-action: install-xray")) {
        if (state.installResult) return state.installResult;
        const match = /# terminal-version: (v[0-9.]+)/.exec(input);
        const version = match ? match[1] : "unknown";
        const skipped = state.installedVersion === version;
        state.installedVersion = version;
        return {
          stdout: `TERMINAL_INSTALL_OK=${version}\n` + (skipped ? "TERMINAL_INSTALL_SKIPPED=1\n" : ""),
        };
      }
      if (input.includes("terminal-action: apply-xray-config")) {
        if (state.applyResult) return state.applyResult;
        const portsMatch = /^PORTS='(\d+(?: \d+)*)'$/m.exec(input);
        const configMatch = /<<'TERMINAL_CONFIG_EOF'\n([^\n]+)\nTERMINAL_CONFIG_EOF/.exec(input);
        if (!portsMatch || !configMatch) return { stderr: "TERMINAL_ERROR=config_invalid\n", exitCode: 31 };
        let config;
        try {
          config = JSON.parse(configMatch[1]);
        } catch {
          return { stderr: "TERMINAL_ERROR=config_invalid\n", exitCode: 31 };
        }
        state.config = config;
        state.ports = portsMatch[1].split(" ").map(Number);
        state.port = state.ports[0] || null;
        state.active = true;
        return { stdout: "TERMINAL_APPLY_OK\n" };
      }
      if (input.includes("terminal-action: query-xray-stats")) {
        if (!state.installedVersion) return { stderr: "TERMINAL_ERROR=xray_not_installed\n", exitCode: 30 };
        const patternMatch = /^PATTERN='([^']*)'$/m.exec(input);
        const pattern = patternMatch ? patternMatch[1] : "user>>>";
        const stat = [];
        for (const [email, usage] of Object.entries(state.userUsage)) {
          const prefix = `user>>>${email}>>>traffic>>>`;
          const matches = pattern === "user>>>" || pattern === prefix;
          if (!matches) continue;
          stat.push({ name: prefix + "uplink", value: String(usage.uplink || 0) });
          stat.push({ name: prefix + "downlink", value: String(usage.downlink || 0) });
          if (input.includes(" -reset")) state.userUsage[email] = { uplink: 0, downlink: 0 };
        }
        return {
          stdout: `TERMINAL_STATS_BEGIN\n${JSON.stringify({ stat })}\nTERMINAL_STATS_END\n`,
        };
      }
      return { stderr: "fake: unknown script\n", exitCode: 2 };
    }

    return { stderr: `fake: unsupported command ${command}\n`, exitCode: 127 };
  }

  return { state, exec };
}
