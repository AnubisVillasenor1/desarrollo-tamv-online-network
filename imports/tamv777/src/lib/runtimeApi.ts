export type CircuitState = 'cerrado' | 'abierto' | 'semiabierto';
export type RdmRole = 'territorio' | 'operador' | 'auditor' | 'gobernanza';

export interface LiveFederationNode {
  id: string;
  nombre: string;
  zona: string;
  responsabilidad: string;
  umbral: number;
  enfriamientoMs: number;
  fallos: number;
  estado: CircuitState;
  abiertoHasta: number | null;
  ultimoError: string | null;
  entregas: number;
  ultimoEventoIso: string | null;
}

export interface LiveBookPiReceipt {
  index: number;
  id: string;
  timestamp: string;
  actor: string;
  federation: string;
  action: string;
  kind: 'genesis' | 'causal' | 'isabella' | 'rdm' | 'federacion' | 'economia' | 'gobernanza';
  payloadSummary: string;
  parentReceiptId: string | null;
  prevHash: string;
  hash: string;
  hmac: string;
}

export interface LiveTerritorialRecord {
  id: string;
  titulo: string;
  territorio: string;
  clasificacion: 'comunitario' | 'patrimonio' | 'operativo' | 'sensible';
  contenido: string;
  autor: string;
  estado: 'abierto' | 'en_revision' | 'resuelto';
  version: number;
  creadoIso: string;
  actualizadoIso: string;
  receiptId: string;
}

export interface LiveAlert {
  id: string;
  titulo: string;
  nivel: 'info' | 'atencion' | 'critica';
  territorio: string;
  descripcion: string;
  estado: 'activa' | 'resuelta';
  creadaIso: string;
  resueltaIso: string | null;
  receiptId: string;
}

export interface LiveEconomyEntry {
  id: string;
  tipo: 'ingreso' | 'egreso';
  concepto: string;
  montoMxn: number;
  categoria: string;
  territorio: string;
  autor: string;
  creadoIso: string;
  receiptId: string;
}

export interface LiveIsabellaGovernanceCheck {
  tupleId: string;
  skillId: string;
  autonomyLevel: 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
  tupleStatus: 'ALLOWED' | 'PENDING_HUMAN' | 'DENIED';
  violations: string[];
  quarantineVerdict: 'ALLOW' | 'REVIEW_REQUIRED' | 'QUARANTINE';
  quarantineReasons: string[];
  eoctId: string;
  checkedAt: string;
}

export interface LiveIsabellaProposal {
  id: string;
  creadoIso: string;
  promptOriginalRedactado: string;
  piiDetectada: { type: string; count: number }[];
  consentimientoML: boolean;
  modelo: string;
  titulo: string;
  resumen: string;
  federacionObjetivo: string;
  riesgo: 'bajo' | 'medio' | 'alto';
  pasosPropuestos: string[];
  advertencias: string[];
  estadoHitl: 'pendiente' | 'aprobada' | 'rechazada';
  revisor: string | null;
  resueltaIso: string | null;
  expedienteGeneradoId: string | null;
  alertaGeneradaId?: string | null;
  tipoAccion?: 'expediente' | 'alerta';
  nivelAlerta?: 'info' | 'atencion' | 'critica';
  receiptId: string | null;
  gobernanza?: LiveIsabellaGovernanceCheck;
}

export interface LiveIsabellaToolTrace {
  nombre: string;
  argumentos: Record<string, unknown>;
  resumenResultado: string;
}

export interface LiveIsabellaChatMessage {
  id: string;
  rol: 'usuario' | 'isabella';
  texto: string;
  creadoIso: string;
  piiDetectada: { type: string; count: number }[];
  herramientasUsadas: LiveIsabellaToolTrace[];
  propuestaGeneradaId: string | null;
  receiptId: string | null;
  gobernanza?: LiveIsabellaGovernanceCheck;
}

export interface LivePipelineTraceStep {
  etapa: string;
  estado: 'ok' | 'bloqueado' | 'error';
  detalle: string;
  ts: string;
  duracionMs: number;
}

export interface LivePipelineRun {
  id: string;
  ejecutadaIso: string;
  senal: string;
  territorio: string;
  autor: string;
  consentimientoML: boolean;
  resultado: 'completada' | 'bloqueada';
  traza: LivePipelineTraceStep[];
  proposalId: string | null;
  expedienteId: string | null;
  receiptId: string | null;
}

export interface LiveKernelState {
  bootIso: string;
  ultimaActualizacionIso: string;
  consentimientoGlobalML: boolean;
  modoIsla: boolean;
  geminiConfigurado: boolean;
  merkleRootSha256: string;
  integridad: {
    valid: boolean;
    brokenAt: number | null;
    checked: number;
    reason: string;
  };
  balanceMxn: number;
  nodos: LiveFederationNode[];
  ledger: LiveBookPiReceipt[];
  expedientes: LiveTerritorialRecord[];
  alertas: LiveAlert[];
  economia: LiveEconomyEntry[];
  propuestasIsabella: LiveIsabellaProposal[];
  chatIsabella: LiveIsabellaChatMessage[];
  ejecuciones: LivePipelineRun[];
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export const kernelApi = {
  getState: () => apiJson<LiveKernelState>('/api/kernel/state'),

  updateFlags: (flags: { consentimientoGlobalML?: boolean; modoIsla?: boolean }) =>
    apiJson<LiveKernelState>('/api/kernel/flags', {
      method: 'POST',
      body: JSON.stringify(flags),
    }),

  resetKernel: () =>
    apiJson<LiveKernelState>('/api/kernel/reset', {
      method: 'POST',
    }),

  runPipeline: (params: { senal: string; territorio: string; autor: string }) =>
    apiJson<{ run: LivePipelineRun; state: LiveKernelState }>('/api/kernel/pipeline', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  appendReceipt: (params: { actor: string; federation: string; action: string; payloadSummary: string }) =>
    apiJson<{ receipt: LiveBookPiReceipt; state: LiveKernelState }>('/api/kernel/bookpi/append', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  tamperLedger: () =>
    apiJson<LiveKernelState>('/api/kernel/bookpi/tamper', {
      method: 'POST',
    }),

  getExportUrl: (format: 'json' | 'csv') => `/api/kernel/bookpi/export?format=${format}`,

  transmitNode: (params: { federationId: string; mensaje: string; simularFallo: boolean }) =>
    apiJson<{
      outcome: { ok: boolean; estadoNodo: CircuitState; detalle: string; nodo: LiveFederationNode };
      state: LiveKernelState;
    }>('/api/kernel/federation/transmit', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  resetNodes: (federationId?: string) =>
    apiJson<LiveKernelState>('/api/kernel/federation/reset', {
      method: 'POST',
      body: JSON.stringify({ federationId }),
    }),

  validateContract: (payload: Record<string, unknown>) =>
    apiJson<{
      decision: 'PERMIT' | 'DENY';
      checks: { id: string; label: string; pass: boolean; detail: string }[];
    }>('/api/kernel/mdx4/validate', {
      method: 'POST',
      body: JSON.stringify({ payload }),
    }),

  proposeIsabella: (params: { prompt: string; territorio: string }) =>
    apiJson<{ proposal: LiveIsabellaProposal; state: LiveKernelState }>('/api/isabella/propose', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  sendChat: (message: string) =>
    apiJson<{ reply: LiveIsabellaChatMessage; state: LiveKernelState }>('/api/isabella/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  clearChat: () =>
    apiJson<LiveKernelState>('/api/isabella/chat/clear', {
      method: 'POST',
    }),

  decideProposal: (id: string, params: { decision: 'aprobada' | 'rechazada'; revisor: string }) =>
    apiJson<{ proposal: LiveIsabellaProposal; state: LiveKernelState }>(
      `/api/isabella/proposals/${encodeURIComponent(id)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    ),

  createExpediente: (params: {
    rol: RdmRole;
    titulo: string;
    territorio: string;
    clasificacion: 'comunitario' | 'patrimonio' | 'operativo' | 'sensible';
    contenido: string;
    autor: string;
  }) =>
    apiJson<{
      record: LiveTerritorialRecord;
      piiRedactada: { type: string; count: number }[];
      state: LiveKernelState;
    }>('/api/rdm/expedientes', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  updateExpedienteStatus: (id: string, params: { rol: RdmRole; estado: 'abierto' | 'en_revision' | 'resuelto' }) =>
    apiJson<{ record: LiveTerritorialRecord; state: LiveKernelState }>(
      `/api/rdm/expedientes/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(params),
      }
    ),

  createAlert: (params: {
    rol: RdmRole;
    titulo: string;
    nivel: 'info' | 'atencion' | 'critica';
    territorio: string;
    descripcion: string;
  }) =>
    apiJson<{ alerta: LiveAlert; state: LiveKernelState }>('/api/rdm/alertas', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  resolveAlert: (id: string) =>
    apiJson<LiveKernelState>(`/api/rdm/alertas/${encodeURIComponent(id)}/resolver`, {
      method: 'POST',
    }),

  createEconomyEntry: (params: {
    rol: RdmRole;
    tipo: 'ingreso' | 'egreso';
    concepto: string;
    montoMxn: number;
    categoria: string;
    territorio: string;
    autor: string;
  }) =>
    apiJson<{ entry: LiveEconomyEntry; state: LiveKernelState }>('/api/rdm/economia', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  getUnifiedBackupUrl: () => '/api/system/backup',

  restoreUnifiedBackup: (bundle: Record<string, unknown>) =>
    apiJson<{ ok: boolean; restoredAt: string; state: LiveKernelState }>('/api/system/restore', {
      method: 'POST',
      body: JSON.stringify(bundle),
    }),
};
