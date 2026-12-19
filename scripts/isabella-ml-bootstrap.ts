// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
//
// Genera claves Ed25519 locales, un archivo de entorno con permisos 0600 y un
// AIBOM de ejemplo firmado y verificado. No escribe en la base de datos: la
// persistencia pertenece al worker/gobernanza y requiere migraciones aplicadas
// más PostgreSQL real, que este script no toca.
//
// Uso: node --experimental-strip-types scripts/isabella-ml-bootstrap.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import {
  buildAibomDocument, generateEd25519KeyPair, importPrivateKeyB64, importPublicKeyB64, keyIdOf, sha256Hex, signAibom, verifyAibom,
} from "../lib/isabella/aibom-generator.ts";

const dir = ".isabella-local";
mkdirSync(dir, { recursive: true, mode: 0o700 });
mkdirSync("manifests", { recursive: true });

const lines: string[] = [
  "# Generado por isabella-ml-bootstrap. NO subir a git.",
  "# Coincide con manifests/tamv-heptafederation-ml.env.example; secretos locales, no usar en producción sin custodia.",
  "TAMV_ISABELLA_FEDERATED_EXECUTION=true",
  "ISABELLA_AUDIENCE=isabella-api",
  `ISABELLA_GRANTS_JSON=${JSON.stringify([
    { actorId: "svc:f3-worker", operation: "RETRAINING", modelId: "*", expiresAt: null },
    { actorId: "svc:f3-worker", operation: "ROLLBACK", modelId: "*", expiresAt: null },
    { actorId: "svc:f3-worker", operation: "AIBOM_REGISTER", modelId: "*", expiresAt: null },
  ])}`,
  "ISABELLA_PROHIBITED_OPERATIONS=",
];
const pair = (prefix: string): ReturnType<typeof generateEd25519KeyPair> => {
  const k = generateEd25519KeyPair();
  lines.push(`${prefix}_PRIVATE_KEY_B64=${k.privateKeyB64}`, `${prefix}_PUBLIC_KEY_B64=${k.publicKeyB64}`);
  return k;
};

const aibomKeys = pair("ISABELLA_AIBOM");
pair("ISABELLA_WATERMARK");
pair("TAMV_PASS");
pair("MSR_V2_SIGNING");
for (let i = 1; i <= 7; i++) pair(`TAMV_F${i}_NODE`);
lines.push(`ISABELLA_WATERMARK_MASTER_SECRET_B64=${randomBytes(32).toString("base64")}`);
writeFileSync(`${dir}/tamv-heptafederation-ml.env.local`, `${lines.join("\n")}\n`, { mode: 0o600 });

const priv = importPrivateKeyB64(aibomKeys.privateKeyB64);
const pub = importPublicKeyB64(aibomKeys.publicKeyB64);
const weightsSha = sha256Hex("isabella-bootstrap-sample-weights");
const doc = buildAibomDocument({
  modelName: "isabella-core", modelVersion: "0.0.1-bootstrap", weightsSha256: weightsSha,
  architecture: "extractive-hybrid", license: "Proprietary-TAMV-Isabella-Core", domain: "territorial-governance",
  hyperparameters: { note: "bootstrap-sample" },
  datasets: [{ name: "bootstrap-sample", version: "0", digestSha256: sha256Hex("bootstrap-dataset"), recordCount: 0, piiStatus: "NONE", license: "CC-BY-4.0" }],
  createdBy: "TAMV Open Science Lab", createdAtIso: new Date().toISOString(), federationDomain: "F5_COGNITIVE_SYSTEMS",
  nodeId: "bootstrap", nonce: randomBytes(12).toString("hex"), msrTransactionId: null,
});
const signed = signAibom(doc, priv);
const check = verifyAibom(signed, new Map([[keyIdOf(pub), pub]]), weightsSha);
if (!check.valid) throw new Error(`AIBOM de bootstrap inválido: ${check.reasons.join(",")}`);
writeFileSync("manifests/isabella-ml-aibom.template.json", `${JSON.stringify(signed, null, 2)}\n`);
console.log(`Claves y AIBOM verificado escritos. signerKeyId=${signed.signerKeyId}`);
