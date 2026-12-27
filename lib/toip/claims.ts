/**
 * Motor de Procedencia Semántica (SPE): capa de afirmaciones.
 *
 * Principio: la evaluación semántica NO certifica verdad. Distingue resultados
 * deterministas, probabilísticos y humanos, y siempre declara
 * `certifies_truth=false`. La línea base determina PRESERVED si el fragmento
 * original aparece (normalizado) dentro del derivado; en cualquier otro caso
 * devuelve UNDETERMINED y nunca concluye OMITTED ni CONTRADICTED.
 */
import { sha256Hex } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { nowToipIso, recordHash, type Signer, type ToipRecord } from "./records.ts";

export const SPE_STATUSES = [
  "PRESERVED",
  "MODIFIED",
  "OMITTED",
  "ADDED",
  "CONTRADICTED",
  "UNDETERMINED",
] as const;
export type SpeStatus = (typeof SPE_STATUSES)[number];

export const EPISTEMIC_KINDS = ["DETERMINISTIC", "PROBABILISTIC", "HUMAN"] as const;
export type EpistemicKind = (typeof EPISTEMIC_KINDS)[number];

export interface ClaimInput {
  text: string;
  start: number;
  end: number;
}

export interface Claim {
  claim_id: string;
  text: string;
  span: { start: number; end: number };
  span_sha256: string;
}

export interface ExtractorInfo {
  kind: string;
  id: string;
  version: string;
}

export interface EvaluatorInfo {
  kind: string;
  id: string;
  version: string;
}

export interface ClaimEvaluationResult {
  claim_id: string;
  status: SpeStatus;
  confidence_permille: number;
}

export interface EvaluationResultSet {
  results: ClaimEvaluationResult[];
  added_claims_evaluated: boolean;
}

export interface SpeEvaluator {
  readonly info: EvaluatorInfo;
  readonly epistemic: EpistemicKind;
  evaluate(claims: readonly Claim[], sourceText: string, derivedText: string): EvaluationResultSet;
}

export function spanHash(text: string): string {
  return sha256Hex(Buffer.from(text, "utf8"));
}

/** Índices por puntos de código, equivalentes a los índices de `str` en Python. */
function codePoints(text: string): string[] {
  return Array.from(text);
}

export function sliceByCodePoints(text: string, start: number, end: number): string {
  return codePoints(text).slice(start, end).join("");
}

function normalizeText(value: string): string {
  return value.normalize("NFKC").toLowerCase().split(/\s+/u).filter(Boolean).join(" ");
}

export function buildClaimset(
  signer: Signer,
  sourceRecord: ToipRecord,
  sourceText: string,
  claims: readonly ClaimInput[],
  extractor: ExtractorInfo,
  options: { recordId?: string; createdAt?: string } = {},
): ToipRecord {
  const sourcePayload = sourceRecord.payload as { classification?: unknown; record_id?: unknown };
  if (sourcePayload.classification !== "PRIMARY") {
    throw new ToipError("Las afirmaciones de referencia se extraen de una fuente PRIMARY");
  }
  const length = codePoints(sourceText).length;
  const out: Claim[] = [];
  claims.forEach((claim, index) => {
    const { start, end } = claim;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > length ||
      start >= end ||
      typeof claim.text !== "string"
    ) {
      throw new ToipError("Rango de fragmento inválido");
    }
    out.push({
      claim_id: `c${index + 1}`,
      text: claim.text,
      span: { start, end },
      span_sha256: spanHash(sliceByCodePoints(sourceText, start, end)),
    });
  });
  const payload: Record<string, unknown> = {
    toip: "0.2",
    type: "CLAIMSET",
    record_id: options.recordId ?? crypto.randomUUID(),
    issuer: { id: signer.issuerId, key_id: signer.keyId },
    created_at: options.createdAt ?? nowToipIso(),
    subject: {
      record_id: String(sourcePayload.record_id),
      record_hash: recordHash(sourceRecord),
    },
    extractor: { kind: extractor.kind, id: extractor.id, version: extractor.version },
    claims: out,
  };
  return signer.signPayload(payload);
}

export function verifyClaimsetSpans(claimset: ToipRecord, sourceText: string): boolean {
  try {
    const payload = claimset.payload as { claims?: unknown };
    if (!Array.isArray(payload.claims)) return false;
    const length = codePoints(sourceText).length;
    for (const raw of payload.claims) {
      if (!raw || typeof raw !== "object") return false;
      const claim = raw as { span?: { start?: unknown; end?: unknown }; span_sha256?: unknown };
      const start = claim.span?.start;
      const end = claim.span?.end;
      if (
        typeof start !== "number" ||
        typeof end !== "number" ||
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end > length ||
        start >= end
      ) {
        return false;
      }
      if (spanHash(sliceByCodePoints(sourceText, start, end)) !== claim.span_sha256) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildEvaluation(
  signer: Signer,
  derivedRecord: ToipRecord,
  claimset: ToipRecord,
  evaluation: EvaluationResultSet,
  evaluatorInfo: EvaluatorInfo,
  epistemic: EpistemicKind,
  options: { recordId?: string; createdAt?: string } = {},
): ToipRecord {
  if (!(EPISTEMIC_KINDS as readonly string[]).includes(epistemic)) {
    throw new ToipError("epistemic inválido");
  }
  if (!evaluation || !Array.isArray(evaluation.results)) {
    throw new ToipError("results inválido");
  }
  for (const result of evaluation.results) {
    if (!(SPE_STATUSES as readonly string[]).includes(result.status)) {
      throw new ToipError("estado de afirmación inválido");
    }
    const confidence = result.confidence_permille;
    if (
      typeof confidence !== "number" ||
      !Number.isInteger(confidence) ||
      confidence < 0 ||
      confidence > 1000
    ) {
      throw new ToipError("confidence_permille debe ser entero 0..1000");
    }
  }
  const payload: Record<string, unknown> = {
    toip: "0.2",
    type: "EVALUATION",
    record_id: options.recordId ?? crypto.randomUUID(),
    issuer: { id: signer.issuerId, key_id: signer.keyId },
    created_at: options.createdAt ?? nowToipIso(),
    subject: {
      record_id: String((derivedRecord.payload as { record_id?: unknown }).record_id),
      record_hash: recordHash(derivedRecord),
    },
    claimset: {
      record_id: String((claimset.payload as { record_id?: unknown }).record_id),
      record_hash: recordHash(claimset),
    },
    evaluator: { kind: evaluatorInfo.kind, id: evaluatorInfo.id, version: evaluatorInfo.version },
    epistemic,
    certifies_truth: false,
    results: evaluation.results.map((result) => ({
      claim_id: result.claim_id,
      status: result.status,
      confidence_permille: result.confidence_permille,
    })),
    added_claims_evaluated: evaluation.added_claims_evaluated === true,
  };
  return signer.signPayload(payload);
}

/** Línea base determinista y conservadora del SPE (v0.2). */
export class BaselineEvaluator implements SpeEvaluator {
  readonly info: EvaluatorInfo = { kind: "rule", id: "toip-baseline-exact", version: "0.2" };
  readonly epistemic: EpistemicKind = "DETERMINISTIC";

  evaluate(claims: readonly Claim[], sourceText: string, derivedText: string): EvaluationResultSet {
    const normalizedDerived = normalizeText(derivedText);
    const results: ClaimEvaluationResult[] = claims.map((claim) => {
      const fragment = normalizeText(sliceByCodePoints(sourceText, claim.span.start, claim.span.end));
      const preserved = fragment.length > 0 && normalizedDerived.includes(fragment);
      return {
        claim_id: claim.claim_id,
        status: preserved ? "PRESERVED" : "UNDETERMINED",
        confidence_permille: preserved ? 1000 : 0,
      };
    });
    return { results, added_claims_evaluated: false };
  }
}
