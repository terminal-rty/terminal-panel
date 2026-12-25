import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { openDb, migrate } from "../lib/db.js";
import { createBackup, validateBackup, restoreBackup } from "../lib/backup.js";

const TEST_KEY = Buffer.alloc(32, 41).toString("base64");

test("backup creates a valid file with metadata", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-backup-create-"));
  const backupDir = path.join(dataDir, "backups");
  const dbPath = path.join(dataDir, "terminal.db");
  const db = openDb(dbPath);
  t.after(() => {
    db.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  const { path: backupPath, metadataPath } = createBackup(db, backupDir, { appVersion: "0.1.0" });
  assert.ok(fs.existsSync(backupPath));
  assert.ok(fs.existsSync(metadataPath));
  const v = validateBackup(backupPath);
  assert.equal(v.ok, true);
});

test("restore into temp dir works and validates", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-backup-restore-"));
  const backupDir = path.join(dataDir, "backups");
  const dbPath = path.join(dataDir, "terminal.db");
  const db = openDb(dbPath);
  const { path: backupPath } = createBackup(db, backupDir);
  db.close();
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-restore-target-"));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetDb = path.join(targetDir, "restored.db");

  const result = restoreBackup(backupPath, targetDb, { overwrite: true });
  assert.equal(result.ok, true);
  const v = validateBackup(targetDb);
  assert.equal(v.ok, true);
});

test("restore refuses to overwrite without flag", async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-backup-guard-"));
  const backupDir = path.join(dataDir, "backups");
  const dbPath = path.join(dataDir, "terminal.db");
  const db = openDb(dbPath);
  const { path: backupPath } = createBackup(db, backupDir);
  db.close();
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-restore-guard-"));
  t.after(() => fs.rmSync(targetDir, { recursive: true, force: true }));
  const targetDb = path.join(targetDir, "existing.db");
  fs.writeFileSync(targetDb, "x");

  assert.throws(() => restoreBackup(backupPath, targetDb), /already exists/);
});