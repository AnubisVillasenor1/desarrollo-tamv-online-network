import { createHash } from "node:crypto";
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
  if (input.requestId && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.requestId)) return input.requestId;
  return `cog-${createHash("sha256").update(JSON.stringify({ intent: input.intent, t: Date.now() })).digest("hex").slice(0, 24)}`;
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
      errors.push(e instanceof Error ? e.message : "INFERENCE_FAILED");
    }
  }

  // 3) Deterministic decision evaluation (uses explicit probabilities; never invents).
  let choice: ChoiceDecision | null = null;
  let noul: NoulDecision | null = null;
  let score: ScoreDecision | null = null;

  if (input.choice) {
    const r = evaluateChoice(input.choice);
    if (r.ok) choice = r.value; else errors.push(`choice:${r.code}`);
  } else if (inference?.choiceProbabilities && input.text) {
    // no implicit option set; ignore model choice without declared options
    errors.push("choice:CHOICE_OPTIONS_REQUIRED");
  }

  if (input.noul) {
    const r = evaluateNoul(input.noul);
    if (r.ok) noul = r.value; else errors.push(`noul:${r.code}`);
  }

  if (input.score) {
    const r = evaluateScore(input.score);
    if (r.ok) score = r.value; else errors.push(`score:${r.code}`);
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
  const decisionHash = createHash("sha256").update(JSON.stringify(decisionBase)).digest("hex");
  const record: CognitiveDecisionRecord = { ...decisionBase, evidence: { ...decisionBase.evidence, decisionHash } };

  return { ok: true, record };
}
