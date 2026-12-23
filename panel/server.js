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
    console.log(`First-run setup code: ${app.setupToken}`);
    console.log(`Open ${config.publicUrl || "http://" + config.host + ":" + config.port}/login.html and enter this code to create the owner account.`);
  }
});

function shutdown() {
  app.server.close(() => {
    app.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
