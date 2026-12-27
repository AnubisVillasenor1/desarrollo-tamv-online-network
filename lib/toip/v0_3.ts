/**
 * TOIP 0.3 — TAMV Origin Integrity Protocol.
 * Copyright (c) 2026 TAMV Online Network. All rights reserved.
 * See LICENSES/TOIP-PROPRIETARY.txt. Publication grants no license.
 *
 * Integrity/provenance primitives, not proof of identity, authority, truth, or semantic fidelity.
 */
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign as signBytes, verify as verifyBytes } from "node:crypto";
import { canonicalJson } from "../governance/canonical-json.ts";

export const TOIP_VERSION = "0.3.0" as const;
export type ToipKind = "primary" | "derived" | "assertion" | "tool_result" | "model_output" | "transformation" | "decision" | "execution_evidence";
export type ToipFederation = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";
export type ToipMaturity = "SPECIFIED" | "IMPLEMENTED" | "TESTED" | "PRODUCTION";
export type ToipSemanticStatus = "not_assessed" | "preserved" | "indeterminate" | "modified" | "contradicted" | "omitted";
export type ToipParent = { recordId: string; digest: string; relation: "derived_from" | "quotes" | "transforms" | "supports" | "contradicts" };
export type ToipPayload = {
  protocol: "TOIP"; version: typeof TOIP_VERSION; recordId: string; kind: ToipKind; issuer: string; createdAt: string;
  contentDigest: { algorithm: "sha-256"; value: string }; parents: ToipParent[];
  federationId: ToipFederation | null; runtimeId: string | null; policyVersion: string; maturity: ToipMaturity;
  semanticAssessment: { status: ToipSemanticStatus; assessor: string | null; evidenceRefs: string[] };
  metadata: Record<string, string | number | boolean | null>;
};
export type ToipSignedRecord = { payload: ToipPayload; signatureAlgorithm: "Ed25519"; signature: string; publicKey: string; keyFingerprint: string; recordDigest: string };
export type ToipVerification = { valid: true; recordDigest: string; keyFingerprint: string } | { valid: false; code: "INVALID_SHAPE" | "CONTENT_DIGEST_MISMATCH" | "RECORD_DIGEST_MISMATCH" | "KEY_FINGERPRINT_MISMATCH" | "SIGNATURE_INVALID" };

const hex64 = /^[a-f0-9]{64}$/;
const idRe = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
const dateRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
const b64Re = /^[A-Za-z0-9+/]+={0,2}$/;
const kinds = new Set<ToipKind>(["primary","derived","assertion","tool_result","model_output","transformation","decision","execution_evidence"]);
const federations = new Set<ToipFederation>(["F1","F2","F3","F4","F5","F6","F7"]);
const maturities = new Set<ToipMaturity>(["SPECIFIED","IMPLEMENTED","TESTED","PRODUCTION"]);
const semanticStatuses = new Set<ToipSemanticStatus>(["not_assessed","preserved","indeterminate","modified","contradicted","omitted"]);
const relations = new Set<ToipParent["relation"]>(["derived_from","quotes","transforms","supports","contradicts"]);
export const toipSha256 = (v: string | Uint8Array) => createHash("sha256").update(v).digest("hex");
export const toipKeyFingerprint = (keyDerBase64: string) => toipSha256(Buffer.from(keyDerBase64, "base64"));
const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const derBase64 = (key: any, type: "spki" | "pkcs8") => key.export({ type, format: "der" }).toString("base64");
function validPayload(v: unknown): v is ToipPayload {
  if (!isObj(v)) return false;
  const p = v as ToipPayload;
  const metadataValid = isObj(p.metadata) && Object.keys(p.metadata).length <= 100 && Object.entries(p.metadata).every(([k,x]) => k.length > 0 && k.length <= 100 && (x === null || typeof x === "string" && x.length <= 2000 || typeof x === "boolean" || typeof x === "number" && Number.isFinite(x)));
  if (p.protocol !== "TOIP" || p.version !== TOIP_VERSION || !idRe.test(p.recordId) || !kinds.has(p.kind) ||
      typeof p.issuer !== "string" || !p.issuer.trim() || p.issuer.length > 300 ||
      typeof p.createdAt !== "string" || !dateRe.test(p.createdAt) || Number.isNaN(Date.parse(p.createdAt)) ||
      !isObj(p.contentDigest) || p.contentDigest.algorithm !== "sha-256" || !hex64.test(p.contentDigest.value) ||
      !Array.isArray(p.parents) || p.parents.length > 100 ||
      !(p.federationId === null || federations.has(p.federationId)) ||
      !(p.runtimeId === null || typeof p.runtimeId === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(p.runtimeId)) ||
      typeof p.policyVersion !== "string" || !p.policyVersion.trim() || p.policyVersion.length > 100 ||
      !maturities.has(p.maturity) || !isObj(p.semanticAssessment) || !semanticStatuses.has(p.semanticAssessment.status) ||
      !(p.semanticAssessment.assessor === null || typeof p.semanticAssessment.assessor === "string" && p.semanticAssessment.assessor.length <= 300) ||
      !Array.isArray(p.semanticAssessment.evidenceRefs) || p.semanticAssessment.evidenceRefs.length > 100 ||
      !p.semanticAssessment.evidenceRefs.every(x => typeof x === "string" && x.length <= 300) || !metadataValid) return false;
  if (p.parents.some(x => !isObj(x) || !idRe.test(x.recordId) || !hex64.test(x.digest) || !relations.has(x.relation))) return false;
  if (new Set(p.parents.map(x => x.recordId)).size !== p.parents.length) return false;
  if (p.kind === "primary" ? p.parents.length !== 0 : p.parents.length === 0) return false;
  if (p.semanticAssessment.status !== "not_assessed" && (!p.semanticAssessment.assessor?.trim() || p.semanticAssessment.evidenceRefs.length === 0)) return false;
  return true;
}
const payloadDigest = (payload: ToipPayload) => toipSha256(canonicalJson({ domain: "tamv.toip.record.v0.3", payload }));


export function generateToipEd25519KeyPair() {
  const pair = generateKeyPairSync("ed25519");
  return { privateKeyPem: pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString(), publicKeyPem: pair.publicKey.export({ type: "spki", format: "pem" }).toString() };
}
export function createToipRecord(input: {
  recordId: string; kind: ToipKind; issuer: string; content: string | Uint8Array; createdAt: string; parents?: ToipParent[];
  federationId?: ToipFederation | null; runtimeId?: string | null; policyVersion: string; maturity: ToipMaturity;
  semanticAssessment?: ToipPayload["semanticAssessment"]; metadata?: Record<string, string | number | boolean | null>;
  privateKeyPem: string; publicKeyPem: string;
}): ToipSignedRecord {
  const privateKey = createPrivateKey(input.privateKeyPem), publicKey = createPublicKey(input.publicKeyPem);
  if (privateKey.asymmetricKeyType !== "ed25519" || publicKey.asymmetricKeyType !== "ed25519") throw new TypeError("TOIP requires Ed25519 keys");
  const keyPairProbe = Buffer.from("tamv.toip.key-pair-check.v0.3");
  if (!verifyBytes(null, keyPairProbe, publicKey, signBytes(null, keyPairProbe, privateKey))) throw new TypeError("TOIP public and private keys do not match");
  const publicKeyDer = derBase64(publicKey, "spki");
  const payload: ToipPayload = {
    protocol: "TOIP", version: TOIP_VERSION, recordId: input.recordId, kind: input.kind, issuer: input.issuer,
    createdAt: input.createdAt, contentDigest: { algorithm: "sha-256", value: toipSha256(input.content) },
    parents: [...(input.parents ?? [])].map(x => ({ ...x })).sort((a,b) => a.recordId.localeCompare(b.recordId)),
    federationId: input.federationId ?? null, runtimeId: input.runtimeId ?? null, policyVersion: input.policyVersion, maturity: input.maturity,
    semanticAssessment: input.semanticAssessment ?? { status: "not_assessed", assessor: null, evidenceRefs: [] }, metadata: input.metadata ?? {},
  };
  if (!validPayload(payload)) throw new TypeError("Invalid TOIP 0.3 payload");
  const recordDigest = payloadDigest(payload);
  const signature = signBytes(null, Buffer.from(canonicalJson({ domain: "tamv.toip.signature.v0.3", digest: recordDigest })), privateKey).toString("base64");
  return { payload, signatureAlgorithm: "Ed25519", signature, publicKey: publicKeyDer, keyFingerprint: toipKeyFingerprint(publicKeyDer), recordDigest };
}
function verifyToipEnvelope(record: unknown): ToipVerification {
  if (!isObj(record) || !validPayload(record.payload) || record.signatureAlgorithm !== "Ed25519" ||
      typeof record.signature !== "string" || !b64Re.test(record.signature) || typeof record.publicKey !== "string" ||
      !b64Re.test(record.publicKey) || typeof record.keyFingerprint !== "string" || !hex64.test(record.keyFingerprint) ||
      typeof record.recordDigest !== "string" || !hex64.test(record.recordDigest)) return { valid: false, code: "INVALID_SHAPE" };
  const r = record as ToipSignedRecord;
  if (payloadDigest(r.payload) !== r.recordDigest) return { valid: false, code: "RECORD_DIGEST_MISMATCH" };
  if (toipKeyFingerprint(r.publicKey) !== r.keyFingerprint) return { valid: false, code: "KEY_FINGERPRINT_MISMATCH" };
  try {
    const key = createPublicKey({ key: Buffer.from(r.publicKey, "base64"), format: "der", type: "spki" });
    const valid = key.asymmetricKeyType === "ed25519" && verifyBytes(null, Buffer.from(canonicalJson({ domain: "tamv.toip.signature.v0.3", digest: r.recordDigest })), key, Buffer.from(r.signature, "base64"));
    return valid ? { valid: true, recordDigest: r.recordDigest, keyFingerprint: r.keyFingerprint } : { valid: false, code: "SIGNATURE_INVALID" };
  } catch { return { valid: false, code: "SIGNATURE_INVALID" }; }
}

export function verifyToipRecord(record: unknown, content: string | Uint8Array): ToipVerification {
  const envelope = verifyToipEnvelope(record);
  if (!envelope.valid) return envelope;
  const r = record as ToipSignedRecord;
  if (toipSha256(content) !== r.payload.contentDigest.value) return { valid: false, code: "CONTENT_DIGEST_MISMATCH" };
  return envelope;
}

export function verifyToipGenealogy(records: readonly unknown[]) {
  const errors: string[] = [], byId = new Map<string, ToipSignedRecord>(), seenIds = new Set<string>();
  for (const candidate of records) {
    const checked = verifyToipEnvelope(candidate);
    const record = isObj(candidate) ? candidate as unknown as ToipSignedRecord : null;
    const id = record && isObj(record.payload) && typeof record.payload.recordId === "string" ? record.payload.recordId : "unknown";
    if (!checked.valid) errors.push(`invalid_record:${id}:${checked.code}`);
    if (id !== "unknown" && seenIds.has(id)) errors.push(`duplicate_record_id:${id}`);
    if (id !== "unknown") seenIds.add(id);
    // Only authenticated, schema-valid records may participate in parent resolution or cycle checks.
    if (checked.valid && record && id !== "unknown" && !byId.has(id)) byId.set(id, record);
  }
  for (const record of byId.values()) {
    for (const parentRef of record.payload.parents) {
      const parent = byId.get(parentRef.recordId);
      if (!parent) errors.push(`missing_parent:${record.payload.recordId}:${parentRef.recordId}`);
      else if (parent.recordDigest !== parentRef.digest) errors.push(`parent_digest_mismatch:${record.payload.recordId}:${parentRef.recordId}`);
    }
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) { errors.push(`cycle_detected:${id}`); return; }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const parent of byId.get(id)?.payload.parents ?? []) if (byId.has(parent.recordId)) visit(parent.recordId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of byId.keys()) visit(id);
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}
export function toipMerkleRoot(digests: readonly string[]): string {
  if (!digests.length || digests.some(d => !hex64.test(d))) throw new TypeError("Merkle root requires one or more SHA-256 digests");
  let level: Buffer[] = digests.map(d => createHash("sha256").update(Buffer.concat([Buffer.from([0]), Buffer.from(d, "hex")])).digest() as Buffer);
  while (level.length > 1) {
    const next: Buffer[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = level[i + 1];
      next.push(right ? createHash("sha256").update(Buffer.concat([Buffer.from([1]), left, right])).digest() as Buffer : left);
    }
    level = next;
  }
  return level[0]!.toString("hex");
}
export function toipRecordToBookpiInput(record: ToipSignedRecord, title: string) {
  if (!isObj(record) || !validPayload(record.payload) || !hex64.test(record.recordDigest) || !hex64.test(record.payload.contentDigest.value)) throw new TypeError("Invalid TOIP record");
  return { id: `toip:${record.recordDigest}`, kind: "document" as const, source: `tamv:toip:${record.payload.issuer}`,
    title: title.trim().slice(0,500) || record.payload.recordId, contentSha256: record.payload.contentDigest.value, createdAt: record.payload.createdAt,
    metadata: { protocol: "TOIP", version: TOIP_VERSION, recordId: record.payload.recordId, recordDigest: record.recordDigest,
      keyFingerprint: record.keyFingerprint, kind: record.payload.kind, parents: record.payload.parents, federationId: record.payload.federationId,
      runtimeId: record.payload.runtimeId, policyVersion: record.payload.policyVersion, maturity: record.payload.maturity, semanticAssessment: record.payload.semanticAssessment } };
}
