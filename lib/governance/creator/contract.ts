/**
 * TAMV Creator Governance contract (clean-room, TAMV-native).
 * Inspired by public governance pattern: proposal -> human review -> evaluation -> controlled execution -> evidence.
 * No AGPL code copied. Status: implemented contract/validation (not a full product workflow).
 */

export const CREATOR_PHASES = ["proposal", "review", "evaluation", "execution", "evidence"] as const;
export type CreatorPhase = (typeof CREATOR_PHASES)[number];

export const CREATOR_DECISIONS = ["allow", "deny", "defer"] as const;
export type CreatorDecision = (typeof CREATOR_DECISIONS)[number];

export interface CreatorGovernanceRecord {
  id: string;
  phase: CreatorPhase;
  actor: string; // human/system identifier (no secrets)
  decision?: CreatorDecision;
  reason: string;
  evidenceRef?: string; // commit/run/doc id
  at: string; // ISO
}

export interface CreatorGovernanceValidation {
  ok: boolean;
  errors: string[];
}

const PHASE_ORDER: Record<CreatorPhase, number> = { proposal: 0, review: 1, evaluation: 2, execution: 3, evidence: 4 };

export function validateCreatorRecord(input: Partial<CreatorGovernanceRecord>): CreatorGovernanceValidation {
  const errors: string[] = [];
  if (!input.id || typeof input.id !== "string" || input.id.length < 3) errors.push("INVALID_ID");
  if (!input.phase || !CREATOR_PHASES.includes(input.phase as CreatorPhase)) errors.push("INVALID_PHASE");
  if (!input.actor || typeof input.actor !== "string" || input.actor.trim().length < 2) errors.push("INVALID_ACTOR");
  if (!input.reason || typeof input.reason !== "string" || input.reason.trim().length < 3) errors.push("INVALID_REASON");
  if (!input.at || typeof input.at !== "string" || Number.isNaN(Date.parse(input.at))) errors.push("INVALID_AT");
  if (input.decision !== undefined && !CREATOR_DECISIONS.includes(input.decision)) errors.push("INVALID_DECISION");
  if (input.evidenceRef !== undefined && (typeof input.evidenceRef !== "string" || input.evidenceRef.length > 500)) errors.push("INVALID_EVIDENCE_REF");
  if (input.phase === "execution" && input.decision !== "allow") errors.push("EXECUTION_REQUIRES_ALLOW");
  if (input.phase === "review" && !input.decision) errors.push("REVIEW_REQUIRES_DECISION");
  return { ok: errors.length === 0, errors };
}

export function canTransition(from: CreatorPhase, to: CreatorPhase): boolean {
  // Forward-only by one step, except evidence can follow execution; defer loops back to review.
  if (from === "proposal" && to === "review") return true;
  if (from === "review" && to === "evaluation") return true;
  if (from === "evaluation" && (to === "execution" || to === "review")) return true; // defer -> review
  if (from === "execution" && to === "evidence") return true;
  return false;
}

export function assertTransition(from: CreatorPhase, to: CreatorPhase): void {
  if (!canTransition(from, to)) {
    throw new Error(`INVALID_TRANSITION:${from}->${to}`);
  }
}

export function phaseOrder(phase: CreatorPhase): number {
  return PHASE_ORDER[phase];
}
