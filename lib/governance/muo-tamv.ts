/**
 * M.U.O.-TAMV deterministic authorization gate.
 * This module evaluates policy inputs only; it does not execute tools, move funds,
 * publish content, or claim that external identity/evidence has been independently verified.
 */
export const FEDERATIONS = ['F1','F2','F3','F4','F5','F6','F7'] as const;
export const LEVELS = ['L0','L1','L2','L3','L4','L5','L6','L7','L8','L9','L10'] as const;
export const SUBLEVELS = ['P0','P1','P2','P3','P4','P5','P6','P7','P8','P9','P10'] as const;

export const MUO_MODES = ['online', 'island'] as const;
export const MUO_INTENTS = ['technical_analysis', 'speculative_generation', 'scientific_documentation', 'commercial_flow', 'creative_work', 'territorial_service', 'training'] as const;
export const MUO_LICENSES = ['CC-BY-4.0', 'Apache-2.0', 'AGPL-3.0', 'TAMV-PRIVATE', 'HYBRID'] as const;
export const MUO_ACTIONS = ['read', 'draft', 'mutate', 'publish', 'financial_settlement', 'learn', 'deploy'] as const;
export type Federation = typeof FEDERATIONS[number];
export type Level = typeof LEVELS[number];
export type Sublevel = typeof SUBLEVELS[number];

export type MuoContext = {
  federation: Federation;
  level: Level;
  sublevel: Sublevel;
  mode: typeof MUO_MODES[number];
  intent: typeof MUO_INTENTS[number];
  identity: { authenticated: boolean; subjectId?: string; orcid?: string; isni?: string };
  authority: { granted: boolean; scope: string[] };
  policy: { accepted: boolean; license: typeof MUO_LICENSES[number]; policyVersion: string };
  evidence: { present: boolean; refs: string[]; hashes: string[] };
  safety: { passed: boolean; timeUpClear: boolean };
  requestedAction: typeof MUO_ACTIONS[number];
};

export type MuoDecision = {
  allowed: boolean;
  disposition: 'ALLOW' | 'REJECT';
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  reasons: string[];
  context: {
    federation: Federation | undefined;
    level: Level | undefined;
    sublevel: Sublevel | undefined;
    mode: MuoContext['mode'] | undefined;
    intent: MuoContext['intent'] | undefined;
  };
  invariants: {
    capabilityIsNotAuthority: true;
    executionRequiresEvidence: true;
    learningDoesNotPromoteToProduction: true;
    userAssetsNeverFrozenByThisGate: true;
  };
};

const validId = (value: unknown, pattern: RegExp) => typeof value === 'string' && pattern.test(value);
export function evaluateMuoTamv(input: MuoContext | null | undefined): MuoDecision {
  const ctx = (input && typeof input === 'object' ? input : {}) as Partial<MuoContext>;
  const identity = ctx.identity;
  const authority = ctx.authority;
  const policy = ctx.policy;
  const evidence = ctx.evidence;
  const safety = ctx.safety;
  const reasons: string[] = [];
  // Phase 1: route the context. Runtime checks are repeated rather than trusting caller types.
  if (!(FEDERATIONS as readonly string[]).includes(ctx.federation as string)) reasons.push('F1–F7 federation is invalid');
  if (!(LEVELS as readonly string[]).includes(ctx.level as string)) reasons.push('L0–L10 level is invalid');
  if (!(SUBLEVELS as readonly string[]).includes(ctx.sublevel as string)) reasons.push('P0–P10 sublevel is invalid');
  if (!ctx.mode || !MUO_MODES.includes(ctx.mode)) reasons.push('Invalid mode');
  if (!ctx.intent || !MUO_INTENTS.includes(ctx.intent)) reasons.push('Invalid intent');
  if (!ctx.requestedAction || !MUO_ACTIONS.includes(ctx.requestedAction)) reasons.push('Invalid action');
  if (!policy || !MUO_LICENSES.includes(policy.license)) reasons.push('Invalid license');
  // Phase 2: fail-closed authorization gate.
  if (identity?.authenticated !== true || typeof identity.subjectId !== 'string' || !identity.subjectId.trim()) reasons.push('IDENTITY missing or unauthenticated');
  if (authority?.granted !== true || !Array.isArray(authority.scope) || authority.scope.length === 0 ||
      authority.scope.some(scope => typeof scope !== 'string' || !scope.trim())) reasons.push('AUTHORITY missing or out of scope');
  if (policy?.accepted !== true || typeof policy.policyVersion !== 'string' || !policy.policyVersion.trim()) reasons.push('POLICY not accepted or version not specified');
  if (evidence?.present !== true || !Array.isArray(evidence.refs) || evidence.refs.length === 0 || evidence.refs.length > 100 ||
      new Set(evidence.refs).size !== evidence.refs.length ||
      evidence.refs.length !== evidence.hashes?.length ||
      evidence.refs.some(ref => typeof ref !== 'string' || ref !== ref.trim() || !ref || ref.length > 200)) reasons.push('EVIDENCE missing references');
  if (!Array.isArray(evidence?.hashes) || evidence.hashes.length === 0 ||
      evidence.hashes.some(hash => !validId(hash, /^[a-f0-9]{64}$/i))) reasons.push('EVIDENCE hashes missing or not SHA-256-shaped');
  if (safety?.passed !== true || safety.timeUpClear !== true) reasons.push('SAFETY/TIME UP gate failed');
  if (ctx.mode === 'island' && ctx.requestedAction === 'publish') reasons.push('Modo Isla cannot publish until synchronization and revalidation');
  // Phase 3–6 are explicitly gated: this evaluator never runs speculative candidates, writes BookPI,
  // settles money, trains models, or deploys. It only authorizes a separate, auditable executor.
  if (!Array.isArray(authority?.scope) || !authority.scope.includes(ctx.requestedAction as MuoContext['requestedAction'])) {
    reasons.push('Requested action scope not granted');
  }
  return {
    allowed: reasons.length === 0,
    disposition: reasons.length === 0 ? 'ALLOW' : 'REJECT',
    phase: reasons.length === 0 ? 3 : 2,
    reasons,
    context: { federation: ctx.federation, level: ctx.level, sublevel: ctx.sublevel, mode: ctx.mode, intent: ctx.intent },
    invariants: {
      capabilityIsNotAuthority: true,
      executionRequiresEvidence: true,
      learningDoesNotPromoteToProduction: true,
      userAssetsNeverFrozenByThisGate: true,
    },
  };
}
