import crypto from "node:crypto";
import ssh2 from "ssh2";

const { Server, utils } = ssh2;

/** Generate an ed25519 key pair in OpenSSH format for local tests only. */
export function makeKeyPair() {
  return utils.generateKeyPairSync("ed25519");
}

function sameSecret(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/**
 * Local SSH simulator built on ssh2's Server class.
 * It listens on 127.0.0.1 only and never touches a real server.
 *
 * options.users: { [username]: { password?, publicKey? } }
 * options.exec: optional (command) => { stdout?, stderr?, exitCode? }
 * options.hangAuth: when true, accepts TCP but never finishes the handshake.
 */
export async function startSshSim(options = {}) {
  const hostKey = options.hostKey || makeKeyPair().private;
  const users = options.users || {};
  const commands = [];
  const inputs = [];
  const state = { connections: 0, authFailures: 0 };

  const server = new Server({ hostKeys: [hostKey] }, (client) => {
    state.connections += 1;
    client.on("error", () => {});
    client.on("authentication", (ctx) => {
      const user = users[ctx.username];
      if (!user) {
        state.authFailures += 1;
        return ctx.reject(["password", "publickey"]);
      }
      if (ctx.method === "password" && typeof user.password === "string") {
        if (sameSecret(ctx.password, user.password)) return ctx.accept();
        state.authFailures += 1;
        return ctx.reject(["password", "publickey"]);
      }
      if (ctx.method === "publickey" && user.publicKey) {
        const parsed = utils.parseKey(user.publicKey);
        const key = Array.isArray(parsed) ? parsed[0] : parsed;
        const ok =
          key &&
          !(key instanceof Error) &&
          ctx.key.algo === key.type &&
          ctx.key.data.equals(key.getPublicSSH()) &&
          (!ctx.signature || key.verify(ctx.blob, ctx.signature, ctx.hashAlgo) === true);
        if (ok) return ctx.accept();
        state.authFailures += 1;
        return ctx.reject(["password", "publickey"]);
      }
      state.authFailures += 1;
      return ctx.reject(["password", "publickey"]);
    });
    client.on("ready", () => {
      client.on("session", (accept) => {
        const session = accept();
        session.on("exec", (acceptExec, reject, info) => {
          const stream = acceptExec();
          const chunks = [];
          let done = false;
          // Wait for the client to close stdin, then run the handler with the received input.
          const run = () => {
            if (done) return;
            done = true;
            const script = Buffer.concat(chunks).toString("utf8");
            commands.push(info.command);
            inputs.push(script);
            const result = (options.exec && options.exec(info.command, { input: script })) || {};
            if (result.stderr) stream.stderr.write(result.stderr);
            if (result.stdout !== undefined) stream.write(result.stdout);
            stream.exit(result.exitCode === undefined ? 0 : result.exitCode);
            stream.end();
          };
          stream.on("data", (chunk) => chunks.push(chunk));
          stream.on("end", run);
          stream.on("error", () => {});
        });
      });
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port || 0, "127.0.0.1", resolve);
  });

  return {
    port: server.address().port,
    hostKey,
    commands,
    inputs,
    state,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/** A TCP server that accepts connections and sends no data. Used for timeout tests. */
export async function startSilentServer() {
  const net = await import("node:net");
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    port: server.address().port,
    close: () =>
      new Promise((resolve) => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      }),
  };
}
