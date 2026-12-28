import { canonicalJson, sha256 } from "./repo.mjs";
import { resultFromFindings, summarizeFindings } from "./policy-engine.mjs";

export const EVIDENCE_SCHEMA_VERSION = "tamv-genesis-evidence/v1";
export const CONSTITUTION_VERSION = "4.0.0";
export const EVIDENCE_SCHEMA_PATH = "genesis/contracts/evidence.schema.json";

export function buildEnvelope({ kind, generatedBy, authority, payload, findings }) {
  const body = {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    kind,
    generated_by: generatedBy,
    constitution_version: CONSTITUTION_VERSION,
    authority,
    result: resultFromFindings(findings),
    payload,
    findings,
  };
  const digest = sha256(canonicalJson(body));
  return { ...body, digest };
}

export function serializeEnvelope(envelope) {
  return `${JSON.stringify(envelope, null, 2)}\n`;
}

export function verifyEnvelopeDigest(envelope) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) return ["evidence envelope must be an object"];
  const { digest, ...body } = envelope;
  if (typeof digest !== "string") return ["evidence envelope is missing digest"];
  const expected = sha256(canonicalJson(body));
  return expected === digest ? [] : [`digest mismatch: expected ${expected}, found ${digest}`];
}

export function summarizeEnvelope(envelope) {
  return {
    kind: envelope.kind,
    generated_by: envelope.generated_by,
    result: envelope.result,
    digest: envelope.digest,
    findings: summarizeFindings(envelope.findings ?? []),
  };
}
