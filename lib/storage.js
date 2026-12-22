"use strict";

/** The D1 binding, if the Worker has one (preview/production). */
function getDb() {
  try {
    if (typeof globalThis !== "undefined" && globalThis.__VPS_DB) return globalThis.__VPS_DB;
  } catch (e) {
    /* ignore */
  }
  return null;
}

async function ensureSchema(db) {
  if (!db) return;
  if (db._schemaReady) return;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS offers (" +
        "domain TEXT PRIMARY KEY, name TEXT, url TEXT, summary TEXT, " +
        "credit_card TEXT, flags TEXT, badges TEXT, source TEXT, " +
        "verified INTEGER, quality INTEGER, last_checked TEXT, updated_at TEXT)"
    )
    .run();
  await db
    .prepare("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)")
    .run();
  db._schemaReady = true;
}

async function getMeta(db, key) {
  if (!db) return null;
  await ensureSchema(db);
  const row = await db.prepare("SELECT value FROM meta WHERE key = ?").bind(key).first();
  return row ? row.value : null;
}

async function setMeta(db, key, value) {
  if (!db) return;
  await ensureSchema(db);
  await db
    .prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .bind(key, String(value))
    .run();
}

function rowToProvider(r) {
  let flags = {};
  let badges = [];
  try {
    flags = JSON.parse(r.flags || "{}");
  } catch (e) {
    flags = {};
  }
  try {
    badges = JSON.parse(r.badges || "[]");
  } catch (e) {
    badges = [];
  }
  return {
    name: r.name || "Unknown",
    url: r.url || "",
    domain: r.domain || "",
    summary: r.summary || "",
    creditCard: r.credit_card || "unknown",
    flags: flags,
    badges: badges,
    source: r.source || "web",
    verified: r.verified === 1,
    quality: Number(r.quality) || 0,
    lastChecked: r.last_checked || null,
  };
}

async function readOffers(db) {
  if (!db) return [];
  await ensureSchema(db);
  const res = await db.prepare("SELECT * FROM offers").all();
  const rows = (res && Array.isArray(res.results)) ? res.results : [];
  return rows.map(rowToProvider);
}

async function writeOffers(db, offers) {
  if (!db) return;
  await ensureSchema(db);
  await db.prepare("DELETE FROM offers").run();
  for (const p of offers) {
    await db
      .prepare(
        "INSERT INTO offers (domain, name, url, summary, credit_card, flags, badges, source, verified, quality, last_checked, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        p.domain || "",
        p.name || "",
        p.url || "",
        p.summary || "",
        p.creditCard || "unknown",
        JSON.stringify(p.flags || {}),
        JSON.stringify(p.badges || []),
        p.source || "web",
        p.verified ? 1 : 0,
        Number(p.quality) || 0,
        p.lastChecked || null,
        new Date().toISOString()
      )
      .run();
  }
}

function currentMonthKey() {
  const d = new Date();
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

async function getCreditUsage(db) {
  if (!db) return { month: currentMonthKey(), used: 0 };
  await ensureSchema(db);
  const month = currentMonthKey();
  const storedMonth = await getMeta(db, "credit_month");
  let used = parseInt(await getMeta(db, "credit_used"), 10);
  if (!Number.isFinite(used)) used = 0;
  if (storedMonth !== month) {
    used = 0;
    await setMeta(db, "credit_month", month);
    await setMeta(db, "credit_used", "0");
  }
  return { month, used };
}

async function addCredits(db, n) {
  if (!db) return;
  const usage = await getCreditUsage(db);
  await setMeta(db, "credit_used", String(usage.used + n));
  await setMeta(db, "credit_month", usage.month);
}

module.exports = {
  getDb,
  ensureSchema,
  getMeta,
  setMeta,
  readOffers,
  writeOffers,
  getCreditUsage,
  addCredits,
  rowToProvider,
};
