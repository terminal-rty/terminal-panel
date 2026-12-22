import crypto from "node:crypto";

const PKCS8_X25519_PREFIX = Buffer.from("302e020100300506032b656e04220420", "hex");

export function generateRealityKeys() {
  const { privateKey } = crypto.generateKeyPairSync("x25519");
  const der = privateKey.export({ format: "der", type: "pkcs8" });
  if (!der.subarray(0, PKCS8_X25519_PREFIX.length).equals(PKCS8_X25519_PREFIX)) {
    throw new Error("Unexpected X25519 key format.");
  }
  const raw = Buffer.from(der.subarray(der.length - 32));
  const encoded = raw.toString("base64url");
  return { privateKey: encoded, publicKey: derivePublicKey(encoded) };
}

export function derivePublicKey(privateKeyBase64Url) {
  const raw = Buffer.from(String(privateKeyBase64Url || ""), "base64url");
  if (raw.length !== 32) throw new Error("Invalid X25519 private key.");
  const key = crypto.createPrivateKey({
    key: Buffer.concat([PKCS8_X25519_PREFIX, raw]),
    format: "der",
    type: "pkcs8",
  });
  const spki = crypto.createPublicKey(key).export({ format: "der", type: "spki" });
  if (spki.length !== 44) throw new Error("Unexpected X25519 public key format.");
  return Buffer.from(spki.subarray(spki.length - 32)).toString("base64url");
}

export function buildVlessLink({
  host,
  port,
  uuid,
  publicKey,
  shortId,
  sni,
  flow = "xtls-rprx-vision",
  fingerprint = "chrome",
  label = "TERMINAL AUTO",
}) {
  const params = new URLSearchParams({
    encryption: "none",
    flow,
    security: "reality",
    sni,
    fp: fingerprint,
    pbk: publicKey,
    sid: shortId,
    type: "tcp",
  });
  const hostPart = String(host).includes(":") ? `[${host}]` : String(host);
  return `vless://${uuid}@${hostPart}:${port}?${params.toString()}#${encodeURIComponent(label)}`;
}
