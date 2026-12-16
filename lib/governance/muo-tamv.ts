/**
 * M.U.O.-TAMV deterministic authorization gate.
 * This module evaluates policy inputs only; it does not execute tools, move funds,
 * publish content, or claim that external identity/evidence has been independently verified.
 */
export const FEDERATIONS = ['F1','F2','F3','F4','F5','F6','F7'] as const;
export const LEVELS = ['L0','L1','L2','L3','L4','L5','L6','L7','L8','L9','L10'] as const;
export const SUBLEVELS = ['P0','P1','P2','P3','P4','P5','P6','P7','P8','P9','P10'] as const;

export type Federation = typeof FEDERATIONS[number];
export type Level = typeof LEVELS[number];
export type Sublevel = typeof SUBLEVELS[number];

export type MuoContext = {
  federation: Federation;
  level: Level;
  sublevel: Sublevel;
  mode: 'online' | 'island';
  intent: 'technical_analysis' | 'speculative_generation' | 'scientific_documentation' | 'commercial_flow' | 'creative_work' | 'territorial_service' | 'training';
  identity: { authenticated: boolean; subjectId?: string; orcid?: string; isni?: string };
  authority: { granted: boolean; scope: string[] };
  policy: { accepted: boolean; license: 'CC-BY-4.0' | 'Apache-2.0' | 'AGPL-3.0' | 'TAMV-PRIVATE' | 'HYBRID'; policyVersion: string };
  evidence: { present: boolean; refs: string[]; hashes: string[] };
  safety: { passed: boolean; timeUpClear: boolean };
  requestedAction: 'read' | 'draft' | 'mutate' | 'publish' | 'financial_settlement' | 'learn' | 'deploy';
};

export type MuoDecision = {
  allowed: boolean;
  disposition: 'ALLOW' | 'REJECT';
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  reasons: string[];
  context: Pick<MuoContext, 'federation' | 'level' | 'sublevel' | 'mode' | 'intent'>;
  invariants: {
    capabilityIsNotAuthority: true;
    executionRequiresEvidence: true;
    learningDoesNotPromoteToProduction: true;
    userAssetsNeverFrozenByThisGate: true;
  };
};

const validId = (value: string | undefined, pattern: RegExp) => !!value && pattern.test(value);
export function evaluateMuoTamv(input: MuoContext): MuoDecision {
  const reasons: string[] = [];
  // Phase 1: route the context. Runtime checks are repeated rather than trusting caller types.
  if (!(FEDERATIONS as readonly string[]).includes(input.federation)) reasons.push('F1–F7 federation is invalid');
  if (!(LEVELS as readonly string[]).includes(input.level)) reasons.push('L0–L10 level is invalid');
  if (!(SUBLEVELS as readonly string[]).includes(input.sublevel)) reasons.push('P0–P10 sublevel is invalid');
  // Phase 2: fail-closed authorization gate.
  if (!input.identity?.authenticated || !input.identity.subjectId?.trim()) reasons.push('IDENTITY missing or unauthenticated');
  if (!input.authority?.granted || !Array.isArray(input.authority.scope) || input.authority.scope.length === 0) reasons.push('AUTHORITY missing or out of scope');
  if (!input.policy?.accepted || !input.policy.policyVersion?.trim()) reasons.push('POLICY not accepted or version not specified');
  if (!input.evidence?.present || !Array.isArray(input.evidence.refs) || input.evidence.refs.length === 0) reasons.push('EVIDENCE missing references');
  if (!Array.isArray(input.evidence?.hashes) || input.evidence.hashes.length === 0 ||
      input.evidence.hashes.some(hash => !validId(hash, /^[a-f0-9]{64}$/i))) reasons.push('EVIDENCE hashes missing or not SHA-256-shaped');
  if (!input.safety?.passed || !input.safety?.timeUpClear) reasons.push('SAFETY/TIME UP gate failed');
  if (input.mode === 'island' && input.requestedAction === 'publish') reasons.push('Modo Isla cannot publish until synchronization and revalidation');
  // Phase 3–6 are explicitly gated: this evaluator never runs speculative candidates, writes BookPI,
  // settles money, trains models, or deploys. It only authorizes a separate, auditable executor.
  if (input.requestedAction === 'financial_settlement' && !input.authority.scope.includes('financial_settlement')) reasons.push('Financial settlement scope not granted');
  if (input.requestedAction === 'publish' && !input.authority.scope.includes('publish')) reasons.push('Publish scope not granted');
  if (input.requestedAction === 'deploy' && !input.authority.scope.includes('deploy')) reasons.push('Deploy scope not granted');
  return {
    allowed: reasons.length === 0,
    disposition: reasons.length === 0 ? 'ALLOW' : 'REJECT',
    phase: reasons.length === 0 ? 3 : 2,
    reasons,
    context: { federation: input.federation, level: input.level, sublevel: input.sublevel, mode: input.mode, intent: input.intent },
    invariants: {
      capabilityIsNotAuthority: true,
      executionRequiresEvidence: true,
      learningDoesNotPromoteToProduction: true,
      userAssetsNeverFrozenByThisGate: true,
    },
  };
}
