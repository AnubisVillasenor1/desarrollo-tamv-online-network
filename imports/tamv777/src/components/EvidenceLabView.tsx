import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Binary,
  BookOpen,
  CheckCircle2,
  Download,
  FileCode2,
  GitCompareArrows,
  Layers,
  Loader2,
  Pin,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  evidenceApi,
  type BytePatchAnalysis,
  type EvidenceLevelKey,
  type EvidenceLevelStatus,
  type EvidenceSnapshot,
} from '../lib/evidenceApi';
import type { LiveKernelState } from '../lib/runtimeApi';
import { FederationImpactSimulator } from './FederationImpactSimulator';

type LabTab = 'bytes' | 'simulador' | 'airep' | 'aibom' | 'escalera';

const LEVEL_META: Array<{ key: EvidenceLevelKey; label: string }> = [
  { key: 'declarada', label: 'Declarada' },
  { key: 'documentada', label: 'Documentada' },
  { key: 'implementada', label: 'Implementada' },
  { key: 'probada', label: 'Probada' },
  { key: 'desplegada', label: 'Desplegada' },
  { key: 'verificada', label: 'Verif. ext.' },
];

const DEFAULT_SAMPLE =
  'Propuesta de Isabella IA: evaluar alerta preventiva para Real del Monte (Hidalgo) separando el modelo proponente de la autorización HyperCore/HAAL y el registro verificable TOIP/BookPI.';

function statusLabel(status: EvidenceLevelStatus) {
  if (status === 'confirmed') return 'Confirmado';
  if (status === 'partial') return 'Parcial';
  return 'No localizado';
}

function outcomeBadgeClass(outcome: string) {
  if (outcome === 'ALLOWED' || outcome === 'RECORDED') {
    return 'border-teal/40 bg-teal/10 text-teal';
  }
  if (outcome === 'DENIED' || outcome === 'QUARANTINE') {
    return 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]';
  }
  return 'border-gold/40 bg-gold/10 text-gold';
}

interface EvidenceLabViewProps {
  kernel?: LiveKernelState | null;
  onKernelUpdate: (next: LiveKernelState) => void;
}

export function EvidenceLabView({ kernel, onKernelUpdate }: EvidenceLabViewProps) {
  const [tab, setTab] = useState<LabTab>('bytes');
  const [snapshot, setSnapshot] = useState<EvidenceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Byte-level analyzer state
  const [byteText, setByteText] = useState(DEFAULT_SAMPLE);
  const [entropyThreshold, setEntropyThreshold] = useState(2.65);
  const [maxPatchBytes, setMaxPatchBytes] = useState(12);
  const [analysis, setAnalysis] = useState<BytePatchAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // AIREP manual trace form
  const [intent, setIntent] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [proposer, setProposer] = useState<'isabella-model' | 'operador' | 'sistema-local'>('operador');
  const [recording, setRecording] = useState(false);
  const [pinning, setPinning] = useState(false);

  const loadSnapshot = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await evidenceApi.getState();
      setSnapshot(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el laboratorio de evidencia.');
    } finally {
      setLoading(false);
    }
  };

  const runByteAnalysis = async (text = byteText, thr = entropyThreshold, maxB = maxPatchBytes) => {
    setAnalyzing(true);
    setError(null);
    try {
      const out = await evidenceApi.analyzeBytes({
        text,
        entropyThresholdBits: thr,
        maxPatchBytes: maxB,
      });
      setAnalysis(out.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo analizar la secuencia de bytes.');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    void loadSnapshot();
    void runByteAnalysis(DEFAULT_SAMPLE, 2.65, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRecordAirep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (intent.trim().length < 4) return;
    setRecording(true);
    setError(null);
    setNotice(null);
    try {
      const out = await evidenceApi.recordAirep({
        intent: intent.trim(),
        reasoningSummary:
          reasoning.trim() ||
          'Evaluación registrada separando proponente, autorización externa y ejecutor.',
        action: 'audit:decision_trace',
        proposer,
        authorizer: 'hypercore-gov',
        executor: proposer === 'isabella-model' ? 'hitl-queue' : 'ninguno',
        outcome: proposer === 'isabella-model' ? 'PENDING_HUMAN' : 'RECORDED',
      });
      setSnapshot(out.evidence);
      onKernelUpdate(out.state);
      setIntent('');
      setReasoning('');
      setNotice(`Traza AIREP ${out.entry.traceId} encadenada y registrada en BookPI.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la traza AIREP.');
    } finally {
      setRecording(false);
    }
  };

  const handlePinAibom = async () => {
    setPinning(true);
    setError(null);
    setNotice(null);
    try {
      const out = await evidenceApi.pinAibom();
      setSnapshot(out.evidence);
      onKernelUpdate(out.state);
      setNotice(`Línea base AIBoM fijada (${out.manifest.manifestSha256.slice(0, 12)}…).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo fijar la línea base AIBoM.');
    } finally {
      setPinning(false);
    }
  };

  if (loading && !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 flex flex-col items-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Cargando Laboratorio de Evidencia, Byte-Level y AIBoM…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <header className="space-y-3 border-b border-border-hairline pb-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
              Byte-Level IA, AIREP y Escalera de Evidencia
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Preprocesamiento UTF-8 por entropía inspirado en BLT/Bolmo, auditoría encadenada{' '}
              <span className="text-ink font-medium">AIREP/Tracekit</span>, manifiesto{' '}
              <span className="text-ink font-medium">AIBoM</span> con detección de deriva y evaluación
              académica en 6 niveles sin inferir validación externa no localizada.
            </p>
          </div>
          {snapshot && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs shrink-0">
              <div className="rounded-md border border-border-hairline bg-surface px-3.5 py-2.5">
                <div className="text-[10px] font-mono uppercase text-ink-subtle">Cadena AIREP</div>
                <div className={`mt-1 font-mono font-semibold ${snapshot.airepIntegrity.valid ? 'text-teal' : 'text-[#F87171]'}`}>
                  {snapshot.airepIntegrity.valid ? `${snapshot.airepIntegrity.checked} íntegras` : 'Alterada'}
                </div>
              </div>
              <div className="rounded-md border border-border-hairline bg-surface px-3.5 py-2.5">
                <div className="text-[10px] font-mono uppercase text-ink-subtle">Deriva AIBoM</div>
                <div
                  className={`mt-1 font-mono font-semibold ${
                    snapshot.aibomDrift.status === 'MATCH'
                      ? 'text-teal'
                      : snapshot.aibomDrift.status === 'DRIFT_DETECTED'
                        ? 'text-gold'
                        : 'text-ink-muted'
                  }`}
                >
                  {snapshot.aibomDrift.status === 'MATCH'
                    ? 'Sin deriva'
                    : snapshot.aibomDrift.status === 'DRIFT_DETECTED'
                      ? `${snapshot.aibomDrift.changedFiles.length} cambios`
                      : 'Sin base'}
                </div>
              </div>
              <div className="rounded-md border border-border-hairline bg-surface px-3.5 py-2.5 col-span-2 sm:col-span-1">
                <div className="text-[10px] font-mono uppercase text-ink-subtle">Archivos hash</div>
                <div className="mt-1 font-mono font-semibold text-ink">
                  {snapshot.currentAibom.files.filter((f) => f.exists).length}/{snapshot.currentAibom.files.length}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {(error || notice) && (
        <div
          role="status"
          className={`rounded-md border px-4 py-3 text-xs font-mono flex items-center justify-between gap-4 ${
            error
              ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'
              : 'border-teal/30 bg-teal/10 text-teal'
          }`}
        >
          <span>{error ?? notice}</span>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNotice(null);
            }}
            className="underline cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Módulos del laboratorio de evidencia" className="flex flex-wrap gap-2 border-b border-border-hairline pb-3">
        {[
          { id: 'bytes' as LabTab, label: 'Parches Byte-Level', icon: Binary },
          { id: 'simulador' as LabTab, label: 'Simulador de Impacto F1–F7', icon: Activity },
          { id: 'airep' as LabTab, label: 'Auditoría AIREP / Tracekit', icon: ShieldCheck },
          { id: 'aibom' as LabTab, label: 'AIBoM y Cadena de Suministro', icon: FileCode2 },
          { id: 'escalera' as LabTab, label: 'Escalera de Evidencia (6 niveles)', icon: Layers },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-gold/50 bg-surface-elevated text-gold'
                  : 'border-border-hairline bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: IMPACT SIMULATOR */}
      {tab === 'simulador' && (
        <FederationImpactSimulator
          kernel={kernel}
          onKernelUpdate={onKernelUpdate}
        />
      )}

      {/* TAB 1: BYTE-LEVEL PATCHING */}
      {tab === 'bytes' && (
        <section className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-ink">Analizador UTF-8 por entropía</h2>
                <p className="text-xs text-ink-subtle leading-relaxed">
                  Agrupa bytes crudos en parches variables cuando sube la entropía local de Shannon, sin usar
                  vocabulario BPE. Verifica reconstrucción sin pérdida y calcula huella SHA-256.
                </p>
              </div>
              <textarea
                value={byteText}
                onChange={(e) => setByteText(e.target.value)}
                rows={5}
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2.5 text-sm text-ink focus:border-gold focus:outline-none"
                placeholder="Escribe o pega una propuesta o texto para segmentar a nivel de bytes…"
              />
              <div className="grid grid-cols-2 gap-4 text-xs">
                <label className="space-y-1.5">
                  <span className="flex justify-between font-mono text-ink-subtle">
                    <span>Umbral entropía</span>
                    <span className="text-ink">{entropyThreshold.toFixed(2)} b</span>
                  </span>
                  <input
                    type="range"
                    min={1.4}
                    max={4.5}
                    step={0.05}
                    value={entropyThreshold}
                    onChange={(e) => setEntropyThreshold(Number(e.target.value))}
                    className="w-full accent-[#D4A853]"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="flex justify-between font-mono text-ink-subtle">
                    <span>Máx. bytes/parche</span>
                    <span className="text-ink">{maxPatchBytes} B</span>
                  </span>
                  <input
                    type="range"
                    min={4}
                    max={24}
                    step={1}
                    value={maxPatchBytes}
                    onChange={(e) => setMaxPatchBytes(Number(e.target.value))}
                    className="w-full accent-[#2DD4BF]"
                  />
                </label>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void runByteAnalysis()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 cursor-pointer"
              >
                {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Binary className="h-3.5 w-3.5" />}
                <span>Segmentar bytes y calcular SHA-256</span>
              </button>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {analysis && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Bytes UTF-8', val: `${analysis.inputBytes} B`, sub: `${analysis.inputChars} caract.` },
                      { label: 'Parches dinámicos', val: `${analysis.patchCount}`, sub: `prom. ${analysis.avgPatchBytes} B` },
                      { label: 'Proxy subword (BPE)', val: `${analysis.estimatedSubwordTokens}`, sub: `razón ${analysis.patchToSubwordRatio}×` },
                      { label: 'Round-trip UTF-8', val: analysis.losslessRoundTrip ? 'Sin pérdida' : 'Error', sub: `${analysis.latencyMs} ms` },
                    ].map((k) => (
                      <div key={k.label} className="rounded-md border border-border-hairline bg-surface p-3.5">
                        <div className="text-[10px] font-mono uppercase text-ink-subtle">{k.label}</div>
                        <div className="mt-1 font-display text-xl font-bold text-ink">{k.val}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">{k.sub}</div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-lg border border-border-hairline bg-surface p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">Parches generados ({analysis.patches.length}{analysis.patchCount > 64 ? ` de ${analysis.patchCount}` : ''})</span>
                      <span className="font-mono text-[11px] text-teal">
                        SHA-256: {analysis.rawBytesSha256.slice(0, 16)}…
                      </span>
                    </div>
                    <div className="max-h-64 overflow-y-auto flex flex-wrap gap-2">
                      {analysis.patches.map((p) => (
                        <div
                          key={p.index}
                          title={`Bytes ${p.startByte}–${p.endByte} · ${p.hexPreview} · ${p.splitReason}`}
                          className={`rounded border px-2 py-1.5 text-[11px] font-mono ${
                            p.splitReason === 'entropy_spike'
                              ? 'border-gold/40 bg-gold/10 text-ink'
                              : p.splitReason === 'max_patch_bytes'
                                ? 'border-teal/40 bg-teal/10 text-ink'
                                : 'border-border-strong bg-obsidian text-ink-muted'
                          }`}
                        >
                          <div className="text-ink whitespace-pre">{p.utf8Preview || '·'}</div>
                          <div className="mt-0.5 text-[10px] text-ink-subtle">
                            {p.byteLength}B · {p.entropyBits.toFixed(2)}b
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="border-t border-border-hairline pt-2.5 text-[11px] text-ink-subtle leading-relaxed">
                      {analysis.architecturalNote}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {snapshot && (
            <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-ink">
                Separación arquitectónica: Isabella · HyperCore · HAAL · TOIP
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded border border-border-hairline bg-obsidian/70 p-3.5 space-y-1">
                  <div className="font-mono text-[10px] uppercase text-gold">Isabella IA</div>
                  <p className="text-ink-muted leading-relaxed">{snapshot.modelSeparationContract.roleOfModel}</p>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian/70 p-3.5 space-y-1">
                  <div className="font-mono text-[10px] uppercase text-teal">HyperCore</div>
                  <p className="text-ink-muted leading-relaxed">{snapshot.modelSeparationContract.roleOfHyperCore}</p>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian/70 p-3.5 space-y-1">
                  <div className="font-mono text-[10px] uppercase text-ink">HAAL V3.2</div>
                  <p className="text-ink-muted leading-relaxed">{snapshot.modelSeparationContract.roleOfHaal}</p>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian/70 p-3.5 space-y-1">
                  <div className="font-mono text-[10px] uppercase text-ink">TOIP / BookPI / AIREP</div>
                  <p className="text-ink-muted leading-relaxed">{snapshot.modelSeparationContract.roleOfToip}</p>
                </div>
              </div>
              <p className="text-[11px] text-ink-subtle italic">{snapshot.modelSeparationContract.honestyCaveat}</p>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: AIREP / TRACEKIT */}
      {tab === 'airep' && snapshot && (
        <section className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={(e) => void handleRecordAirep(e)}
              className="lg:col-span-4 rounded-lg border border-border-hairline bg-surface p-5 space-y-4 h-fit"
            >
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-ink">Registrar decisión AIREP</h2>
                <p className="text-xs text-ink-subtle">
                  Cada propuesta de Isabella y cada asiento FairSplit también se encadena aquí automáticamente.
                </p>
              </div>
              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted">Proponente</span>
                <select
                  value={proposer}
                  onChange={(e) => setProposer(e.target.value as typeof proposer)}
                  className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
                >
                  <option value="operador">Operador humano</option>
                  <option value="isabella-model">Modelo Isabella (no confiable)</option>
                  <option value="sistema-local">Sistema local</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted">Intención / propuesta</span>
                <input
                  value={intent}
                  onChange={(e) => setIntent(e.target.value)}
                  placeholder="Ej. Evaluar alerta de mantenimiento local"
                  className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted">Resumen observable (sin secretos)</span>
                <textarea
                  value={reasoning}
                  onChange={(e) => setReasoning(e.target.value)}
                  rows={3}
                  placeholder="Criterio aplicado antes de autorizar o enviar a revisión HITL…"
                  className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={recording || intent.trim().length < 4}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 cursor-pointer"
              >
                {recording ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                <span>Encadenar traza SHA-256</span>
              </button>
              <div className="rounded border border-border-hairline bg-obsidian/60 p-3 text-[11px] font-mono text-ink-subtle">
                {snapshot.airepIntegrity.reason}
              </div>
            </form>

            <div className="lg:col-span-8 space-y-3">
              {snapshot.airepTraces.map((tr) => (
                <article
                  key={tr.traceId}
                  className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-gold">{tr.traceId}</span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${outcomeBadgeClass(tr.outcome)}`}>
                        {tr.outcome}
                      </span>
                      <span className="font-mono text-[11px] text-ink-subtle">{tr.action}</span>
                    </div>
                    <span className="font-mono text-[10px] text-ink-subtle">
                      {new Date(tr.timestamp).toLocaleString('es-MX')}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-ink">{tr.intent}</div>
                  <p className="text-xs text-ink-muted leading-relaxed">{tr.reasoningSummary}</p>
                  <div className="grid gap-2 sm:grid-cols-3 text-[11px] font-mono text-ink-subtle border-t border-border-hairline pt-2.5">
                    <div>Proponente: <span className="text-ink">{tr.proposer}</span></div>
                    <div>Autoriza: <span className="text-teal">{tr.authorizer}</span></div>
                    <div>Ejecuta: <span className="text-ink">{tr.executor}</span></div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-mono text-ink-subtle">
                    <span>byteSHA: {tr.bytePatchDigest.slice(0, 12)}…</span>
                    <span>hash: {tr.hash.slice(0, 12)}…</span>
                    {tr.tupleId && <span className="text-gold">tupla: {tr.tupleId}</span>}
                    {tr.quarantineVerdict && <span>Q: {tr.quarantineVerdict}</span>}
                    {tr.referenceId && <span>ref: {tr.referenceId}</span>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: AIBoM & SUPPLY CHAIN */}
      {tab === 'aibom' && snapshot && (
        <section className="space-y-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-gold" />
                <h2 className="font-display text-lg font-semibold text-ink">
                  Verificación de deriva AIBoM ("lo que firmas vs lo que ejecutas")
                </h2>
              </div>
              <p className="text-xs text-ink-muted">
                Manifiesto actual SHA-256:{' '}
                <span className="font-mono text-ink">{snapshot.currentAibom.manifestSha256.slice(0, 20)}…</span>
                {snapshot.aibomDrift.baselineGeneratedAt && (
                  <span className="text-ink-subtle">
                    {' '}· Línea base: {new Date(snapshot.aibomDrift.baselineGeneratedAt).toLocaleString('es-MX')}
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={pinning}
                onClick={() => void handlePinAibom()}
                className="inline-flex items-center gap-1.5 rounded-md border border-gold/50 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold hover:bg-gold/20 disabled:opacity-60 cursor-pointer"
              >
                {pinning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pin className="h-3.5 w-3.5" />}
                <span>Fijar línea base</span>
              </button>
              <a
                href={evidenceApi.getAibomDownloadUrl()}
                download
                className="inline-flex items-center gap-1.5 rounded-md bg-teal px-3.5 py-2 text-xs font-semibold text-obsidian hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar AIBoM JSON</span>
              </a>
            </div>
          </div>

          {snapshot.aibomDrift.changedFiles.length > 0 && (
            <div className="rounded-lg border border-gold/40 bg-gold/10 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-gold">
                <AlertTriangle className="h-4 w-4" />
                <span>Se detectó deriva respecto a la línea base firmada</span>
              </div>
              <ul className="space-y-1 font-mono text-[11px] text-ink">
                {snapshot.aibomDrift.changedFiles.map((cf) => (
                  <li key={cf.relativePath}>
                    {cf.relativePath} — {cf.change}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-border-hairline bg-surface overflow-hidden">
              <div className="border-b border-border-hairline px-4 py-3 text-xs font-semibold text-ink">
                Archivos del runtime verificados con SHA-256
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-obsidian/60 text-[10px] font-mono uppercase text-ink-subtle">
                    <tr>
                      <th className="px-4 py-2.5">Archivo</th>
                      <th className="px-4 py-2.5">Tamaño</th>
                      <th className="px-4 py-2.5">SHA-256</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {snapshot.currentAibom.files.map((f) => (
                      <tr key={f.relativePath}>
                        <td className="px-4 py-2.5">
                          <div className="font-mono text-ink">{f.relativePath}</div>
                          <div className="text-[11px] text-ink-subtle">{f.role}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-ink-muted whitespace-nowrap">
                          {f.exists ? `${(f.sizeBytes / 1024).toFixed(1)} KB` : '—'}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-teal whitespace-nowrap">
                          {f.exists ? `${f.sha256.slice(0, 12)}…` : 'Falta'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-border-hairline bg-surface overflow-hidden">
              <div className="border-b border-border-hairline px-4 py-3 text-xs font-semibold text-ink">
                Interdependencia gestionada por capa (sin autarquía ficticia)
              </div>
              <div className="divide-y divide-border-hairline">
                {snapshot.interdependenceMatrix.map((row) => (
                  <div key={row.layer} className="p-4 space-y-1.5 text-xs">
                    <div className="font-semibold text-gold">{row.layer}</div>
                    <div><span className="text-ink-subtle">Control local:</span> <span className="text-ink">{row.controlledLocally}</span></div>
                    <div><span className="text-ink-subtle">Dependencia externa:</span> <span className="text-ink-muted">{row.externalDependencies}</span></div>
                    <div><span className="text-ink-subtle">Opción de salida:</span> <span className="text-teal">{row.exitOption}</span></div>
                    <div className="text-[11px] text-ink-subtle italic">{row.honestAssessment}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: ACADEMIC EVIDENCE LADDER */}
      {tab === 'escalera' && snapshot && (
        <section className="space-y-6">
          <div className="rounded-lg border border-border-hairline bg-surface overflow-hidden">
            <div className="border-b border-border-hairline px-5 py-3.5 space-y-1">
              <h2 className="font-display text-lg font-semibold text-ink">
                Matriz de evidencia en 6 niveles (sin inferir niveles superiores)
              </h2>
              <p className="text-xs text-ink-subtle">
                Que una capacidad esté declarada, documentada o implementada no demuestra despliegue sostenido ni
                verificación externa independiente.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[820px]">
                <thead className="bg-obsidian/70 text-[10px] font-mono uppercase text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3">Capacidad / Dominio</th>
                    {LEVEL_META.map((lv) => (
                      <th key={lv.key} className="px-2.5 py-3 text-center">{lv.label}</th>
                    ))}
                    <th className="px-4 py-3">Límites e incertidumbre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline align-top">
                  {snapshot.evidenceLadder.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3.5 max-w-[260px]">
                        <div className="font-medium text-ink leading-snug">{row.capability}</div>
                        <div className="mt-1 font-mono text-[10px] text-gold">{row.domain}</div>
                        <div className="mt-1 font-mono text-[10px] text-ink-subtle">
                          {row.sourceArtifacts.join(' · ')}
                        </div>
                      </td>
                      {LEVEL_META.map((lv) => {
                        const st = row.levels[lv.key];
                        return (
                          <td key={lv.key} className="px-2.5 py-3.5 text-center" title={statusLabel(st)}>
                            {st === 'confirmed' ? (
                              <CheckCircle2 className="h-4 w-4 text-teal mx-auto" />
                            ) : st === 'partial' ? (
                              <AlertTriangle className="h-4 w-4 text-gold mx-auto" />
                            ) : (
                              <XCircle className="h-4 w-4 text-ink-subtle/60 mx-auto" />
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3.5 max-w-[300px] space-y-1">
                        <p className="text-ink-muted leading-snug">{row.limits}</p>
                        <p className="text-[11px] text-ink-subtle italic">{row.uncertaintyNote}</p>
                        <div className="font-mono text-[10px] text-ink-subtle">
                          Ref: {row.references.join(', ')}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-gold" />
              <h3 className="font-display text-base font-semibold text-ink">
                Índice de literatura aplicada ({snapshot.literatureIndex.length} referencias clave)
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {snapshot.literatureIndex.map((ref) => (
                <div key={ref.key} className="rounded-md border border-border-hairline bg-obsidian/60 p-3.5 space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-gold">{ref.key}</span>
                    <span className="text-ink-subtle">{ref.year} · {ref.focus}</span>
                  </div>
                  <div className="font-medium text-ink leading-snug">{ref.title}</div>
                  <p className="text-[11px] text-ink-subtle leading-snug">{ref.howApplied}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
