export interface CognitiveCapability {
  id: string;
  mode: "deterministic" | "provider" | "hybrid";
  status: "implemented" | "partial" | "planned";
  inputs: string[];
  outputs: string[];
  errors: string[];
  notes: string;
}

export const NATIVE_COGNITIVE_CAPABILITIES: CognitiveCapability[] = [
  {
    id: "cognitive.choice",
    mode: "deterministic",
    status: "implemented",
    inputs: ["options[]", "probabilities[]", "evidenceIds?"],
    outputs: ["selected", "probabilities(normalized)", "confidence", "evidenceAbsent"],
    errors: ["CHOICE_PROBABILITIES_REQUIRED", "CHOICE_PROBABILITIES_LENGTH_MISMATCH", "CHOICE_PROBABILITIES_INVALID", "CHOICE_TIE"],
    notes: "No uniform fallback. Probabilidades explícitas requeridas.",
  },
  {
    id: "cognitive.noul",
    mode: "deterministic",
    status: "implemented",
    inputs: ["hypothesis", "supportProbability|null", "evidenceIds?"],
    outputs: ["status(supported|unsupported|unknown)", "supportProbability", "evidenceAbsent"],
    errors: ["NOUL_PROBABILITY_REQUIRED"],
    notes: "Ausencia de evidencia != probabilidad cero.",
  },
  {
    id: "cognitive.score",
    mode: "deterministic",
    status: "implemented",
    inputs: ["labels[]", "probabilities[]", "rubric?"],
    outputs: ["expectedScore", "topLabel", "probabilities(normalized)"],
    errors: ["SCORE_PROBABILITIES_LENGTH_MISMATCH", "SCORE_PROBABILITIES_INVALID"],
    notes: "Exige exactamente N probabilidades para N labels.",
  },
  {
    id: "cognitive.image_validation",
    mode: "deterministic",
    status: "implemented",
    inputs: ["bytes|base64", "declaredMime?"],
    outputs: ["mime", "sizeBytes", "sha256"],
    errors: ["IMAGE_INPUT_MISSING", "IMAGE_BASE64_INVALID", "IMAGE_TOO_LARGE", "IMAGE_TOO_SMALL", "IMAGE_MIME_NOT_ALLOWED", "IMAGE_SIGNATURE_MISMATCH"],
    notes: "Valida firma/MIME/tamaño/hash; no interpreta contenido visual.",
  },
  {
    id: "cognitive.inference",
    mode: "provider",
    status: "partial",
    inputs: ["intent", "text?", "images?"],
    outputs: ["provider", "model", "text?", "probabilities?"],
    errors: ["INFERENCE_PROVIDER_NOT_CONFIGURED", "INFERENCE_FAILED", "INFERENCE_TIMEOUT", "VISION_NOT_SUPPORTED", "INFERENCE_INCOMPLETE"],
    notes: "Fail-closed por defecto. Proveedor local de texto GGUF disponible solo por script; API web sin inferencia conectada. Sin visión.",
  },
  {
    id: "tina.cognitive_plan",
    mode: "hybrid",
    status: "implemented",
    inputs: ["cognitive request", "mission/policy context"],
    outputs: ["mission", "decision", "bookpiEvidence", "allowed"],
    errors: ["MISSION_INVALID", "MISSION_BLOCKED", "INVALID_REQUEST", "IMAGE_INVALID"],
    notes: "TINA gatea con mission/federation antes de decisión; salida nunca autoriza acción.",
  },
];

export function getNativeCognitiveCapabilities() {
  return {
    schema: "tamv.isabella.cognitive.capabilities.v1",
    status: "partial",
    failClosed: true,
    modelOutputAuthorizes: false,
    capabilities: NATIVE_COGNITIVE_CAPABILITIES,
  };
}
