/**
 * Recibos verificables de MSR v2.
 *
 * Un recibo es un sobre firmado y exportable que declara qué operación ocurrió,
 * qué política la autorizó, qué estado y finalidad alcanzó y qué evidencia la
 * respalda. No contiene datos personales, secretos ni cuerpos crudos del
 * proveedor, y no demuestra que el contenido original sea verdadero.
 */
import { canonicalJson, domainDigest, isDigest, MSR_CANONICALIZATION, MSR_DOMAIN } from "./canonical.ts";
import {
  signMsrValue,
  type MsrSignature,
  type SignatureAcceptance,
} from "./crypto.ts";
import type { FinalityLevel } from "./state.ts";
import type { DecisionClass, PolicyAction } from "./policy.ts";

export const RECEIPT_VERSION = "MSR-RECEIPT-V2" as const;
export const RECEIPT_PURPOSE = "RECEIPT_SIGNATURE" as const;
export const RECEIPT_DIGEST_PURPOSE = "RECEIPT_DIGEST" as const;

export const FINALITY_LEVELS: FinalityLevel[] = [
  "LOCAL_DURABLE",
  "PROVIDER_SUBMITTED",
  "PROVIDER_COMMITTED",
  "FINALIZED",
  "WITNESSED",
  "ANCHORED",
];

export type ReceiptState = "AUTHORIZED" | "COMMITTED" | "FINALIZED" | "MANUAL_REVIEW" | "REJECTED";

export interface ReceiptPolicyRef {
  policy_id: string;
  policy_version: string;
  policy_digest: string;
}

export interface ReceiptCheckpointRef {
  checkpoint_id: string;
  partition_id: string;
  sequence_from: number;
  sequence_to: number;
  merkle_root: string;
  issued_at: string;
}

export interface ReceiptWitness {
  witness_id: string;
  observed_at: string;
  verification_result: "VALID" | "INVALID" | "DIVERGENT";
  attestation_digest: string;
  operator_domain?: string;
}

export interface ReceiptAnchor {
  anchor_type: "RFC3161" | "LEDGER" | "NONE";
  anchor_reference: string | null;
  anchor_digest: string | null;
  anchored_at: string | null;
}

export interface ReceiptPolicyEvaluation {
  action: PolicyAction;
  decision_class: DecisionClass;
  policy_digest: string;
  operation_digest: string;
  evaluated_at: string;
  matched_rules: string[];
  failures: string[];
  requires_human_approval: boolean;
}

export interface ReceiptVerification {
  receipt_digest: string;
  proof_url?: string;
  checkpoint_url?: string;
  policy_url?: string;
  public_verification: boolean;
}

export interface MsrReceipt {
  receipt_version: typeof RECEIPT_VERSION;
  receipt_id: string;
  operation_id: string;
  tenant_reference: string;
  principal_reference: string;
  operation_type: string;
  request_digest: string;
  canonicalization: string;
  domain_separator: string;
  policy: ReceiptPolicyRef;
  policy_evaluation?: ReceiptPolicyEvaluation;
  state: ReceiptState;
  finality_level: FinalityLevel;
  provider_reference?: string;
  chain_id: string;
  event_root?: string;
  checkpoint?: ReceiptCheckpointRef;
  witnesses?: ReceiptWitness[];
  external_anchor?: ReceiptAnchor;
  issued_at: string;
  expires_at: string | null;
  signature_set: MsrSignature[];
  verification: ReceiptVerification;
}

export type ReceiptDraft = Omit<MsrReceipt, "signature_set" | "verification"> & {
  verification: Omit<ReceiptVerification, "receipt_digest">;
};

/** Elimina `undefined` para que el valor sea JSON puro antes de canonicalizar. */
export function compactJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function receiptDigestBody(receipt: ReceiptDraft | MsrReceipt): Record<string, unknown> {
  const compact = compactJson(receipt) as unknown as Record<string, unknown>;
  delete compact.signature_set;
  if (compact.verification && typeof compact.verification === "object") {
    const verification = { ...(compact.verification as Record<string, unknown>) };
    delete verification.receipt_digest;
    compact.verification = verification;
  }
  return compact;
}

export function receiptContentDigest(receipt: ReceiptDraft | MsrReceipt): string {
  return domainDigest(RECEIPT_DIGEST_PURPOSE, RECEIPT_VERSION, receiptDigestBody(receipt));
}

export function receiptSignable(receipt: MsrReceipt): Record<string, unknown> {
  const compact = compactJson(receipt) as unknown as Record<string, unknown>;
  delete compact.signature_set;
  return compact;
}

export interface SealReceiptOptions {
  key_id: string;
  private_key: string;
  scheme?: "Ed25519";
}

export function sealReceipt(draft: ReceiptDraft, signer: SealReceiptOptions): MsrReceipt {
  const digest = receiptContentDigest(draft);
  const withDigest: MsrReceipt = {
    ...draft,
    signature_set: [],
    verification: { ...draft.verification, receipt_digest: digest },
  };
  const signature = signMsrValue(
    RECEIPT_PURPOSE,
    RECEIPT_VERSION,
    receiptSignable(withDigest),
    signer.private_key,
  );
  return {
    ...withDigest,
    signature_set: [
      {
        scheme: signer.scheme ?? "Ed25519",
        key_id: signer.key_id,
        context: RECEIPT_PURPOSE,
        signature,
      },
    ],
  };
}

const PRIVATE_KEYS = new Set([
  "email",
  "phone",
  "telephone",
  "address",
  "full_name",
  "first_name",
  "last_name",
  "password",
  "secret",
  "api_key",
  "apikey",
  "authorization",
  "cookie",
  "session",
  "ssn",
  "dni",
  "iban",
  "credit_card",
  "card_number",
]);

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/u;
const LONG_DIGITS = /\b\d{13,19}\b/u;

/**
 * Búsqueda heurística de datos que no deben viajar en un recibo. No sustituye
 * una revisión de privacidad: sólo detecta patrones evidentes.
 */
export function scanReceiptPrivacy(value: unknown, path = "$"): string[] {
  const findings: string[] = [];
  if (typeof value === "string") {
    if (EMAIL.test(value)) findings.push(`${path}: correo electrónico`);
    if (LONG_DIGITS.test(value)) findings.push(`${path}: secuencia numérica larga`);
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => findings.push(...scanReceiptPrivacy(item, `${path}[${index}]`)));
    return findings;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (PRIVATE_KEYS.has(key.toLowerCase())) findings.push(`${path}.${key}: campo prohibido`);
      findings.push(...scanReceiptPrivacy(item, `${path}.${key}`));
    }
  }
  return findings;
}

export function isReceiptShape(value: unknown): value is MsrReceipt {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const receipt = value as Record<string, unknown>;
  if (receipt.receipt_version !== RECEIPT_VERSION) return false;
  for (const field of [
    "receipt_id",
    "operation_id",
    "tenant_reference",
    "principal_reference",
    "operation_type",
    "chain_id",
  ]) {
    if (typeof receipt[field] !== "string" || (receipt[field] as string).trim().length === 0) return false;
  }
  if (!isDigest(receipt.request_digest)) return false;
  if (receipt.canonicalization !== MSR_CANONICALIZATION) return false;
  if (receipt.domain_separator !== MSR_DOMAIN) return false;
  if (!FINALITY_LEVELS.includes(receipt.finality_level as FinalityLevel)) return false;
  if (
    !["AUTHORIZED", "COMMITTED", "FINALIZED", "MANUAL_REVIEW", "REJECTED"].includes(receipt.state as string)
  ) {
    return false;
  }
  if (!Number.isFinite(Date.parse(receipt.issued_at as string))) return false;
  if (receipt.expires_at !== null && !Number.isFinite(Date.parse(receipt.expires_at as string))) return false;
  if (!receipt.policy || typeof receipt.policy !== "object") return false;
  const policy = receipt.policy as Record<string, unknown>;
  if (typeof policy.policy_id !== "string" || typeof policy.policy_version !== "string" || !isDigest(policy.policy_digest)) {
    return false;
  }
  if (receipt.policy_evaluation !== undefined) {
    const evaluation = receipt.policy_evaluation;
    if (!evaluation || typeof evaluation !== "object" || Array.isArray(evaluation)) return false;
    const e = evaluation as Record<string, unknown>;
    const actions = [
      "ALLOW",
      "DENY",
      "REQUIRE_HUMAN_APPROVAL",
      "REQUIRE_ADDITIONAL_SIGNATURE",
      "REQUIRE_MANUAL_REVIEW",
      "BLOCK_AUTOMATIC_RETRY",
      "REQUIRE_COMPENSATION",
      "ESCALATE_GOVERNANCE",
    ];
    if (!actions.includes(e.action as string)) return false;
    if (!["D0", "D1", "D2", "D3"].includes(e.decision_class as string)) return false;
    if (!isDigest(e.policy_digest) || e.policy_digest !== policy.policy_digest) return false;
    if (!isDigest(e.operation_digest)) return false;
    if (!Number.isFinite(Date.parse(e.evaluated_at as string))) return false;
    if (
      !Array.isArray(e.matched_rules) ||
      !e.matched_rules.every((item) => typeof item === "string")
    ) {
      return false;
    }
    if (!Array.isArray(e.failures) || !e.failures.every((item) => typeof item === "string")) return false;
    if (typeof e.requires_human_approval !== "boolean") return false;
    const state = receipt.state as string;
    if (e.action === "ALLOW") {
      if (!["AUTHORIZED", "COMMITTED", "FINALIZED"].includes(state)) return false;
    } else if (e.action === "DENY") {
      if (state !== "REJECTED") return false;
    } else if (state !== "MANUAL_REVIEW") {
      return false;
    }
  } else if (receipt.state === "AUTHORIZED") {
    return false;
  }
  if (!receipt.verification || typeof receipt.verification !== "object") return false;
  if (!isDigest((receipt.verification as Record<string, unknown>).receipt_digest)) return false;
  return Array.isArray(receipt.signature_set);
}

export interface ReceiptAcceptance {
  signature_acceptance?: SignatureAcceptance;
  quorum?: number;
  required_finality?: FinalityLevel;
  require_witness?: boolean;
  require_external_anchor?: boolean;
  max_checkpoint_age_seconds?: number;
  expected_chain_id?: string;
}

export function canonicalReceipt(receipt: MsrReceipt): string {
  return canonicalJson(receiptSignable(receipt));
}
