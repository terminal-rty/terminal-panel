import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = [
  {
    version: 1,
    name: "foundation",
    sql: `
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin')),
        created_at TEXT NOT NULL,
        last_login_at TEXT
      );

      CREATE TABLE sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        ip TEXT,
        user_agent TEXT
      );
      CREATE INDEX idx_sessions_user ON sessions(user_id);
      CREATE INDEX idx_sessions_expires ON sessions(expires_at);

      CREATE TABLE servers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        host TEXT NOT NULL,
        ssh_port INTEGER NOT NULL DEFAULT 22 CHECK (ssh_port BETWEEN 1 AND 65535),
        ssh_user TEXT NOT NULL,
        auth_type TEXT NOT NULL CHECK (auth_type IN ('password', 'key')),
        status TEXT NOT NULL DEFAULT 'pending',
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE server_credentials (
        server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('password', 'private_key')),
        cipher_text TEXT NOT NULL,
        key_version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        PRIMARY KEY (server_id, kind)
      );

      -- Shared by AUTO mode and PRO mode. No mode-specific duplicate tables.
      CREATE TABLE inbounds (
        id TEXT PRIMARY KEY,
        server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
        mode_origin TEXT NOT NULL DEFAULT 'auto' CHECK (mode_origin IN ('auto', 'pro')),
        protocol TEXT NOT NULL CHECK (protocol IN ('vless', 'vmess', 'trojan', 'shadowsocks')),
        tag TEXT NOT NULL,
        listen_port INTEGER NOT NULL CHECK (listen_port BETWEEN 1 AND 65535),
        config_json TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (server_id, tag)
      );
      CREATE INDEX idx_inbounds_server ON inbounds(server_id);

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        actor_user_id INTEGER,
        actor_username TEXT,
        action TEXT NOT NULL,
        target_type TEXT,
        target_id TEXT,
        ip TEXT,
        details_json TEXT
      );
      CREATE INDEX idx_audit_created ON audit_logs(created_at);
    `,
  },
  {
    version: 2,
    name: "ssh_layer",
    sql: `
      ALTER TABLE servers ADD COLUMN last_checked_at TEXT;
      ALTER TABLE servers ADD COLUMN last_error_code TEXT;

      -- Trusted host key per server (trust on first use).
      CREATE TABLE server_host_keys (
        server_id TEXT PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
        algorithm TEXT NOT NULL,
        fingerprint TEXT NOT NULL,
        first_seen_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 3,
    name: "vpn_users",
    sql: `
      -- VPN clients (one row per user credential). Several users can share an inbound.
      CREATE TABLE vpn_users (
        id TEXT PRIMARY KEY,
        inbound_id TEXT NOT NULL REFERENCES inbounds(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        uuid TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        quota_bytes INTEGER,
        used_bytes INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        disabled_reason TEXT,
        sub_token TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_seen_at TEXT
      );
      CREATE INDEX idx_vpn_users_inbound ON vpn_users(inbound_id);
      CREATE INDEX idx_vpn_users_email ON vpn_users(email);
    `,
  },
  {
    version: 4,
    name: "local_transport",
    sql: `
      -- ssh = remote VPS managed over SSH (existing default); local = this panel host.
      ALTER TABLE servers ADD COLUMN transport TEXT NOT NULL DEFAULT 'ssh'
        CHECK (transport IN ('ssh', 'local'));
    `,
  },
  {
    version: 5,
    name: "local_public_port",
    sql: `
      -- Optional public port for local/PaaS nodes behind a TCP proxy whose external
      -- port differs from the internal Xray listen port.
      ALTER TABLE servers ADD COLUMN public_port INTEGER
        CHECK (public_port IS NULL OR public_port BETWEEN 1 AND 65535);
    `,
  },
];

export function openDb(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (dbPath !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  return db;
}

export function migrate(db) {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);");
  const applied = new Set(db.prepare("SELECT version FROM schema_migrations").all().map((r) => r.version));
  for (const m of MIGRATIONS) {
    if (applied.has(m.version)) continue;
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(m.sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(
        m.version,
        m.name,
        new Date().toISOString()
      );
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    }
  }
}

export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn();
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
