#!/usr/bin/env node
import { generateKeyPairSync, createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const nodeId = process.argv[2]?.trim() ?? "";
const outputDirectory = resolve(process.argv[3] ?? "./secrets/federation-nodes");
if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(nodeId)) {
  process.stderr.write("Uso: node scripts/generate-identity.mjs <node-id> [directorio-seguro]\n");
  process.exit(2);
}

mkdirSync(outputDirectory, { recursive: true, mode: 0o700 });
const privatePath = join(outputDirectory, nodeId + ".ed25519.pem");

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const privatePem = privateKey.export({ format: "pem", type: "pkcs8" });
const publicDer = publicKey.export({ format: "der", type: "spki" });
const rawPublicKey = publicDer.subarray(publicDer.length - 32);
if (rawPublicKey.length !== 32) throw new Error("PUBLIC_KEY_EXPORT_INVALID");

try {
  writeFileSync(privatePath, privatePem, { mode: 0o600, flag: "wx" });
} catch (error) {
  if (error && typeof error === "object" && "code" in error && error.code === "EEXIST") {
    process.stderr.write("El archivo de clave privada ya existe; no se sobrescribirá.\n");
    process.exit(3);
  }
  throw error;
}
const publicKeyBase64url = rawPublicKey.toString("base64url");
const keyThumbprint = createHash("sha256").update(rawPublicKey).digest("hex");

process.stdout.write(JSON.stringify({
  nodeId,
  publicKey: publicKeyBase64url,
  keyThumbprint,
  privateKeyFile: privatePath,
  registrationEndpoint: "POST /api/v1/federation/nodes",
  warning: "Registra publicKey en TAMV. Nunca compartas ni subas privateKeyFile.",
}, null, 2) + "\n");
