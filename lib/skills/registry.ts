/**
 * Registro y ejecutor de skills de TAMV.
 *
 * El ejecutor es deliberadamente conservador:
 *  - una skill que no declara `canRun` no se ejecuta;
 *  - un resultado exitoso sin evidencia verificada se degrada;
 *  - cualquier credencial detectada en toda la salida bloquea el resultado;
 *  - los errores internos nunca se exponen al modelo ni al usuario;
 *  - el riesgo alto o crítico exige revisión humana.
 */
import {
  createAuditEvent,
  makeResult,
  nowIso,
  requiresReviewForRisk,
  validateResult,
  type SkillAuditEvent,
  type SkillContext,
  type SkillFederation,
  type SkillResult,
  type TamvSkill,
} from "./contracts.ts";
import { redactDeep, scanForSecrets } from "./output-gate.ts";
import { evaluateCapability, type CapabilityEvaluationContext } from "../isabella/agent-capability-policy.ts";

type AnySkill = TamvSkill<any, any>;

export interface RunSkillOptions {
  timeoutMs?: number;
  /** Trusted server-side capability context; omitted only for local test callers. */
  capability?: { id: string; context: CapabilityEvaluationContext };
}

export class SkillRegistry {
  private readonly skills = new Map<string, AnySkill>();

  register(skill: AnySkill): this {
    if (!skill.id.trim()) throw new Error("La skill debe declarar un id no vacío.");
    if (this.skills.has(skill.id)) throw new Error(`Skill duplicada: ${skill.id}`);
    this.skills.set(skill.id, skill);
    return this;
  }

  get(id: string): AnySkill | undefined {
    return this.skills.get(id);
  }

  has(id: string): boolean {
    return this.skills.has(id);
  }

  size(): number {
    return this.skills.size;
  }

  list(): AnySkill[] {
    return [...this.skills.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  byFederation(federation: SkillFederation): AnySkill[] {
    return this.list().filter((skill) => skill.federation === federation);
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Skill execution timed out.")), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}

function blockedSerializationResult<TOutput>(
  skillId: string,
  clock: () => Date,
): SkillResult<TOutput> {
  return makeResult<TOutput>({
    skillId,
    status: "blocked",
    summary: "La salida de la skill se bloqueó porque no pudo validarse de forma segura.",
    data: null as TOutput,
    warnings: ["No se propagó el contenido porque falló la inspección de seguridad."],
    auditEvents: [createAuditEvent("skill.blocked", skillId, nowIso(clock), "output-serialization")],
    requiresHumanReview: true,
  });
}

/**
 * Inspecciona exactamente los campos que el adaptador expone al agente.
 * Incluye evidencia y eventos de auditoría: ambos son contenido de salida y no
 * deben convertirse en un canal lateral para exfiltrar credenciales.
 */
function applyOutputGate<TOutput>(
  skillId: string,
  result: SkillResult<TOutput>,
  events: SkillAuditEvent[],
  clock: () => Date,
  reviewRequired: boolean,
): SkillResult<TOutput> {
  let serialized: string;
  try {
    serialized = JSON.stringify({
      summary: result.summary,
      data: result.data,
      evidence: result.evidence,
      warnings: result.warnings,
      auditEvents: events,
    });
    if (typeof serialized !== "string") {
      return blockedSerializationResult<TOutput>(skillId, clock);
    }
  } catch {
    // Circular references, BigInt and hostile serialization hooks fail closed.
    return blockedSerializationResult<TOutput>(skillId, clock);
  }

  const scan = scanForSecrets(serialized);
  if (!scan.clean) {
    const labels = [...new Set(scan.findings.map((finding) => finding.label))].join(", ");
    const safeEvents = redactDeep([
      ...events,
      createAuditEvent("skill.blocked", skillId, nowIso(clock), "output-gate"),
    ]);
    return makeResult<TOutput>({
      skillId: skillId,
      status: "blocked",
      summary: `Salida bloqueada por la puerta de seguridad: ${labels}.`,
      data: redactDeep(result.data),
      evidence: redactDeep(result.evidence),
      warnings: redactDeep([
        ...result.warnings,
        "Se detectaron credenciales de alta confianza en la salida; el valor fue redactado.",
      ]),
      auditEvents: safeEvents,
      requiresHumanReview: true,
    });
  }

  let problems: string[];
  try {
    problems = validateResult(result);
  } catch {
    return blockedSerializationResult<TOutput>(skillId, clock);
  }

  let status = result.status;
  const warnings = [...result.warnings];
  if (problems.length > 0 && status === "success") {
    status = "partial";
    warnings.push(...problems);
  }

  return makeResult<TOutput>({
    skillId: skillId,
    status,
    summary: redactDeep(result.summary),
    data: redactDeep(result.data),
    evidence: redactDeep(result.evidence),
    warnings: redactDeep(warnings),
    auditEvents: redactDeep([
      ...events,
      createAuditEvent(
        status === "success" ? "skill.completed" : status === "blocked" ? "skill.blocked" : "skill.completed",
        skillId,
        nowIso(clock),
        status,
      ),
    ]),
    requiresHumanReview: result.requiresHumanReview || reviewRequired,
  });
}

export async function runSkill<TInput, TOutput>(
  skill: TamvSkill<TInput, TOutput>,
  input: TInput,
  context: SkillContext,
  options: RunSkillOptions = {},
): Promise<SkillResult<TOutput>> {
  const clock = context.clock ?? (() => new Date());
  const startedAt = nowIso(clock);
  const invoked = createAuditEvent("skill.invoked", skill.id, startedAt, context.intent);
  const reviewRequired = requiresReviewForRisk(skill.risk);

  if (options.capability) {
    const decision = evaluateCapability(options.capability.id, options.capability.context);
    if (!decision.allowed) {
      const blocked = makeResult<TOutput>({
        skillId: skill.id,
        status: "blocked",
        summary: "La política de capacidades bloqueó la ejecución de la skill.",
        data: null as TOutput,
        warnings: ["No se ejecutó la skill porque faltan requisitos de autorización."],
        auditEvents: [createAuditEvent("skill.blocked", skill.id, nowIso(clock), `capability-policy:${decision.reasonCode}`)],
        requiresHumanReview: true,
      });
      return applyOutputGate(skill.id, blocked, [invoked, ...blocked.auditEvents], clock, true);
    }
  }

  let allowed = false;
  try {
    allowed = skill.canRun(input, context);
  } catch {
    const failure = makeResult<TOutput>({
      skillId: skill.id,
      status: "failed",
      summary: "No fue posible validar la entrada de la skill; no se ejecutó.",
      data: null as TOutput,
      warnings: ["La comprobación previa falló; la skill no se ejecutó."],
      auditEvents: [createAuditEvent("skill.failed", skill.id, nowIso(clock), "canRun-error")],
      requiresHumanReview: reviewRequired,
    });
    return applyOutputGate(skill.id, failure, [invoked, ...failure.auditEvents], clock, reviewRequired);
  }

  if (!allowed) {
    const blocked = makeResult<TOutput>({
      skillId: skill.id,
      status: "blocked",
      summary: `La skill ${skill.id} declinó ejecutarse para esta entrada.`,
      data: null as TOutput,
      evidence: context.evidence ?? [],
      warnings: ["La entrada no cumple las condiciones declaradas por la skill."],
      auditEvents: [createAuditEvent("skill.blocked", skill.id, nowIso(clock), "canRun-false")],
      requiresHumanReview: reviewRequired,
    });
    return applyOutputGate(skill.id, blocked, [invoked, ...blocked.auditEvents], clock, reviewRequired);
  }

  let result: SkillResult<TOutput>;
  try {
    const run = skill.run(input, context);
    result = options.timeoutMs && options.timeoutMs > 0
      ? await withTimeout(run, options.timeoutMs)
      : await run;
    if (!result || typeof result !== "object") {
      throw new TypeError("Skill returned an invalid result.");
    }
  } catch {
    result = makeResult<TOutput>({
      skillId: skill.id,
      status: "failed",
      summary: "La skill no pudo completar la ejecución; el resultado no se considera exitoso.",
      data: null as TOutput,
      warnings: ["La ejecución fue interrumpida; no se debe interpretar como éxito."],
      auditEvents: [createAuditEvent("skill.failed", skill.id, nowIso(clock), "run-error")],
      requiresHumanReview: reviewRequired,
    });
  }

  return applyOutputGate(skill.id, result, [invoked, ...result.auditEvents], clock, reviewRequired);
}

/** Ejecuta todas las skills de una federación y devuelve un resumen agregado. */
export async function runFederation<TInput>(
  registry: SkillRegistry,
  federation: SkillFederation,
  input: TInput,
  context: SkillContext,
  options: RunSkillOptions = {},
): Promise<Array<SkillResult<unknown>>> {
  const results: Array<SkillResult<unknown>> = [];
  for (const skill of registry.byFederation(federation)) {
    results.push(await runSkill(skill, input, context, options));
  }
  return results;
}
