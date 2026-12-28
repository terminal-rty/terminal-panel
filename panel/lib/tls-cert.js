import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { domainToASCII } from "node:url";

// Minimal DER encoder for a self-signed X.509 v3 certificate. Keeping this in
// Node's built-in crypto avoids requiring an openssl binary on Node.js/egg
// hosting where only Node and a writable data directory are guaranteed.
function derLength(length) {
  if (length < 0x80) return Buffer.from([length]);
  const bytes = [];
  let value = length;
  while (value > 0) {
    bytes.unshift(value & 0xff);
    value = Math.floor(value / 256);
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function der(tag, content) {
  const body = Buffer.isBuffer(content) ? content : Buffer.concat(content);
  return Buffer.concat([Buffer.from([tag]), derLength(body.length), body]);
}

function derSequence(...items) {
  return der(0x30, items);
}

function derSet(...items) {
  return der(0x31, items);
}

function derInteger(value) {
  let bytes;
  if (Buffer.isBuffer(value)) bytes = Buffer.from(value);
  else {
    const out = [];
    let n = Number(value);
    if (n === 0) out.push(0);
    while (n > 0) {
      out.unshift(n & 0xff);
      n = Math.floor(n / 256);
    }
    bytes = Buffer.from(out);
  }
  if (bytes[0] & 0x80) bytes = Buffer.concat([Buffer.from([0]), bytes]);
  return der(0x02, bytes);
}

function derOid(oid) {
  const parts = String(oid)
    .split(".")
    .map((part) => Number(part));
  const out = [40 * parts[0] + parts[1]];
  for (let i = 2; i < parts.length; i += 1) {
    let value = parts[i];
    const encoded = [value & 0x7f];
    value = Math.floor(value / 128);
    while (value > 0) {
      encoded.unshift((value & 0x7f) | 0x80);
      value = Math.floor(value / 128);
    }
    out.push(...encoded);
  }
  return der(0x06, Buffer.from(out));
}

function derUtf8(value) {
  return der(0x0c, Buffer.from(String(value), "utf8"));
}

function derUtcTime(date) {
  const text = date.toISOString().replace(/[-:T]/g, "").slice(2, 14) + "Z";
  return der(0x17, Buffer.from(text, "ascii"));
}

function derBoolean(value) {
  return der(0x01, Buffer.from([value ? 0xff : 0]));
}

function derOctetString(value) {
  return der(0x04, value);
}

function derBitString(value, unusedBits = 0) {
  return der(0x03, Buffer.concat([Buffer.from([unusedBits]), value]));
}

function pemEncode(label, derBytes) {
  const base64 = derBytes.toString("base64");
  const lines = [];
  for (let i = 0; i < base64.length; i += 64) lines.push(base64.slice(i, i + 64));
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

function ipv4Bytes(value) {
  const parts = String(value).split(".");
  if (parts.length !== 4) return null;
  const bytes = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const number = Number(part);
    if (number < 0 || number > 255) return null;
    bytes.push(number);
  }
  return Buffer.from(bytes);
}

function ipv6Bytes(value) {
  const text = String(value).toLowerCase().split("%")[0];
  if (!text.includes(":") || text.includes(".")) return null;
  if (text.indexOf("::") !== text.lastIndexOf("::")) return null;
  const hasDouble = text.includes("::");
  const [headRaw, tailRaw] = hasDouble ? text.split("::") : [text, null];
  const parseGroups = (groups) => {
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
    return groups.map((group) => parseInt(group, 16));
  };
  const head = parseGroups(headRaw ? headRaw.split(":") : []);
  if (!head) return null;
  let groups;
  if (hasDouble) {
    const tail = parseGroups(tailRaw ? tailRaw.split(":") : []);
    if (!tail) return null;
    if (head.length + tail.length >= 8) return null;
    groups = [...head, ...Array(8 - head.length - tail.length).fill(0), ...tail];
  } else {
    if (head.length !== 8) return null;
    groups = head;
  }
  const buffer = Buffer.alloc(16);
  groups.forEach((group, index) => buffer.writeUInt16BE(group, index * 2));
  return buffer;
}

function buildSubjectAltName(hosts) {
  const entries = new Map();
  const addDns = (name) => {
    const key = "dns:" + name;
    if (!entries.has(key)) entries.set(key, der(0x82, Buffer.from(name, "ascii")));
  };
  const addIp = (bytes) => {
    const key = "ip:" + bytes.toString("hex");
    if (!entries.has(key)) entries.set(key, der(0x87, bytes));
  };
  addDns("localhost");
  addIp(Buffer.from([127, 0, 0, 1]));
  const list = Array.isArray(hosts) ? hosts : [];
  let added = 0;
  for (const raw of list) {
    if (added >= 32) break;
    const value = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, "")
      .replace(/\.$/, "");
    if (!value || value.length > 253) continue;
    const version = net.isIP(value);
    if (version === 4) {
      const bytes = ipv4Bytes(value);
      if (bytes) { addIp(bytes); added += 1; }
      continue;
    }
    if (version === 6) {
      const bytes = ipv6Bytes(value);
      if (bytes) { addIp(bytes); added += 1; }
      continue;
    }
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i.test(value)) {
      continue;
    }
    const ascii = domainToASCII(value);
    if (!ascii || ascii.length > 253) continue;
    addDns(ascii);
    added += 1;
  }
  return derSequence(...entries.values());
}

/** Generate a self-signed P-256 TLS certificate and key in memory. */
export function generateSelfSignedCertificate(options = {}) {
  const commonName = String(options.commonName || "TERMINAL Panel");
  const days = Number.isFinite(Number(options.days)) ? Number(options.days) : 3650;
  const now = options.now instanceof Date ? options.now : new Date();
  const notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const notAfter = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const spki = publicKey.export({ type: "spki", format: "der" });
  const keyPem = privateKey.export({ type: "pkcs8", format: "pem" });

  const serialBytes = crypto.randomBytes(16);
  serialBytes[0] &= 0x7f;
  if (serialBytes[0] === 0) serialBytes[0] = 1;

  const sha256WithEcdsa = derSequence(derOid("1.2.840.10045.4.3.2"));
  const name = derSequence(
    derSet(derSequence(derOid("2.5.4.3"), derUtf8(commonName)))
  );

  const basicConstraints = derSequence(); // CA:FALSE
  const keyUsage = derBitString(Buffer.from([0x80]), 7); // digitalSignature
  const extendedKeyUsage = derSequence(derOid("1.3.6.1.5.5.7.3.1")); // serverAuth
  // localhost/127.0.0.1 are always present; callers can add the public IP or
  // domain so a self-signed certificate matches the address clients use.
  const subjectAltName = buildSubjectAltName(options.hosts);

  const extension = (oid, critical, value) =>
    derSequence(
      derOid(oid),
      ...(critical ? [derBoolean(true)] : []),
      derOctetString(value)
    );

  const extensions = der(0xa3, derSequence(
    extension("2.5.29.19", true, basicConstraints),
    extension("2.5.29.15", true, keyUsage),
    extension("2.5.29.37", false, extendedKeyUsage),
    extension("2.5.29.17", false, subjectAltName)
  ));

  const tbsCertificate = derSequence(
    der(0xa0, derInteger(2)), // v3
    derInteger(serialBytes),
    sha256WithEcdsa,
    name, // issuer
    derSequence(derUtcTime(notBefore), derUtcTime(notAfter)),
    name, // subject
    spki,
    extensions
  );

  const signature = crypto.sign("sha256", tbsCertificate, privateKey);
  const certificate = derSequence(
    tbsCertificate,
    sha256WithEcdsa,
    derBitString(signature)
  );

  return {
    cert: pemEncode("CERTIFICATE", certificate),
    key: keyPem,
  };
}

/** Best-effort 0600 for the generated private pair; never fails startup. */
function restrictFileMode(filePath) {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    /* best effort on filesystems without POSIX permissions */
  }
}

function readExistingPair(certPath, keyPath) {
  restrictFileMode(certPath);
  restrictFileMode(keyPath);
  return {
    cert: fs.readFileSync(certPath, "utf8"),
    key: fs.readFileSync(keyPath, "utf8"),
    certPath,
    keyPath,
    generated: false,
  };
}

function sleepSync(ms) {
  const signal = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(signal, 0, 0, ms);
}

function lockOwnerAlive(lockDir) {
  try {
    const raw = fs.readFileSync(path.join(lockDir, "pid"), "utf8").trim();
    const pid = Number(raw);
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch (err) {
      return Boolean(err && err.code === "EPERM");
    }
  } catch {
    // A lock directory that never got its pid file is only considered fresh
    // for a short grace period while the owner is writing it.
    try {
      return Date.now() - fs.statSync(lockDir).mtimeMs < 2000;
    } catch {
      return false;
    }
  }
}

function acquirePairLock(dir) {
  const lockDir = path.join(dir, ".self-signed.lock");
  const deadline = Date.now() + 5000;
  while (true) {
    try {
      fs.mkdirSync(lockDir, { mode: 0o700 });
      try {
        fs.writeFileSync(path.join(lockDir, "pid"), String(process.pid) + "\n", { mode: 0o600 });
      } catch {
        /* lock directory itself is the guard */
      }
      return lockDir;
    } catch (err) {
      if (!err || err.code !== "EEXIST") throw err;
      if (!lockOwnerAlive(lockDir)) {
        try {
          fs.rmSync(lockDir, { recursive: true, force: true });
        } catch {
          /* another process may have removed it */
        }
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error(
          `Timed out waiting for another process to generate the TLS certificate in ${dir}.`
        );
      }
      sleepSync(25);
    }
  }
}

function removeStaleTempFiles(dir, certPath, keyPath) {
  const prefixes = [path.basename(certPath) + ".tmp-", path.basename(keyPath) + ".tmp-"];
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!prefixes.some((prefix) => entry.startsWith(prefix))) continue;
    try {
      fs.unlinkSync(path.join(dir, entry));
    } catch {
      /* best effort cleanup of a crashed generator's temp files */
    }
  }
}

/**
 * Load an existing self-signed certificate/key pair from a data directory, or
 * create both once with private permissions. A half-present pair is rejected
 * instead of silently replacing a certificate clients may already trust.
 * Generation is serialized with a lock directory so two starts cannot publish
 * a mismatched cert/key pair.
 */
export function ensureSelfSignedCertificate(dir, options = {}) {
  const certPath = path.join(dir, "cert.pem");
  const keyPath = path.join(dir, "key.pem");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dir, 0o700);
  } catch {
    /* best effort */
  }

  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    return readExistingPair(certPath, keyPath);
  }

  const lockDir = acquirePairLock(dir);
  try {
    // Another process may have finished while we waited for the lock.
    const certExists = fs.existsSync(certPath);
    const keyExists = fs.existsSync(keyPath);
    if (certExists && keyExists) {
      return readExistingPair(certPath, keyPath);
    }
    if (certExists || keyExists) {
      throw new Error(
        `TLS certificate pair is incomplete in ${dir}. Restore both cert.pem and key.pem, or remove both to generate a new self-signed pair.`
      );
    }

    removeStaleTempFiles(dir, certPath, keyPath);
    const pair = generateSelfSignedCertificate(options);
    const suffix = `.tmp-${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
    const tmpKey = keyPath + suffix;
    const tmpCert = certPath + suffix;
    let publishedKey = false;
    let publishedCert = false;
    try {
      fs.writeFileSync(tmpKey, pair.key, { mode: 0o600, flag: "wx" });
      fs.writeFileSync(tmpCert, pair.cert, { mode: 0o600, flag: "wx" });
      fs.renameSync(tmpKey, keyPath);
      publishedKey = true;
      fs.renameSync(tmpCert, certPath);
      publishedCert = true;
    } catch (err) {
      for (const file of [tmpKey, tmpCert]) {
        try {
          fs.unlinkSync(file);
        } catch {
          /* ignore */
        }
      }
      // Do not leave a half pair behind from our own failed publish.
      if (publishedKey && !publishedCert) {
        try {
          fs.unlinkSync(keyPath);
        } catch {
          /* ignore */
        }
      }
      throw err;
    }
    return {
      cert: pair.cert,
      key: pair.key,
      certPath,
      keyPath,
      generated: true,
    };
  } finally {
    try {
      fs.rmSync(lockDir, { recursive: true, force: true });
    } catch {
      /* best effort lock cleanup */
    }
  }
}
