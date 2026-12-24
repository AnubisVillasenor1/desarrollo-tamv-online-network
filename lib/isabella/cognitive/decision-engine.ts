import type { ChoiceInput, NoulInput, ScoreInput } from "./contracts.ts";

export type DecisionErrorCode =
  | "CHOICE_PROBABILITIES_REQUIRED"
  | "CHOICE_PROBABILITIES_LENGTH_MISMATCH"
  | "CHOICE_PROBABILITIES_INVALID"
  | "CHOICE_TIE"
  | "NOUL_EVIDENCE_ABSENT"
  | "NOUL_PROBABILITY_REQUIRED"
  | "SCORE_PROBABILITIES_LENGTH_MISMATCH"
  | "SCORE_PROBABILITIES_INVALID";

export type DecisionResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: DecisionErrorCode; message: string };

function isValidProbability(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

const SUM_TOLERANCE = 1e-3;
function normalizeDistribution(values: number[]): number[] | null {
  const sum = values.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(sum) || Math.abs(sum - 1) > SUM_TOLERANCE) return null;
  return values.map((v) => v / sum);
}

export interface ChoiceDecision {
  kind: "choice";
  selected: string;
  selectedIndex: number;
  probabilities: number[]; // normalized, explicit
  confidence: number; // max normalized prob (declared model output, normalized)
  evidenceAbsent: boolean;
}

export function evaluateChoice(input: ChoiceInput): DecisionResult<ChoiceDecision> {
  // Fix: no uniform fallback when probabilities are missing.
  if (!input.probabilities || input.probabilities.length === 0) {
    return { ok: false, code: "CHOICE_PROBABILITIES_REQUIRED", message: "Choice requires explicit probabilities for every option; no uniform fallback." };
  }
  if (input.probabilities.length !== input.options.length) {
    return { ok: false, code: "CHOICE_PROBABILITIES_LENGTH_MISMATCH", message: "Choice probabilities must match options length exactly." };
  }
  if (!input.probabilities.every(isValidProbability)) {
    return { ok: false, code: "CHOICE_PROBABILITIES_INVALID", message: "Choice probabilities must be finite numbers in [0,1]." };
  }
  const normalized = normalizeDistribution(input.probabilities);
  if (!normalized) {
    return { ok: false, code: "CHOICE_PROBABILITIES_INVALID", message: "Choice probabilities must sum to 1." };
  }
  let selectedIndex = 0;
  for (let i = 1; i < normalized.length; i += 1) {
    if (normalized[i] > normalized[selectedIndex]) selectedIndex = i;
  }
  if (normalized.some((v, i) => i !== selectedIndex && normalized[selectedIndex] - v < 1e-9)) {
    return { ok: false, code: "CHOICE_TIE", message: "Two options share the highest probability; no option is selected." };
  }
  return {
    ok: true,
    value: {
      kind: "choice",
      selected: input.options[selectedIndex],
      selectedIndex,
      probabilities: normalized,
      confidence: normalized[selectedIndex],
      evidenceAbsent: input.evidenceAbsent === true || !input.evidenceIds?.length,
    },
  };
}

export interface NoulDecision {
  kind: "noul";
  hypothesis: string;
  supportProbability: number | null;
  status: "supported" | "unsupported" | "unknown";
  evidenceAbsent: boolean;
}

export function evaluateNoul(input: NoulInput): DecisionResult<NoulDecision> {
  const evidenceAbsent = input.evidenceAbsent === true || !input.evidenceIds?.length;
  // Fix: absent evidence != zero probability.
  if (input.supportProbability === undefined || input.supportProbability === null) {
    return {
      ok: true,
      value: {
        kind: "noul",
        hypothesis: input.hypothesis,
        supportProbability: null,
        status: "unknown",
        evidenceAbsent: true,
      },
    };
  }
  if (!isValidProbability(input.supportProbability)) {
    return { ok: false, code: "NOUL_PROBABILITY_REQUIRED", message: "Noul supportProbability must be a finite number in [0,1] or null when absent." };
  }
  if (evidenceAbsent) {
    // Evidence absent but a probability was provided: mark unknown/absent, do not treat as verified zero.
    return {
      ok: true,
      value: {
        kind: "noul",
        hypothesis: input.hypothesis,
        supportProbability: input.supportProbability,
        status: "unknown",
        evidenceAbsent: true,
      },
    };
  }
  return {
    ok: true,
    value: {
      kind: "noul",
      hypothesis: input.hypothesis,
      supportProbability: input.supportProbability,
      status: input.supportProbability >= 0.5 ? "supported" : "unsupported",
      evidenceAbsent: false,
    },
  };
}

export interface ScoreDecision {
  kind: "score";
  rubric: string | null;
  labels: string[];
  probabilities: number[]; // normalized
  expectedScore: number; // deterministic weighted index
  topLabel: string;
  topIndex: number;
}

export function evaluateScore(input: ScoreInput & { probabilities: number[] }): DecisionResult<ScoreDecision> {
  // Fix: require exactly N probabilities.
  if (input.probabilities.length !== input.labels.length) {
    return { ok: false, code: "SCORE_PROBABILITIES_LENGTH_MISMATCH", message: "Score requires exactly one probability per label." };
  }
  if (!input.probabilities.every(isValidProbability)) {
    return { ok: false, code: "SCORE_PROBABILITIES_INVALID", message: "Score probabilities must be finite numbers in [0,1]." };
  }
  const normalized = normalizeDistribution(input.probabilities);
  if (!normalized) {
    return { ok: false, code: "SCORE_PROBABILITIES_INVALID", message: "Score probabilities must sum to 1." };
  }
  // Deterministic score: weighted index [0..n-1] normalized to [0..1].
  const maxIndex = Math.max(1, input.labels.length - 1);
  const expectedIndex = normalized.reduce((acc, p, i) => acc + p * i, 0);
  let topIndex = 0;
  for (let i = 1; i < normalized.length; i += 1) {
    if (normalized[i] > normalized[topIndex]) topIndex = i;
  }
  return {
    ok: true,
    value: {
      kind: "score",
      rubric: input.rubric ?? null,
      labels: input.labels,
      probabilities: normalized,
      expectedScore: expectedIndex / maxIndex,
      topLabel: input.labels[topIndex],
      topIndex,
    },
  };
}
