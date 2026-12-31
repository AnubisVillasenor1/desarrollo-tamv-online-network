/**
 * Puente de gobernanza del TAMV Gateway nativo (services/tamv-gateway-fusion, TGW v1.0).
 *
 * Orden canonico TRKI: authn -> CROWN -> consentimiento -> riesgo -> HyperCore
 * (solo tras ALLOW) -> ejecucion -> recibo/ledger. El gateway Python aplica
 * autenticacion EdDSA/API keys, RBAC por alcance, clasificacion de egreso,
 * rate limits, breaker y auditoria encadenada; este modulo anade la capa CROWN
 * de 6 factores, el recibo de gobierno y la verificacion determinista posterior
 * a la autorizacion, sin duplicar el transporte HTTP.
 */
import { evaluateCrown, type CrownFactorInput, type CrownVerdict, type CrownVerdictKind } from "../governance/crown.ts";
import { canonicalDigest } from "../governance/canonical-json.ts";
import {
  GOVERNANCE_ACTION_CONTRACT_VERSION,
  type GovernanceDecision,
  type GovernanceDecisionRecord,
} from "../governance/action-contract.ts";
import type { GovernanceLedger } from "../governance/governance-ledger.ts";
import type { Hypercore, HypercoreRunResult } from "../hypercore/core.ts";

export const NATIVE_GATEWAY_BRIDGE_VERSION = "tamv-native-gateway-bridge/1.0.0" as const;

export const GATEWAY_DATA_CLASS_RANK = {
  public: 0,
  internal: 1,
  personal: 2,
  restricted: 3,
} as const;

export type GatewayDataClass = keyof typeof GATEWAY_DATA_CLASS_RANK;
export type GatewayRisk = "low" | "medium" | "high" | "critical";
export type GatewayDirective = "allow" | "repair" | "degrade" | "escalate" | "deny";
export type GatewayDecisionClass = "D0" | "D1" | "D2" | "D3";

export interface GatewayActionRequest {
  operationId: string;
  operationType: string;
  decisionClass?: GatewayDecisionClass;
  workspace: string;
  model?: string;
  tool?: string;
  identity: {
    authenticated: boolean;
    principalId?: string;
    evidenceRef?: string;
  };
  authority: {
    grants: readonly string[];
    required: string;
    evidenceRef?: string;
  };
  policy: {
    decision: "allow" | "deny" | "require_approval";
    ruleId?: string;
    evidenceRef?: string;
  };
  safety: {
    promptInjectionDetected: boolean;
    dataClass: GatewayDataClass;
    maxDataClass: GatewayDataClass;
    evidenceRef?: string;
    /** Texto a verificar con HyperCore solo despues de ALLOW (nunca antes de politica). */
    analysisText?: string;
  };
  validity: {
    expiresAt: string;
    evidenceRef?: string;
  };
  /** Marca ISO inyectable; si falta se usa el reloj de las opciones. */
  evaluatedAt?: string;
  risk?: GatewayRisk;
  requiresHumanApproval?: boolean;
  repairableDefects?: readonly string[];
  degradedScope?: string;
  requestDigest: string;
}

export interface NativeGatewayHypercoreEvidence {
  verdict: string;
  receipt: { sequence: number; hash: string };
  cacheHit: boolean;
  policyVersion: string;
}

export interface NativeGatewayAuthorizationResult {
  ok: boolean;
  directive: GatewayDirective;
  code: string;
  httpStatus: number;
  operationId: string;
  requestDigest: string;
  crown: CrownVerdict | null;
  decisionRecord: GovernanceDecisionRecord | null;
  ledgerEvidenceId: string | null;
  hypercore: NativeGatewayHypercoreEvidence | null;
  evaluatedAt: string;
  expiresAt: string | null;
}

export interface NativeGatewayBridgeOptions {
  ledger?: GovernanceLedger;
  hypercore?: Hypercore;
  /** Bearer completo (p.ej. "Bearer ...") para HyperCore; nunca se registra. */
  hypercoreAuthorization?: string;
  hypercoreDeadlineMs?: number;
  now?: () => Date;
}

export interface NativeGatewayBridgeStats {
  evaluations: number;
  allowed: number;
  denied: number;
  ledgerReceipts: number;
  hypercoreChecks: number;
}

const DIRECTIVE_BY_VERDICT: Record<CrownVerdictKind, GatewayDirective> = {
  ALLOW: "allow",
  REPAIR: "repair",
  DEGRADE: "degrade",
  ESCALATE: "escalate",
  REJECT: "deny",
};

const STATUS_BY_DIRECTIVE: Record<GatewayDirective, number> = {
  allow: 200,
  repair: 400,
  degrade: 403,
  escalate: 403,
  deny: 403,
};

const GOVERNANCE_DECISION_BY_DIRECTIVE: Record<GatewayDirective, GovernanceDecision> = {
  allow: "ALLOW",
  repair: "MODIFY",
  degrade: "MODIFY",
  escalate: "APPROVAL_REQUIRED",
  deny: "DENY",
};

const VALID_DATA_CLASSES = new Set<string>(Object.keys(GATEWAY_DATA_CLASS_RANK));
const CODE_SAFE = /^[A-Z][A-Z0-9_]{0,63}$/;
const DIGEST_MAX = 256;

function nonEmpty(value: unknown, max = 256): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function isDataClass(value: unknown): value is GatewayDataClass {
  return typeof value === "string" && VALID_DATA_CLASSES.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function defaultDecisionClass(request: GatewayActionRequest): GatewayDecisionClass {
  if (request.decisionClass) return request.decisionClass;
  if (request.risk === "critical") return "D3";
  if (request.risk === "high") return "D2";
  return "D1";
}

function invalidResult(operationId: string, requestDigest: string, evaluatedAt: string): NativeGatewayAuthorizationResult {
  return {
    ok: false,
    directive: "deny",
    code: "INVALID_REQUEST",
    httpStatus: 400,
    operationId: typeof operationId === "string" ? operationId.slice(0, 128) : "",
    requestDigest: typeof requestDigest === "string" ? requestDigest.slice(0, DIGEST_MAX) : "",
    crown: null,
    decisionRecord: null,
    ledgerEvidenceId: null,
    hypercore: null,
    evaluatedAt,
    expiresAt: null,
  };
}

/** Evalua los 6 factores CROWN para una accion del gateway. Funcion pura y fail-closed. */
export function buildCrownInput(request: GatewayActionRequest, evaluatedAt: string) {
  const principalPresent = request.identity?.authenticated === true && nonEmpty(request.identity.principalId);
  const authorityPresent = Array.isArray(request.authority?.grants)
    && nonEmpty(request.authority.required)
    && request.authority.grants.includes(request.authority.required);
  // require_approval es una decision de politica conocida: el factor esta presente y CROWN escala.
  const policyPresent = request.policy?.decision === "allow" || request.policy?.decision === "require_approval";
  const evidencePresent = nonEmpty(request.requestDigest, DIGEST_MAX);
  const validClasses = isDataClass(request.safety?.dataClass) && isDataClass(request.safety?.maxDataClass);
  const safetyPresent = validClasses
    && request.safety.promptInjectionDetected === false
    && GATEWAY_DATA_CLASS_RANK[request.safety.dataClass] <= GATEWAY_DATA_CLASS_RANK[request.safety.maxDataClass];
  const validityPresent = nonEmpty(request.validity?.expiresAt, 64);

  const base = `gateway:${request.operationId}`;
  const factor = (present: boolean, ref: string | undefined, fallback: string): CrownFactorInput => ({
    present,
    evidence_ref: present ? (nonEmpty(ref, 256) ? ref : fallback) : undefined,
  });

  const factors: Record<"identity" | "authority" | "policy" | "evidence" | "safety" | "validity", CrownFactorInput> = {
    identity: factor(principalPresent, request.identity.evidenceRef, `${base}:identity`),
    authority: factor(authorityPresent, request.authority.evidenceRef, `${base}:authority`),
    policy: factor(policyPresent, request.policy.evidenceRef, `${base}:policy`),
    evidence: factor(evidencePresent, undefined, `${base}:evidence`),
    safety: factor(safetyPresent, request.safety.evidenceRef, `${base}:safety`),
    validity: factor(validityPresent, request.validity.evidenceRef, `${base}:validity`),
  };

  const policyDigest = canonicalDigest("TAMV-GATEWAY-POLICY", {
    workspace: request.workspace,
    model: request.model ?? null,
    tool: request.tool ?? null,
    required: request.authority?.required ?? null,
    decision: request.policy?.decision ?? null,
    rule_id: request.policy?.ruleId ?? null,
  });

  return {
    input: {
      operation_id: request.operationId,
      operation_type: request.operationType,
      decision_class: defaultDecisionClass(request),
      factors,
      expires_at: request.validity?.expiresAt,
      evaluated_at: evaluatedAt,
      repairable_defects: Array.isArray(request.repairableDefects)
        ? request.repairableDefects.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
        : undefined,
      degraded_scope: nonEmpty(request.degradedScope, 256) ? request.degradedScope : undefined,
      requires_human_approval: request.requiresHumanApproval === true || request.policy?.decision === "require_approval",
    },
    policyDigest,
  };
}

export function directiveForCrownVerdict(kind: CrownVerdictKind): GatewayDirective {
  return DIRECTIVE_BY_VERDICT[kind];
}

function codeForVerdict(verdict: CrownVerdict, request: GatewayActionRequest): string {
  switch (verdict.verdict) {
    case "ALLOW":
      return "ALLOWED";
    case "REPAIR":
      return "REPAIR_REQUIRED";
    case "DEGRADE":
      return "DEGRADED_SCOPE_REQUIRED";
    case "ESCALATE":
      return "HUMAN_APPROVAL_REQUIRED";
    default: {
      const safetyDefect = verdict.missing_factors.includes("safety");
      if (safetyDefect) {
        const invalid = !isDataClass(request.safety?.dataClass) || !isDataClass(request.safety?.maxDataClass);
        if (invalid) return "INVALID_DATA_CLASS";
        if (request.safety.promptInjectionDetected || request.safety.dataClass !== request.safety.maxDataClass) {
          return "SAFETY_BLOCKED";
        }
      }
      return "POLICY_REJECTED";
    }
  }
}

function toDecisionRecord(
  verdict: CrownVerdict,
  request: GatewayActionRequest,
  policyDigest: string,
): GovernanceDecisionRecord {
  const directive = DIRECTIVE_BY_VERDICT[verdict.verdict];
  return {
    contract_version: GOVERNANCE_ACTION_CONTRACT_VERSION,
    action_id: request.operationId,
    decision: GOVERNANCE_DECISION_BY_DIRECTIVE[directive],
    reason: verdict.reason,
    policy_digest: policyDigest,
    evaluated_at: verdict.evaluated_at,
    expires_at: verdict.expires_at,
    requires_human_review: verdict.verdict === "ESCALATE",
    permission_issued: verdict.verdict === "ALLOW",
    decision_digest: verdict.verdict_digest,
  };
}

function hypercoreFailure(err: unknown): { code: string; status: number } {
  const raw = isRecord(err) && typeof err.code === "string" ? err.code : "";
  const status = isRecord(err) && typeof err.status === "number" ? err.status : 503;
  const code = CODE_SAFE.test(raw) ? `HYPERCORE_${raw}` : "HYPERCORE_UNAVAILABLE";
  return { code, status: status === 429 || status === 504 ? 503 : status >= 400 && status < 500 ? status : 503 };
}

export function createNativeGatewayBridge(options: NativeGatewayBridgeOptions = {}) {
  const stats: NativeGatewayBridgeStats = {
    evaluations: 0,
    allowed: 0,
    denied: 0,
    ledgerReceipts: 0,
    hypercoreChecks: 0,
  };

  async function authorize(request: GatewayActionRequest): Promise<NativeGatewayAuthorizationResult> {
    stats.evaluations += 1;
    const reject = (result: NativeGatewayAuthorizationResult): NativeGatewayAuthorizationResult => {
      stats.denied += 1;
      return result;
    };

    if (!isRecord(request) || !nonEmpty(request.operationId, 128) || !nonEmpty(request.operationType, 128)
      || !nonEmpty(request.requestDigest, DIGEST_MAX) || !nonEmpty(request.workspace, 128)
      || !isRecord(request.identity) || !isRecord(request.authority) || !isRecord(request.policy)
      || !isRecord(request.safety) || !isRecord(request.validity)) {
      return reject(invalidResult(
        isRecord(request) && typeof request.operationId === "string" ? request.operationId : "",
        isRecord(request) && typeof request.requestDigest === "string" ? request.requestDigest : "",
        (options.now ? options.now() : new Date()).toISOString(),
      ));
    }

    const evaluatedAt = nonEmpty(request.evaluatedAt, 64)
      ? request.evaluatedAt
      : (options.now ? options.now() : new Date()).toISOString();

    let crown: CrownVerdict;
    let policyDigest: string;
    try {
      const built = buildCrownInput(request, evaluatedAt);
      policyDigest = built.policyDigest;
      crown = evaluateCrown(built.input);
    } catch {
      return reject({
        ok: false, directive: "deny", code: "INVALID_REQUEST", httpStatus: 400,
        operationId: request.operationId, requestDigest: request.requestDigest,
        crown: null, decisionRecord: null, ledgerEvidenceId: null, hypercore: null,
        evaluatedAt, expiresAt: null,
      });
    }

    let directive: GatewayDirective = DIRECTIVE_BY_VERDICT[crown.verdict];
    let code = codeForVerdict(crown, request);
    let httpStatus = STATUS_BY_DIRECTIVE[directive];
    const decisionRecord = toDecisionRecord(crown, request, policyDigest);
    let ledgerEvidenceId: string | null = null;
    let hypercoreEvidence: NativeGatewayHypercoreEvidence | null = null;
    let allowed = crown.verdict === "ALLOW";

    if (options.ledger) {
      try {
        const recorded = options.ledger.recordDecision(decisionRecord, {
          source: "tamv-native-gateway",
          request_digest: request.requestDigest,
          workspace: request.workspace,
          model: request.model ?? null,
          tool: request.tool ?? null,
        });
        ledgerEvidenceId = recorded.evidenceId;
        stats.ledgerReceipts += 1;
      } catch {
        // Sin evidencia durable no se autoriza (fail-closed).
        allowed = false;
        directive = "deny";
        code = "EVIDENCE_UNAVAILABLE";
        httpStatus = 503;
      }
    }

    if (allowed && options.hypercore && options.hypercoreAuthorization && nonEmpty(request.safety.analysisText)) {
      stats.hypercoreChecks += 1;
      try {
        const run: HypercoreRunResult = await options.hypercore.run(
          { text: request.safety.analysisText, deadlineMs: options.hypercoreDeadlineMs ?? 2_000 },
          options.hypercoreAuthorization,
        );
        hypercoreEvidence = {
          verdict: run.verdict,
          receipt: { sequence: run.receipt.sequence, hash: run.receipt.hash },
          cacheHit: run.cacheHit,
          policyVersion: run.policyVersion,
        };
      } catch (err) {
        const failure = hypercoreFailure(err);
        allowed = false;
        code = failure.code;
        httpStatus = failure.status;
      }
    }

    if (allowed) stats.allowed += 1;
    else stats.denied += 1;

    return {
      ok: allowed,
      directive: allowed ? "allow" : (crown.verdict === "ALLOW" ? "deny" : directive),
      code,
      httpStatus: allowed ? 200 : httpStatus,
      operationId: request.operationId,
      requestDigest: request.requestDigest,
      crown,
      decisionRecord,
      ledgerEvidenceId,
      hypercore: hypercoreEvidence,
      evaluatedAt,
      expiresAt: crown.expires_at,
    };
  }

  return {
    version: NATIVE_GATEWAY_BRIDGE_VERSION,
    authorize,
    stats: (): NativeGatewayBridgeStats => ({ ...stats }),
    verifyLedger: (): boolean | null => (options.ledger ? options.ledger.verify() : null),
  };
}

export type NativeGatewayBridge = ReturnType<typeof createNativeGatewayBridge>;

/** Problema RFC 9457 seguro para respuestas HTTP del gateway (sin detalles internos). */
export function toGatewayProblem(result: NativeGatewayAuthorizationResult, requestId?: string) {
  const problem: Record<string, unknown> = {
    type: "about:blank",
    title: result.code,
    status: result.httpStatus,
    detail: result.crown?.reason ?? "",
    crown_verdict: result.directive,
  };
  if (result.crown) problem.crown_digest = result.crown.verdict_digest;
  if (nonEmpty(requestId, 64)) problem.request_id = requestId;
  return problem;
}

export interface NativeGatewayProbeResult {
  reachable: boolean;
  ready: boolean;
  status: number | null;
  latencyMs: number;
  service: string | null;
  issues: string[];
  error: string | null;
}

export interface NativeGatewayProbeOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Sondea /readyz del gateway nativo con timeout; nunca lanza ni adjunta credenciales. */
export async function probeNativeGateway(
  baseUrl: string,
  options: NativeGatewayProbeOptions = {},
): Promise<NativeGatewayProbeResult> {
  const started = Date.now();
  const timeoutMs = Number.isInteger(options.timeoutMs) && options.timeoutMs! >= 100 && options.timeoutMs! <= 30_000
    ? options.timeoutMs!
    : 3_000;
  let url: URL;
  try {
    url = new URL(baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("scheme");
  } catch {
    return { reachable: false, ready: false, status: null, latencyMs: 0, service: null, issues: [], error: "INVALID_URL" };
  }
  const endpoint = new URL("readyz", url.href.endsWith("/") ? url.href : `${url.href}/`);
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      redirect: "manual",
      signal: controller.signal,
    });
    let body: Record<string, unknown> = {};
    try {
      const parsed = await response.json();
      if (isRecord(parsed)) body = parsed;
    } catch {
      body = {};
    }
    const issues = Array.isArray(body.issues)
      ? body.issues.filter((i): i is string => typeof i === "string").slice(0, 16)
      : [];
    const service = typeof body.service === "string" ? body.service : null;
    const latencyMs = Math.max(0, Date.now() - started);
    const ready = response.status === 200 && body.status === "ready";
    return {
      reachable: true,
      ready,
      status: response.status,
      latencyMs,
      service,
      issues,
      error: ready ? null : (issues[0] ?? `HTTP_${response.status}`),
    };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      reachable: false,
      ready: false,
      status: null,
      latencyMs: Math.max(0, Date.now() - started),
      service: null,
      issues: [],
      error: aborted ? "TIMEOUT" : "UNREACHABLE",
    };
  } finally {
    clearTimeout(timer);
  }
}
