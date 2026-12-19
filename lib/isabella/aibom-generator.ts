// Isabella AIBOM generator — deterministic SPDX 3.0.1 JSON-LD manifests and Ed25519 signatures.
// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
  type KeyObject,
} from "node:crypto";
import { createReadStream } from "node:fs";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export const ATTRIBUTION = "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses";
export const SPDX_SPEC_VERSION = "3.0.1";
export const SPDX_CONTEXT = "https://spdx.org/rdf/3.0.1/spdx-context.jsonld";

const HEX64 = /^[0-9a-f]{64}$/;

export function isHex64(value: string): boolean {
  return HEX64.test(value);
}

export function sha256Hex(data: Uint8Array | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export async function sha256FileHex(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest("hex");
}

export function merkleRootHex(leafHexes: readonly string[]): string {
  if (leafHexes.length === 0) return sha256Hex("");
  let level: Buffer[] = leafHexes.map((h) => {
    if (!isHex64(h)) throw new RangeError("Hoja Merkle inválida: se esperaba SHA-256 hex en minúsculas");
    return createHash("sha256").update(Buffer.concat([Buffer.from([0x00]), Buffer.from(h, "hex")])).digest();
  });
  while (level.length > 1) {
    const next: Buffer[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i] as Buffer;
      const right = (level[i + 1] ?? left) as Buffer;
      next.push(createHash("sha256").update(Buffer.concat([Buffer.from([0x01]), left, right])).digest());
    }
    level = next;
  }
  return (level[0] as Buffer).toString("hex");
}

/**
 * Deterministic canonical JSON with lexicographically sorted object keys.
 * This is the repository's canonicalization rule for AIBOM signing; it is not
 * claimed to be a full RFC 8785/JCS implementation (number/string edge profiles
 * and Unicode normalization require separate conformance vectors).
 */
export function canonicalize(value: JsonValue): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError("Número no finito no canonicalizable");
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalize(v)).join(",")}]`;
  const keys = Object.keys(value).sort();
  const parts: string[] = [];
  for (const k of keys) {
    const v = value[k];
    if (v === undefined) throw new TypeError(`Valor undefined en clave "${k}"`);
    parts.push(`${JSON.stringify(k)}:${canonicalize(v)}`);
  }
  return `{${parts.join(",")}}`;
}

export interface KeyPairB64 {
  readonly publicKeyB64: string;
  readonly privateKeyB64: string;
}

export function generateEd25519KeyPair(): KeyPairB64 {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    publicKeyB64: publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    privateKeyB64: privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"),
  };
}

export function importPrivateKeyB64(b64: string): KeyObject {
  const key = createPrivateKey({ key: Buffer.from(b64, "base64"), format: "der", type: "pkcs8" });
  if (key.asymmetricKeyType !== "ed25519") throw new TypeError("La clave privada no es Ed25519");
  return key;
}

export function importPublicKeyB64(b64: string): KeyObject {
  const key = createPublicKey({ key: Buffer.from(b64, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "ed25519") throw new TypeError("La clave pública no es Ed25519");
  return key;
}

export function keyIdOf(publicKey: KeyObject): string {
  return sha256Hex(publicKey.export({ type: "spki", format: "der" }));
}

export interface AibomDatasetInput {
  readonly name: string;
  readonly version: string;
  readonly digestSha256: string;
  readonly recordCount: number;
  readonly piiStatus: "NONE" | "SCRUBBED" | "PRESENT";
  readonly license: string;
}

export interface AibomInput {
  readonly modelName: string;
  readonly modelVersion: string;
  readonly weightsSha256: string;
  readonly architecture: string;
  readonly license: string;
  readonly domain: string;
  readonly hyperparameters: Readonly<Record<string, string | number | boolean>>;
  readonly datasets: readonly AibomDatasetInput[];
  readonly createdBy: string;
  readonly createdAtIso: string;
  readonly federationDomain: string;
  readonly nodeId: string;
  readonly nonce: string;
  readonly msrTransactionId: string | null;
  readonly svpBundleDigest?: string | null;
}

export type SpdxAibomDocument = JsonObject;

export interface SignedAibom {
  readonly document: SpdxAibomDocument;
  readonly canonicalSha256: string;
  readonly signature: string;
  readonly signerKeyId: string;
  readonly algorithm: "Ed25519";
}

export interface AibomVerification {
  readonly valid: boolean;
  readonly reasons: readonly string[];
  readonly payloadHash: string | null;
  readonly weightsSha256: string | null;
  readonly signerKeyId: string | null;
}

function sha256Verified(hash: string): JsonValue {
  return [{ type: "Hash", algorithm: "sha256", hashValue: hash }];
}

function assertNoControlChars(field: string, value: string): void {
  if (/[\r\n\u0000-\u001f\u007f]/u.test(value)) throw new RangeError(`${field} contiene caracteres de control`);
}

function assertInput(input: AibomInput): void {
  if (!isHex64(input.weightsSha256)) throw new RangeError("weightsSha256 inválido");
  if (!input.modelName || !input.modelVersion) throw new RangeError("modelName/modelVersion requeridos");
  if (!input.nonce) throw new RangeError("nonce requerido");
  if (Number.isNaN(Date.parse(input.createdAtIso))) throw new RangeError("createdAtIso inválido");
  if (input.svpBundleDigest != null && !isHex64(input.svpBundleDigest)) {
    throw new RangeError("svpBundleDigest debe ser SHA-256 hex en minúsculas de 64 caracteres");
  }
  for (const [field, value] of [
    ["modelName", input.modelName],
    ["modelVersion", input.modelVersion],
    ["architecture", input.architecture],
    ["license", input.license],
    ["domain", input.domain],
    ["createdBy", input.createdBy],
    ["federationDomain", input.federationDomain],
    ["nodeId", input.nodeId],
    ["nonce", input.nonce],
    ["msrTransactionId", input.msrTransactionId ?? ""],
  ] as const) {
    assertNoControlChars(field, value);
  }
  if (input.license.includes("svp=")) throw new RangeError("license no puede contener el marcador svp=");
  for (const d of input.datasets) {
    if (!isHex64(d.digestSha256)) throw new RangeError(`digest de dataset inválido: ${d.name}`);
    if (!Number.isInteger(d.recordCount) || d.recordCount < 0) throw new RangeError(`recordCount inválido: ${d.name}`);
    assertNoControlChars("dataset.name", d.name);
    assertNoControlChars("dataset.version", d.version);
    assertNoControlChars("dataset.license", d.license);
  }
}

export function buildAibomDocument(input: AibomInput): SpdxAibomDocument {
  assertInput(input);
  const base = `urn:tamv:isabella:aibom:${encodeURIComponent(input.modelName)}:${encodeURIComponent(input.modelVersion)}:${input.weightsSha256.slice(0, 16)}`;
  const creationId = `${base}#creation`;
  const agentId = `${base}#agent`;
  const modelId = `${base}#model`;
  const docId = `${base}#document`;

  const hyper: JsonValue[] = Object.keys(input.hyperparameters)
    .sort()
    .map((k) => ({ type: "DictionaryEntry", key: k, value: String(input.hyperparameters[k]) }));

  const datasetNodes: JsonObject[] = input.datasets.map((d, i) => ({
    type: "dataset_DatasetPackage",
    spdxId: `${base}#dataset-${i}`,
    creationInfo: creationId,
    name: d.name,
    software_packageVersion: d.version,
    software_primaryPurpose: "data",
    dataset_datasetType: ["text"],
    dataset_datasetSize: d.recordCount,
    dataset_dataPreprocessing: [d.piiStatus === "SCRUBBED" ? "PII scrubbed" : d.piiStatus === "NONE" ? "No PII" : "Contains PII"],
    dataset_confidentialityLevel: d.piiStatus === "PRESENT" ? "red" : "clear",
    verifiedUsing: sha256Verified(d.digestSha256),
    comment: `Licencia declarada: ${d.license}`,
  }));

  const relationships: JsonObject[] = datasetNodes.map((n, i) => ({
    type: "Relationship",
    spdxId: `${base}#rel-${i}`,
    creationInfo: creationId,
    from: modelId,
    relationshipType: "trainedOn",
    to: [n["spdxId"] as string],
  }));

  const graph: JsonObject[] = [
    {
      type: "CreationInfo",
      "@id": creationId,
      specVersion: SPDX_SPEC_VERSION,
      created: new Date(input.createdAtIso).toISOString(),
      createdBy: [agentId],
      comment: `${ATTRIBUTION} | domain=${input.federationDomain} | node=${input.nodeId} | nonce=${input.nonce}`,
    },
    { type: "Organization", spdxId: agentId, creationInfo: creationId, name: input.createdBy },
    {
      type: "ai_AIPackage",
      spdxId: modelId,
      creationInfo: creationId,
      name: input.modelName,
      software_packageVersion: input.modelVersion,
      software_primaryPurpose: "model",
      ai_autonomyType: "no",
      ai_domain: [input.domain],
      ai_typeOfModel: [input.architecture],
      ai_hyperparameter: hyper,
      ai_modelDataPreprocessing: ["tamv-signed-ingestion"],
      verifiedUsing: sha256Verified(input.weightsSha256),
      comment: [
        `Licencia declarada: ${input.license}`,
        input.msrTransactionId ? `msr=${input.msrTransactionId}` : null,
        input.svpBundleDigest ? `svp=${input.svpBundleDigest}` : null,
      ].filter((s): s is string => s !== null).join(" | "),
    },
    ...datasetNodes,
    ...relationships,
    {
      type: "SpdxDocument",
      spdxId: docId,
      creationInfo: creationId,
      name: `AIBOM ${input.modelName} ${input.modelVersion}`,
      profileConformance: ["core", "software", "ai", "dataset"],
      rootElement: [modelId],
      comment: ATTRIBUTION,
    },
  ];

  return { "@context": SPDX_CONTEXT, "@graph": graph };
}

export function signAibom(document: SpdxAibomDocument, privateKey: KeyObject): SignedAibom {
  const canonical = canonicalize(document);
  const bytes = Buffer.from(canonical, "utf8");
  const publicKey = createPublicKey(privateKey);
  return {
    document,
    canonicalSha256: sha256Hex(bytes),
    signature: cryptoSign(null, bytes, privateKey).toString("base64"),
    signerKeyId: keyIdOf(publicKey),
    algorithm: "Ed25519",
  };
}

function isObj(v: JsonValue | undefined): v is JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function extractWeightsSha256(document: SpdxAibomDocument): string | null {
  const graph = document["@graph"];
  if (!Array.isArray(graph)) return null;
  for (const node of graph) {
    if (!isObj(node) || node["type"] !== "ai_AIPackage") continue;
    const vu = node["verifiedUsing"];
    if (!Array.isArray(vu)) continue;
    for (const h of vu) {
      if (isObj(h) && h["algorithm"] === "sha256" && typeof h["hashValue"] === "string" && isHex64(h["hashValue"])) {
        return h["hashValue"];
      }
    }
  }
  return null;
}

function fail(reasons: string[], payloadHash: string | null, weights: string | null, key: string | null): AibomVerification {
  return { valid: false, reasons, payloadHash, weightsSha256: weights, signerKeyId: key };
}

export function verifyAibom(
  signed: SignedAibom,
  trustedKeys: ReadonlyMap<string, KeyObject>,
  expectedWeightsSha256?: string,
): AibomVerification {
  const reasons: string[] = [];
  try {
    if (signed.algorithm !== "Ed25519") reasons.push("AIBOM_ALGORITHM_UNSUPPORTED");
    const canonical = canonicalize(signed.document);
    const bytes = Buffer.from(canonical, "utf8");
    const recomputed = sha256Hex(bytes);

    const a = Buffer.from(recomputed, "utf8");
    const b = Buffer.from(String(signed.canonicalSha256), "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) reasons.push("AIBOM_HASH_MISMATCH");

    const key = trustedKeys.get(signed.signerKeyId);
    if (!key) reasons.push("AIBOM_SIGNER_UNTRUSTED");

    const sig = Buffer.from(signed.signature, "base64");
    if (sig.length !== 64) reasons.push("AIBOM_SIGNATURE_MALFORMED");
    else if (key && !cryptoVerify(null, bytes, key, sig)) reasons.push("AIBOM_SIGNATURE_INVALID");

    const weights = extractWeightsSha256(signed.document);
    if (!weights) reasons.push("AIBOM_WEIGHTS_HASH_MISSING");
    else if (expectedWeightsSha256 !== undefined && weights !== expectedWeightsSha256) {
      reasons.push("AIBOM_WEIGHTS_MISMATCH");
    }

    return reasons.length === 0
      ? { valid: true, reasons: [], payloadHash: recomputed, weightsSha256: weights, signerKeyId: signed.signerKeyId }
      : fail(reasons, recomputed, weights, signed.signerKeyId);
  } catch {
    return fail([...reasons, "AIBOM_VERIFICATION_ERROR"], null, null, null);
  }
}
