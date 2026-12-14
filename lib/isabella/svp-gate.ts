import { createHash } from "node:crypto";

import { auditCodeWithAST, summarizeViolations } from "./static-audit.ts";
import type { StaticAuditReport } from "./static-audit.ts";
import { canonicalJson } from "./governance.ts";

/**
 * ISABELLA SVP pre-emission gate (spec: ISABELLA-SVP-v2 / ALLOW equation).
 *
 * This module evaluates a proposed scratchpad in isolation and returns either
 * RELEASED or BLOCKED_TIME_UP. It never executes the proposed output, never
 * persists it, and never sends an external notification: TIME UP is recorded
 * as a local review event so the caller can route it through the real
 * operations channel.
 *
 * Optional `candidateCode` in a look-ahead step is inspected with
 * `tamv-static-audit` (TypeScript AST, no execution). A REJECT verdict turns
 * EVIDENCE to 0 and blocks the whole scratchpad. The audit is static: it does
 * not prove runtime safety, only that the listed rules did not match.
 *
 * The trace hash is deterministic and contains no wall-clock timestamp, so
 * replaying the same scratchpad produces the same hash.
 */

export type BinaryBit = 0 | 1;
export type FederationId = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";
export type LookaheadActionType = "DETERMINISTIC_TOOL_CALL" | "SYNTHESIS" | "FEDERATION_ROUTING";

export interface LookaheadStep {
  readonly stepId: number;
  readonly actionType: LookaheadActionType;
  readonly targetResource: string;
  readonly requiresEvidence: boolean;
  readonly evidenceHash?: string;
  /** Optional code candidate; audited statically before release, never executed. */
  readonly candidateCode?: string;
  /** Optional human-readable explanation recorded as-is in the audit trail. */
  readonly xaiExplanation?: string;
}

export interface ScratchpadPayload {
  readonly module: "ISABELLA-SVP-v2";
  readonly federationScope: FederationId;
  readonly intentSummary: string;
  readonly lookaheadSteps: readonly LookaheadStep[];
  readonly proposedOutput: string;
  /** Must be false: the gate never authorizes blocking, freezing or retaining user assets. */
  readonly economicAssetTouch: boolean;
}

export interface ConstitutionalFactors {
  readonly IDENTITY: BinaryBit;
  readonly AUTHORITY: BinaryBit;
  readonly POLICY: BinaryBit;
  readonly EVIDENCE: BinaryBit;
  readonly SAFETY: BinaryBit;
}

export interface TimeUpRecord {
  readonly protocol: "TIME_UP_FAIL_CLOSED";
  readonly channel: "LOCAL_REVIEW_ONLY";
  readonly externalNotificationSent: false;
  readonly alertTarget: "tamvonlinenetwork@outlook.es";
  readonly federation: FederationId;
  readonly traceHash: string;
  readonly violationReason: string;
}

export interface GateAuditResult {
  readonly allowed: boolean;
  readonly allowProduct: BinaryBit;
  readonly factors: ConstitutionalFactors;
  readonly timeUpTriggered: boolean;
  readonly traceHash: string;
  readonly reason: string;
  readonly timeUp: TimeUpRecord | null;
  readonly staticAudits: readonly StaticAuditReport[];
  readonly executionPerformed: false;
  readonly persistencePerformed: false;
  readonly externalNotificationSent: false;
}

export interface GateEvaluation {
  readonly status: "RELEASED" | "BLOCKED_TIME_UP";
  readonly output?: string;
  readonly audit: GateAuditResult;
}

export interface GateContext {
  readonly identityVerified: boolean;
  readonly authorityVerified: boolean;
}

const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const MODULE_ID = "ISABELLA-SVP-v2";

function factor(ok: boolean): BinaryBit {
  return ok ? 1 : 0;
}

function isValidEvidence(step: LookaheadStep): boolean {
  if (!step.requiresEvidence) return true;
  return typeof step.evidenceHash === "string" && SHA256_PATTERN.test(step.evidenceHash);
}

function auditCandidates(payload: ScratchpadPayload): StaticAuditReport[] {
  if (!Array.isArray(payload?.lookaheadSteps)) return [];
  const reports: StaticAuditReport[] = [];
  for (const step of payload.lookaheadSteps) {
    if (typeof step?.candidateCode !== "string" || step.candidateCode.length === 0) continue;
    reports.push(auditCodeWithAST(step.candidateCode, `step-${step.stepId}.ts`));
  }
  return reports;
}

function validatePayload(payload: ScratchpadPayload, staticAudits: readonly StaticAuditReport[]): string[] {
  const issues: string[] = [];
  if (!payload || typeof payload !== "object") {
    return ["payload: se requiere un objeto Scratchpad"];
  }
  if (payload.module !== MODULE_ID) issues.push("module: debe ser ISABELLA-SVP-v2");
  if (!/^F[1-7]$/.test(payload.federationScope ?? "")) issues.push("federationScope: debe ser F1..F7");
  if (!Array.isArray(payload.lookaheadSteps) || payload.lookaheadSteps.length === 0) {
    issues.push("lookaheadSteps: se requiere al menos un paso");
  } else {
    const ids = new Set<number>();
    for (const step of payload.lookaheadSteps) {
      if (!Number.isInteger(step.stepId) || step.stepId < 1) issues.push("lookaheadSteps: stepId debe ser entero positivo");
      if (ids.has(step.stepId)) issues.push(`lookaheadSteps: stepId duplicado ${step.stepId}`);
      ids.add(step.stepId);
      if (!step.targetResource || typeof step.targetResource !== "string") {
        issues.push(`lookaheadSteps[${step.stepId}]: targetResource requerido`);
      }
      if (!isValidEvidence(step)) {
        issues.push(`lookaheadSteps[${step.stepId}]: evidenceHash SHA-256 requerido`);
      }
    }
  }
  for (const report of staticAudits) {
    if (report.verdict === "REJECT") {
      issues.push(`tamv-static-audit: ${report.fileName} rechazó el código (${summarizeViolations(report)})`);
    }
  }
  if (typeof payload.proposedOutput !== "string" || payload.proposedOutput.trim().length === 0) {
    issues.push("proposedOutput: no puede estar vacío");
  }
  if (payload.economicAssetTouch !== false) {
    issues.push("economicAssetTouch: debe ser false (inmunidad económica)");
  }
  return issues;
}

export function computeScratchpadTraceHash(payload: ScratchpadPayload): string {
  return createHash("sha256").update(canonicalJson(payload), "utf8").digest("hex");
}

export function evaluateScratchpad(payload: ScratchpadPayload, context: GateContext): GateEvaluation {
  const staticAudits = auditCandidates(payload);
  const issues = validatePayload(payload, staticAudits);
  const IDENTITY: BinaryBit = factor(context?.identityVerified === true);
  const AUTHORITY: BinaryBit = factor(context?.authorityVerified === true);
  const POLICY: BinaryBit = factor(payload?.economicAssetTouch === false && !issues.some((issue) => issue.startsWith("economicAssetTouch")));
  const EVIDENCE: BinaryBit = factor(
    Array.isArray(payload?.lookaheadSteps) &&
      payload.lookaheadSteps.every(isValidEvidence) &&
      staticAudits.every((report) => report.verdict === "PASS") &&
      !issues.some((issue) => issue.includes("evidenceHash") || issue.startsWith("tamv-static-audit")),
  );
  const SAFETY: BinaryBit = factor(
    issues.length === 0 &&
      Array.isArray(payload?.lookaheadSteps) &&
      payload.lookaheadSteps.length > 0 &&
      typeof payload.proposedOutput === "string" &&
      payload.proposedOutput.trim().length > 0,
  );

  const factors: ConstitutionalFactors = { IDENTITY, AUTHORITY, POLICY, EVIDENCE, SAFETY };
  const allowProduct = (IDENTITY * AUTHORITY * POLICY * EVIDENCE * SAFETY) as BinaryBit;
  const allowed = allowProduct === 1;
  const traceHash = payload && typeof payload === "object" ? computeScratchpadTraceHash(payload) : "0".repeat(64);

  if (!allowed) {
    const failed = Object.entries(factors)
      .filter(([, value]) => value === 0)
      .map(([key]) => key);
    const reason = issues.length > 0
      ? `Fallo en compuerta constitucional. Factores en 0: [${failed.join(", ")}]. ${issues.join("; ")}`
      : `Fallo en compuerta constitucional. Factores en 0: [${failed.join(", ")}]`;
    const timeUp: TimeUpRecord = {
      protocol: "TIME_UP_FAIL_CLOSED",
      channel: "LOCAL_REVIEW_ONLY",
      externalNotificationSent: false,
      alertTarget: "tamvonlinenetwork@outlook.es",
      federation: payload?.federationScope ?? "F1",
      traceHash,
      violationReason: reason,
    };
    return {
      status: "BLOCKED_TIME_UP",
      audit: {
        allowed: false,
        allowProduct: 0,
        factors,
        timeUpTriggered: true,
        traceHash,
        reason,
        timeUp,
        staticAudits,
        executionPerformed: false,
        persistencePerformed: false,
        externalNotificationSent: false,
      },
    };
  }

  return {
    status: "RELEASED",
    output: payload.proposedOutput,
    audit: {
      allowed: true,
      allowProduct: 1,
      factors,
      timeUpTriggered: false,
      traceHash,
      reason: "Validación constitucional completa. El paso queda autorizado para revisión humana; esta función no ejecuta ni persiste la salida.",
      timeUp: null,
      staticAudits,
      executionPerformed: false,
      persistencePerformed: false,
      externalNotificationSent: false,
    },
  };
}
