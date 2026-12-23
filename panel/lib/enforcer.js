/**
 * Applies volume and expiry limits to the real Xray core.
 *
 * Expired users and users whose traffic reached their quota are disabled in
 * the database, removed from the inbound config and pushed to the server with
 * the normal apply script, so Xray stops accepting them.
 */
export class Enforcer {
  constructor({ users, xray, config, audit }) {
    this.users = users;
    this.xray = xray;
    this.config = config;
    this.audit = audit;
    this.timer = null;
    this.running = false;
  }

  start() {
    const interval = Number(this.config.enforceIntervalMs) || 0;
    if (interval <= 0 || this.timer) return;
    this.timer = setInterval(() => {
      this.runOnce().catch((err) => {
        console.error("[panel] enforcement tick failed:", err && err.message ? err.message : err);
      });
    }, interval);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async runOnce() {
    if (this.running) return { skipped: true, expired: 0, quotaDisabled: 0, applied: [] };
    this.running = true;
    try {
      const nowIso = new Date().toISOString();
      const serversToApply = new Set();
      let expired = 0;
      let quotaDisabled = 0;

      // 1. Expiry: disable every active user whose expiry time has passed.
      for (const row of this.users.enabledUsersWithExpiryAtOrBefore(nowIso)) {
        this.users.disableForEnforcement(row, "expired", nowIso);
        serversToApply.add(row.server_id);
        expired += 1;
      }

      // 2. Quota: poll Xray stats per server that has active quota users.
      const quotaUsers = this.users.enabledUsersWithQuota();
      const byServer = new Map();
      for (const row of quotaUsers) {
        if (!byServer.has(row.server_id)) byServer.set(row.server_id, []);
        byServer.get(row.server_id).push(row);
      }
      for (const [serverId, rows] of byServer) {
        let usage;
        try {
          usage = await this.xray.collectUsage(serverId, { username: "system" }, null);
        } catch {
          continue; // server offline: try again on the next tick
        }
        for (const [email, delta] of usage) {
          const total = Number(delta.up || 0) + Number(delta.down || 0);
          if (total > 0) this.users.addUsageByEmail(email, total, nowIso);
        }
        let changed = false;
        for (const listRow of rows) {
          const fresh = this.users.rawUserRow(listRow.id);
          if (!fresh || !fresh.enabled || fresh.quota_bytes === null) continue;
          if (Number(fresh.used_bytes) >= Number(fresh.quota_bytes)) {
            this.users.disableForEnforcement(fresh, "quota", nowIso);
            quotaDisabled += 1;
            changed = true;
          }
        }
        if (changed) serversToApply.add(serverId);
      }

      // 3. Push the updated client lists to the servers.
      const applied = [];
      for (const serverId of serversToApply) {
        try {
          const result = await this.xray.applyServerConfig(serverId, { username: "system" }, null, { internal: true });
          if (result && result.ok) applied.push(serverId);
        } catch {
          /* server offline or policy blocked: the DB state still keeps the user disabled */
        }
      }
      return { skipped: false, expired, quotaDisabled, applied };
    } finally {
      this.running = false;
    }
  }
}
