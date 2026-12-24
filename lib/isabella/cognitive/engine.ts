import { createHash, randomUUID } from "node:crypto";
import { canonicalJson } from "../../governance/canonical-json.ts";
import { CognitiveRequestSchema, type CognitiveRequest } from "./contracts.ts";
import { evaluateChoice, evaluateNoul, evaluateScore, type ChoiceDecision, type NoulDecision, type ScoreDecision } from "./decision-engine.ts";
import { validateImage } from "./image-validator.ts";
import { createDefaultRegistry, type InferenceOutput, type ProviderRegistry } from "./provider.ts";

export interface CognitiveEvidenceRef {
  kind: "image";
  sha256: string;
  mime: string;
  sizeBytes: number;
}

export interface CognitiveDecisionRecord {
  schema: "tamv.isabella.cognitive.decision.v1";
  requestId: string;
  at: string;
  intent: string;
  provider: { id: string; model: string; modality: string } | null;
  images: Array<CognitiveEvidenceRef & { ok: true } | { ok: false; code: string; message: string }>;
  choice: ChoiceDecision | null;
  noul: NoulDecision | null;
  score: ScoreDecision | null;
  inferenceText: string | null;
  evidenceRefs: string[];
  sources: { choice: "caller" | "model" | null; noul: "caller" | "model" | null; score: "caller" | "model" | null };
  authorization: {
    authorized: false;
    reason: "MODEL_OUTPUT_IS_NOT_AUTHORIZATION" | "POLICY_REQUIRED" | "VALIDATION_FAILED";
  };
  evidence: {
    required: boolean;
    imageHashes: string[];
    decisionHash: string;
  };
  errors: string[];
}

export interface CognitiveEngineOptions {
  registry?: ProviderRegistry;
  now?: () => Date;
  /** If provided, called with provider; default: no external inference. */
  allowInference?: boolean;
}

function requestIdOf(input: CognitiveRequest): string {
  return input.requestId ?? `cog-${randomUUID()}`;
}

/** Hash canónico verificable incluso si JSONB reordena las claves. No es una firma. */
export function computeDecisionHash(record: CognitiveDecisionRecord): string {
  const unsigned = { ...record, evidence: { ...record.evidence, decisionHash: "" } };
  return createHash("sha256").update(canonicalJson(JSON.parse(JSON.stringify(unsigned)))).digest("hex");
}

export function verifyDecisionRecord(record: CognitiveDecisionRecord): boolean {
  return computeDecisionHash(record) === record.evidence.decisionHash;
}

export async function runCognitiveDecision(
  rawInput: unknown,
  options: CognitiveEngineOptions = {},
): Promise<{ ok: true; record: CognitiveDecisionRecord } | { ok: false; code: "INVALID_REQUEST" | "IMAGE_INVALID"; message: string; issues?: unknown }> {
  const parsed = CognitiveRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, code: "INVALID_REQUEST", message: "Invalid cognitive request.", issues: parsed.error.issues };
  }
  const input = parsed.data;
  if (!input.choice && !input.noul && !input.score && !input.images?.length) {
    return { ok: false, code: "INVALID_REQUEST", message: "Nothing to evaluate: provide choice, noul, score or images." };
  }
  const now = options.now ?? (() => new Date());
  const at = now().toISOString();
  const requestId = requestIdOf(input);
  const errors: string[] = [];

  // 1) Validate images (real bytes/signature/size/hash). Fail closed.
  const imageResults: CognitiveDecisionRecord["images"] = [];
  const imageHashes: string[] = [];
  for (const img of input.images ?? []) {
    const v = validateImage(img);
    if (!v.ok) {
      imageResults.push(v);
      errors.push(`image:${v.code}`);
    } else {
      imageResults.push({ ok: true, kind: "image", sha256: v.sha256, mime: v.mime, sizeBytes: v.sizeBytes });
      imageHashes.push(v.sha256);
    }
  }
  if (imageResults.some((r) => !r.ok)) {
    return { ok: false, code: "IMAGE_INVALID", message: "One or more images failed validation." , issues: imageResults.filter((r) => !r.ok) };
  }

  // 2) Optional inference (fail closed by default). Model output is never authorization.
  let inference: InferenceOutput | null = null;
  let providerMeta: CognitiveDecisionRecord["provider"] = null;
  const modality = (input.images?.length ? (input.text ? "multimodal" : "vision") : "text");
  const registry = options.registry ?? createDefaultRegistry();
  const provider = options.allowInference ? registry.resolve(modality) : null;
  if (options.allowInference && !provider) {
    errors.push("INFERENCE_PROVIDER_NOT_CONFIGURED");
  } else if (provider) {
    try {
      inference = await provider.infer(input);
      providerMeta = { id: inference.provider, model: inference.model, modality: inference.modality };
    } catch (e) {
      const code = e instanceof Error && /^[A-Z][A-Z0-9_]{2,63}$/.test(e.message) ? e.message : "INFERENCE_FAILED";
      errors.push(code);
    }
  }

  // 3) Deterministic decision evaluation (uses explicit probabilities; never invents).
  let choice: ChoiceDecision | null = null;
  let noul: NoulDecision | null = null;
  let score: ScoreDecision | null = null;
  const sources: CognitiveDecisionRecord["sources"] = { choice: null, noul: null, score: null };

  if (input.choice) {
    const model = input.choice.probabilities ? undefined : inference?.choiceProbabilities;
    const r = evaluateChoice(model ? { ...input.choice, probabilities: model } : input.choice);
    if (r.ok) { choice = r.value; sources.choice = model ? "model" : "caller"; } else errors.push(`choice:${r.code}`);
  } else if (inference?.choiceProbabilities) {
    errors.push("choice:CHOICE_OPTIONS_REQUIRED");
  }

  if (input.noul) {
    const model = input.noul.supportProbability == null ? inference?.noulSupportProbability : undefined;
    const r = evaluateNoul(model === undefined ? input.noul : { ...input.noul, supportProbability: model });
    if (r.ok) { noul = r.value; sources.noul = model === undefined ? "caller" : "model"; } else errors.push(`noul:${r.code}`);
  }

  if (input.score) {
    const model = input.score.probabilities ? undefined : inference?.scoreProbabilities;
    const probabilities = model ?? input.score.probabilities;
    if (!probabilities) {
      errors.push("score:SCORE_PROBABILITIES_REQUIRED");
    } else {
      const r = evaluateScore({ ...input.score, probabilities });
      if (r.ok) { score = r.value; sources.score = model ? "model" : "caller"; } else errors.push(`score:${r.code}`);
    }
  }

  const requireEvidence = input.requireEvidence === true;
  const evidenceMissing = requireEvidence && imageHashes.length === 0 && !input.choice?.evidenceIds?.length && !input.noul?.evidenceIds?.length;
  if (evidenceMissing) errors.push("EVIDENCE_REQUIRED");

  const decisionBase = {
    schema: "tamv.isabella.cognitive.decision.v1" as const,
    requestId,
    at,
    intent: input.intent,
    provider: providerMeta,
    images: imageResults,
    choice,
    noul,
    score,
    inferenceText: inference?.text ?? null,
    evidenceRefs: [...new Set([...(input.choice?.evidenceIds ?? []), ...(input.noul?.evidenceIds ?? [])])].sort(),
    sources,
    authorization: {
      authorized: false as const,
      reason: (errors.length > 0 ? "VALIDATION_FAILED" : "MODEL_OUTPUT_IS_NOT_AUTHORIZATION") as "MODEL_OUTPUT_IS_NOT_AUTHORIZATION" | "POLICY_REQUIRED" | "VALIDATION_FAILED",
    },
    evidence: {
      required: requireEvidence,
      imageHashes,
      decisionHash: "", // filled below
    },
    errors,
  };
  const decisionHash = computeDecisionHash(decisionBase);
  const record: CognitiveDecisionRecord = { ...decisionBase, evidence: { ...decisionBase.evidence, decisionHash } };

  return { ok: true, record };
}
