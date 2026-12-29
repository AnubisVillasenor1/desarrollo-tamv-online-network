// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
// SDK TypeScript mínimo para TAMV OBS CORE Ω 2.0 (Observabilidad != Autorización).

export type TamvObsDecision = 'ALLOW' | 'DENY' | 'NOT_EVALUATED';

export interface TamvObsDraftEvent {
  federation?: string;
  service: string;
  operation: string;
  method?: string;
  statusCode?: number;
  latencyMs: number;
  payload?: Record<string, unknown>;
  governance?: {
    decision?: TamvObsDecision;
    authorizationVerified?: boolean;
    policyRef?: string | null;
  };
}

export function buildTamvObsEvent(draft: TamvObsDraftEvent) {
  const decision: TamvObsDecision =
    draft.governance?.authorizationVerified === true &&
    (draft.governance.decision === 'ALLOW' || draft.governance.decision === 'DENY')
      ? draft.governance.decision
      : 'NOT_EVALUATED';

  return {
    schema: 'tamv.obs.v2' as const,
    timestamp: new Date().toISOString(),
    federation: draft.federation ?? 'F6',
    service: draft.service,
    operation: draft.operation,
    method: draft.method,
    statusCode: draft.statusCode,
    latencyMs: Math.max(0, draft.latencyMs),
    payload: draft.payload ?? {},
    governance: {
      decision,
      authorizationVerified: decision !== 'NOT_EVALUATED',
      policyRef: decision !== 'NOT_EVALUATED' ? draft.governance?.policyRef ?? null : null,
    },
  };
}
