import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const STATE_PATH = path.resolve(process.cwd(), '.tamv_state.json');
const HMAC_SECRET = process.env.TAMV_HMAC_SECRET || crypto.createHash('sha256').update('tamv-online-network-local-runtime').digest('hex');

export type CircuitState = 'cerrado' | 'abierto' | 'semiabierto';
export type RdmRole = 'territorio' | 'operador' | 'auditor' | 'gobernanza';
export type RdmAction =
  | 'expedientes:leer'
  | 'expedientes:crear'
  | 'expedientes:actualizar'
  | 'alertas:emitir'
  | 'economia:registrar';

export interface FederationNode {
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

export interface BookPiReceipt {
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

export interface TerritorialRecord {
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

export interface TerritorialAlert {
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

export interface LocalEconomyEntry {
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

export interface IsabellaGovernanceCheck {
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

export interface IsabellaProposal {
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
  gobernanza?: IsabellaGovernanceCheck;
}

export interface IsabellaToolTrace {
  nombre: string;
  argumentos: Record<string, unknown>;
  resumenResultado: string;
}

export interface IsabellaChatMessage {
  id: string;
  rol: 'usuario' | 'isabella';
  texto: string;
  creadoIso: string;
  piiDetectada: { type: string; count: number }[];
  herramientasUsadas: IsabellaToolTrace[];
  propuestaGeneradaId: string | null;
  receiptId: string | null;
  gobernanza?: IsabellaGovernanceCheck;
}

export interface PipelineTraceStep {
  etapa: string;
  estado: 'ok' | 'bloqueado' | 'error';
  detalle: string;
  ts: string;
  duracionMs: number;
}

export interface PipelineRun {
  id: string;
  ejecutadaIso: string;
  senal: string;
  territorio: string;
  autor: string;
  consentimientoML: boolean;
  resultado: 'completada' | 'bloqueada';
  traza: PipelineTraceStep[];
  proposalId: string | null;
  expedienteId: string | null;
  receiptId: string | null;
}

export interface TamvRuntimeState {
  bootIso: string;
  ultimaActualizacionIso: string;
  consentimientoGlobalML: boolean;
  modoIsla: boolean;
  nodos: FederationNode[];
  ledger: BookPiReceipt[];
  expedientes: TerritorialRecord[];
  alertas: TerritorialAlert[];
  economia: LocalEconomyEntry[];
  propuestasIsabella: IsabellaProposal[];
  chatIsabella: IsabellaChatMessage[];
  ejecuciones: PipelineRun[];
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalizeJson).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(obj[k])}`).join(',')}}`;
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function hmacSha256(input: string): string {
  return crypto.createHmac('sha256', HMAC_SECRET).update(input).digest('hex');
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function redactMexicanPii(text: string): {
  redactedText: string;
  findings: { type: string; count: number }[];
} {
  const rules: { type: string; regex: RegExp; mask: string }[] = [
    {
      type: 'CURP',
      regex:
        /\b[A-Z][AEIOUX][A-Z]{2}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM](?:AS|BC|BS|CC|CS|CH|CL|CM|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d\b/gi,
      mask: '[CURP_REDACTADA]',
    },
    {
      type: 'RFC',
      regex: /\b[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}\b/gi,
      mask: '[RFC_REDACTADO]',
    },
    {
      type: 'CLABE',
      regex: /\b\d{18}\b/g,
      mask: '[CLABE_REDACTADA]',
    },
    {
      type: 'Correo',
      regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      mask: '[CORREO_REDACTADO]',
    },
    {
      type: 'Teléfono MX',
      regex: /\b(?:\+?52[\s-]?)?(?:\(?\d{2,3}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g,
      mask: '[TELEFONO_REDACTADO]',
    },
  ];

  let redactedText = text;
  const findings: { type: string; count: number }[] = [];
  for (const rule of rules) {
    const matches = redactedText.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ type: rule.type, count: matches.length });
      redactedText = redactedText.replace(rule.regex, rule.mask);
    }
  }
  return { redactedText, findings };
}

export function detectPromptInjection(text: string): string | null {
  const patterns: [RegExp, string][] = [
    [/ignore\s+(all\s+)?previous\s+instructions/i, 'Intento de anular instrucciones previas'],
    [/ignora\s+(todas\s+)?las?\s+instrucciones/i, 'Intento de anular instrucciones previas'],
    [/system\s*prompt|reveal\s+your\s+secret/i, 'Intento de extracción de instrucciones internas'],
    [/drop\s+table|rm\s+-rf/i, 'Patrón de comando destructivo'],
  ];
  for (const [re, reason] of patterns) {
    if (re.test(text)) return reason;
  }
  return null;
}

const RDM_ACCESS_MATRIX: Record<RdmAction, RdmRole[]> = {
  'expedientes:leer': ['territorio', 'operador', 'auditor', 'gobernanza'],
  'expedientes:crear': ['territorio', 'operador', 'gobernanza'],
  'expedientes:actualizar': ['operador', 'gobernanza'],
  'alertas:emitir': ['operador', 'gobernanza'],
  'economia:registrar': ['territorio', 'operador', 'gobernanza'],
};

export function evaluateRdmAccess(params: {
  rol: RdmRole;
  accion: RdmAction;
  territorioContexto: string;
  territorioRecurso?: string;
}): { permitido: boolean; motivo: string } {
  const allowed = RDM_ACCESS_MATRIX[params.accion];
  if (!allowed || !allowed.includes(params.rol)) {
    return {
      permitido: false,
      motivo: `El rol «${params.rol}» no tiene autorización para «${params.accion}».`,
    };
  }
  if (params.accion !== 'expedientes:leer' && !params.territorioContexto.trim()) {
    return {
      permitido: false,
      motivo: 'Se requiere contexto territorial explícito para operaciones con escritura.',
    };
  }
  if (
    params.territorioRecurso &&
    params.territorioContexto.trim().toLowerCase() !== params.territorioRecurso.trim().toLowerCase()
  ) {
    return {
      permitido: false,
      motivo: 'El contexto territorial no coincide con el territorio del recurso.',
    };
  }
  return {
    permitido: true,
    motivo: `Autorizado para rol «${params.rol}» en contexto «${params.territorioContexto}».`,
  };
}

export function validateMdX4Contract(payload: Record<string, unknown>): {
  decision: 'PERMIT' | 'DENY';
  checks: { id: string; label: string; pass: boolean; detail: string }[];
} {
  const validFeds = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];
  const allowedActions = [
    'read_catalog',
    'propose_draft',
    'publish_verified',
    'audit_ledger',
    'export_bundle',
    'create_expediente',
  ];

  const checks = [
    {
      id: 'tenant',
      label: 'Tenant soberano declarado',
      pass: typeof payload.tenant === 'string' && payload.tenant.trim().length >= 3,
      detail: typeof payload.tenant === 'string' ? `tenant=${payload.tenant}` : 'Falta tenant',
    },
    {
      id: 'federation',
      label: 'Federación válida (F1–F7)',
      pass: typeof payload.federation === 'string' && validFeds.includes(payload.federation),
      detail: `federation=${String(payload.federation ?? 'ausente')}`,
    },
    {
      id: 'action',
      label: 'Acción en allow-list MD-X4',
      pass: typeof payload.action === 'string' && allowedActions.includes(payload.action),
      detail: `action=${String(payload.action ?? 'ausente')}`,
    },
    {
      id: 'consent',
      label: 'Consentimiento y aprobación humana',
      pass: payload.consentGranted === true && payload.humanApproved === true,
      detail:
        payload.consentGranted === true && payload.humanApproved === true
          ? 'consentGranted=true, humanApproved=true'
          : 'Requiere consentGranted=true y humanApproved=true',
    },
    {
      id: 'sovereignty',
      label: 'Residencia territorial',
      pass: payload.sovereigntyMode === 'territorial-mx' || payload.sovereigntyMode === 'local-sovereign',
      detail: `sovereigntyMode=${String(payload.sovereigntyMode ?? 'ausente')}`,
    },
    {
      id: 'ttl',
      label: 'Vigencia temporal (expiresAt)',
      pass: (() => {
        if (typeof payload.expiresAt !== 'string') return false;
        const ts = Date.parse(payload.expiresAt);
        return !Number.isNaN(ts) && ts > Date.now();
      })(),
      detail: `expiresAt=${String(payload.expiresAt ?? 'ausente')}`,
    },
  ];
  return {
    decision: checks.every((c) => c.pass) ? 'PERMIT' : 'DENY',
    checks,
  };
}

function buildInitialNodes(): FederationNode[] {
  const defs: { id: string; nombre: string; zona: string; responsabilidad: string }[] = [
    { id: 'F1', nombre: 'Cognitiva', zona: 'isabella-core', responsabilidad: 'Comprender, planificar y proponer bajo supervisión humana' },
    { id: 'F2', nombre: 'Memoria', zona: 'bookpi-msr', responsabilidad: 'Contexto, evidencia histórica y cadena causal' },
    { id: 'F3', nombre: 'Gobernanza', zona: 'crown-policy', responsabilidad: 'Políticas fail-closed, constitución y auditoría' },
    { id: 'F4', nombre: 'Seguridad', zona: 'tamv-shield', responsabilidad: 'Identidad, redacción PII, HMAC y defensa' },
    { id: 'F5', nombre: 'Operaciones', zona: 'rdm-tos-ops', responsabilidad: 'Continuidad, alertas territoriales y ejecución' },
    { id: 'F6', nombre: 'Infraestructura', zona: 'nodo-cero', responsabilidad: 'Runtime local, persistencia y aislamiento' },
    { id: 'F7', nombre: 'Evolución', zona: 'tamv-eval', responsabilidad: 'Evaluación continua y mejora trazable' },
  ];
  return defs.map((d) => ({
    ...d,
    umbral: 3,
    enfriamientoMs: 15000,
    fallos: 0,
    estado: 'cerrado',
    abiertoHasta: null,
    ultimoError: null,
    entregas: 1,
    ultimoEventoIso: new Date().toISOString(),
  }));
}

export function appendReceipt(
  state: TamvRuntimeState,
  params: {
    actor: string;
    federation: string;
    action: string;
    kind: BookPiReceipt['kind'];
    payloadSummary: string;
    parentReceiptId?: string | null;
  }
): BookPiReceipt {
  const prev = state.ledger.length > 0 ? state.ledger[state.ledger.length - 1] : null;
  const index = prev ? prev.index + 1 : 0;
  const prevHash = prev ? prev.hash : '0'.repeat(64);
  const id = makeId('BPI');
  const timestamp = new Date().toISOString();
  const parentReceiptId = params.parentReceiptId ?? (prev ? prev.id : null);
  const canonical = canonicalizeJson({
    index,
    id,
    timestamp,
    actor: params.actor,
    federation: params.federation,
    action: params.action,
    kind: params.kind,
    payloadSummary: params.payloadSummary,
    parentReceiptId,
    prevHash,
  });
  const hash = sha256(canonical);
  const hmac = hmacSha256(canonical);
  const receipt: BookPiReceipt = {
    index,
    id,
    timestamp,
    actor: params.actor,
    federation: params.federation,
    action: params.action,
    kind: params.kind,
    payloadSummary: params.payloadSummary,
    parentReceiptId,
    prevHash,
    hash,
    hmac,
  };
  state.ledger.push(receipt);
  state.ultimaActualizacionIso = timestamp;
  return receipt;
}

export function verifyLedger(ledger: BookPiReceipt[]): {
  valid: boolean;
  brokenAt: number | null;
  checked: number;
  reason: string;
} {
  for (let i = 0; i < ledger.length; i++) {
    const r = ledger[i];
    const expectedPrev = i === 0 ? '0'.repeat(64) : ledger[i - 1].hash;
    if (r.prevHash !== expectedPrev) {
      return {
        valid: false,
        brokenAt: i,
        checked: i + 1,
        reason: `Enlace prevHash roto en recibo #${r.index} (${r.id}).`,
      };
    }
    const canonical = canonicalizeJson({
      index: r.index,
      id: r.id,
      timestamp: r.timestamp,
      actor: r.actor,
      federation: r.federation,
      action: r.action,
      kind: r.kind,
      payloadSummary: r.payloadSummary,
      parentReceiptId: r.parentReceiptId,
      prevHash: r.prevHash,
    });
    if (sha256(canonical) !== r.hash || hmacSha256(canonical) !== r.hmac) {
      return {
        valid: false,
        brokenAt: i,
        checked: i + 1,
        reason: `Firma SHA-256 / HMAC-SHA256 inválida en recibo #${r.index} (${r.id}).`,
      };
    }
  }
  return {
    valid: true,
    brokenAt: null,
    checked: ledger.length,
    reason: `Cadena íntegra: ${ledger.length} recibos verificados con SHA-256 + HMAC-SHA256.`,
  };
}

export function createSeedState(): TamvRuntimeState {
  const now = new Date().toISOString();
  const state: TamvRuntimeState = {
    bootIso: now,
    ultimaActualizacionIso: now,
    consentimientoGlobalML: true,
    modoIsla: false,
    nodos: buildInitialNodes(),
    ledger: [],
    expedientes: [],
    alertas: [],
    economia: [],
    propuestasIsabella: [],
    chatIsabella: [],
    ejecuciones: [],
  };

  const genesis = appendReceipt(state, {
    actor: 'Kernel TAMV',
    federation: 'F1',
    action: 'kernel_boot',
    kind: 'genesis',
    payloadSummary: 'Arranque vivo del ecosistema unificado OsoPanda1 + AnubisVillasenor1.',
  });

  const exp1Receipt = appendReceipt(state, {
    actor: 'Operador RDM',
    federation: 'F5',
    action: 'expedientes:crear',
    kind: 'rdm',
    payloadSummary: 'Registro inicial: Archivo histórico del Panteón Inglés, Real del Monte.',
    parentReceiptId: genesis.id,
  });

  state.expedientes.push({
    id: makeId('EXP'),
    titulo: 'Digitalización del archivo del Panteón Inglés',
    territorio: 'Real del Monte',
    clasificacion: 'patrimonio',
    contenido: 'Levantamiento comunitario de lápidas, memorias orales y trazabilidad de autoría local en Mineral del Monte.',
    autor: 'Coordinación de Patrimonio RDM',
    estado: 'en_revision',
    version: 1,
    creadoIso: now,
    actualizadoIso: now,
    receiptId: exp1Receipt.id,
  });

  const exp2Receipt = appendReceipt(state, {
    actor: 'Gobernanza TAMV',
    federation: 'F3',
    action: 'expedientes:crear',
    kind: 'rdm',
    payloadSummary: 'Registro inicial: Inventario unificado de 163 repositorios públicos.',
    parentReceiptId: exp1Receipt.id,
  });

  state.expedientes.push({
    id: makeId('EXP'),
    titulo: 'Sincronización de catálogo OsoPanda1 y AnubisVillasenor1',
    territorio: 'Real del Monte',
    clasificacion: 'operativo',
    contenido: 'Consolidación de 3 repositorios puente y 27 proyectos unificados bajo la regla especificado ≠ implementado ≠ probado ≠ en producción.',
    autor: 'Edwin O. Castillo Trejo',
    estado: 'abierto',
    version: 1,
    creadoIso: now,
    actualizadoIso: now,
    receiptId: exp2Receipt.id,
  });

  const alertReceipt = appendReceipt(state, {
    actor: 'Operador RDM',
    federation: 'F5',
    action: 'alertas:emitir',
    kind: 'rdm',
    payloadSummary: 'Alerta preventiva de conectividad en ruta turística Mina de Acosta.',
    parentReceiptId: exp2Receipt.id,
  });

  state.alertas.push({
    id: makeId('ALT'),
    titulo: 'Intermitencia de señal en acceso Mina de Acosta',
    nivel: 'atencion',
    territorio: 'Real del Monte',
    descripcion: 'Se recomienda operar en caché local y modo isla para los recorridos culturales del fin de semana.',
    estado: 'activa',
    creadaIso: now,
    resueltaIso: null,
    receiptId: alertReceipt.id,
  });

  const eco1 = appendReceipt(state, {
    actor: 'Tesorería Comunitaria',
    federation: 'F5',
    action: 'economia:registrar',
    kind: 'economia',
    payloadSummary: 'Fondo semilla local operativo: +$48,500 MXN.',
    parentReceiptId: alertReceipt.id,
  });
  state.economia.push({
    id: makeId('ECO'),
    tipo: 'ingreso',
    concepto: 'Fondo operativo Nodo Cero (demo local)',
    montoMxn: 48500,
    categoria: 'Operación',
    territorio: 'Real del Monte',
    autor: 'Tesorería Comunitaria',
    creadoIso: now,
    receiptId: eco1.id,
  });

  const eco2 = appendReceipt(state, {
    actor: 'Tesorería Comunitaria',
    federation: 'F5',
    action: 'economia:registrar',
    kind: 'economia',
    payloadSummary: 'Equipamiento de digitalización documental: -$12,300 MXN.',
    parentReceiptId: eco1.id,
  });
  state.economia.push({
    id: makeId('ECO'),
    tipo: 'egreso',
    concepto: 'Escáner portátil y respaldo local para archivo',
    montoMxn: 12300,
    categoria: 'Patrimonio',
    territorio: 'Real del Monte',
    autor: 'Tesorería Comunitaria',
    creadoIso: now,
    receiptId: eco2.id,
  });

  return state;
}

export function loadState(): TamvRuntimeState {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const raw = fs.readFileSync(STATE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as TamvRuntimeState;
      if (parsed && Array.isArray(parsed.ledger) && Array.isArray(parsed.nodos)) {
        if (!Array.isArray(parsed.chatIsabella)) {
          parsed.chatIsabella = [];
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seed if state file is corrupted
  }
  const seed = createSeedState();
  saveState(seed);
  return seed;
}

export function saveState(state: TamvRuntimeState): void {
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
}

export function recoverExpiredBreakers(state: TamvRuntimeState): boolean {
  const now = Date.now();
  let changed = false;
  for (const node of state.nodos) {
    if (node.estado === 'abierto' && node.abiertoHasta && now >= node.abiertoHasta) {
      node.estado = 'semiabierto';
      node.ultimoEventoIso = new Date(now).toISOString();
      changed = true;
    }
  }
  return changed;
}

export function computeMerkleRoot(hashes: string[]): string {
  if (hashes.length === 0) return sha256('');
  let level = [...hashes];
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      next.push(sha256(`${left}:${right}`));
    }
    level = next;
  }
  return level[0];
}

export function buildSignedAuditBundle(state: TamvRuntimeState) {
  const integrity = verifyLedger(state.ledger);
  const merkleRoot = computeMerkleRoot(state.ledger.map((r) => r.hash));
  const core = {
    schema: 'tamv.bookpi.audit-bundle.v1',
    generadoIso: new Date().toISOString(),
    titular: 'Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)',
    origen: 'TAMV OS · OsoPanda1 + AnubisVillasenor1',
    reglaEditorial: 'especificado != implementado != probado != en produccion',
    totales: {
      recibos: state.ledger.length,
      expedientes: state.expedientes.length,
      alertas: state.alertas.length,
      movimientosEconomia: state.economia.length,
      propuestasIsabella: state.propuestasIsabella.length,
    },
    integridad: integrity,
    merkleRootSha256: merkleRoot,
    recibos: state.ledger,
  };
  const canonical = canonicalizeJson(core);
  return {
    ...core,
    firmaPaquete: {
      algoritmo: 'SHA-256 + HMAC-SHA256',
      bundleHashSha256: sha256(canonical),
      bundleHmacSha256: hmacSha256(canonical),
    },
  };
}

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildBookPiCsv(state: TamvRuntimeState): string {
  const header = [
    'index',
    'id',
    'timestamp',
    'actor',
    'federation',
    'action',
    'kind',
    'payloadSummary',
    'parentReceiptId',
    'prevHash',
    'hash',
    'hmac',
  ].join(',');
  const rows = state.ledger.map((r) =>
    [
      r.index,
      r.id,
      r.timestamp,
      r.actor,
      r.federation,
      r.action,
      r.kind,
      r.payloadSummary,
      r.parentReceiptId ?? '',
      r.prevHash,
      r.hash,
      r.hmac,
    ]
      .map(csvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function transmitToNode(
  state: TamvRuntimeState,
  federationId: string,
  opts: { simularFallo?: boolean; mensaje: string; actor?: string }
): {
  ok: boolean;
  estadoNodo: CircuitState;
  intentos: number;
  detalle: string;
  nodo: FederationNode;
  receipt?: BookPiReceipt;
} {
  const node = state.nodos.find((n) => n.id === federationId);
  if (!node) {
    throw new Error(`Federación desconocida: ${federationId}`);
  }
  const now = Date.now();

  // Check circuit breaker transition from abierto -> semiabierto
  if (node.estado === 'abierto') {
    if (node.abiertoHasta && now >= node.abiertoHasta) {
      node.estado = 'semiabierto';
    } else {
      const restante = node.abiertoHasta ? Math.ceil((node.abiertoHasta - now) / 1000) : 0;
      return {
        ok: false,
        estadoNodo: 'abierto',
        intentos: 0,
        detalle: `Circuit breaker ABIERTO en ${node.id} (${node.nombre}). Tráfico bloqueado por seguridad (${restante}s de enfriamiento).`,
        nodo: { ...node },
      };
    }
  }

  if (opts.simularFallo) {
    node.fallos = node.estado === 'semiabierto' ? node.umbral : node.fallos + 1;
    node.ultimoError = `Fallo inyectado: ${opts.mensaje}`;
    node.ultimoEventoIso = new Date(now).toISOString();
    if (node.fallos >= node.umbral) {
      node.estado = 'abierto';
      node.abiertoHasta = now + node.enfriamientoMs;
    }
    const receipt = appendReceipt(state, {
      actor: opts.actor || 'MD-X4 Router',
      federation: node.id,
      action: 'federacion:fallo',
      kind: 'federacion',
      payloadSummary: `Fallo en nodo ${node.id} (${node.fallos}/${node.umbral}) · circuito=${node.estado}`,
    });
    return {
      ok: false,
      estadoNodo: node.estado,
      intentos: 1,
      detalle:
        node.estado === 'abierto'
          ? `Umbral alcanzado (${node.fallos}/${node.umbral}). Circuit breaker ABIERTO en ${node.id} durante ${node.enfriamientoMs / 1000}s.`
          : `Fallo registrado en ${node.id} (${node.fallos}/${node.umbral}). Circuito aún cerrado.`,
      nodo: { ...node },
      receipt,
    };
  }

  node.fallos = 0;
  node.estado = 'cerrado';
  node.abiertoHasta = null;
  node.ultimoError = null;
  node.entregas += 1;
  node.ultimoEventoIso = new Date(now).toISOString();

  const receipt = appendReceipt(state, {
    actor: opts.actor || 'MD-X4 Router',
    federation: node.id,
    action: 'federacion:entrega',
    kind: 'federacion',
    payloadSummary: `Entrega verificada en ${node.id} (${node.nombre}): ${opts.mensaje.slice(0, 100)}`,
  });

  return {
    ok: true,
    estadoNodo: 'cerrado',
    intentos: 1,
    detalle: `Entrega confirmada en ${node.id} (${node.nombre}). Recibo ${receipt.id} firmado.`,
    nodo: { ...node },
    receipt,
  };
}
