import {
  canonicalDigest, requireFinite, requireRange, requireRecord, requireSha256Hex, requireString,
} from "./canonical-json.ts";

/**
 * Puertas operativas deterministas derivadas de la transcripción ISABELLA
 * CERO. Ninguna ejecuta modelos ni concede autoridad: evalúan recibos y
 * métricas derivadas, fail-closed ante NaN/Infinity o evidencia ausente.
 */

// --- Model laddering: LEARNING ≠ PRODUCTION ---------------------------------
export interface LadderingInput {
  baseline: { model_ref: string; dataset_digest: string; scale: string; score: number; cost: number };
  candidate: { model_ref: string; dataset_digest: string; scale: string; score: number; cost: number };
  epsilon: number;
}

export function evaluateModelLaddering(raw: unknown) {
  const input = requireRecord("laddering", raw) as unknown as LadderingInput;
  const baseline = requireRecord("baseline", input.baseline);
  const candidate = requireRecord("candidate", input.candidate);
  requireString("baseline.model_ref", baseline.model_ref, 256);
  requireString("candidate.model_ref", candidate.model_ref, 256);
  const baseDigest = requireSha256Hex("baseline.dataset_digest", baseline.dataset_digest);
  const candDigest = requireSha256Hex("candidate.dataset_digest", candidate.dataset_digest);
  requireString("baseline.scale", baseline.scale, 64);
  requireString("candidate.scale", candidate.scale, 64);
  const baseScore = requireFinite("baseline.score", baseline.score);
  const candScore = requireFinite("candidate.score", candidate.score);
  const baseCost = requireRange("baseline.cost", baseline.cost, 1e-12, 1e15);
  const candCost = requireRange("candidate.cost", candidate.cost, 1e-12, 1e15);
  const epsilon = requireRange("epsilon", input.epsilon, 0, 1e9);

  const problems: string[] = [];
  if (baseDigest !== candDigest) problems.push("dataset_digest distinto: comparación inválida");
  if (baseline.scale !== candidate.scale) problems.push("escala distinta: comparación inválida");
  const delta = candScore - baseScore;
  const efficiency = (candScore / candCost) / (baseScore / baseCost);
  const promotable = problems.length === 0 && delta > epsilon;
  return {
    promotable,
    delta,
    epsilon,
    efficiency_ratio: Number.isFinite(efficiency) ? efficiency : null,
    problems,
    verdict: promotable
      ? "candidato supera baseline por más de epsilon en el mismo dataset/escala (no es despliegue)"
      : "no promovible: LEARNING no pasa a PRODUCTION con este recibo",
    receipt_hash: canonicalDigest("TAMV-LADDERING-V1", input),
  };
}

// --- Steep reward: centering + clamp + penalización por longitud ------------
export interface SteepRewardInput {
  rewards: number[];
  lengths: number[];
  length_penalty: number;
  clamp: number;
}

export function evaluateSteepReward(raw: unknown) {
  const input = requireRecord("steep-reward", raw) as unknown as SteepRewardInput;
  if (!Array.isArray(input.rewards) || input.rewards.length === 0) {
    throw new Error("rewards: lista no vacía obligatoria");
  }
  if (!Array.isArray(input.lengths) || input.lengths.length !== input.rewards.length) {
    throw new Error("lengths: misma longitud que rewards");
  }
  const penalty = requireRange("length_penalty", input.length_penalty, 0, 1e6);
  const clamp = requireRange("clamp", input.clamp, 1e-12, 1e9);
  const rewards = input.rewards.map((r, i) => requireFinite(`rewards[${i}]`, r));
  const lengths = input.lengths.map((l, i) => requireRange(`lengths[${i}]`, l, 0, 1e9));
  const mean = rewards.reduce((a, b) => a + b, 0) / rewards.length;
  const adjusted = rewards.map((r, i) => {
    const centered = r - mean - penalty * (lengths[i] as number);
    return Math.max(-clamp, Math.min(clamp, centered));
  });
  return {
    mean_reward: mean,
    adjusted_rewards: adjusted,
    guard: "centering por media del lote, penalización lineal de longitud y clamp simétrico",
    receipt_hash: canonicalDigest("TAMV-STEEP-REWARD-V1", input),
  };
}

// --- Frontier sentinel: umbrales por federación ------------------------------
export interface SentinelInput {
  federation: string;
  metrics: Record<string, number>;
  thresholds: Record<string, { max: number }>;
  mitigation?: { action: string; evidence_ref?: string };
}

export function evaluateFrontierSentinel(raw: unknown) {
  const input = requireRecord("sentinel", raw) as unknown as SentinelInput;
  if (typeof input.federation !== "string" || !/^F[1-7]$/u.test(input.federation)) {
    throw new Error("federation: F1..F7");
  }
  const metrics = requireRecord("metrics", input.metrics);
  const thresholds = requireRecord("thresholds", input.thresholds);
  const breaches: { metric: string; value: number; max: number }[] = [];
  for (const [metric, spec] of Object.entries(thresholds)) {
    const max = requireFinite(`thresholds.${metric}.max`, (spec as { max: unknown })?.max);
    if (!(metric in metrics)) throw new Error(`metrics.${metric}: métrica derivada ausente`);
    const value = requireFinite(`metrics.${metric}`, metrics[metric]);
    if (value > max) breaches.push({ metric, value, max });
  }
  let mitigationAccepted = false;
  if (input.mitigation !== undefined) {
    const mitigation = requireRecord("mitigation", input.mitigation);
    requireString("mitigation.action", mitigation.action, 256);
    mitigationAccepted = typeof mitigation.evidence_ref === "string"
      && mitigation.evidence_ref.trim().length > 0;
  }
  const status = breaches.length === 0 ? "within_thresholds"
    : mitigationAccepted ? "breach_with_evidenced_mitigation" : "breach_unmitigated";
  return {
    federation: input.federation,
    status,
    breaches,
    mitigation_accepted: mitigationAccepted,
    note: "mitigación sin evidence_ref no cuenta; el sentinel registra, no ejecuta",
    receipt_hash: canonicalDigest("TAMV-FRONTIER-SENTINEL-V1", input),
  };
}

// --- DIKW chain ---------------------------------------------------------------
export interface DikwInput {
  data_digest: string;
  information_digest: string;
  knowledge_digest: string;
  wisdom_digest: string;
  federation: string;
  level: string; // L0..L10
  maturity: string; // P0..P10
  total_units: number;
}

export function evaluateDikwChain(raw: unknown) {
  const input = requireRecord("dikw", raw) as unknown as DikwInput;
  const digests = {
    data: requireSha256Hex("data_digest", input.data_digest),
    information: requireSha256Hex("information_digest", input.information_digest),
    knowledge: requireSha256Hex("knowledge_digest", input.knowledge_digest),
    wisdom: requireSha256Hex("wisdom_digest", input.wisdom_digest),
  };
  if (!/^F[1-7]$/u.test(input.federation ?? "")) throw new Error("federation: F1..F7");
  if (!/^L(10|[0-9])$/u.test(input.level ?? "")) throw new Error("level: L0..L10");
  if (!/^P(10|[0-9])$/u.test(input.maturity ?? "")) throw new Error("maturity: P0..P10");
  const total = requireRange("total_units", input.total_units, 0, 1e15);
  const unique = new Set(Object.values(digests)).size === 4;
  const chainHash = canonicalDigest("TAMV-DIKW-CHAIN-V1", {
    ...digests, federation: input.federation, level: input.level, maturity: input.maturity,
  });
  return {
    valid: unique,
    problems: unique ? [] : ["digest repetido entre capas DIKW: cadena no ligada"],
    coordinate: `${input.federation}/${input.level}/${input.maturity}`,
    chain_hash: chainHash,
    // Reparto 75/25 aritmético declarado (hipótesis revisable, no medición).
    split_75_25: { primary: total * 0.75, reserve: total * 0.25 },
  };
}

// --- TIME UP ------------------------------------------------------------------
export interface TimeUpRecord {
  protocol: "TIME_UP_FAIL_CLOSED";
  reason: string;
  federation: string;
  trace_hash: string;
  recorded_at: string;
  notified: boolean;
}

/** Registra el evento; notifica solo mediante el inyector del llamador. */
export function recordTimeUp(
  raw: unknown,
  notifier?: (record: TimeUpRecord) => void,
): TimeUpRecord {
  const input = requireRecord("time-up", raw);
  const reason = requireString("reason", input.reason, 512);
  if (typeof input.federation !== "string" || !/^F[1-7]$/u.test(input.federation)) {
    throw new Error("federation: F1..F7");
  }
  const traceHash = requireString("trace_hash", input.trace_hash, 256);
  const recordedAt = requireString("recorded_at", input.recorded_at, 64);
  if (!Number.isFinite(Date.parse(recordedAt))) throw new Error("recorded_at: ISO inválido");
  const record: TimeUpRecord = {
    protocol: "TIME_UP_FAIL_CLOSED",
    reason,
    federation: input.federation,
    trace_hash: traceHash,
    recorded_at: recordedAt,
    notified: false,
  };
  if (notifier) {
    notifier(record);
    record.notified = true;
  }
  return record;
}

// --- Spatial manifest (MapAnything: solo manifiesto, sin inferencia) ---------
export interface SpatialManifestInput {
  frames: number;
  point_cloud_shape: number[];
  depth_shape: number[];
  metric_scale: boolean;
  calibration_ref?: string;
  contains_pii: boolean;
  source_ref: string;
}

export function validateSpatialManifest(raw: unknown) {
  const input = requireRecord("spatial", raw) as unknown as SpatialManifestInput;
  requireString("source_ref", input.source_ref, 512);
  const frames = requireRange("frames", input.frames, 1, 1000000);
  if (!Number.isInteger(frames)) throw new Error("frames: entero");
  for (const [name, shape] of [
    ["point_cloud_shape", input.point_cloud_shape],
    ["depth_shape", input.depth_shape],
  ] as const) {
    if (!Array.isArray(shape) || shape.length === 0
      || shape.some((d) => typeof d !== "number" || !Number.isInteger(d) || d <= 0)) {
      throw new Error(`${name}: forma de enteros positivos obligatoria`);
    }
  }
  if (typeof input.metric_scale !== "boolean" || typeof input.contains_pii !== "boolean") {
    throw new Error("metric_scale/contains_pii: booleanos obligatorios");
  }
  const problems: string[] = [];
  if (input.metric_scale
    && (typeof input.calibration_ref !== "string" || input.calibration_ref.trim().length === 0)) {
    problems.push("escala métrica sin calibration_ref: no se acepta como métrica");
  }
  const verdict = input.contains_pii ? "escalate"
    : problems.length > 0 ? "reject" : "accepted_manifest";
  return {
    verdict,
    problems: input.contains_pii
      ? [...problems, "contiene PII: escala a revisión humana"] : problems,
    note: "valida el manifiesto; la inferencia MapAnything no está implementada aquí",
    receipt_hash: canonicalDigest("TAMV-SPATIAL-MANIFEST-V1", input),
  };
}
