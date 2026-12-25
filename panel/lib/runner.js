/**
 * Routes server operations to the SSH runner or the local host runner.
 * Both runners return sessions with exec(command, options) and close().
 */
export class RunnerService {
  constructor(servers, ssh, local) {
    this.servers = servers;
    this.ssh = ssh;
    this.local = local;
  }

  async openSession(serverId, meta = {}) {
    const server = this.servers.get(serverId);
    if (server.transport === "local") return this.local.openSession(serverId, meta);
    return this.ssh.openSession(serverId, meta);
  }

  async testConnection(serverId, actor, ip) {
    const server = this.servers.get(serverId);
    if (server.transport === "local") return this.local.testConnection(serverId, actor, ip);
    return this.ssh.testConnection(serverId, actor, ip);
  }
}
