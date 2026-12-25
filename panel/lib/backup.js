import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export function createBackup(db, backupDir, metadata = {}) {
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  // Never overwrite an existing backup file.
  let fileName = `terminal-backup-${stamp}.db`;
  let counter = 1;
  while (fs.existsSync(path.join(backupDir, fileName))) {
    fileName = `terminal-backup-${stamp}-${counter}.db`;
    counter += 1;
  }
  const backupPath = path.join(backupDir, fileName);
  const metaPath = backupPath + ".json";

  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);

  const check = db.prepare("PRAGMA integrity_check").all();
  const integrityOk = Array.isArray(check) && check.length === 1 && check[0].integrity_check === "ok";
  if (!integrityOk) {
    try { fs.unlinkSync(backupPath); } catch {}
    throw new Error("Backup integrity check failed.");
  }

  let schemaVersion = 0;
  try {
    const row = db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get();
    schemaVersion = (row && row.v) || 0;
  } catch {}

  const meta = {
    createdAt: new Date().toISOString(),
    schemaVersion,
    appVersion: metadata.appVersion || "0.1.0",
    ...metadata,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + "\n", { mode: 0o600 });

  return { path: backupPath, metadataPath: metaPath, metadata: meta };
}

export function validateBackup(backupPath) {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(backupPath, { readOnly: true });
  try {
    const rows = db.prepare("PRAGMA integrity_check").all();
    const ok = Array.isArray(rows) && rows.length === 1 && rows[0].integrity_check === "ok";
    let schemaVersion = 0;
    try {
      const r = db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get();
      schemaVersion = (r && r.v) || 0;
    } catch {}
    return { ok, schemaVersion };
  } finally {
    db.close();
  }
}

export function restoreBackup(backupPath, targetDbPath, options = {}) {
  const { overwrite = false, recoveryDir } = options;
  const validation = validateBackup(backupPath);
  if (!validation.ok) {
    throw new Error("Backup validation failed; restore aborted.");
  }

  const targetExists =
    fs.existsSync(targetDbPath) ||
    fs.existsSync(targetDbPath + "-wal") ||
    fs.existsSync(targetDbPath + "-shm");

  if (targetExists && !overwrite) {
    throw new Error("Target database already exists. Pass overwrite=true to replace it.");
  }

  if (targetExists && recoveryDir) {
    fs.mkdirSync(recoveryDir, { recursive: true, mode: 0o700 });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const recoveryPath = path.join(recoveryDir, `pre-restore-${stamp}.db`);
    try { fs.copyFileSync(targetDbPath, recoveryPath); } catch {}
  }

  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const p = targetDbPath + suffix;
    if (fs.existsSync(p)) {
      try { fs.unlinkSync(p); } catch {}
    }
  }

  fs.mkdirSync(path.dirname(targetDbPath), { recursive: true, mode: 0o700 });
  fs.copyFileSync(backupPath, targetDbPath);
  return { ok: true, schemaVersion: validation.schemaVersion };
}