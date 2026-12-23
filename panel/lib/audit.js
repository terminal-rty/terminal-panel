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

  list(limit = 50) {
    const n = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);
    const rows = this.db.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?").all(n);
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      actor: r.actor_username || "system",
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      ip: r.ip,
      details: r.details_json ? JSON.parse(r.details_json) : null,
    }));
  }
}
