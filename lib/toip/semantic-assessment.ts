import { createHash, createPrivateKey, createPublicKey, sign as signBytes, verify as verifyBytes } from "node:crypto";
import { canonicalJson } from "../governance/canonical-json.ts";
import { verifyToipRecord, type ToipSignedRecord, type ToipSemanticStatus } from "./v0_3.ts";

const digest = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex");
const fingerprint = (key: string) => createHash("sha256").update(Buffer.from(key, "base64")).digest("hex");
const hex64 = /^[a-f0-9]{64}$/;
const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
const statuses = new Set<ToipSemanticStatus>(["preserved","indeterminate","modified","contradicted","omitted"]);

export type ToipIndependentSemanticAssessment = {
  protocol: "TOIP-SEMANTIC-ASSESSMENT";
  version: "1.0.0";
  subjectRecordDigest: string;
  sourceRecordDigest: string;
  sourceContentDigest: string;
  evaluatedContentDigest: string;
  status: Exclude<ToipSemanticStatus, "not_assessed">;
  assessor: string;
  assessorKeyFingerprint: string;
  evaluatedAt: string;
  evidenceRefs: string[];
  signatureAlgorithm: "Ed25519";
  signature: string;
  publicKey: string;
};

type AssessmentUnsigned = Omit<ToipIndependentSemanticAssessment, "signature">;

function validateUnsigned(value: unknown): value is AssessmentUnsigned {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as AssessmentUnsigned;
  return v.protocol === "TOIP-SEMANTIC-ASSESSMENT" && v.version === "1.0.0" &&
    hex64.test(v.subjectRecordDigest) && hex64.test(v.sourceRecordDigest) && hex64.test(v.sourceContentDigest) && hex64.test(v.evaluatedContentDigest) &&
    statuses.has(v.status) && typeof v.assessor === "string" && !!v.assessor.trim() && v.assessor.length <= 300 &&
    hex64.test(v.assessorKeyFingerprint) && typeof v.evaluatedAt === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(v.evaluatedAt) &&
    Number.isFinite(Date.parse(v.evaluatedAt)) && Array.isArray(v.evidenceRefs) && v.evidenceRefs.length > 0 &&
    v.evidenceRefs.length <= 100 && v.evidenceRefs.every(x => typeof x === "string" && !!x.trim() && x.length <= 500) &&
    v.signatureAlgorithm === "Ed25519" && base64.test(v.publicKey);
}

/** Produces a separate signed evaluation. The assessor must be operationally independent;
 * cryptographic key separation alone does not prove legal or institutional independence. */
export function createIndependentSemanticAssessment(input: {
  record: ToipSignedRecord;
  sourceRecord: ToipSignedRecord;
  sourceContent: string | Uint8Array;
  evaluatedContent: string | Uint8Array;
  status: Exclude<ToipSemanticStatus, "not_assessed">;
  assessor: string;
  evidenceRefs: string[];
  privateKeyPem: string;
  publicKeyPem: string;
  evaluatedAt?: string;
}): ToipIndependentSemanticAssessment {
  const sourceVerification = verifyToipRecord(input.sourceRecord, input.sourceContent);
  if (!sourceVerification.valid) throw new TypeError("Independent assessment requires a valid signed source record");
  const linkedParent = input.record.payload.parents.some(parent => parent.recordId === input.sourceRecord.payload.recordId && parent.digest === input.sourceRecord.recordDigest && parent.relation === "derived_from");
  if (!linkedParent) throw new TypeError("Subject record must name the signed source as a derived_from parent");
  const recordVerification = verifyToipRecord(input.record, input.evaluatedContent);
  if (!recordVerification.valid) throw new TypeError("Independent assessment requires a valid signed subject record");
  const publicKey = createPublicKey(input.publicKeyPem);
  const privateKey = createPrivateKey(input.privateKeyPem);
  if (publicKey.asymmetricKeyType !== "ed25519" || privateKey.asymmetricKeyType !== "ed25519") throw new TypeError("Semantic assessor requires Ed25519 keys");
  const keyPairProbe = Buffer.from("tamv.toip.semantic-assessor.key-pair-check.v1");
  if (!verifyBytes(null, keyPairProbe, publicKey, signBytes(null, keyPairProbe, privateKey))) throw new TypeError("Semantic assessor public and private keys do not match");
  const publicKeyDer = publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const assessorKeyFingerprint = fingerprint(publicKeyDer);
  if (assessorKeyFingerprint === input.record.keyFingerprint || input.assessor === input.record.payload.issuer) {
    throw new TypeError("Semantic assessor must be distinct from the record issuer key and identity");
  }
  if (!statuses.has(input.status)) throw new TypeError("Invalid independent semantic status");
  if (!Array.isArray(input.evidenceRefs) || input.evidenceRefs.length === 0 || input.evidenceRefs.length > 100 ||
      input.evidenceRefs.some(x => typeof x !== "string" || !x.trim() || x.length > 500)) {
    throw new TypeError("Independent semantic assessment requires evidence references");
  }
  const sourceContentDigest = digest(input.sourceContent);
  const evaluatedContentDigest = digest(input.evaluatedContent);
  if (input.status === "preserved" && sourceContentDigest !== evaluatedContentDigest) {
    throw new TypeError("A preserved assessment requires identical source and evaluated content digests");
  }
  if (evaluatedContentDigest !== input.record.payload.contentDigest.value) {
    throw new TypeError("Evaluated content does not match the subject TOIP record");
  }
  const unsigned: AssessmentUnsigned = {
    protocol: "TOIP-SEMANTIC-ASSESSMENT", version: "1.0.0",
    subjectRecordDigest: input.record.recordDigest, sourceRecordDigest: input.sourceRecord.recordDigest, sourceContentDigest, evaluatedContentDigest,
    status: input.status, assessor: input.assessor, assessorKeyFingerprint,
    evaluatedAt: input.evaluatedAt ?? new Date().toISOString(), evidenceRefs: [...input.evidenceRefs],
    signatureAlgorithm: "Ed25519", publicKey: publicKeyDer,
  };
  if (!validateUnsigned(unsigned)) throw new TypeError("Invalid independent semantic assessment");
  const signature = signBytes(null, Buffer.from(canonicalJson({ domain: "tamv.toip.semantic-assessment.v1", assessment: unsigned })), privateKey).toString("base64");
  return { ...unsigned, signature };
}

export function verifyIndependentSemanticAssessment(
  assessment: unknown,
  record: ToipSignedRecord,
  sourceRecord: ToipSignedRecord,
  sourceContent: string | Uint8Array,
  evaluatedContent: string | Uint8Array,
): { valid: true; assessorKeyFingerprint: string } | { valid: false; code: "INVALID_ASSESSMENT" | "SUBJECT_MISMATCH" | "SOURCE_RECORD_MISMATCH" | "CONTENT_DIGEST_MISMATCH" | "ASSESSOR_NOT_INDEPENDENT" | "SIGNATURE_INVALID" } {
  if (!assessment || typeof assessment !== "object" || Array.isArray(assessment)) return { valid: false, code: "INVALID_ASSESSMENT" };
  const value = assessment as ToipIndependentSemanticAssessment;
  const { signature, ...unsigned } = value;
  if (!validateUnsigned(unsigned) || typeof signature !== "string" || !base64.test(signature)) return { valid: false, code: "INVALID_ASSESSMENT" };
  if (value.subjectRecordDigest !== record.recordDigest) return { valid: false, code: "SUBJECT_MISMATCH" };
  if (value.sourceRecordDigest !== sourceRecord.recordDigest) return { valid: false, code: "SOURCE_RECORD_MISMATCH" };
  if (!verifyToipRecord(sourceRecord, sourceContent).valid) return { valid: false, code: "SOURCE_RECORD_MISMATCH" };
  if (!record.payload.parents.some(parent => parent.recordId === sourceRecord.payload.recordId && parent.digest === sourceRecord.recordDigest && parent.relation === "derived_from")) return { valid: false, code: "SOURCE_RECORD_MISMATCH" };
  if (!verifyToipRecord(record, evaluatedContent).valid) return { valid: false, code: "CONTENT_DIGEST_MISMATCH" };
  if (value.assessorKeyFingerprint === record.keyFingerprint || value.assessor === record.payload.issuer) return { valid: false, code: "ASSESSOR_NOT_INDEPENDENT" };
  if (digest(sourceContent) !== value.sourceContentDigest || digest(evaluatedContent) !== value.evaluatedContentDigest ||
      digest(evaluatedContent) !== record.payload.contentDigest.value ||
      (value.status === "preserved" && value.sourceContentDigest !== value.evaluatedContentDigest)) {
    return { valid: false, code: "CONTENT_DIGEST_MISMATCH" };
  }
  try {
    const key = createPublicKey({ key: Buffer.from(value.publicKey, "base64"), format: "der", type: "spki" });
    if (key.asymmetricKeyType !== "ed25519" || fingerprint(value.publicKey) !== value.assessorKeyFingerprint) return { valid: false, code: "INVALID_ASSESSMENT" };
    const valid = verifyBytes(null, Buffer.from(canonicalJson({ domain: "tamv.toip.semantic-assessment.v1", assessment: unsigned })), key, Buffer.from(signature, "base64"));
    return valid ? { valid: true, assessorKeyFingerprint: value.assessorKeyFingerprint } : { valid: false, code: "SIGNATURE_INVALID" };
  } catch { return { valid: false, code: "SIGNATURE_INVALID" }; }
}
