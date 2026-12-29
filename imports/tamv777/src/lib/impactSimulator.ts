export type FederationId = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';

export type DisruptionType =
  | 'external_tamper'
  | 'sync_drift'
  | 'network_partition'
  | 'compute_overload'
  | 'key_compromise';

export type SimulatedNodeStatus = 'ok' | 'degraded' | 'blocked' | 'quarantined' | 'isolated';

export type EmergencyPlan = 'NORMAL' | 'PLAN-A' | 'PLAN-B' | 'PLAN-C' | 'PLAN-D';

export interface DefenseControls {
  failClosed: boolean;
  circuitBreakers: boolean;
  islandMode: boolean;
  autoQuarantine: boolean;
}

export interface SimulationInput {
  targetFederation: FederationId;
  disruption: DisruptionType;
  severity: number; // 15..100
  durationSec: number; // 10..300
  defenses: DefenseControls;
}

export interface FederationMeta {
  id: FederationId;
  name: string;
  shortName: string;
  domain: string;
  causalLinks: string[];
  externalLinks: string[];
  neighbors: FederationId[];
}

export const FEDERATION_META: Record<FederationId, FederationMeta> = {
  F1: {
    id: 'F1',
    name: 'Identidad & Gobernanza',
    shortName: 'Identidad',
    domain: 'CROWN · SCL Ed25519 · Políticas',
    causalLinks: ['MD-X4'],
    externalLinks: ['Usuario', 'TSLEP / IW 2.2'],
    neighbors: ['F7', 'F2'],
  },
  F2: {
    id: 'F2',
    name: 'Cognición Isabella',
    shortName: 'Isabella IA',
    domain: 'Gemini · TNIR · Veritas',
    causalLinks: ['Isabella IA'],
    externalLinks: ['Open Science'],
    neighbors: ['F1', 'F3'],
  },
  F3: {
    id: 'F3',
    name: 'Transporte TSLEP/1',
    shortName: 'TSLEP/1',
    domain: 'Sobres AES-256-GCM · Anti-replay',
    causalLinks: ['Territorio', 'MD-X4'],
    externalLinks: ['TSLEP / IW 2.2', 'Ingesta / Verif.'],
    neighbors: ['F2', 'F4'],
  },
  F4: {
    id: 'F4',
    name: 'Cómputo HAAL V3.2',
    shortName: 'HAAL V3.2',
    domain: 'Admisión · Coste J(r) · Deadlines',
    causalLinks: ['Isabella IA', 'MD-X4'],
    externalLinks: ['Ingesta / Verif.'],
    neighbors: ['F3', 'F5'],
  },
  F5: {
    id: 'F5',
    name: 'Territorio RDM-TOS',
    shortName: 'RDM-TOS',
    domain: 'Expedientes · PII MX · Tesorería MXN',
    causalLinks: ['RDM-TOS', 'Territorio'],
    externalLinks: ['Google Drive', 'Resultados'],
    neighbors: ['F4', 'F6'],
  },
  F6: {
    id: 'F6',
    name: 'Evidencia BookPI',
    shortName: 'BookPI',
    domain: 'SHA-256 · HMAC · Raíz Merkle',
    causalLinks: ['BookPI'],
    externalLinks: ['GitHub', 'Open Science', 'Resultados'],
    neighbors: ['F5', 'F7'],
  },
  F7: {
    id: 'F7',
    name: 'Resiliencia SSAC 1/14',
    shortName: 'SSAC 1/14',
    domain: 'Supervivencia · Planes A–D',
    causalLinks: ['MD-X4'],
    externalLinks: ['Usuario'],
    neighbors: ['F6', 'F1'],
  },
};

export const DISRUPTION_CATALOG: Record<
  DisruptionType,
  {
    id: DisruptionType;
    label: string;
    shortLabel: string;
    description: string;
    baseLatencyMs: number;
    syncPenalty: number;
    spreadFactor: number;
    recoverySteps: string[];
  }
> = {
  external_tamper: {
    id: 'external_tamper',
    label: 'Alteración externa / carga corrupta',
    shortLabel: 'Alteración ext.',
    description:
      'Datos modificados en tránsito, firma inválida o contenido con PII no redactada proveniente de una fuente externa.',
    baseLatencyMs: 240,
    syncPenalty: 0.45,
    spreadFactor: 0.78,
    recoverySteps: [
      'Aislar el lote sospechoso en cuarentena fail-closed antes de entrar a MD-X4.',
      'Verificar el hash SHA-256 y la firma de origen frente al último recibo íntegro de BookPI.',
      'Rechazar payloads con PII sin redactar y exigir reenvío limpio desde la fuente.',
    ],
  },
  sync_drift: {
    id: 'sync_drift',
    label: 'Falla de sincronización / deriva temporal',
    shortLabel: 'Desincronización',
    description:
      'Desfase de reloj, réplicas duales A/B desalineadas o brecha temporal en la cadena de eventos entre federaciones.',
    baseLatencyMs: 420,
    syncPenalty: 0.85,
    spreadFactor: 0.9,
    recoverySteps: [
      'Congelar escrituras concurrentes del polo secundario (B) hasta reconciliar secuencia.',
      'Validar monotonía de timestamps y continuidad de `prevHash` en el ledger BookPI/MSR.',
      'Ejecutar reconciliación incremental antes de cerrar el circuit breaker.',
    ],
  },
  network_partition: {
    id: 'network_partition',
    label: 'Partición de red / pérdida de enlace',
    shortLabel: 'Partición red',
    description:
      'Interrupción de conectividad entre la federación objetivo, sus polos duales o los puentes exteriores (Drive, GitHub, Open Science).',
    baseLatencyMs: 680,
    syncPenalty: 0.65,
    spreadFactor: 0.52,
    recoverySteps: [
      'Activar operación degradada local (ISLAND) sin emitir consenso mayoritario falso.',
      'Encolar eventos salientes firmados para sincronización idempotente al recuperar enlace.',
      'Confirmar conectividad con al menos el par dual y verificar anti-replay TSLEP/1.',
    ],
  },
  compute_overload: {
    id: 'compute_overload',
    label: 'Sobrecarga de cómputo / timeout HAAL',
    shortLabel: 'Sobrecarga',
    description:
      'Saturación de concurrencia en runtimes especializados, colas crecientes y vencimiento de deadlines estrictos.',
    baseLatencyMs: 890,
    syncPenalty: 0.35,
    spreadFactor: 0.64,
    recoverySteps: [
      'Aplicar admisión estricta de HAAL V3.2 y descartar tareas no críticas de baja prioridad.',
      'Redirigir tráfico de análisis a ruta determinista local mientras bajan los slots activos.',
      'Verificar latencia p95 < 500 ms antes de reanudar flujo completo.',
    ],
  },
  key_compromise: {
    id: 'key_compromise',
    label: 'Revocación / anomalía de credencial',
    shortLabel: 'Alerta de clave',
    description:
      'Detección de un lease SCL Ed25519 vencido, reutilización de nonce anti-replay o sospecha de credencial expuesta.',
    baseLatencyMs: 310,
    syncPenalty: 0.55,
    spreadFactor: 0.95,
    recoverySteps: [
      'Revocar inmediatamente el lease SCL y poner el nodo objetivo en estado QUARANTINED.',
      'Rotar claves efímeras de sesión HKDF/Ed25519 e incrementar la época de consentimiento.',
      'Auditar los últimos recibos BookPI emitidos por la federación antes de restaurarla.',
    ],
  },
};

export interface SimulatedNodeResult {
  id: FederationId;
  status: SimulatedNodeStatus;
  impactScore: number; // 0..100
  latencyAddedMs: number;
  reason: string;
}

export interface CausalImpactStep {
  phase: 'T+0s' | 'T+2s' | 'T+5s' | 'T+12s' | 'T+20s';
  actor: string;
  action: string;
  outcome: 'alert' | 'contained' | 'degraded' | 'recovered' | 'exposed';
}

export interface ImpactMetricsComparison {
  availabilityPct: number;
  estimatedLatencyMs: number;
  blastRadiusPct: number;
  containmentPct: number;
  dataLossRiskPct: number;
}

export interface SimulationResult {
  target: FederationId;
  disruption: DisruptionType;
  severity: number;
  durationSec: number;
  federations: Record<FederationId, SimulatedNodeResult>;
  causalStages: Record<string, SimulatedNodeStatus>;
  externalBridges: Record<string, SimulatedNodeStatus>;
  emergencyPlan: EmergencyPlan;
  ssacState: 'CONNECTED' | 'DEGRADED' | 'ISLAND' | 'QUARANTINED';
  withDefenses: ImpactMetricsComparison;
  withoutDefenses: ImpactMetricsComparison;
  timeline: CausalImpactStep[];
  recoverySteps: string[];
  summaryNote: string;
}

const FED_ORDER: FederationId[] = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];

const CAUSAL_STAGE_NAMES = ['Territorio', 'Isabella IA', 'MD-X4', 'RDM-TOS', 'BookPI'];
const EXTERNAL_BRIDGE_NAMES = [
  'Usuario',
  'Ingesta / Verif.',
  'Open Science',
  'Google Drive',
  'GitHub',
  'TSLEP / IW 2.2',
  'Resultados',
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function circularDistance(a: FederationId, b: FederationId): number {
  const ia = FED_ORDER.indexOf(a);
  const ib = FED_ORDER.indexOf(b);
  const diff = Math.abs(ia - ib);
  return Math.min(diff, FED_ORDER.length - diff);
}

function computeRawMetrics(
  target: FederationId,
  disruption: DisruptionType,
  severity: number,
  durationSec: number,
  defenses: DefenseControls
) {
  const spec = DISRUPTION_CATALOG[disruption];
  const sev = clamp(severity, 15, 100) / 100;
  const durFactor = clamp(durationSec / 120, 0.25, 1.5);

  const containmentBonus =
    (defenses.failClosed ? 0.34 : 0) +
    (defenses.circuitBreakers ? 0.3 : 0) +
    (defenses.islandMode ? 0.16 : 0) +
    (defenses.autoQuarantine ? 0.2 : 0);

  // Criticality weight per federation
  const criticality: Record<FederationId, number> = {
    F1: 1.18, // Governance / policy
    F2: 1.0,  // Isabella cognition
    F3: 1.08, // Encrypted transport
    F4: 0.96, // Compute scheduler
    F5: 1.02, // Territory / RDM
    F6: 1.12, // BookPI ledger
    F7: 1.04, // Survival protocol
  };

  const federations = {} as Record<FederationId, SimulatedNodeResult>;
  let affectedCount = 0;
  let totalImpact = 0;

  for (const fid of FED_ORDER) {
    const dist = circularDistance(target, fid);
    if (dist === 0) {
      const targetScore = clamp(Math.round(sev * 100), 15, 100);
      let status: SimulatedNodeStatus = 'degraded';
      if (defenses.autoQuarantine && (disruption === 'key_compromise' || (disruption === 'external_tamper' && sev >= 0.55))) {
        status = 'quarantined';
      } else if (defenses.circuitBreakers && sev >= 0.4) {
        status = 'blocked';
      } else if (defenses.islandMode && disruption === 'network_partition') {
        status = 'isolated';
      } else if (sev >= 0.72) {
        status = 'blocked';
      }
      const latencyAddedMs = Math.round(spec.baseLatencyMs * (0.55 + sev * 0.65));
      federations[fid] = {
        id: fid,
        status,
        impactScore: targetScore,
        latencyAddedMs,
        reason:
          status === 'quarantined'
            ? 'Aislado en cuarentena preventiva para impedir propagación.'
            : status === 'blocked'
            ? 'Circuit breaker abierto: tráfico detenido hacia este nodo.'
            : status === 'isolated'
            ? 'Operando en modo isla local sin sincronización exterior.'
            : 'Nodo origen con degradación controlada bajo observación.',
      };
      affectedCount += 1;
      totalImpact += targetScore;
      continue;
    }

    // Propagation to neighboring federations
    const baseDecay = dist === 1 ? 0.62 : dist === 2 ? 0.34 : 0.14;
    const rawSpread = sev * spec.spreadFactor * baseDecay * criticality[target] * (0.85 + durFactor * 0.25);
    const mitigated = rawSpread * (1 - containmentBonus * 0.78);
    const impactScore = clamp(Math.round(mitigated * 100), 0, 96);

    let status: SimulatedNodeStatus = 'ok';
    if (impactScore >= 52) {
      status = defenses.failClosed && defenses.circuitBreakers ? 'blocked' : 'degraded';
    } else if (impactScore >= 24) {
      status = 'degraded';
    }

    if (status !== 'ok') affectedCount += 1;
    totalImpact += impactScore;

    federations[fid] = {
      id: fid,
      status,
      impactScore,
      latencyAddedMs: status === 'ok' ? Math.round(impactScore * 1.4) : Math.round(spec.baseLatencyMs * (impactScore / 130)),
      reason:
        status === 'ok'
          ? defenses.circuitBreakers || defenses.failClosed
            ? 'Protegido por contención entre federaciones.'
            : 'Sin afectación directa relevante.'
          : status === 'blocked'
          ? 'Tráfico pausado temporalmente por política fail-closed.'
          : `Propagación residual a ${dist} salto(s) vía TSLEP/1.`,
    };
  }

  // Causal stages impact
  const targetMeta = FEDERATION_META[target];
  const causalStages: Record<string, SimulatedNodeStatus> = {};
  for (const stage of CAUSAL_STAGE_NAMES) {
    const directlyLinked = targetMeta.causalLinks.includes(stage);
    if (directlyLinked) {
      if (defenses.failClosed && (disruption === 'external_tamper' || disruption === 'key_compromise')) {
        causalStages[stage] = 'blocked';
      } else if (sev >= 0.65 && !defenses.islandMode) {
        causalStages[stage] = 'degraded';
      } else {
        causalStages[stage] = sev >= 0.45 ? 'degraded' : 'ok';
      }
    } else if (!defenses.failClosed && sev >= 0.5) {
      causalStages[stage] = 'degraded';
    } else {
      causalStages[stage] = 'ok';
    }
  }

  // External bridges impact
  const externalBridges: Record<string, SimulatedNodeStatus> = {};
  for (const ext of EXTERNAL_BRIDGE_NAMES) {
    const linked = targetMeta.externalLinks.includes(ext);
    if (linked && (disruption === 'network_partition' || disruption === 'external_tamper' || disruption === 'key_compromise')) {
      externalBridges[ext] = defenses.autoQuarantine && sev >= 0.5 ? 'blocked' : 'degraded';
    } else if (ext === 'Open Science' && disruption === 'sync_drift' && sev >= 0.5) {
      externalBridges[ext] = 'blocked'; // Hold external FAIR exports until drift resolved
    } else if (ext === 'Resultados' && !defenses.failClosed && sev >= 0.45) {
      externalBridges[ext] = 'degraded';
    } else if (linked && sev >= 0.65) {
      externalBridges[ext] = 'degraded';
    } else {
      externalBridges[ext] = 'ok';
    }
  }

  const blastRadiusPct = Math.round((affectedCount / FED_ORDER.length) * 100);
  const avgImpact = totalImpact / FED_ORDER.length;
  const availabilityPct = clamp(Math.round((100 - avgImpact * (defenses.islandMode ? 0.58 : 0.85)) * 10) / 10, 12, 99.5);
  const estimatedLatencyMs = Math.round(
    95 + spec.baseLatencyMs * sev * (1.25 - containmentBonus * 0.55) * (0.85 + durFactor * 0.25)
  );
  const containmentPct = clamp(
    Math.round(containmentBonus * 88 + (defenses.failClosed ? 10 : 0) - sev * (1 - containmentBonus) * 18),
    0,
    99
  );
  const dataLossRiskPct = clamp(
    Math.round((sev * spec.syncPenalty * 72 + (1 - containmentBonus) * 32) * (defenses.failClosed ? 0.28 : 1.0)),
    1,
    94
  );

  return {
    federations,
    causalStages,
    externalBridges,
    metrics: {
      availabilityPct,
      estimatedLatencyMs,
      blastRadiusPct,
      containmentPct,
      dataLossRiskPct,
    },
  };
}

export function simulateFederationImpact(input: SimulationInput): SimulationResult {
  const { targetFederation, disruption, severity, durationSec, defenses } = input;
  const spec = DISRUPTION_CATALOG[disruption];

  const withRes = computeRawMetrics(targetFederation, disruption, severity, durationSec, defenses);
  const withoutRes = computeRawMetrics(targetFederation, disruption, severity, durationSec, {
    failClosed: false,
    circuitBreakers: false,
    islandMode: false,
    autoQuarantine: false,
  });

  const activeDefenseCount =
    Number(defenses.failClosed) +
    Number(defenses.circuitBreakers) +
    Number(defenses.islandMode) +
    Number(defenses.autoQuarantine);

  let emergencyPlan: EmergencyPlan = 'NORMAL';
  if (disruption === 'key_compromise' || (severity >= 85 && activeDefenseCount < 2)) {
    emergencyPlan = 'PLAN-D';
  } else if (severity >= 70 || withRes.metrics.blastRadiusPct >= 55) {
    emergencyPlan = 'PLAN-C';
  } else if (disruption === 'network_partition' || disruption === 'sync_drift' || severity >= 50) {
    emergencyPlan = 'PLAN-B';
  } else if (severity >= 30) {
    emergencyPlan = 'PLAN-A';
  }

  let ssacState: SimulationResult['ssacState'] = 'CONNECTED';
  if (withRes.federations[targetFederation].status === 'quarantined') {
    ssacState = 'QUARANTINED';
  } else if (defenses.islandMode && (disruption === 'network_partition' || severity >= 65)) {
    ssacState = 'ISLAND';
  } else if (severity >= 35) {
    ssacState = 'DEGRADED';
  }

  const timeline: CausalImpactStep[] = [
    {
      phase: 'T+0s',
      actor: `${targetFederation} · ${FEDERATION_META[targetFederation].shortName}`,
      action: `Se detecta «${spec.label.toLowerCase()}» con severidad ${severity}%.`,
      outcome: 'alert',
    },
    {
      phase: 'T+2s',
      actor: defenses.autoQuarantine ? 'Guardia de Cuarentena' : 'Monitor TSLEP/1',
      action: defenses.autoQuarantine
        ? `Aislamiento preventivo sobre ${targetFederation} y bloqueo de payloads no verificados.`
        : `Sin cuarentena automática: el evento intenta propagarse a vecinos (${FEDERATION_META[targetFederation].neighbors.join(', ')}).`,
      outcome: defenses.autoQuarantine ? 'contained' : 'exposed',
    },
    {
      phase: 'T+5s',
      actor: defenses.circuitBreakers ? 'Circuit Breakers F1–F7' : 'Enlace abierto',
      action: defenses.circuitBreakers
        ? `Radio de impacto contenido al ${withRes.metrics.blastRadiusPct}% de federaciones (vs. ${withoutRes.metrics.blastRadiusPct}% sin defensas).`
        : `Propagación lateral activa sin apertura de circuitos; latencia sube a ${withRes.metrics.estimatedLatencyMs} ms.`,
      outcome: defenses.circuitBreakers ? 'contained' : 'degraded',
    },
    {
      phase: 'T+12s',
      actor: defenses.failClosed ? 'MD-X4 Fail-Closed' : 'Pipeline directo',
      action: defenses.failClosed
        ? 'Se suspenden salidas sensibles hacia Open Science y Resultados hasta verificar hashes SHA-256.'
        : 'Riesgo elevado de escribir datos inconsistentes hacia expedientes y reportes.',
      outcome: defenses.failClosed ? 'contained' : 'exposed',
    },
    {
      phase: 'T+20s',
      actor: 'SSAC 1/14 · Recuperación',
      action: `Estado ${ssacState} bajo ${emergencyPlan}. ${
        defenses.islandMode
          ? 'Operación local preservada en modo isla mientras se prepara reconciliación.'
          : 'Pendiente verificación manual HITL antes de restablecer el tráfico.'
      }`,
      outcome: defenses.islandMode ? 'recovered' : 'degraded',
    },
  ];

  const savedRadius = Math.max(0, withoutRes.metrics.blastRadiusPct - withRes.metrics.blastRadiusPct);
  const summaryNote =
    activeDefenseCount > 0
      ? `Con ${activeDefenseCount}/4 defensas activas, el radio de impacto se reduce ${savedRadius} puntos porcentuales y el riesgo estimado de pérdida o corrupción cae de ${withoutRes.metrics.dataLossRiskPct}% a ${withRes.metrics.dataLossRiskPct}%.`
      : `Sin defensas activas, el evento en ${targetFederation} se propaga hasta afectar el ${withoutRes.metrics.blastRadiusPct}% de la Heptafederación con riesgo estimado de ${withoutRes.metrics.dataLossRiskPct}%.`;

  return {
    target: targetFederation,
    disruption,
    severity,
    durationSec,
    federations: withRes.federations,
    causalStages: withRes.causalStages,
    externalBridges: withRes.externalBridges,
    emergencyPlan,
    ssacState,
    withDefenses: withRes.metrics,
    withoutDefenses: withoutRes.metrics,
    timeline,
    recoverySteps: spec.recoverySteps,
    summaryNote,
  };
}
