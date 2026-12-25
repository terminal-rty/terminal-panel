import { loadConfig } from "./lib/config.js";
import { createApp } from "./lib/app.js";

const config = loadConfig();
const app = createApp(config);

app.server.listen(config.port, config.host, async () => {
  console.log(`TERMINAL panel is running at http://${config.host}:${config.port}`);
  if (config.publicUrl) console.log(`Public URL: ${config.publicUrl}`);
  // Warn if a legacy instance still uses the unsafe default admin/admin password.
  try {
    const unsafe = await app.services.auth.hasUnsafeDefaultAdmin();
    if (unsafe) {
      console.warn("WARNING: an account named 'admin' still uses the default password. Change it immediately via settings or recovery.");
    }
  } catch {}
  if (!app.hasOwner()) {
    const loginUrl = config.publicUrl || "http://" + config.host + ":" + config.port;
    if (config.setupMode === "open") {
      console.log(`Open ${loginUrl}/login.html to create the owner account.`);
    } else {
      console.log(`First-run setup code: ${app.setupToken}`);
      console.log(`Open ${loginUrl}/login.html and enter this code to create the owner account.`);
    }
  }
});

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  // Force exit if an open connection keeps the server from closing.
  const force = setTimeout(function () {
    try { app.close(); } catch {}
    process.exit(1);
  }, 10000);
  force.unref();
  app.server.close(() => {
    clearTimeout(force);
    app.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
