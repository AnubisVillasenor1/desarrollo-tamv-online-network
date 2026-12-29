import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import catalogRaw from '../data/hypercoreCatalog.json';
import {
  hypercoreApi,
  type AdmissionResult,
  type DecisionOutput,
  type EmergencyPlan,
  type FederationId,
  type HaalSnapshot,
  type Maturity,
  type SecondOpinionResult,
  type SecureLatentEnvelope,
  type SignedF1PolicyDecision,
  type TslepModality,
} from '../lib/hypercoreApi';
import { TrkiSsacPanel } from './TrkiSsacPanel';
import type { LiveKernelState } from '../lib/runtimeApi';

interface HyperCoreViewProps {
  onKernelUpdate: (next: LiveKernelState) => void;
}

type HyperTab = 'runtimes' | 'admision' | 'tslep' | 'trki' | 'pruebas' | 'catalogo';

interface CatalogItem {
  num: number;
  areaCode: string;
  areaName: string;
  title: string;
  priority: 'P0' | 'P1' | 'P2';
  acceptance: string;
  maturity: Maturity;
}

const CATALOG = catalogRaw as {
  areas: { code: string; name: string }[];
  items: CatalogItem[];
};

const MATURITY_LABEL: Record<Maturity, string> = {
  IDENTIFIED: 'Identificado',
  PROPOSED: 'Propuesto',
  VERIFIED: 'Comprobado',
  VALIDATED: 'Validado',
};

const MATURITY_STYLE: Record<Maturity, string> = {
  IDENTIFIED: 'text-ink-subtle border-border-hairline',
  PROPOSED: 'text-gold border-gold/40 bg-gold/5',
  VERIFIED: 'text-teal border-teal/40 bg-teal/5',
  VALIDATED: 'text-teal border-teal bg-teal/15',
};

const EMERGENCY_PLANS: {
  id: EmergencyPlan;
  title: string;
  trigger: string;
  response: string;
  danger?: boolean;
}[] = [
  {
    id: 'NORMAL',
    title: 'Operación normal',
    trigger: 'Sin incidentes',
    response: 'Planificador Fase A+B activo con admisiones verificadas por F1.',
  },
  {
    id: 'PLAN_A_CPU_DEGRADED',
    title: 'Plan A · Falla de aceleración',
    trigger: 'GPU caída o degradada',
    response: 'HAAL degrada a CPU, lo declara en la respuesta y limita cargas pesadas.',
  },
  {
    id: 'PLAN_B_CLOUD_FAILOVER',
    title: 'Plan B · Falla de nodo o nube',
    trigger: 'Nodo no disponible',
    response: 'HyperCore conmuta al nodo alterno federado; estado vive en BookPI.',
  },
  {
    id: 'PLAN_C_GOVERNANCE_FAILCLOSED',
    title: 'Plan C · Falla de gobernanza',
    trigger: 'Identidad/política no verificable',
    response: 'Fail-closed: solo lectura, modo isla y admisiones privilegiadas bloqueadas.',
    danger: true,
  },
  {
    id: 'PLAN_D_COMPROMISE_ISOLATION',
    title: 'Plan D · Compromiso',
    trigger: 'Sospecha de intrusión o alteración',
    response: 'Aislamiento total, revocación de reservas y rotación de claves TSLEP/F1.',
    danger: true,
  },
];

function fmtBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function HyperCoreView({ onKernelUpdate }: HyperCoreViewProps) {
  const [tab, setTab] = useState<HyperTab>('runtimes');
  const [haal, setHaal] = useState<HaalSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Admisión & F1 state
  const [orgId, setOrgId] = useState('rdm-nodo-cero');
  const [federationId, setFederationId] = useState<FederationId>('F2');
  const [runtimeId, setRuntimeId] = useState('F2-A');
  const [modelId, setModelId] = useState('isabella-mini-gguf');
  const [requestedMb, setRequestedMb] = useState(256);
  const [forceGpuMissing, setForceGpuMissing] = useState(false);
  const [tamperHash, setTamperHash] = useState(false);
  const [omitPolicy, setOmitPolicy] = useState(false);
  const [policyToken, setPolicyToken] = useState<SignedF1PolicyDecision | null>(null);
  const [admissionResult, setAdmissionResult] = useState<AdmissionResult | null>(null);

  // Deterministic TNIR state
  const [tnirMode, setTnirMode] = useState<'choice' | 'noul' | 'score'>('choice');
  const [probA, setProbA] = useState(0.68);
  const [probB, setProbB] = useState(0.32);
  const [evidenceCount, setEvidenceCount] = useState(2);
  const [confidence, setConfidence] = useState(0.82);
  const [decisionOut, setDecisionOut] = useState<DecisionOutput | null>(null);

  // Second opinion state
  const [soQuestion, setSoQuestion] = useState('¿Publicar recomendación de ruta patrimonial hacia Mina de Acosta?');
  const [soEvidence, setSoEvidence] = useState(2);
  const [soDisagree, setSoDisagree] = useState(false);
  const [soResult, setSoResult] = useState<SecondOpinionResult | null>(null);

  // TSLEP/1 state
  const [tslepOrg, setTslepOrg] = useState('rdm-nodo-cero');
  const [tslepTargetOrg, setTslepTargetOrg] = useState('rdm-nodo-cero');
  const [tslepModality, setTslepModality] = useState<TslepModality>('MULTIMODAL');
  const [tslepPlain, setTslepPlain] = useState('embedding:[0.142,-0.881,0.503] ref=expediente-panteon-ingles');
  const [tslepAuthF1, setTslepAuthF1] = useState(true);
  const [tslepEnvelope, setTslepEnvelope] = useState<SecureLatentEnvelope | null>(null);
  const [tslepOpenResult, setTslepOpenResult] = useState<{
    ok: boolean;
    plaintext?: string;
    reason: string;
    ruleViolated?: string;
  } | null>(null);

  // Catalog 330 filters
  const [catQuery, setCatQuery] = useState('');
  const [catArea, setCatArea] = useState('ALL');
  const [catPrio, setCatPrio] = useState<'ALL' | 'P0' | 'P1' | 'P2'>('ALL');
  const [catMaturity, setCatMaturity] = useState<'ALL' | Maturity>('ALL');

  const refreshHaal = async () => {
    setLoading(true);
    try {
      const snap = await hypercoreApi.getState();
      setHaal(snap);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'No se pudo cargar HAAL V3.2.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshHaal();
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    return CATALOG.items.filter((it) => {
      if (catArea !== 'ALL' && it.areaCode !== catArea) return false;
      if (catPrio !== 'ALL' && it.priority !== catPrio) return false;
      if (catMaturity !== 'ALL' && it.maturity !== catMaturity) return false;
      if (!q) return true;
      return `${it.num} ${it.title} ${it.acceptance} ${it.areaName}`.toLowerCase().includes(q);
    });
  }, [catQuery, catArea, catPrio, catMaturity]);

  const catCounts = useMemo(() => {
    const p = { P0: 0, P1: 0, P2: 0 };
    const m = { VERIFIED: 0, PROPOSED: 0, IDENTIFIED: 0, VALIDATED: 0 };
    for (const it of CATALOG.items) {
      p[it.priority] += 1;
      m[it.maturity] += 1;
    }
    return { p, m };
  }, []);

  const federations = useMemo(() => {
    if (!haal) return [];
    const ids: FederationId[] = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];
    return ids.map((fid) => ({
      id: fid,
      name: haal.runtimes.find((r) => r.federationId === fid)?.federationName || fid,
      budgetBytes: haal.federationBudgets[fid] || 0,
      a: haal.runtimes.find((r) => r.federationId === fid && r.pole === 'A')!,
      b: haal.runtimes.find((r) => r.federationId === fid && r.pole === 'B')!,
    }));
  }, [haal]);

  const runtimesInFed = useMemo(
    () => (haal ? haal.runtimes.filter((r) => r.federationId === federationId) : []),
    [haal, federationId]
  );

  const handleToggleDuality = async (id: string, nextMode: 'INDEPENDENT' | 'DUAL') => {
    setBusy(true);
    try {
      const res = await hypercoreApi.setRuntimeMode(id, nextMode);
      setHaal(res.haal);
      onKernelUpdate(res.state);
      setBanner({ kind: 'ok', text: `${id} actualizado a modo ${nextMode === 'DUAL' ? 'DUAL (cooperativo)' : 'INDEPENDENT'}.` });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Error al cambiar modo de dualidad.' });
    } finally {
      setBusy(false);
    }
  };

  const handleIssuePolicy = async () => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await hypercoreApi.issuePolicy({
        orgId,
        federationId,
        runtimeId,
        modelId,
        action: 'inference:execute',
      });
      setPolicyToken(res.policyToken);
      onKernelUpdate(res.state);
      setBanner({ kind: 'ok', text: `F1 emitió decisión firmada ${res.policyToken.decisionId} (HMAC-SHA256).` });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'F1 rechazó emitir política.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAdmit = async () => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await hypercoreApi.admit({
        orgId,
        federationId,
        runtimeId,
        modelId,
        requestedMemoryBytes: requestedMb * 1024 * 1024,
        policyToken: omitPolicy ? null : policyToken,
        modelHashOverride: tamperHash ? '0'.repeat(64) : undefined,
        forceGpuMissing,
      });
      setAdmissionResult(res.result);
      setHaal(res.haal);
      onKernelUpdate(res.state);
      setBanner({
        kind: res.result.admitted ? 'ok' : 'err',
        text: `HTTP ${res.result.httpStatus} · ${res.result.reason}`,
      });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Error en admisión HAAL.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async (reservationId: string) => {
    setBusy(true);
    try {
      const res = await hypercoreApi.release(reservationId);
      setHaal(res.haal);
      onKernelUpdate(res.state);
      setBanner({ kind: 'ok', text: `Reserva ${reservationId} liberada correctamente.` });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'No se pudo liberar la reserva.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRunTnir = async () => {
    setBusy(true);
    try {
      const out = await hypercoreApi.evaluateDecision(
        tnirMode === 'choice'
          ? {
              mode: 'choice',
              options: [
                { id: 'RUTA_A_CPU', probability: Number(probA) },
                { id: 'RUTA_B_GPU', probability: Number(probB) },
              ],
              threshold: 0.55,
            }
          : tnirMode === 'noul'
            ? { mode: 'noul', evidenceCount: Number(evidenceCount), confidence: Number(confidence), threshold: 2 }
            : { mode: 'score', confidence: Number(confidence) }
      );
      setDecisionOut(out);
    } finally {
      setBusy(false);
    }
  };

  const handleSecondOpinion = async () => {
    setBusy(true);
    try {
      const res = await hypercoreApi.secondOpinion({
        question: soQuestion,
        evidenceCount: soEvidence,
        simulateDisagreement: soDisagree,
      });
      setSoResult(res.result);
      onKernelUpdate(res.state);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Error en segunda opinión.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSeal = async () => {
    setBusy(true);
    setTslepOpenResult(null);
    try {
      const res = await hypercoreApi.sealTslep({
        orgId: tslepOrg,
        sourceRuntime: 'F2-A',
        targetRuntime: 'F7-A',
        federationId: 'F2',
        modality: tslepModality,
        plaintext: tslepPlain,
        modelId: 'rdm-embed-v1',
        modelVersion: '1.0.0',
        classification: 'SOVEREIGN',
        authorizedByF1: tslepAuthF1,
      });
      if (res.envelope) setTslepEnvelope(res.envelope);
      if (res.haal) setHaal(res.haal);
      if (res.state) onKernelUpdate(res.state);
      setBanner({ kind: res.ok ? 'ok' : 'err', text: res.reason });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenEnvelope = async (tamperTag = false) => {
    if (!tslepEnvelope) return;
    setBusy(true);
    try {
      const envToSend = tamperTag
        ? {
            ...tslepEnvelope,
            security: {
              ...tslepEnvelope.security,
              authTag: btoa('0000000000000000'),
            },
          }
        : tslepEnvelope;
      const res = await hypercoreApi.openTslep({
        envelope: envToSend,
        expectedOrgId: tslepTargetOrg,
      });
      setTslepOpenResult({
        ok: res.ok,
        plaintext: res.plaintext,
        reason: res.reason,
        ruleViolated: res.ruleViolated,
      });
      if (res.haal) setHaal(res.haal);
    } finally {
      setBusy(false);
    }
  };

  const handleRunConformance = async () => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await hypercoreApi.runConformance();
      setHaal(res.haal);
      onKernelUpdate(res.state);
      setBanner({
        kind: res.suite.passed === res.suite.total ? 'ok' : 'err',
        text: `Suite multiplataforma ejecutada: ${res.suite.passed}/${res.suite.total} pruebas aprobadas.`,
      });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Fallo ejecutando pruebas.' });
    } finally {
      setBusy(false);
    }
  };

  const handleEmergency = async (plan: EmergencyPlan) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await hypercoreApi.activateEmergency(plan);
      setHaal(res.haal);
      onKernelUpdate(res.state);
      if (plan === 'PLAN_D_COMPROMISE_ISOLATION') {
        setPolicyToken(null);
      }
      setBanner({
        kind: plan === 'NORMAL' ? 'ok' : 'err',
        text: res.outcome.detail,
      });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'No se pudo cambiar el plan.' });
    } finally {
      setBusy(false);
    }
  };

  if (loading && !haal) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Inicializando HAAL V3.2 y leyendo hardware del anfitrión...</p>
      </div>
    );
  }

  if (!haal) return null;

  const isEmergency = haal.emergencyPlan !== 'NORMAL';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-border-hairline pb-7">
        <div className="space-y-2">
          <div className="text-xs font-mono text-gold">
            ISABELLA HYPER CORE TURBO · HAAL V3.2 · 7 federaciones · 7 dualidades · 14 runtimes
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Núcleo federado y capa de abstracción de hardware
          </h1>
          <p className="text-sm text-ink-muted max-w-3xl">
            HyperCore planifica, F1 autoriza mediante HMAC-SHA256, HAAL gobierna los recursos físicos y TSLEP/1 cifra las representaciones latentes con AES-256-GCM y HKDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={hypercoreApi.catalogExportUrl()}
            download
            className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Exportar Blueprint + 330</span>
          </a>
          <button
            type="button"
            onClick={() => void refreshHaal()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-2 text-xs text-ink hover:border-gold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refrescar</span>
          </button>
        </div>
      </div>

      {/* Host hardware strip (real Node.js detection + HMAC) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 border-b border-border-hairline pb-6 text-xs">
        <div>
          <div className="text-ink-subtle font-mono">Anfitrión real</div>
          <div className="mt-1 font-display text-base font-semibold text-ink">
            {haal.capabilities.os} / {haal.capabilities.arch}
          </div>
          <div className="font-mono text-[11px] text-ink-muted truncate">{haal.capabilities.nodeId}</div>
        </div>
        <div>
          <div className="text-ink-subtle font-mono">CPU / RAM real</div>
          <div className="mt-1 font-display text-base font-semibold text-ink tabular-nums">
            {haal.capabilities.cpu.cores} hilos · {fmtBytes(haal.capabilities.memoryBytes)}
          </div>
          <div className="font-mono text-[11px] text-ink-muted">
            Libre: {fmtBytes(haal.capabilities.freeMemoryBytes)}
          </div>
        </div>
        <div>
          <div className="text-ink-subtle font-mono">Época claves TSLEP / F1</div>
          <div className="mt-1 font-display text-base font-semibold text-teal tabular-nums">
            e{haal.tslep.keyEpoch} / p{haal.policyEpoch}
          </div>
          <div className="font-mono text-[11px] text-ink-muted truncate">{haal.tslep.keyReference}</div>
        </div>
        <div>
          <div className="text-ink-subtle font-mono">Reservas activas</div>
          <div className="mt-1 font-display text-base font-semibold text-ink tabular-nums">
            {haal.reservations.length} / 14 runtimes
          </div>
          <div className="font-mono text-[11px] text-ink-muted">
            Firma HW: {haal.capabilities.signature.slice(0, 12)}…
          </div>
        </div>
        <div>
          <div className="text-ink-subtle font-mono">Estado operativo</div>
          <div
            className={`mt-1 font-display text-base font-semibold ${
              isEmergency ? 'text-[#F87171]' : 'text-teal'
            }`}
          >
            {haal.emergencyPlan === 'NORMAL' ? 'NORMAL' : haal.emergencyPlan.replace(/_/g, ' ')}
          </div>
          <div className="font-mono text-[11px] text-ink-muted">
            {haal.capabilities.gpu ? haal.capabilities.gpu.vendor : 'Sin GPU (perfil CPU base)'}
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-md border px-4 py-3 text-xs font-mono flex items-center justify-between gap-3 ${
            banner.kind === 'err'
              ? 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
              : 'border-teal/40 bg-teal/5 text-teal'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline cursor-pointer">
            Cerrar
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-border-hairline pb-3">
        {([
          { id: 'runtimes', label: '14 Runtimes & HAAL', icon: Layers },
          { id: 'admision', label: 'Admisión & TNIR', icon: ShieldCheck },
          { id: 'tslep', label: 'TSLEP/1 Cifrado', icon: Lock },
          { id: 'trki', label: 'TRKI & SSAC 1/14', icon: KeyRound },
          { id: 'pruebas', label: 'Pruebas (14) & Planes A–D', icon: ShieldAlert },
          { id: 'catalogo', label: 'Catálogo 330 mejoras', icon: Cpu },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
              tab === id
                ? 'bg-gold text-obsidian font-semibold'
                : 'border border-border-hairline bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: 14 Runtimes & HAAL */}
      {tab === 'runtimes' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">
              Las 7 dualidades cooperativas (14 runtimes lógicos)
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {federations.map((fed) => (
                <div
                  key={fed.id}
                  className="rounded-lg border border-border-hairline bg-surface p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-border-hairline pb-2.5">
                    <div>
                      <span className="font-mono text-xs text-gold">{fed.id}</span>
                      <span className="ml-2 font-display text-base font-semibold text-ink">
                        {fed.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-ink-subtle tabular-nums">
                      Presupuesto: {fmtBytes(fed.budgetBytes)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[fed.a, fed.b].map((rt) => (
                      <div
                        key={rt.id}
                        className="rounded-md border border-border-hairline bg-obsidian/70 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-xs font-semibold text-ink">{rt.id}</div>
                            <div className="text-xs font-medium text-ink-muted">{rt.name}</div>
                          </div>
                          <span
                            className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] ${MATURITY_STYLE[rt.maturity]}`}
                          >
                            {MATURITY_LABEL[rt.maturity]}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-ink-subtle">{rt.role}</p>
                        <div className="font-mono text-[10px] text-ink-subtle truncate" title={rt.spiffeId}>
                          {rt.spiffeId}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono">
                          <span className="text-teal">{rt.computeTarget}</span>
                          <span className="text-ink-subtle tabular-nums">
                            {rt.activeSlots}/{rt.maxConcurrency} slots
                          </span>
                        </div>
                        <div className="flex gap-1 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleDuality(rt.id, 'INDEPENDENT')}
                            className={`flex-1 rounded-sm py-1 text-[10px] font-mono cursor-pointer ${
                              rt.dualityMode === 'INDEPENDENT'
                                ? 'bg-surface-elevated text-ink border border-border-strong'
                                : 'text-ink-subtle hover:text-ink'
                            }`}
                          >
                            Independiente
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleDuality(rt.id, 'DUAL')}
                            className={`flex-1 rounded-sm py-1 text-[10px] font-mono cursor-pointer ${
                              rt.dualityMode === 'DUAL'
                                ? 'bg-gold/15 text-gold border border-gold/40'
                                : 'text-ink-subtle hover:text-gold'
                            }`}
                          >
                            Dual
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Backend Matrix */}
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Matriz de backends HAAL</h2>
            <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
                  <tr>
                    <th className="py-3 px-4 font-medium">Backend</th>
                    <th className="py-3 px-4 font-medium">Perfil</th>
                    <th className="py-3 px-4 font-medium">Formatos</th>
                    <th className="py-3 px-4 font-medium">Host / Conformidad</th>
                    <th className="py-3 px-4 font-medium">Estado real</th>
                    <th className="py-3 px-4 font-medium">Papel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {haal.backends.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4 font-medium text-ink whitespace-nowrap">
                        <div>{b.name}</div>
                        <div className="font-mono text-[10px] text-ink-subtle">{b.id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-gold whitespace-nowrap">{b.profile}</td>
                      <td className="py-3 px-4 font-mono text-ink-muted">{b.formats.join(', ')}</td>
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        <span className={b.availableInHost ? 'text-teal' : 'text-ink-subtle'}>
                          {b.availableInHost ? 'Disponible' : 'No presente'}
                        </span>
                        {' / '}
                        <span className={b.conformancePassed ? 'text-teal' : 'text-ink-subtle'}>
                          {b.conformancePassed ? 'Aprobada' : 'Pendiente'}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] ${MATURITY_STYLE[b.maturity]}`}
                        >
                          {MATURITY_LABEL[b.maturity]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-ink-muted max-w-xs">{b.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Reservations */}
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">
              Reservas activas en HAAL ({haal.reservations.length})
            </h2>
            {haal.reservations.length === 0 ? (
              <div className="rounded-lg border border-border-hairline bg-surface p-6 text-xs text-ink-muted">
                No hay reservas activas. Emite un token F1 y ejecuta una admisión en la pestaña «Admisión & TNIR».
              </div>
            ) : (
              <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
                {haal.reservations.map((r) => (
                  <div key={r.reservationId} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="space-y-0.5 font-mono">
                      <div className="text-ink font-semibold">
                        {r.reservationId} · {r.runtimeId} → {r.backendId}
                      </div>
                      <div className="text-ink-subtle">
                        org={r.orgId} · modelo={r.modelId} · {fmtBytes(r.memoryReservedBytes)} · J={r.costScore}
                        {r.degraded ? ' · DEGRADADO A CPU' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRelease(r.reservationId)}
                      className="rounded-md border border-border-strong px-3 py-1.5 text-xs text-gold hover:border-gold cursor-pointer"
                    >
                      Liberar reserva
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Admisión 6 reglas, F1 HMAC, J(r), TNIR, Segunda Opinión */}
      {tab === 'admision' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Admission Workbench */}
            <div className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-ink">
                  Compuerta fail-closed · 6 reglas + J(r)
                </h2>
                <span className="font-mono text-[11px] text-teal">POST /api/haal/v1/admit</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-ink-subtle font-mono">Organización</span>
                  <input
                    value={orgId}
                    onChange={(e) => setOrgId(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-subtle font-mono">Federación</span>
                  <select
                    value={federationId}
                    onChange={(e) => {
                      const next = e.target.value as FederationId;
                      setFederationId(next);
                      setRuntimeId(`${next}-A`);
                    }}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                  >
                    {(['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'] as FederationId[]).map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-ink-subtle font-mono">Runtime</span>
                  <select
                    value={runtimeId}
                    onChange={(e) => setRuntimeId(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                  >
                    {runtimesInFed.map((r) => (
                      <option key={r.id} value={r.id}>{r.id} · {r.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-ink-subtle font-mono">Modelo (manifiesto SHA-256)</span>
                  <select
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                  >
                    {haal.models.map((m) => (
                      <option key={m.modelId} value={m.modelId}>
                        {m.name} ({fmtBytes(m.minMemoryBytes)})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-ink-subtle font-mono">Memoria solicitada (MB): {requestedMb} MB</span>
                  <input
                    type="range"
                    min={32}
                    max={2048}
                    step={32}
                    value={requestedMb}
                    onChange={(e) => setRequestedMb(Number(e.target.value))}
                    className="w-full accent-gold"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-ink-muted pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={omitPolicy}
                    onChange={(e) => setOmitPolicy(e.target.checked)}
                    className="accent-gold"
                  />
                  <span>Omitir token F1 (debe rechazar)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tamperHash}
                    onChange={(e) => setTamperHash(e.target.checked)}
                    className="accent-gold"
                  />
                  <span>Alterar hash SHA-256</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceGpuMissing}
                    onChange={(e) => setForceGpuMissing(e.target.checked)}
                    className="accent-gold"
                  />
                  <span>Simular pérdida GPU → CPU</span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleIssuePolicy()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-teal/50 bg-teal/10 px-3.5 py-2 text-xs font-medium text-teal hover:bg-teal/20 cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>1. Emitir política F1 (HMAC)</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAdmit()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>2. Solicitar admisión HAAL</span>
                </button>
              </div>

              {policyToken && (
                <div className="rounded-md border border-teal/30 bg-obsidian p-3 font-mono text-[11px] text-ink-muted space-y-1">
                  <div className="text-teal">Token F1 activo: {policyToken.decisionId}</div>
                  <div>Alcance: {policyToken.orgId} / {policyToken.runtimeId} / {policyToken.modelId}</div>
                  <div className="truncate">HMAC: {policyToken.signature}</div>
                </div>
              )}

              {admissionResult && (
                <div className="space-y-3 pt-2 border-t border-border-hairline">
                  <div
                    className={`rounded-md border p-3 text-xs font-mono ${
                      admissionResult.admitted
                        ? 'border-teal/40 bg-teal/5 text-teal'
                        : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
                    }`}
                  >
                    {admissionResult.admitted ? 'ADMITIDO' : 'RECHAZADO (FAIL-CLOSED)'} · HTTP{' '}
                    {admissionResult.httpStatus} · {admissionResult.reason}
                  </div>
                  {admissionResult.candidatesEvaluated.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px] font-mono">
                        <thead className="text-ink-subtle border-b border-border-hairline">
                          <tr>
                            <th className="py-1.5 pr-3">Backend</th>
                            <th className="py-1.5 pr-3">Fase A</th>
                            <th className="py-1.5 pr-3">L / M / C / T</th>
                            <th className="py-1.5">Coste J(r)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-hairline/60">
                          {admissionResult.candidatesEvaluated.map((c) => (
                            <tr key={c.backendId}>
                              <td className="py-1.5 pr-3 text-ink">{c.backendId}</td>
                              <td className="py-1.5 pr-3">
                                {c.phaseA ? (
                                  <span className="text-teal">OK</span>
                                ) : (
                                  <span className="text-[#F87171]">{c.rejectReason}</span>
                                )}
                              </td>
                              <td className="py-1.5 pr-3 text-ink-muted tabular-nums">
                                {c.L} / {c.M} / {c.C} / {c.T}
                              </td>
                              <td className="py-1.5 text-gold tabular-nums font-semibold">{c.J}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right column: TNIR Decision + Second Opinion */}
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Motor determinista TNIR (choice / noul / score)
                </h2>
                <div className="flex gap-1.5">
                  {(['choice', 'noul', 'score'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTnirMode(m)}
                      className={`px-3 py-1 rounded-sm font-mono text-xs cursor-pointer ${
                        tnirMode === m ? 'bg-gold text-obsidian font-semibold' : 'border border-border-hairline text-ink-muted'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {tnirMode === 'choice' && (
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <label className="space-y-1">
                      <span className="text-ink-subtle">p(RUTA_A_CPU)</span>
                      <input
                        type="number"
                        step="0.05"
                        value={probA}
                        onChange={(e) => setProbA(Number(e.target.value))}
                        className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-ink-subtle">p(RUTA_B_GPU)</span>
                      <input
                        type="number"
                        step="0.05"
                        value={probB}
                        onChange={(e) => setProbB(Number(e.target.value))}
                        className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
                      />
                    </label>
                  </div>
                )}
                {tnirMode === 'noul' && (
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <label className="space-y-1">
                      <span className="text-ink-subtle">Evidencias</span>
                      <input
                        type="number"
                        value={evidenceCount}
                        onChange={(e) => setEvidenceCount(Number(e.target.value))}
                        className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-ink-subtle">Confianza [0–1]</span>
                      <input
                        type="number"
                        step="0.05"
                        value={confidence}
                        onChange={(e) => setConfidence(Number(e.target.value))}
                        className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
                      />
                    </label>
                  </div>
                )}
                {tnirMode === 'score' && (
                  <label className="block space-y-1 text-xs font-mono">
                    <span className="text-ink-subtle">Valor calibrado [0–1]</span>
                    <input
                      type="number"
                      step="0.05"
                      value={confidence}
                      onChange={(e) => setConfidence(Number(e.target.value))}
                      className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => void handleRunTnir()}
                  className="rounded-md bg-teal/15 border border-teal/40 px-3.5 py-2 text-xs font-medium text-teal hover:bg-teal/25 cursor-pointer"
                >
                  Evaluar decisión determinista
                </button>
                {decisionOut && (
                  <div
                    className={`rounded-md border p-3 font-mono text-[11px] space-y-1 ${
                      decisionOut.ok
                        ? 'border-teal/40 bg-obsidian text-ink'
                        : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
                    }`}
                  >
                    <div className="font-semibold">
                      {decisionOut.decision} · score={decisionOut.score}
                      {decisionOut.abstained ? ' · ABSTENCIÓN' : ''}
                    </div>
                    <div className="text-ink-muted">{decisionOut.reason}</div>
                    <div className="text-ink-subtle truncate">SHA-256: {decisionOut.deterministicHash}</div>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Segunda opinión (F2-A + F2-B + F7-A + F1)
                </h2>
                <textarea
                  rows={2}
                  value={soQuestion}
                  onChange={(e) => setSoQuestion(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 font-mono text-ink-muted">
                    <span>Fuentes:</span>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={soEvidence}
                      onChange={(e) => setSoEvidence(Number(e.target.value))}
                      className="w-14 rounded-sm border border-border-hairline bg-obsidian px-2 py-1 text-ink"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={soDisagree}
                      onChange={(e) => setSoDisagree(e.target.checked)}
                      className="accent-gold"
                    />
                    <span>Simular desacuerdo</span>
                  </label>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSecondOpinion()}
                  className="rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
                >
                  Ejecutar contraste independiente
                </button>
                {soResult && (
                  <div className="space-y-2 rounded-md border border-border-hairline bg-obsidian p-3 text-[11px] font-mono">
                    <div className="text-ink">F2-A: {soResult.f2aPrimary.verdict} ({soResult.f2aPrimary.confidence})</div>
                    <div className="text-ink">F2-B: {soResult.f2bSecondary.verdict} ({soResult.f2bSecondary.confidence})</div>
                    <div className="text-teal">F7-A procedencia: {soResult.f7ProvenanceCheck.evidenceStatus}</div>
                    <div className={soResult.f1GovernanceDecision.outcome === 'ESCALADO_HUMANO' ? 'text-gold' : 'text-teal'}>
                      F1 dictamen: {soResult.f1GovernanceDecision.outcome} (permisos automáticos: false)
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TSLEP/1 Encrypted Latent Exchange */}
      {tab === 'tslep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-ink">
                TSLEP/1 · AES-256-GCM + HKDF-SHA256
              </h2>
              <span className="font-mono text-[11px] text-teal">{haal.tslep.keyReference}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-mono text-ink-subtle">Org origen (clave HKDF)</span>
                <input
                  value={tslepOrg}
                  onChange={(e) => setTslepOrg(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-ink-subtle">Modalidad</span>
                <select
                  value={tslepModality}
                  onChange={(e) => setTslepModality(e.target.value as TslepModality)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-ink"
                >
                  {(['TEXT', 'VISION', 'AUDIO', 'VIDEO', 'SPATIAL', 'MULTIMODAL'] as TslepModality[]).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-mono text-ink-subtle">Representación latente / payload</span>
                <textarea
                  rows={2}
                  value={tslepPlain}
                  onChange={(e) => setTslepPlain(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 font-mono text-xs text-ink"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={tslepAuthF1}
                onChange={(e) => setTslepAuthF1(e.target.checked)}
                className="accent-gold"
              />
              <span>Autorización F1 válida (TSLEP-001)</span>
            </label>

            <div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeal()}
                className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Sellar sobre TSLEP/1 (AES-256-GCM)</span>
              </button>
            </div>

            {tslepEnvelope && (
              <div className="space-y-3 border-t border-border-hairline pt-4">
                <pre className="max-h-48 overflow-auto rounded-md border border-border-hairline bg-obsidian p-3 font-mono text-[11px] text-ink-muted">
                  {JSON.stringify(
                    {
                      protocol: tslepEnvelope.protocol,
                      traceId: tslepEnvelope.traceId,
                      orgId: tslepEnvelope.orgId,
                      keyEpoch: tslepEnvelope.security.keyEpoch,
                      nonce: tslepEnvelope.security.nonce,
                      sha256: tslepEnvelope.integrity.payloadHash.slice(0, 24) + '…',
                      ciphertextPreview: tslepEnvelope.encryptedPayloadB64.slice(0, 48) + '…',
                    },
                    null,
                    2
                  )}
                </pre>

                <div className="flex flex-wrap items-end gap-2">
                  <label className="space-y-1 text-xs flex-1 min-w-[180px]">
                    <span className="font-mono text-ink-subtle">Org receptora (prueba aislamiento)</span>
                    <input
                      value={tslepTargetOrg}
                      onChange={(e) => setTslepTargetOrg(e.target.value)}
                      className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-1.5 text-ink"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleOpenEnvelope(false)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-teal/40 bg-teal/10 px-3 py-2 text-xs text-teal hover:bg-teal/20 cursor-pointer"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Descifrar / probar replay</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleOpenEnvelope(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/50 px-3 py-2 text-xs text-[#F87171] cursor-pointer"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Alterar etiqueta GCM</span>
                  </button>
                </div>

                {tslepOpenResult && (
                  <div
                    className={`rounded-md border p-3 font-mono text-xs ${
                      tslepOpenResult.ok
                        ? 'border-teal/40 bg-teal/5 text-teal'
                        : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
                    }`}
                  >
                    {tslepOpenResult.ok
                      ? `OK · Descifrado: ${tslepOpenResult.plaintext}`
                      : `BLOQUEADO (${tslepOpenResult.ruleViolated || 'TSLEP'}) · ${tslepOpenResult.reason}`}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-2">
              <h3 className="font-display text-lg font-semibold text-ink">Reglas TSLEP-001 a 010</h3>
              <ul className="divide-y divide-border-hairline/70 text-xs">
                {haal.tslep.rules.map((r) => (
                  <li key={r.id} className="py-2 flex items-start gap-2">
                    <span className="font-mono text-[11px] text-gold shrink-0">{r.id}</span>
                    <span className="text-ink-muted">{r.rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            {haal.tslepHistory.length > 0 && (
              <div className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2">
                <h3 className="font-mono text-xs text-ink-subtle">Eventos recientes TSLEP/1</h3>
                <div className="space-y-1.5 max-h-48 overflow-auto text-[11px] font-mono">
                  {haal.tslepHistory.map((h) => (
                    <div key={h.id} className="text-ink-muted">
                      <span className={h.direction === 'REJECT' ? 'text-[#F87171]' : 'text-teal'}>
                        {h.direction}
                      </span>{' '}
                      · {h.orgId} · {h.reason}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: 14-test multiplatform suite & Emergency Plans A-D */}
      {tab === 'pruebas' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">Planes de emergencia A, B, C y D</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {EMERGENCY_PLANS.map((p) => {
                const active = haal.emergencyPlan === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleEmergency(p.id)}
                    className={`rounded-lg border p-4 text-left space-y-2 cursor-pointer transition-colors ${
                      active
                        ? p.danger
                          ? 'border-[#DC2626] bg-[#DC2626]/10'
                          : 'border-gold bg-gold/10'
                        : 'border-border-hairline bg-surface hover:border-border-strong'
                    }`}
                  >
                    <div className="font-mono text-[10px] text-ink-subtle">{p.trigger}</div>
                    <div className="font-display text-sm font-semibold text-ink">{p.title}</div>
                    <p className="text-[11px] leading-relaxed text-ink-muted">{p.response}</p>
                    {active && <div className="font-mono text-[10px] text-gold font-semibold">ACTIVO</div>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">
                  Suite de 14 pruebas multiplataforma
                </h2>
                <p className="text-xs text-ink-muted">
                  Las pruebas 5, 6 y 10 se marcan honestamente como simulación lógica mientras el kernel nativo de cgroups/Job Objects no esté acoplado.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunConformance()}
                className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Ejecutar las 14 pruebas</span>
              </button>
            </div>

            {haal.lastConformance ? (
              <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">#</th>
                      <th className="py-2.5 px-4 font-medium">Prueba</th>
                      <th className="py-2.5 px-4 font-medium">Estado</th>
                      <th className="py-2.5 px-4 font-medium">Plataformas</th>
                      <th className="py-2.5 px-4 font-medium">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {haal.lastConformance.results.map((r) => (
                      <tr key={r.num}>
                        <td className="py-2.5 px-4 font-mono text-ink-subtle tabular-nums">{r.num}</td>
                        <td className="py-2.5 px-4 font-medium text-ink">{r.title}</td>
                        <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                          {r.status === 'PASS' ? (
                            <span className="inline-flex items-center gap-1 text-teal">
                              <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                            </span>
                          ) : r.status === 'PARTIAL_OS_SIM' ? (
                            <span className="inline-flex items-center gap-1 text-gold">
                              <AlertTriangle className="h-3.5 w-3.5" /> LÓGICA OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#F87171]">
                              <XCircle className="h-3.5 w-3.5" /> FAIL
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-ink-subtle whitespace-nowrap">{r.platforms}</td>
                        <td className="py-2.5 px-4 text-ink-muted">{r.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-lg border border-border-hairline bg-surface p-8 text-center text-sm text-ink-muted">
                Pulsa «Ejecutar las 14 pruebas» para correr verificaciones reales contra HAAL, F1 y TSLEP/1.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Full 330-improvement catalog */}
      {tab === 'catalogo' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs font-mono text-ink-muted space-x-3">
              <span className="text-ink font-semibold">Total: {CATALOG.items.length}</span>
              <span className="text-gold">P0: {catCounts.p.P0}</span>
              <span className="text-teal">P1: {catCounts.p.P1}</span>
              <span className="text-ink-subtle">P2: {catCounts.p.P2}</span>
              <span aria-hidden="true">|</span>
              <span className="text-teal">Comprobado: {catCounts.m.VERIFIED}</span>
              <span className="text-gold">Propuesto: {catCounts.m.PROPOSED}</span>
              <span className="text-ink-subtle">Identificado: {catCounts.m.IDENTIFIED}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-subtle" />
                <input
                  value={catQuery}
                  onChange={(e) => setCatQuery(e.target.value)}
                  placeholder="Buscar entre 330 mejoras..."
                  className="rounded-md border border-border-hairline bg-surface pl-8 pr-3 py-1.5 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </div>
              <select
                value={catArea}
                onChange={(e) => setCatArea(e.target.value)}
                className="rounded-md border border-border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="ALL">21 áreas (A–U)</option>
                {CATALOG.areas.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code}. {a.name}
                  </option>
                ))}
              </select>
              <select
                value={catPrio}
                onChange={(e) => setCatPrio(e.target.value as 'ALL' | 'P0' | 'P1' | 'P2')}
                className="rounded-md border border-border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="ALL">Prioridad</option>
                <option value="P0">P0</option>
                <option value="P1">P1</option>
                <option value="P2">P2</option>
              </select>
              <select
                value={catMaturity}
                onChange={(e) => setCatMaturity(e.target.value as 'ALL' | Maturity)}
                className="rounded-md border border-border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="ALL">Estado</option>
                <option value="VERIFIED">Comprobado</option>
                <option value="PROPOSED">Propuesto</option>
                <option value="IDENTIFIED">Identificado</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
                <tr>
                  <th className="py-2.5 px-4 font-medium">N.º</th>
                  <th className="py-2.5 px-4 font-medium">Área</th>
                  <th className="py-2.5 px-4 font-medium">Mejora</th>
                  <th className="py-2.5 px-4 font-medium">Prior.</th>
                  <th className="py-2.5 px-4 font-medium">Estado</th>
                  <th className="py-2.5 px-4 font-medium">Se acepta cuando</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredCatalog.map((it) => (
                  <tr key={it.num} className="hover:bg-surface-elevated/40">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-ink-subtle">{it.num}</td>
                    <td className="py-2.5 px-4 font-mono text-gold whitespace-nowrap">{it.areaCode}</td>
                    <td className="py-2.5 px-4 font-medium text-ink">{it.title}</td>
                    <td className="py-2.5 px-4 font-mono text-ink-muted whitespace-nowrap">{it.priority}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={`rounded-sm border px-1.5 py-0.5 font-mono text-[10px] ${MATURITY_STYLE[it.maturity]}`}>
                        {MATURITY_LABEL[it.maturity]}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-ink-muted">{it.acceptance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-xs font-mono text-ink-subtle">
            Mostrando {filteredCatalog.length} de {CATALOG.items.length} mejoras.
          </div>
        </div>
      )}

      {tab === 'trki' && (
        <TrkiSsacPanel
          onKernelUpdate={onKernelUpdate}
          activeF1Token={policyToken}
          onEmitBanner={(kind, text) => setBanner({ kind, text })}
        />
      )}
    </div>
  );
}
