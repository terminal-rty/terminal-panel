import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { loadConfig } from "../lib/config.js";
import { openDb } from "../lib/db.js";
import { createBackup } from "../lib/backup.js";

const config = loadConfig();
const db = openDb(config.dbPath);
const backupDir = process.env.TERMINAL_BACKUP_DIR || path.join(config.dataDir, "backups");
const { path: backupPath, metadata } = createBackup(db, backupDir, { appVersion: "0.1.0" });
db.close();
console.log("Backup created:", backupPath);
console.log("Schema version:", metadata.schemaVersion);
console.log("Keep the master key (data/master.key or TERMINAL_MASTER_KEY) separately and securely.");