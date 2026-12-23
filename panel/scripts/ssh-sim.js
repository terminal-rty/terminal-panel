// Local SSH + Xray simulator for manual tests on your own machine.
// It listens on 127.0.0.1 only and runs no real command. Never expose it publicly.
// Usage: node scripts/ssh-sim.js
// User: root, password: value of TERMINAL_SIM_PASSWORD (default below).
import fs from "node:fs";
import { makeKeyPair, startSshSim } from "../test/helpers/ssh-sim.js";
import { createFakeXrayServer } from "../test/helpers/xray-fake.js";

const port = Number(process.env.TERMINAL_SIM_PORT || 2222);
const password = process.env.TERMINAL_SIM_PASSWORD || "Sim!local-only-2026";
const keyPath = process.env.TERMINAL_SIM_HOST_KEY || "/tmp/terminal-ssh-sim-host-key";

// Keep one host key across restarts so the panel's trusted key stays valid.
let hostKey;
if (fs.existsSync(keyPath)) {
  hostKey = fs.readFileSync(keyPath, "utf8").trim();
} else {
  hostKey = makeKeyPair().private;
  fs.writeFileSync(keyPath, hostKey, { mode: 0o600 });
}

const fake = createFakeXrayServer();
function exec(command, options) {
  const result = fake.exec(command, options);
  console.log(`[sim] ${command} -> exit ${result.exitCode === undefined ? 0 : result.exitCode}`);
  return result;
}

const sim = await startSshSim({ port, hostKey, users: { root: { password } }, exec });

console.log(`Local SSH simulator is listening on 127.0.0.1:${sim.port}`);
console.log("User: root");
console.log(`Password: ${password}`);
console.log("Allow it in the panel with TERMINAL_SSH_ALLOWED_HOSTS=127.0.0.1 for local tests.");

const stop = () => sim.close().then(() => process.exit(0));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
