import { startPanel } from "./lib/start.js";

startPanel().catch((err) => {
  console.error("[panel] startup failed:", err && err.message ? err.message : err);
  process.exit(1);
});
