// Local administrative restore. Stop the panel before you run this script.
// Usage: node scripts/restore.mjs <backup-file> [--target <db>] [--overwrite] [--recovery-dir <dir>]
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { restoreBackup, validateBackup } from "../lib/backup.js";

function fail(message) {
  console.error("Restore aborted: " + message);
  process.exit(1);
}

const args = process.argv.slice(2);
let backupArg = "";
let targetArg = "";
let recoveryArg = "";
let overwrite = false;
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (a === "--overwrite") overwrite = true;
  else if (a === "--target") { targetArg = args[i + 1] || ""; i += 1; }
  else if (a === "--recovery-dir") { recoveryArg = args[i + 1] || ""; i += 1; }
  else if (a === "--help" || a === "-h") {
    console.log("Usage: node scripts/restore.mjs <backup-file> [--target <db>] [--overwrite] [--recovery-dir <dir>]");
    console.log("Stop the panel before restoring. The current database is copied to the recovery folder first.");
    console.log("Keep the master key (TERMINAL_MASTER_KEY or data/master.key) separate from the backup.");
    process.exit(0);
  } else if (!a.startsWith("--") && !backupArg) {
    backupArg = a;
  } else {
    fail("unknown argument: " + a);
  }
}

if (!backupArg) fail("no backup file given. Use --help for usage.");

const config = loadConfig();
const backupPath = path.resolve(backupArg);
if (!fs.existsSync(backupPath)) fail("backup file not found: " + backupPath);

const check = validateBackup(backupPath);
if (!check.ok) fail("backup integrity check failed. The backup was not restored.");

const target = targetArg ? path.resolve(targetArg) : path.resolve(config.dbPath);
const recoveryDir = recoveryArg ? path.resolve(recoveryArg) : path.join(config.dataDir, "recovery");

console.log("Backup:", backupPath);
console.log("Schema version:", check.schemaVersion);
console.log("Target database:", target);
console.log("Make sure the panel is stopped before restoring.");

try {
  const result = restoreBackup(backupPath, target, { overwrite, recoveryDir });
  console.log("Restore completed. Schema version:", result.schemaVersion);
  console.log("Previous database (if any) was copied to:", recoveryDir);
  console.log("If the master key is not the same as when the backup was made, encrypted credentials cannot be read.");
  console.log("Start the panel and verify login and data.");
} catch (err) {
  fail((err && err.message) || "restore failed");
}
