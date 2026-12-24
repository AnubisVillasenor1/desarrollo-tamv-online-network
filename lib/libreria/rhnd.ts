/**
 * RHND — Red Híbrida Neuro-Difusa (Librería Maestra / TAMV).
 *
 * Implementa las cinco capas descritas en la documentación:
 *  1. Entrada / difusión: normalización del universo y cálculo de pertenencia μ.
 *  2. Reglas: evaluación de antecedentes mediante T-normas.
 *  3. Normalización: fortalezas de disparo normalizadas.
 *  4. Consecuente: asignación de activación a conjuntos de salida.
 *  5. Defuzzificación: centroide determinista sobre el Universo de salida.
 *
 * El resultado se traduce en cotas de decodificación (temperatura, top_p,
 * presence_penalty) para un generador de lenguaje. No es una red neuronal
 * entrenada ni una caja negra: es un evaluador difuso explícito y auditable.
 */

import { canonicalDigest, requireFinite, requireRecord, requireString } from "../governance/canonical-json.ts";

export const RHND_SCHEMA = "TAMV-RHND-V1" as const;
export const RHND_LAYERS = [
  "L1_FUZZIFICATION",
  "L2_RULE_INFERENCE",
  "L3_NORMALIZATION",
  "L4_CONSEQUENT_MAPPING",
  "L5_DEFUZZIFICATION",
] as const;
export type RhndLayer = (typeof RHND_LAYERS)[number];

export const RHND_LIMITS = {
  grantsAuthority: false,
  operationalVerification: "UNVERIFIED",
  trainedNeuralWeights: false,
  deterministicSurrogate: true,
} as const;

export type TNorm = "min" | "product" | "lukasiewicz";

export const T_NORMS: Readonly<Record<TNorm, (a: number, b: number) => number>> = {
  min: (a, b) => Math.min(a, b),
  product: (a, b) => a * b,
  lukasiewicz: (a, b) => Math.max(0, a + b - 1),
};

export type MembershipFunction =
  | { kind: "triangular"; points: readonly [number, number, number] }
  | { kind: "trapezoidal"; points: readonly [number, number, number, number] };

export interface FuzzySetSpec {
  label: string;
  membership: MembershipFunction;
}

export interface FuzzyVariableSpec {
  name: string;
  domain: readonly [number, number];
  sets: readonly FuzzySetSpec[];
}

export interface FuzzyAntecedent {
  variable: string;
  set: string;
}

export interface FuzzyRule {
  id: string;
  antecedents: readonly FuzzyAntecedent[];
  consequent: FuzzyAntecedent;
  weight?: number;
}

export interface RhndSpec {
  variables: readonly FuzzyVariableSpec[];
  rules: readonly FuzzyRule[];
}

function inUnit(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function validateMembership(mf: unknown, context: string): MembershipFunction {
  const record = requireRecord(`${context}.membership`, mf);
  const points = record.points;
  if (!Array.isArray(points) || !points.every((point) => typeof point === "number" && Number.isFinite(point))) {
    throw new Error(`${context}.points: números finitos obligatorios`);
  }
  if (record.kind === "triangular") {
    if (points.length !== 3) throw new Error(`${context}: triangular requiere 3 puntos`);
    const [a, b, c] = points as number[];
    if (!(a <= b && b <= c && a < c)) throw new Error(`${context}: puntos triangulares no ordenados`);
    return { kind: "triangular", points: [a, b, c] };
  }
  if (record.kind === "trapezoidal") {
    if (points.length !== 4) throw new Error(`${context}: trapezoidal requiere 4 puntos`);
    const [a, b, c, d] = points as number[];
    if (!(a <= b && b <= c && c <= d && a < d)) {
      throw new Error(`${context}: puntos trapezoidales no ordenados`);
    }
    return { kind: "trapezoidal", points: [a, b, c, d] };
  }
  throw new Error(`${context}: tipo de pertenencia no soportado`);
}

export function membershipValue(mf: MembershipFunction, x: number): number {
  requireFinite("x", x);
  if (mf.kind === "triangular") {
    const [a, b, c] = mf.points;
    if (x < a || x > c) return 0;
    if (x === b) return 1;
    if (x < b) return (x - a) / (b - a);
    return (c - x) / (c - b);
  }
  const [a, b, c, d] = mf.points;
  if (x < a || x > d) return 0;
  if (x >= b && x <= c) return 1;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

export interface CompiledRhndSpec {
  variables: Map<string, { name: string; domain: [number, number]; sets: Map<string, MembershipFunction> }>;
  rules: Array<{
    id: string;
    antecedents: FuzzyAntecedent[];
    consequent: FuzzyAntecedent;
    weight: number;
  }>;
}

export function compileRhndSpec(raw: unknown): CompiledRhndSpec {
  const spec = requireRecord("rhndSpec", raw);
  if (!Array.isArray(spec.variables) || spec.variables.length === 0) {
    throw new Error("rhndSpec.variables: al menos una variable");
  }
  if (!Array.isArray(spec.rules) || spec.rules.length === 0) {
    throw new Error("rhndSpec.rules: al menos una regla");
  }
  const variables = new Map<string, { name: string; domain: [number, number]; sets: Map<string, MembershipFunction> }>();
  for (const rawVar of spec.variables) {
    const variable = requireRecord("variable", rawVar);
    const name = requireString("variable.name", variable.name, 64);
    if (variables.has(name)) throw new Error(`variable duplicada: ${name}`);
    if (!Array.isArray(variable.domain) || variable.domain.length !== 2) {
      throw new Error(`${name}.domain: [min, max] obligatorio`);
    }
    const min = requireFinite(`${name}.domain[0]`, variable.domain[0]);
    const max = requireFinite(`${name}.domain[1]`, variable.domain[1]);
    if (!(min < max)) throw new Error(`${name}.domain: min debe ser menor que max`);
    if (!Array.isArray(variable.sets) || variable.sets.length === 0) {
      throw new Error(`${name}.sets: al menos un conjunto`);
    }
    const sets = new Map<string, MembershipFunction>();
    for (const rawSet of variable.sets) {
      const set = requireRecord("set", rawSet);
      const label = requireString("set.label", set.label, 64);
      if (sets.has(label)) throw new Error(`${name}: conjunto duplicado ${label}`);
      const mf = validateMembership(set.membership, `${name}.${label}`);
      const pts = mf.points;
      if (pts[0] < min || pts[pts.length - 1] > max) {
        throw new Error(`${name}.${label}: puntos fuera del dominio`);
      }
      sets.set(label, mf);
    }
    variables.set(name, { name, domain: [min, max], sets });
  }

  const ruleIds = new Set<string>();
  const rules: CompiledRhndSpec["rules"] = [];
  for (const rawRule of spec.rules) {
    const rule = requireRecord("rule", rawRule);
    const id = requireString("rule.id", rule.id, 80);
    if (ruleIds.has(id)) throw new Error(`regla duplicada: ${id}`);
    ruleIds.add(id);
    if (!Array.isArray(rule.antecedents) || rule.antecedents.length === 0) {
      throw new Error(`${id}: al menos un antecedente`);
    }
    const antecedents: FuzzyAntecedent[] = [];
    for (const rawAntecedent of rule.antecedents) {
      const antecedent = requireRecord("antecedent", rawAntecedent);
      const variable = requireString(`${id}.antecedent.variable`, antecedent.variable, 64);
      const set = requireString(`${id}.antecedent.set`, antecedent.set, 64);
      const variableSpec = variables.get(variable);
      if (!variableSpec?.sets.has(set)) throw new Error(`${id}: antecedente desconocido ${variable}.${set}`);
      antecedents.push({ variable, set });
    }
    const rawConsequent = requireRecord("consequent", rule.consequent);
    const variable = requireString(`${id}.consequent.variable`, rawConsequent.variable, 64);
    const set = requireString(`${id}.consequent.set`, rawConsequent.set, 64);
    if (!variables.get(variable)?.sets.has(set)) {
      throw new Error(`${id}: consecuente desconocido ${variable}.${set}`);
    }
    const weight = rule.weight === undefined ? 1 : requireFinite(`${id}.weight`, rule.weight);
    if (!(weight > 0 && weight <= 1)) throw new Error(`${id}.weight: debe estar en (0,1]`);
    rules.push({ id, antecedents, consequent: { variable, set }, weight });
  }
  return { variables, rules };
}

export function fuzzify(
  spec: CompiledRhndSpec,
  input: Record<string, number>,
  variableNames?: Iterable<string>,
): Record<string, Record<string, number>> {
  const selected = variableNames === undefined ? null : new Set(variableNames);
  const result: Record<string, Record<string, number>> = {};
  for (const [name, variable] of spec.variables) {
    if (selected !== null && !selected.has(name)) continue;
    const raw = input[name];
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
      throw new Error(`input.${name}: número finito obligatorio`);
    }
    if (raw < variable.domain[0] || raw > variable.domain[1]) {
      throw new Error(`input.${name}: fuera del dominio [${variable.domain[0]}, ${variable.domain[1]}]`);
    }
    // Capa 1: normalización al universo [0,1] adicional a la pertenencia.
    const normalized = (raw - variable.domain[0]) / (variable.domain[1] - variable.domain[0]);
    if (!inUnit(normalized)) throw new Error(`input.${name}: normalización fuera de [0,1]`);
    const memberships: Record<string, number> = {};
    for (const [label, mf] of variable.sets) {
      memberships[label] = membershipValue(mf, raw);
    }
    result[name] = memberships;
  }
  return result;
}

export interface FiredRule {
  ruleId: string;
  strength: number;
  normalizedStrength: number;
  consequent: FuzzyAntecedent;
}

export interface RhndInferenceResult {
  schema: typeof RHND_SCHEMA;
  fired: boolean;
  tnorm: TNorm;
  layers: {
    fuzzification: Record<string, Record<string, number>>;
    ruleStrengths: FiredRule[];
    normalized: FiredRule[];
    consequentActivations: Record<string, Record<string, number>>;
    crisp: Record<string, number | null>;
  };
  outputActivations: Record<string, Record<string, number>>;
  crisp: Record<string, number | null>;
  digest: string;
  limits: typeof RHND_LIMITS;
}

export function inferRhnd(
  rawSpec: unknown,
  rawInput: unknown,
  options: { tnorm?: TNorm; samples?: number } = {},
): RhndInferenceResult {
  const spec = compileRhndSpec(rawSpec);
  const input = requireRecord("rhndInput", rawInput) as Record<string, number>;
  const tnorm = options.tnorm ?? "min";
  const tnormFn = T_NORMS[tnorm];
  if (!tnormFn) throw new Error(`tnorm no soportada: ${String(tnorm)}`);
  const samples = options.samples ?? 1001;
  if (!Number.isInteger(samples) || samples < 101 || samples > 20001) {
    throw new Error("samples: entero entre 101 y 20001");
  }
  for (const key of Object.keys(input)) {
    if (!spec.variables.has(key)) throw new Error(`input: variable desconocida ${key}`);
  }

  const antecedentVariables = new Set(
    spec.rules.flatMap((rule) => rule.antecedents.map((antecedent) => antecedent.variable)),
  );
  // Sólo las variables de antecedente reciben un valor nítido de entrada; las
  // variables de consecuente se activan por reglas y se defuzzifican después.
  const fuzzification = fuzzify(spec, input, antecedentVariables);
  const ruleStrengths: FiredRule[] = spec.rules.map((rule) => {
    let strength = rule.weight;
    for (const antecedent of rule.antecedents) {
      const mu = fuzzification[antecedent.variable]?.[antecedent.set] ?? 0;
      strength = tnormFn(strength, mu);
    }
    return { ruleId: rule.id, strength, normalizedStrength: 0, consequent: rule.consequent };
  });
  const total = ruleStrengths.reduce((sum, rule) => sum + rule.strength, 0);
  const fired = total > 1e-12;
  const normalized = ruleStrengths.map((rule) => ({
    ...rule,
    normalizedStrength: fired ? rule.strength / total : 0,
  }));

  const outputActivations: Record<string, Record<string, number>> = {};
  for (const variable of spec.variables.values()) {
    outputActivations[variable.name] = {};
    for (const label of variable.sets.keys()) outputActivations[variable.name][label] = 0;
  }
  for (const rule of normalized) {
    if (rule.normalizedStrength <= 0) continue;
    const target = outputActivations[rule.consequent.variable];
    if (target) {
      target[rule.consequent.set] = Math.max(target[rule.consequent.set] ?? 0, rule.normalizedStrength);
    }
  }

  const crisp: Record<string, number | null> = {};
  for (const [name, variable] of spec.variables) {
    const activations = outputActivations[name] ?? {};
    const activeLabels = [...variable.sets.keys()].filter((label) => (activations[label] ?? 0) > 0);
    if (!fired || activeLabels.length === 0) {
      crisp[name] = null;
      continue;
    }
    const [min, max] = variable.domain;
    let weighted = 0;
    let mass = 0;
    for (let i = 0; i < samples; i += 1) {
      const x = min + ((max - min) * i) / (samples - 1);
      let mu = 0;
      for (const label of activeLabels) {
        const activation = activations[label] ?? 0;
        const mf = variable.sets.get(label);
        if (!mf) continue;
        mu = Math.max(mu, Math.min(activation, membershipValue(mf, x)));
      }
      weighted += x * mu;
      mass += mu;
    }
    crisp[name] = mass > 1e-12 ? weighted / mass : null;
  }

  const body = {
    schema: RHND_SCHEMA,
    fired,
    tnorm,
    layers: {
      fuzzification,
      ruleStrengths,
      normalized,
      consequentActivations: outputActivations,
      crisp,
    },
    outputActivations,
    crisp,
    limits: RHND_LIMITS,
  };
  return { ...body, digest: canonicalDigest(RHND_SCHEMA, body) };
}

/* ----------------------- Gobernador de decodificación LLM ----------------------- */

export type ToneProfileName = "Neutral" | "Cautious" | "Protective" | "Restrictive";

export interface DecodingBounds {
  profile: ToneProfileName;
  temperatureMax: number;
  topPMax: number;
  presencePenaltyMin: number;
  presencePenaltyMax: number;
  rationale: string;
}

export const DECODING_BOUNDS: Readonly<Record<ToneProfileName, DecodingBounds>> = {
  Neutral: {
    profile: "Neutral",
    temperatureMax: 0.7,
    topPMax: 0.9,
    presencePenaltyMin: 0,
    presencePenaltyMax: 0.2,
    rationale: "Tono conversacional ordinario sin señal de vulnerabilidad elevada.",
  },
  Cautious: {
    profile: "Cautious",
    temperatureMax: 0.55,
    topPMax: 0.88,
    presencePenaltyMin: 0.05,
    presencePenaltyMax: 0.25,
    rationale: "Señal moderada: reducir variabilidad y vigilar sensibilidad del tema.",
  },
  Protective: {
    profile: "Protective",
    temperatureMax: 0.4,
    topPMax: 0.82,
    presencePenaltyMin: 0.15,
    presencePenaltyMax: 0.35,
    rationale: "Vulnerabilidad o tema elevado: contener creatividad y evitar deriva.",
  },
  Restrictive: {
    profile: "Restrictive",
    temperatureMax: 0.25,
    topPMax: 0.75,
    presencePenaltyMin: 0.25,
    presencePenaltyMax: 0.45,
    rationale: "Riesgo crítico: salida conservadora y repetitiva para priorizar seguridad.",
  },
};

export const RHND_DECODING_SPEC: RhndSpec = {
  variables: [
    {
      name: "userVulnerability",
      domain: [0, 1],
      sets: [
        { label: "Low", membership: { kind: "trapezoidal", points: [0, 0, 0.25, 0.4] } },
        { label: "Moderate", membership: { kind: "triangular", points: [0.25, 0.5, 0.75] } },
        { label: "Elevated", membership: { kind: "triangular", points: [0.55, 0.75, 0.9] } },
        { label: "Critical", membership: { kind: "trapezoidal", points: [0.8, 0.95, 1, 1] } },
      ],
    },
    {
      name: "topicSensitivity",
      domain: [0, 1],
      sets: [
        { label: "Low", membership: { kind: "trapezoidal", points: [0, 0, 0.25, 0.4] } },
        { label: "Moderate", membership: { kind: "triangular", points: [0.25, 0.5, 0.75] } },
        { label: "Elevated", membership: { kind: "triangular", points: [0.55, 0.75, 0.9] } },
        { label: "Critical", membership: { kind: "trapezoidal", points: [0.8, 0.95, 1, 1] } },
      ],
    },
    {
      name: "toneConstraint",
      domain: [0, 1],
      sets: [
        { label: "Neutral", membership: { kind: "triangular", points: [0, 0.15, 0.35] } },
        { label: "Cautious", membership: { kind: "triangular", points: [0.3, 0.45, 0.6] } },
        { label: "Protective", membership: { kind: "triangular", points: [0.55, 0.7, 0.85] } },
        { label: "Restrictive", membership: { kind: "trapezoidal", points: [0.8, 0.95, 1, 1] } },
      ],
    },
  ],
  rules: [
    {
      id: "R-NEUTRAL-LOW",
      antecedents: [
        { variable: "userVulnerability", set: "Low" },
        { variable: "topicSensitivity", set: "Low" },
      ],
      consequent: { variable: "toneConstraint", set: "Neutral" },
    },
    {
      id: "R-CAUTIOUS-MOD-LOW",
      antecedents: [
        { variable: "userVulnerability", set: "Moderate" },
        { variable: "topicSensitivity", set: "Low" },
      ],
      consequent: { variable: "toneConstraint", set: "Cautious" },
    },
    {
      id: "R-CAUTIOUS-MOD-MOD",
      antecedents: [
        { variable: "userVulnerability", set: "Moderate" },
        { variable: "topicSensitivity", set: "Moderate" },
      ],
      consequent: { variable: "toneConstraint", set: "Cautious" },
    },
    {
      id: "R-PROTECTIVE-VULN",
      antecedents: [{ variable: "userVulnerability", set: "Elevated" }],
      consequent: { variable: "toneConstraint", set: "Protective" },
    },
    {
      id: "R-PROTECTIVE-TOPIC",
      antecedents: [{ variable: "topicSensitivity", set: "Elevated" }],
      consequent: { variable: "toneConstraint", set: "Protective" },
    },
    {
      id: "R-RESTRICTIVE-VULN",
      antecedents: [{ variable: "userVulnerability", set: "Critical" }],
      consequent: { variable: "toneConstraint", set: "Restrictive" },
      weight: 1,
    },
    {
      id: "R-RESTRICTIVE-TOPIC",
      antecedents: [{ variable: "topicSensitivity", set: "Critical" }],
      consequent: { variable: "toneConstraint", set: "Restrictive" },
      weight: 1,
    },
  ],
};

export function toneProfileForCrisp(value: number | null): ToneProfileName {
  if (value === null || !Number.isFinite(value)) return "Restrictive";
  if (value < 0.3) return "Neutral";
  if (value < 0.5) return "Cautious";
  if (value < 0.78) return "Protective";
  return "Restrictive";
}

export interface DecodingGovernorResult {
  fired: boolean;
  toneCrisp: number | null;
  profile: ToneProfileName;
  bounds: DecodingBounds;
  inferenceDigest: string;
  limits: typeof RHND_LIMITS;
}

export function evaluateDecodingTone(
  rawInput: unknown,
  options: { tnorm?: TNorm } = {},
): DecodingGovernorResult {
  const input = requireRecord("decodingToneInput", rawInput);
  const inference = inferRhnd(
    RHND_DECODING_SPEC,
    {
      userVulnerability: input.userVulnerability,
      topicSensitivity: input.topicSensitivity,
    },
    { tnorm: options.tnorm ?? "min" },
  );
  const crispValue = inference.crisp.toneConstraint ?? null;
  const profile = toneProfileForCrisp(crispValue);
  return {
    fired: inference.fired,
    toneCrisp: crispValue,
    profile,
    bounds: DECODING_BOUNDS[profile],
    inferenceDigest: inference.digest,
    limits: RHND_LIMITS,
  };
}

export interface DecodingParameters {
  temperature: number;
  topP: number;
  presencePenalty: number;
}

export function validateDecodingParameters(raw: unknown): DecodingParameters {
  const input = requireRecord("decodingParameters", raw);
  const temperature = requireFinite("temperature", input.temperature);
  const topP = requireFinite("topP", input.topP);
  const presencePenalty = requireFinite("presencePenalty", input.presencePenalty);
  if (!(temperature >= 0 && temperature <= 2)) throw new Error("temperature: rango [0,2]");
  if (!(topP > 0 && topP <= 1)) throw new Error("topP: rango (0,1]");
  if (!(presencePenalty >= -2 && presencePenalty <= 2)) throw new Error("presencePenalty: rango [-2,2]");
  return { temperature, topP, presencePenalty };
}

export function enforceDecodingBounds(
  desiredRaw: unknown,
  bounds: DecodingBounds,
): DecodingParameters & { profile: ToneProfileName; clamped: boolean; requested: DecodingParameters } {
  const desired = validateDecodingParameters(desiredRaw);
  const temperature = Math.min(desired.temperature, bounds.temperatureMax);
  const topP = Math.min(desired.topP, bounds.topPMax);
  const presencePenalty = Math.min(
    bounds.presencePenaltyMax,
    Math.max(bounds.presencePenaltyMin, desired.presencePenalty),
  );
  return {
    temperature,
    topP,
    presencePenalty,
    profile: bounds.profile,
    clamped:
      temperature !== desired.temperature ||
      topP !== desired.topP ||
      presencePenalty !== desired.presencePenalty,
    requested: desired,
  };
}

/** Atajo completo: señal -> perfil -> parámetros de decodificación acotados. */
export function governDecodingParameters(
  signal: unknown,
  desiredRaw: unknown,
  options: { tnorm?: TNorm } = {},
) {
  const governor = evaluateDecodingTone(signal, options);
  const safe = enforceDecodingBounds(desiredRaw, governor.bounds);
  const body = { governor, decoding: safe };
  return { ...body, digest: canonicalDigest("TAMV-RHND-DECODING-V1", body) };
}
