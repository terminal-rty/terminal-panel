import { hashPassword, verifyPassword, randomToken, hashToken, safeEqual } from "./crypto.js";

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/;
const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;

const LOGIN_MAX_FAILURES = 8;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

export class AuthError extends Error {
  constructor(status, code, message, retryAfterSec) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export class AuthService {
  constructor(db, config, audit) {
    this.db = db;
    this.config = config;
    this.audit = audit;
    this.failures = new Map();
    this.dummyHashPromise = hashPassword("dummy-password-for-timing");
  }

  hasOwner() {
    const row = this.db.prepare("SELECT COUNT(*) AS count FROM users").get();
    return row.count > 0;
  }

  /**
   * Detect an account that still uses the unsafe legacy default password
   * (admin / admin). Used only to warn the administrator; never locks anyone out.
   */
  async hasUnsafeDefaultAdmin() {
    const row = this.db.prepare("SELECT * FROM users WHERE username = 'admin' COLLATE NOCASE").get();
    if (!row) return false;
    try {
      return await verifyPassword("admin", row.password_hash);
    } catch {
      return false;
    }
  }

  publicUser(row) {
    return { id: row.id, username: row.username, role: row.role };
  }

  validateCredentials(username, password) {
    if (!USERNAME_RE.test(String(username || ""))) {
      throw new AuthError(400, "invalid_username", "نام کاربری باید ۳ تا ۳۲ نویسه باشد: حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط.");
    }
    const pass = String(password || "");
    if (pass.length < MIN_PASSWORD || pass.length > MAX_PASSWORD) {
      throw new AuthError(400, "invalid_password", "رمز عبور باید حداقل ۱۰ و حداکثر ۲۰۰ نویسه باشد.");
    }
  }

  async setup({ setupCode, username, password }, meta = {}) {
    // Serialize concurrent setup attempts within this process.
    if (!this._setupLock) this._setupLock = Promise.resolve();
    const previous = this._setupLock;
    let release;
    this._setupLock = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      if (this.hasOwner()) {
        throw new AuthError(409, "already_setup", "حساب مدیر قبلاً ساخته شده است.");
      }
      // One-click cloud deploys can explicitly allow claiming the fresh
      // instance without a setup code. The default mode still requires it.
      if (this.config.setupMode !== "open") {
        const expected = String(this.config.setupToken || "");
        if (expected.length < 8 || !safeEqual(setupCode || "", expected)) {
          this.audit.log({ action: "auth.setup_failed", ip: meta.ip, details: { reason: "bad_setup_code" } });
          throw new AuthError(403, "bad_setup_code", "کد راه‌اندازی درست نیست.");
        }
      }
      this.validateCredentials(username, password);
      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();

      this.db.exec("BEGIN IMMEDIATE");
      try {
        if (this.hasOwner()) {
          this.db.exec("ROLLBACK");
          throw new AuthError(409, "already_setup", "حساب مدیر قبلاً ساخته شده است.");
        }
        let info;
        try {
          info = this.db
            .prepare("INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, 'owner', ?)")
            .run(String(username), passwordHash, now);
        } catch {
          this.db.exec("ROLLBACK");
          throw new AuthError(409, "already_setup", "حساب مدیر قبلاً ساخته شده است.");
        }
        const user = { id: Number(info.lastInsertRowid), username: String(username), role: "owner" };
        this.audit.log({ actor: user, action: "auth.setup", targetType: "user", targetId: user.id, ip: meta.ip });
        this.db.exec("COMMIT");
        return user;
      } catch (err) {
        try { this.db.exec("ROLLBACK"); } catch {}
        throw err;
      }
    } finally {
      release();
    }
  }

  checkLoginLimit(key) {
    const now = Date.now();
    const entry = this.failures.get(key);
    if (!entry || entry.resetAt <= now) {
      this.failures.delete(key);
      return;
    }
    if (entry.count >= LOGIN_MAX_FAILURES) {
      throw new AuthError(
        429,
        "rate_limited",
        "تلاش‌های ورود زیاد بود. کمی بعد دوباره امتحان کن.",
        Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      );
    }
  }

  addLoginFailure(key) {
    const now = Date.now();
    const entry = this.failures.get(key);
    if (!entry || entry.resetAt <= now) {
      this.failures.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    } else {
      entry.count += 1;
    }
  }

  async login({ username, password }, meta = {}) {
    const name = String(username || "").trim();
    const key = `${meta.ip || "unknown"}|${name.toLowerCase()}`;
    this.checkLoginLimit(key);

    const row = this.db.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE").get(name);
    const storedHash = row ? row.password_hash : await this.dummyHashPromise;
    const ok = await verifyPassword(String(password || ""), storedHash);

    if (!row || !ok || String(password || "").length > MAX_PASSWORD) {
      this.addLoginFailure(key);
      this.audit.log({
        actor: row ? { id: row.id, username: row.username } : null,
        action: "auth.login_failed",
        targetType: "user",
        targetId: row ? row.id : null,
        ip: meta.ip,
      });
      throw new AuthError(401, "invalid_credentials", "نام کاربری یا رمز عبور درست نیست.");
    }

    this.failures.delete(key);
    const now = new Date();
    const expires = new Date(now.getTime() + this.config.sessionTtlMs);
    const token = randomToken(32);
    this.db
      .prepare("INSERT INTO sessions (user_id, token_hash, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)")
      .run(row.id, hashToken(token), now.toISOString(), expires.toISOString(), meta.ip || null, String(meta.userAgent || "").slice(0, 200) || null);
    this.db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now.toISOString(), row.id);
    this.db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now.toISOString());

    const user = this.publicUser(row);
    this.audit.log({ actor: user, action: "auth.login", targetType: "user", targetId: user.id, ip: meta.ip });
    return { user, token, maxAgeSec: Math.floor(this.config.sessionTtlMs / 1000) };
  }

  getUserByToken(token) {
    if (!token) return null;
    const row = this.db
      .prepare(
        "SELECT u.id, u.username, u.role, s.token_hash, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?"
      )
      .get(hashToken(token));
    if (!row) return null;
    if (Date.parse(row.expires_at) <= Date.now()) {
      this.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(row.token_hash);
      return null;
    }
    return this.publicUser(row);
  }

  logout(token, meta = {}) {
    if (!token) return;
    const user = this.getUserByToken(token);
    this.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    if (user) this.audit.log({ actor: user, action: "auth.logout", targetType: "user", targetId: user.id, ip: meta.ip });
  }

  async changePassword(userId, currentPassword, newPassword, meta = {}) {
    const row = this.db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    if (!row) throw new AuthError(404, "user_not_found", "کاربر پیدا نشد.");
    const ok = await verifyPassword(String(currentPassword || ""), row.password_hash);
    if (!ok) throw new AuthError(401, "invalid_current_password", "رمز عبور فعلی درست نیست.");
    const pass = String(newPassword || "");
    if (pass.length < MIN_PASSWORD || pass.length > MAX_PASSWORD) {
      throw new AuthError(400, "invalid_password", "رمز عبور باید حداقل ۱۰ و حداکثر ۲۰۰ نویسه باشد.");
    }
    const passwordHash = await hashPassword(pass);
    this.db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
    const user = this.publicUser(row);
    this.audit.log({ actor: user, action: "auth.password_change", targetType: "user", targetId: user.id, ip: meta.ip });
    return { ok: true };
  }

  async changeUsername(userId, currentPassword, newUsername, meta = {}) {
    const row = this.db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
    if (!row) throw new AuthError(404, "user_not_found", "کاربر پیدا نشد.");
    const ok = await verifyPassword(String(currentPassword || ""), row.password_hash);
    if (!ok) throw new AuthError(401, "invalid_current_password", "رمز عبور فعلی درست نیست.");
    const name = String(newUsername || "").trim();
    if (!USERNAME_RE.test(name)) {
      throw new AuthError(400, "invalid_username", "نام کاربری باید ۳ تا ۳۲ نویسه باشد: حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط.");
    }
    const existing = this.db.prepare("SELECT id FROM users WHERE username = ? COLLATE NOCASE AND id != ?").get(name, userId);
    if (existing) throw new AuthError(409, "username_taken", "این نام کاربری قبلاً استفاده شده است.");
    this.db.prepare("UPDATE users SET username = ? WHERE id = ?").run(name, userId);
    const user = { id: row.id, username: name, role: row.role };
    this.audit.log({ actor: user, action: "auth.username_change", targetType: "user", targetId: user.id, ip: meta.ip });
    return { user };
  }
}
