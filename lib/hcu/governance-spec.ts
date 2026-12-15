import { contradictionSummary, CONTRADICTIONS } from "./contradictions.ts";
import { lintClaims, lintVerdict, type LintFinding } from "./claims-lint.ts";
import {
  ARGUS_VERDICTS,
  assertEvidenceBeforeEffect,
  canTransition,
  checkPipelineInvariants,
  isTerminal,
  PIPELINE_LAYERS,
  replayStates,
  REQUEST_STATES,
  TRANSITIONS,
  type ExecutionEventKind,
  type PipelineViolation,
  type ReplayResult,
  type RequestState,
} from "./pipeline-spec.ts";
import { HCU_LIMITS, HCU_DISCLAIMER } from "./hcu-service.ts";

export interface HcuSpecSnapshot {
  readonly status: "proposal-to-ratify";
  readonly note: string;
  readonly pipeline: {
    readonly layers: typeof PIPELINE_LAYERS;
    readonly violations: PipelineViolation[];
  };
  readonly argusVerdicts: typeof ARGUS_VERDICTS;
  readonly stateMachine: {
    readonly states: typeof REQUEST_STATES;
    readonly transitions: typeof TRANSITIONS;
  };
  readonly contradictions: {
    readonly summary: ReturnType<typeof contradictionSummary>;
    readonly items: typeof CONTRADICTIONS;
  };
  readonly limits: typeof HCU_LIMITS;
  readonly disclaimer: string;
}

export function getHcuSpecSnapshot(): HcuSpecSnapshot {
  return {
    status: "proposal-to-ratify",
    note: "Especificacion canonica propuesta; no describe un runtime desplegado ni acredita cumplimiento.",
    pipeline: { layers: PIPELINE_LAYERS, violations: checkPipelineInvariants() },
    argusVerdicts: ARGUS_VERDICTS,
    stateMachine: { states: REQUEST_STATES, transitions: TRANSITIONS },
    contradictions: { summary: contradictionSummary(), items: CONTRADICTIONS },
    limits: HCU_LIMITS,
    disclaimer: HCU_DISCLAIMER,
  };
}

export interface HcuLintResult {
  readonly verdict: "ALLOW" | "REVIEW" | "DENY";
  readonly findings: LintFinding[];
  readonly summary: { readonly total: number; readonly block: number; readonly warn: number; readonly info: number };
  readonly textLength: number;
}

export function lintHcuText(text: string): HcuLintResult {
  const findings = lintClaims(text);
  const summary = {
    total: findings.length,
    block: findings.filter((f) => f.severity === "block").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length,
  };
  return { verdict: lintVerdict(findings), findings, summary, textLength: text.length };
}

export function replayHcuRequest(sequence: readonly string[]): ReplayResult & { terminal?: boolean } {
  const result = replayStates(sequence);
  return result.ok ? { ...result, terminal: isTerminal(result.final) } : result;
}

export function validateEvidenceOrder(events: readonly { kind: ExecutionEventKind }[]) {
  const violations = assertEvidenceBeforeEffect(events);
  return { ok: violations.length === 0, violations };
}

export function canHcuTransition(from: RequestState, to: RequestState): boolean {
  return canTransition(from, to);
}
