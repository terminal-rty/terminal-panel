/** Audit log actions grouped into filter categories. Prefixes end with a dot. */
export const AUDIT_CATEGORIES = {
  auth: ["auth."],
  server: ["server."],
  xray: ["xray."],
  inbound: ["inbound."],
  user: ["user."],
  backup: ["backup."],
  setting: ["mode.", "setting."],
};

function mapRow(r) {
  let details = null;
  if (r.details_json) {
    try { details = JSON.parse(r.details_json); } catch { details = null; }
  }
  return {
    id: r.id,
    createdAt: r.created_at,
    actor: r.actor_username || "system",
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    ip: r.ip,
    details,
  };
}

function isoOrEmpty(value) {
  if (value === undefined || value === null || value === "") return "";
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString();
}

export class AuditService {
  constructor(db) {
    this.db = db;
  }

  log({ actor = null, action, targetType = null, targetId = null, ip = null, details = null }) {
    const cleanDetails = details ? JSON.stringify(details).slice(0, 2000) : null;
    this.db
      .prepare(
        "INSERT INTO audit_logs (created_at, actor_user_id, actor_username, action, target_type, target_id, ip, details_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        new Date().toISOString(),
        actor && actor.id ? actor.id : null,
        actor && actor.username ? actor.username : null,
        String(action),
        targetType,
        targetId === null || targetId === undefined ? null : String(targetId),
        ip,
        cleanDetails
      );
  }

  /** Paginated and filtered audit query. Unknown filter values are ignored safely. */
  query(options = {}) {
    const pageSize = Math.min(Math.max(parseInt(options.limit, 10) || 25, 1), 100);
    const page = Math.max(parseInt(options.page, 10) || 1, 1);
    const where = [];
    const params = [];

    const category = String(options.category || "").trim();
    const prefixes = AUDIT_CATEGORIES[category];
    if (prefixes) {
      where.push("(" + prefixes.map(() => "action LIKE ?").join(" OR ") + ")");
      for (const p of prefixes) params.push(p + "%");
    }

    const from = isoOrEmpty(options.from);
    if (from) {
      where.push("created_at >= ?");
      params.push(from);
    }
    const to = isoOrEmpty(options.to);
    if (to) {
      where.push("created_at <= ?");
      params.push(to);
    }

    const clause = where.length ? " WHERE " + where.join(" AND ") : "";
    const total = this.db.prepare("SELECT COUNT(*) AS count FROM audit_logs" + clause).get(...params).count;
    const totalPages = Math.max(Math.ceil(total / pageSize), 1);
    const safePage = Math.min(page, totalPages);
    const rows = this.db
      .prepare("SELECT * FROM audit_logs" + clause + " ORDER BY id DESC LIMIT ? OFFSET ?")
      .all(...params, pageSize, (safePage - 1) * pageSize);

    return {
      logs: rows.map(mapRow),
      total,
      page: safePage,
      pageSize,
      totalPages,
      hasMore: safePage < totalPages,
    };
  }

  /** Backward-compatible list: returns the newest N rows as an array. */
  list(limit = 50) {
    const n = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
    const rows = this.db.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?").all(n);
    return rows.map(mapRow);
  }
}
