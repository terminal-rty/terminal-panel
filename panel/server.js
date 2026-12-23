import { loadConfig } from "./lib/config.js";
import { createApp } from "./lib/app.js";

const config = loadConfig();
const app = createApp(config);

app.server.listen(config.port, config.host, () => {
  console.log(`TERMINAL panel is running at http://${config.host}:${config.port}`);
  if (config.publicUrl) console.log(`Public URL: ${config.publicUrl}`);
  if (app.defaultAdminCreated) {
    console.log("Default admin account created: username admin, password admin.");
    console.log("Change the password after login.");
  }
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
