/**
 * Gobernanza ejecutable de MSR v2.
 *
 * Una política es un documento versionado, con digest canónico y firma, que
 * un motor determinista evalúa sobre un contexto de operación. El motor es
 * fail-closed: sin política aplicable, sin firma válida o con una clase de
 * decisión D2/D3 sin aprobación humana, no devuelve ALLOW.
 */
import { canonicalJson, domainDigest, MSR_CANONICALIZATION } from "./canonical.ts";
import {
  signMsrValue,
  verifySignatureSet,
  type MsrKeyManifest,
  type MsrSignature,
  type SignatureAcceptance,
} from "./crypto.ts";

export const POLICY_SCHEMA = "MSR-POLICY-V2" as const;
export const POLICY_PURPOSE = "POLICY_SIGNATURE" as const;

export type DecisionClass = "D0" | "D1" | "D2" | "D3";
export type PolicyStatus = "ACTIVE" | "SUPERSEDED" | "REVOKED";
export type PolicyAction =
  | "ALLOW"
  | "DENY"
  | "REQUIRE_HUMAN_APPROVAL"
  | "REQUIRE_ADDITIONAL_SIGNATURE"
  | "REQUIRE_MANUAL_REVIEW"
  | "BLOCK_AUTOMATIC_RETRY"
  | "REQUIRE_COMPENSATION"
  | "ESCALATE_GOVERNANCE";

export type ConditionOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in"
  | "not_in"
  | "exists"
  | "contains";

export type Condition =
  | { field: string; op: ConditionOperator; value?: unknown }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

export interface MsrRule {
  rule_id: string;
  priority?: number;
  condition: Condition;
  action: PolicyAction;
  reason?: string;
}

export interface MsrPolicyRequirements {
  human_approval?: boolean;
  separate_approver?: boolean;
  quorum?: number;
  emergency_expiry_hours?: number;
  rollback_plan?: boolean;
  required_finality?: string;
  require_witness?: boolean;
  require_external_anchor?: boolean;
  max_checkpoint_age_seconds?: number;
  signature_acceptance?: SignatureAcceptance;
}

export interface MsrPolicyScope {
  tenants?: string[];
  operation_types?: string[];
}

export interface MsrPolicy {
  policy_id: string;
  version: string;
  status: PolicyStatus;
  effective_at: string;
  expires_at: string | null;
  decision_class: DecisionClass;
  scope: MsrPolicyScope;
  requires: MsrPolicyRequirements;
  default_action: PolicyAction;
  rules: MsrRule[];
  canonicalization: string;
  content_digest: string;
  signature_set: MsrSignature[];
}

export type PolicyDocument = Omit<MsrPolicy, "content_digest" | "signature_set">;

/** Precedencia conservadora: la acción más restrictiva gana. */
export const ACTION_RANK: Record<PolicyAction, number> = {
  DENY: 100,
  ESCALATE_GOVERNANCE: 90,
  REQUIRE_COMPENSATION: 80,
  BLOCK_AUTOMATIC_RETRY: 70,
  REQUIRE_HUMAN_APPROVAL: 60,
  REQUIRE_ADDITIONAL_SIGNATURE: 50,
  REQUIRE_MANUAL_REVIEW: 40,
  ALLOW: 0,
};

export interface PolicyEvaluation {
  applicable: boolean;
  policy_id: string;
  policy_version: string;
  decision_class: DecisionClass;
  action: PolicyAction;
  matched_rules: string[];
  reasons: string[];
  failures: string[];
  warnings: string[];
  requires_human_approval: boolean;
  requires_separate_approver: boolean;
  policy_digest: string;
  evaluated_at: string;
  operation_digest: string;
}

export interface EvaluatePolicyOptions {
  now: Date;
  keys?: MsrKeyManifest;
  allowUnsigned?: boolean;
}

export function policyBody(policy: MsrPolicy): Omit<MsrPolicy, "content_digest" | "signature_set"> {
  const { content_digest: _ignoredDigest, signature_set: _ignoredSignatures, ...body } = policy;
  void _ignoredDigest;
  void _ignoredSignatures;
  return {
    policy_id: body.policy_id,
    version: body.version,
    status: body.status,
    effective_at: body.effective_at,
    expires_at: body.expires_at,
    decision_class: body.decision_class,
    scope: body.scope,
    requires: body.requires,
    default_action: body.default_action,
    rules: body.rules,
    canonicalization: body.canonicalization,
  };
}

export function policyContentDigest(policy: PolicyDocument | MsrPolicy): string {
  const body = "content_digest" in policy ? policyBody(policy as MsrPolicy) : (policy as PolicyDocument);
  return domainDigest("POLICY_CONTENT", POLICY_SCHEMA, body);
}

export interface PolicySealOptions {
  key_id: string;
  private_key: string;
  scheme?: "Ed25519";
}

/** Sella una política: calcula el digest y firma el cuerpo con el digest. */
export function sealPolicy(draft: PolicyDocument, signer: PolicySealOptions): MsrPolicy {
  const contentDigest = policyContentDigest(draft);
  const signedBody = { ...draft, content_digest: contentDigest };
  const scheme = signer.scheme ?? "Ed25519";
  const signature = signMsrValue(
    POLICY_PURPOSE,
    POLICY_SCHEMA,
    signedBody,
    signer.private_key,
  );
  return {
    ...signedBody,
    signature_set: [
      { scheme, key_id: signer.key_id, context: POLICY_PURPOSE, signature },
    ],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function getField(context: Record<string, unknown>, path: string): unknown {
  if (Object.prototype.hasOwnProperty.call(context, path)) return context[path];
  const parts = path.split(".").filter(Boolean);
  // Las políticas usan rutas como `operation.risk_score`, pero el contexto
  // puede entregarse plano. Si el primer segmento no existe, se omite.
  if (parts.length > 1 && !Object.prototype.hasOwnProperty.call(context, parts[0])) {
    parts.shift();
  }
  let current: unknown = context;
  for (const part of parts) {
    if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, part)) return undefined;
    current = current[part];
  }
  return current;
}

export function evaluateCondition(condition: Condition, context: Record<string, unknown>): boolean {
  if (!isRecord(condition)) return false;
  if ("all" in condition) {
    return Array.isArray(condition.all) && condition.all.every((item) => evaluateCondition(item, context));
  }
  if ("any" in condition) {
    return Array.isArray(condition.any) && condition.any.some((item) => evaluateCondition(item, context));
  }
  if ("not" in condition) {
    return !evaluateCondition(condition.not, context);
  }
  if (typeof condition.field !== "string" || typeof condition.op !== "string") return false;
  const actual = getField(context, condition.field);
  const expected = condition.value;
  switch (condition.op) {
    case "exists":
      return actual !== undefined && actual !== null;
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "gt":
      return typeof actual === "number" && typeof expected === "number" && actual > expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "lt":
      return typeof actual === "number" && typeof expected === "number" && actual < expected;
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "in":
      return Array.isArray(expected) && expected.includes(actual);
    case "not_in":
      return Array.isArray(expected) && !expected.includes(actual);
    case "contains":
      return typeof actual === "string" && typeof expected === "string" && actual.includes(expected);
    default:
      return false;
  }
}

function scopeApplies(policy: MsrPolicy, operation: Record<string, unknown>): boolean {
  const tenant = typeof operation.tenant_id === "string" ? operation.tenant_id : undefined;
  const operationType = typeof operation.operation_type === "string" ? operation.operation_type : undefined;
  const tenants = policy.scope?.tenants;
  const types = policy.scope?.operation_types;
  if (Array.isArray(tenants) && tenants.length > 0 && !tenants.includes("*") && (!tenant || !tenants.includes(tenant))) {
    return false;
  }
  if (Array.isArray(types) && types.length > 0 && !types.includes("*") && (!operationType || !types.includes(operationType))) {
    return false;
  }
  return true;
}

function approvalList(operation: Record<string, unknown>): string[] {
  const raw = operation.approved_by;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0))];
}

function chooseAction(actions: PolicyAction[]): PolicyAction {
  if (actions.length === 0) return "ALLOW";
  return actions.reduce((winner, candidate) =>
    ACTION_RANK[candidate] > ACTION_RANK[winner] ? candidate : winner,
  );
}

export function validatePolicy(policy: MsrPolicy): string[] {
  const problems: string[] = [];
  if (!policy.policy_id.trim()) problems.push("policy_id vacío.");
  if (!/^\d+\.\d+\.\d+$/u.test(policy.version)) problems.push("version no es semver.");
  if (!["ACTIVE", "SUPERSEDED", "REVOKED"].includes(policy.status)) problems.push("status inválido.");
  if (!["D0", "D1", "D2", "D3"].includes(policy.decision_class)) problems.push("decision_class inválido.");
  if (!Number.isFinite(Date.parse(policy.effective_at))) problems.push("effective_at inválido.");
  if (policy.expires_at !== null && !Number.isFinite(Date.parse(policy.expires_at))) problems.push("expires_at inválido.");
  if (!Array.isArray(policy.rules)) problems.push("rules no es un arreglo.");
  if (policy.canonicalization !== MSR_CANONICALIZATION) problems.push("canonicalization no coincide.");
  if (policyContentDigest(policy) !== policy.content_digest) problems.push("content_digest no corresponde al cuerpo.");
  for (const rule of policy.rules ?? []) {
    if (!rule.rule_id?.trim()) problems.push("Regla sin rule_id.");
    if (!(rule.action in ACTION_RANK)) problems.push(`Acción desconocida en ${rule.rule_id}.`);
  }
  return problems;
}

/**
 * Evalúa una política. No ejecuta la acción: devuelve la decisión y sus
 * razones para que un componente autorizado la registre o la aplique.
 */
export function evaluatePolicy(
  policy: MsrPolicy,
  operation: Record<string, unknown>,
  options: EvaluatePolicyOptions,
): PolicyEvaluation {
  const nowIso = options.now.toISOString();
  const operationDigest = domainDigest("OPERATION_CONTEXT", "MSR-OPERATION-V2", operation);
  const reasons: string[] = [];
  const failures: string[] = [];
  const warnings: string[] = [];
  const matched: string[] = [];

  const base: Omit<PolicyEvaluation, "applicable" | "action" | "reasons" | "failures" | "warnings" | "matched_rules" | "requires_human_approval" | "requires_separate_approver"> = {
    policy_id: policy.policy_id,
    policy_version: policy.version,
    decision_class: policy.decision_class,
    policy_digest: policy.content_digest,
    evaluated_at: nowIso,
    operation_digest: operationDigest,
  };

  if (!scopeApplies(policy, operation)) {
    return {
      ...base,
      applicable: false,
      action: "ESCALATE_GOVERNANCE",
      matched_rules: [],
      reasons: ["La política no cubre este tenant o tipo de operación."],
      failures: ["POLICY_NOT_APPLICABLE"],
      warnings,
      requires_human_approval: true,
      requires_separate_approver: true,
    };
  }

  const problems = validatePolicy(policy);
  if (problems.length > 0) {
    return {
      ...base,
      applicable: true,
      action: "DENY",
      matched_rules: [],
      reasons: problems,
      failures: ["POLICY_INVALID"],
      warnings,
      requires_human_approval: true,
      requires_separate_approver: true,
    };
  }

  if (policy.status !== "ACTIVE") {
    return {
      ...base,
      applicable: true,
      action: "DENY",
      matched_rules: [],
      reasons: [`La política está en estado ${policy.status}.`],
      failures: [policy.status === "SUPERSEDED" ? "POLICY_SUPERSEDED" : "POLICY_REVOKED"],
      warnings,
      requires_human_approval: true,
      requires_separate_approver: true,
    };
  }

  const effective = Date.parse(policy.effective_at);
  if (effective > options.now.getTime()) {
    return {
      ...base,
      applicable: true,
      action: "DENY",
      matched_rules: [],
      reasons: ["La política aún no está vigente."],
      failures: ["POLICY_NOT_YET_EFFECTIVE"],
      warnings,
      requires_human_approval: true,
      requires_separate_approver: true,
    };
  }
  if (policy.expires_at && Date.parse(policy.expires_at) <= options.now.getTime()) {
    return {
      ...base,
      applicable: true,
      action: "DENY",
      matched_rules: [],
      reasons: ["La política caducó."],
      failures: ["POLICY_EXPIRED"],
      warnings,
      requires_human_approval: true,
      requires_separate_approver: true,
    };
  }

  if (!policy.signature_set || policy.signature_set.length === 0) {
    if (!options.allowUnsigned) {
      return {
        ...base,
        applicable: true,
        action: "DENY",
        matched_rules: [],
        reasons: ["La política no tiene firma."],
        failures: ["POLICY_UNSIGNED"],
        warnings,
        requires_human_approval: true,
        requires_separate_approver: true,
      };
    }
    warnings.push("Política sin firma aceptada por configuración explícita de desarrollo.");
  } else {
    if (!options.keys) {
      return {
        ...base,
        applicable: true,
        action: "DENY",
        matched_rules: [],
        reasons: ["No hay manifiesto de claves para verificar la política."],
        failures: ["KEY_MANIFEST_MISSING"],
        warnings,
        requires_human_approval: true,
        requires_separate_approver: true,
      };
    }
    const verification = verifySignatureSet(policy.signature_set, {
      purpose: POLICY_PURPOSE,
      schema: POLICY_SCHEMA,
      value: { ...policyBody(policy), content_digest: policy.content_digest },
      keys: options.keys,
      now: options.now,
      acceptance: policy.requires?.signature_acceptance ?? "REQUIRE_ALL_ACTIVE_SIGNATURES",
    });
    if (!verification.ok) {
      return {
        ...base,
        applicable: true,
        action: "DENY",
        matched_rules: [],
        reasons: ["La firma de la política no verifica.", ...verification.failures],
        failures: ["POLICY_SIGNATURE_INVALID"],
        warnings: [...warnings, ...verification.warnings],
        requires_human_approval: true,
        requires_separate_approver: true,
      };
    }
  }

  const actions: PolicyAction[] = [];
  const ordered = [...policy.rules].sort((left, right) => {
    const byPriority = (left.priority ?? 100) - (right.priority ?? 100);
    return byPriority !== 0 ? byPriority : left.rule_id.localeCompare(right.rule_id);
  });
  for (const rule of ordered) {
    if (!evaluateCondition(rule.condition, operation)) continue;
    matched.push(rule.rule_id);
    actions.push(rule.action);
    if (rule.reason) reasons.push(`${rule.rule_id}: ${rule.reason}`);
  }

  let action = chooseAction(actions.length > 0 ? actions : [policy.default_action]);
  if (actions.length === 0) reasons.push("Ninguna regla coincidió; se aplica default_action.");

  const approvedBy = approvalList(operation);
  const proposedBy = typeof operation.proposed_by === "string" ? operation.proposed_by : undefined;
  if (proposedBy && approvedBy.includes(proposedBy)) {
    action = "DENY";
    reasons.push("El proponente figura entre los aprobadores.");
    failures.push("SELF_APPROVAL");
  }

  if (policy.decision_class === "D2" || policy.decision_class === "D3") {
    if (ACTION_RANK[action] < ACTION_RANK.REQUIRE_HUMAN_APPROVAL) {
      action = "REQUIRE_HUMAN_APPROVAL";
      reasons.push(`La clase ${policy.decision_class} exige aprobación humana.`);
    }
  }

  if (policy.requires?.human_approval && ACTION_RANK[action] < ACTION_RANK.REQUIRE_HUMAN_APPROVAL) {
    action = "REQUIRE_HUMAN_APPROVAL";
  }
  if (policy.requires?.separate_approver && approvedBy.length < 2) {
    if (ACTION_RANK[action] < ACTION_RANK.REQUIRE_ADDITIONAL_SIGNATURE) {
      action = "REQUIRE_ADDITIONAL_SIGNATURE";
    }
    reasons.push("Se exige un aprobador distinto del proponente.");
  }
  if (typeof policy.requires?.quorum === "number" && approvedBy.length < policy.requires.quorum) {
    if (ACTION_RANK[action] < ACTION_RANK.REQUIRE_ADDITIONAL_SIGNATURE) {
      action = "REQUIRE_ADDITIONAL_SIGNATURE";
    }
    reasons.push(`Quórum insuficiente: ${approvedBy.length}/${policy.requires.quorum}.`);
  }

  if (operation.emergency === true) {
    const hours = policy.requires?.emergency_expiry_hours;
    const expiresAt = typeof operation.emergency_expires_at === "string"
      ? Date.parse(operation.emergency_expires_at)
      : Number.NaN;
    if (typeof hours !== "number" || hours <= 0) {
      action = "DENY";
      reasons.push("La política no permite excepciones de emergencia.");
      failures.push("EMERGENCY_NOT_ALLOWED");
    } else if (!Number.isFinite(expiresAt)) {
      action = "DENY";
      reasons.push("La emergencia no declara expiración.");
      failures.push("EMERGENCY_WITHOUT_EXPIRY");
    } else if (expiresAt <= options.now.getTime()) {
      action = "DENY";
      reasons.push("La excepción de emergencia ya caducó.");
      failures.push("EMERGENCY_EXPIRED");
    } else if (expiresAt > options.now.getTime() + hours * 3_600_000) {
      action = "DENY";
      reasons.push("La excepción excede la ventana permitida.");
      failures.push("EMERGENCY_TOO_LONG");
    }
    if (approvedBy.length < 2) {
      action = "DENY";
      reasons.push("La emergencia exige doble control humano.");
      failures.push("EMERGENCY_DOUBLE_CONTROL_MISSING");
    }
  }

  return {
    ...base,
    applicable: true,
    action,
    matched_rules: matched,
    reasons,
    failures: [...new Set(failures)],
    warnings,
    requires_human_approval:
      policy.decision_class === "D2" ||
      policy.decision_class === "D3" ||
      ACTION_RANK[action] >= ACTION_RANK.REQUIRE_HUMAN_APPROVAL,
    requires_separate_approver: policy.requires?.separate_approver === true,
  };
}

/** Firma de diagnóstico: expone el cuerpo canónico para comparaciones en pruebas. */
export function canonicalPolicy(policy: MsrPolicy): string {
  return canonicalJson({ ...policyBody(policy), content_digest: policy.content_digest });
}
