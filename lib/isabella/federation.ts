/**
 * Mapa heptafederado y «Razón de Estado Digital».
 *
 * Implementa de forma nativa y determinista lo que es verificable de la
 * propuesta heptafederada: el registro de capacidades con su estado real y un
 * recorrido previo a cada operación (validación, política, seguridad,
 * orquestación y auditoría). No ejecuta la operación: devuelve un dictamen.
 */
import registry from "../../data/isabella/capabilities.json" with { type: "json" };
import { evaluateAction, routeIntent, validateAction } from "./lumen.ts";
import { canonicalJson, sha256Hex } from "./mnemos.ts";
import { scanForSecrets } from "../skills/output-gate.ts";
import type { ActionRequest, GovernanceDecision, RiskLevel } from "./types.ts";

export type CapabilityStatus = "implemented" | "partial" | "not_implemented";

export function federationMap() {
  const capabilities = registry.capabilities as Array<{ id: string; name: string; federation: string; status: string; exists: string; gap: string; evidence: string[] }>;
  const count = (status: CapabilityStatus) => capabilities.filter((item) => item.status === status).length;
  return {
    schema: registry.schema,
    reviewedAt: registry.reviewedAt,
    semantics: registry.semantics,
    summary: {
      total: capabilities.length,
      implemented: count("implemented"),
      partial: count("partial"),
      notImplemented: count("not_implemented"),
    },
    federations: registry.federations.map((federation) => ({
      ...federation,
      capabilities: capabilities.filter((item) => item.federation === federation.id),
    })),
    relations: registry.relations,
  };
}

export interface OperationRequest {
  action: ActionRequest;
  intent?: string;
  description?: string;
  /** Escala 1 (mínimo) a 5 (máximo). */
  impact: number;
  benefit: number;
  cost: number;
  /** Probabilidad de que el daño ocurra, de 0 a 1. */
  probability: number;
}

export type StageName = "validacion" | "razon_de_estado" | "seguridad" | "politicas" | "orquestacion" | "ejecucion";

export interface StageRecord {
  stage: StageName;
  outcome: string;
  detail: string;
  hash: string;
}

export interface OperationAssessment {
  verdict: GovernanceDecision;
  requiresHumanReview: boolean;
  scores: { risk: number; riskLevel: RiskLevel; priority: number } | null;
  plannedSkill: string | null;
  stages: StageRecord[];
  auditHash: string;
  limits: string[];
}

/** Complemento de la puerta de salida: formas que aquélla no cubre. */
const EXTRA_SECRETS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/u,
  /\bsk-[A-Za-z0-9_-]{16,}/u,
  /\bpostgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/]+@/iu,
];

const LEVELS: readonly RiskLevel[] = ["low", "medium", "high", "critical"];

/** El nivel declarado nunca rebaja el calculado: gana el más severo. */
function riskLevelFor(risk: number, declared: RiskLevel): RiskLevel {
  const computed: RiskLevel = risk >= 4 ? "critical" : risk >= 2.5 ? "high" : risk >= 1.25 ? "medium" : "low";
  return LEVELS[Math.max(LEVELS.indexOf(computed), LEVELS.indexOf(declared))];
}

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

export function assessOperation(input: unknown, now = new Date()): OperationAssessment {
  const stages: StageRecord[] = [];
  let previous = sha256Hex(canonicalJson({ at: now.toISOString() }));
  const record = (stage: StageName, outcome: string, detail: string) => {
    previous = sha256Hex(canonicalJson({ previous, stage, outcome, detail }));
    stages.push({ stage, outcome, detail, hash: previous });
  };
  const finish = (
    verdict: GovernanceDecision,
    scores: OperationAssessment["scores"],
    plannedSkill: string | null,
  ): OperationAssessment => {
    record("ejecucion", "no_ejecutada", "Esta capa sólo dictamina; ninguna operación se ejecuta aquí.");
    return {
      verdict,
      requiresHumanReview: verdict !== "permit",
      scores,
      plannedSkill,
      stages,
      auditHash: previous,
      limits: [
        "Impacto, beneficio, costo y probabilidad los declara quien consulta; no se miden.",
        "La cadena de huellas detecta cambios en este dictamen; no es una firma ni un registro durable.",
        "No sustituye revisión humana.",
      ],
    };
  };

  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const validated = validateAction(data.action);
  if (!validated.ok || !inRange(data.impact, 1, 5) || !inRange(data.benefit, 1, 5) || !inRange(data.cost, 1, 5) || !inRange(data.probability, 0, 1)) {
    record("validacion", "rechazada", validated.ok ? "impact, benefit y cost van de 1 a 5; probability de 0 a 1." : validated.problems.join(" "));
    return finish("block", null, null);
  }
  record("validacion", "aceptada", "Entrada completa y en rango.");

  const risk = Math.round(data.impact * data.probability * 100) / 100;
  const riskLevel = riskLevelFor(risk, validated.action.riskLevel);
  const scores = { risk, riskLevel, priority: Math.round((data.benefit - data.cost - risk) * 100) / 100 };
  record("razon_de_estado", riskLevel, `riesgo=${risk}; prioridad=${scores.priority}`);

  const text = [validated.action.action, validated.action.target, typeof data.description === "string" ? data.description : ""].join("\n");
  if (!scanForSecrets(text).clean || EXTRA_SECRETS.some((pattern) => pattern.test(text))) {
    record("seguridad", "bloqueada", "La operación contiene lo que parece una credencial; no se conserva su texto.");
    return finish("block", scores, null);
  }
  record("seguridad", "sin_hallazgos", "No se detectaron patrones de credenciales conocidos.");

  const governance = evaluateAction({ ...validated.action, riskLevel }, {}, now);
  record("politicas", governance.decision, governance.rationale);
  if (governance.decision === "block") return finish("block", scores, null);

  const route = typeof data.intent === "string" ? routeIntent(data.intent) : null;
  const plannedSkill = route?.skillId ?? validated.action.skillId;
  record("orquestacion", "planificada", `skill=${plannedSkill}`);
  return finish(governance.decision, scores, plannedSkill);
}
