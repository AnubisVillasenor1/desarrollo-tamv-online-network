import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  kernelApi,
  type LiveKernelState,
  type LivePipelineRun,
} from '../lib/runtimeApi';
import { FederationImpactSimulator } from './FederationImpactSimulator';
import { LiveTopologyGraph } from './LiveTopologyGraph';
import type { LiveNavSection } from './TopBar';

interface LiveEcosystemViewProps {
  kernel: LiveKernelState;
  onKernelUpdate: (next: LiveKernelState) => void;
  onNavigate: (section: LiveNavSection) => void;
  onOpenSearch: () => void;
  repoCount: number;
}

const QUICK_SIGNALS = [
  'Organizar jornada de digitalización del archivo fotográfico de la Mina de Acosta en Real del Monte con participación vecinal.',
  'Crear protocolo de alerta preventiva por neblina densa en la carretera Pachuca - Mineral del Monte. Contacto: vecino@rdm.mx tel 771 234 5678.',
  'Evaluar propuesta de taller de música generativa Play & Go para jóvenes locales con consentimiento comunitario.',
];

export function LiveEcosystemView({
  kernel,
  onKernelUpdate,
  onNavigate,
  onOpenSearch,
  repoCount,
}: LiveEcosystemViewProps) {
  const [senal, setSenal] = useState(QUICK_SIGNALS[0]);
  const [territorio, setTerritorio] = useState('Real del Monte');
  const [autor, setAutor] = useState('Edwin O. Castillo Trejo');
  const [running, setRunning] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<LivePipelineRun | null>(kernel.ejecuciones[0] ?? null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasOpenBreaker = kernel.nodos.some((n) => n.estado === 'abierto' && n.abiertoHasta);

  useEffect(() => {
    if (!hasOpenBreaker) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      const expired = kernel.nodos.some(
        (n) => n.estado === 'abierto' && n.abiertoHasta && current >= n.abiertoHasta
      );
      if (expired) {
        void kernelApi.getState().then(onKernelUpdate).catch(() => {});
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasOpenBreaker, kernel.nodos, onKernelUpdate]);

  const openBreakers = kernel.nodos.filter((n) => n.estado === 'abierto').length;
  const pendingHitl = kernel.propuestasIsabella.filter((p) => p.estadoHitl === 'pendiente').length;
  const activeAlerts = kernel.alertas.filter((a) => a.estado === 'activa').length;

  const handleRunPipeline = async () => {
    if (!senal.trim()) return;
    setRunning(true);
    setPipelineError(null);
    try {
      const res = await kernelApi.runPipeline({ senal, territorio, autor });
      onKernelUpdate(res.state);
      setLastRun(res.run);
    } catch (err) {
      setPipelineError(err instanceof Error ? err.message : 'Error al ejecutar la cadena causal.');
      try {
        const refreshed = await kernelApi.getState();
        onKernelUpdate(refreshed);
        if (refreshed.ejecuciones[0]) setLastRun(refreshed.ejecuciones[0]);
      } catch {
        // ignore follow-up refresh error
      }
    } finally {
      setRunning(false);
    }
  };

  const handleToggleFlag = async (flag: 'consentimientoGlobalML' | 'modoIsla') => {
    setBusyAction(flag);
    try {
      const next = await kernelApi.updateFlags({ [flag]: !kernel[flag] });
      onKernelUpdate(next);
    } finally {
      setBusyAction(null);
    }
  };

  const handleTamper = async () => {
    setBusyAction('tamper');
    try {
      const next = await kernelApi.tamperLedger();
      onKernelUpdate(next);
    } finally {
      setBusyAction(null);
    }
  };

  const handleReset = async () => {
    setBusyAction('reset');
    setPipelineError(null);
    try {
      const next = await kernelApi.resetKernel();
      onKernelUpdate(next);
      setLastRun(null);
    } finally {
      setBusyAction(null);
    }
  };

  const activeRun = lastRun ?? kernel.ejecuciones[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-12 pb-20">
      {/* Live Command Header */}
      <section className="space-y-6 border-b border-border-hairline pb-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-gold">
              <span>Núcleo en ejecución</span>
              <span aria-hidden="true">·</span>
              <span>Persistencia activa en servidor</span>
              <span aria-hidden="true">·</span>
              <span className="text-ink-subtle">Base: {repoCount} repositorios GitHub</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.06] text-ink">
              Ecosistema TAMV en vivo
            </h1>
            <p className="text-sm sm:text-base text-ink-muted max-w-[64ch]">
              Ejecuta de extremo a extremo la cadena causal real <span className="font-mono text-ink">Territorio → Isabella IA → MD-X4 → RDM-TOS → MSR/BookPI</span>. Cada acción persiste en el servidor, aplica redacción de PII mexicana, evalúa circuit breakers F1–F7 y firma recibos SHA-256 + HMAC.
            </p>
          </div>

          {/* Live global governance switches */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Buscar (Ctrl+K)</span>
            </button>
            <button
              type="button"
              disabled={busyAction === 'consentimientoGlobalML'}
              onClick={() => void handleToggleFlag('consentimientoGlobalML')}
              className={`rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                kernel.consentimientoGlobalML
                  ? 'border-teal/60 bg-teal/10 text-teal'
                  : 'border-border-strong bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              Consentimiento ML: {kernel.consentimientoGlobalML ? 'Activo' : 'Bloqueado'}
            </button>
            <button
              type="button"
              disabled={busyAction === 'modoIsla'}
              onClick={() => void handleToggleFlag('modoIsla')}
              className={`rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                kernel.modoIsla
                  ? 'border-gold/70 bg-gold/10 text-gold'
                  : 'border-border-strong bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              Modo isla: {kernel.modoIsla ? 'Activo' : 'Desactivado'}
            </button>
            <button
              type="button"
              disabled={busyAction === 'reset'}
              onClick={() => void handleReset()}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline px-3 py-2 text-xs text-ink-subtle hover:text-ink hover:border-border-strong cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar estado</span>
            </button>
          </div>
        </div>

        {/* Real Live State KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 pt-4 border-t border-border-hairline">
          <button type="button" onClick={() => onNavigate('isabella')} className="text-left group cursor-pointer">
            <div className="text-xs text-ink-muted">Cola HITL (Isabella)</div>
            <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-gold group-hover:text-gold-soft">
              {pendingHitl}
            </div>
            <div className="text-xs text-ink-subtle font-mono">
              {kernel.propuestasIsabella.length} totales
            </div>
          </button>

          <button type="button" onClick={() => onNavigate('rdm')} className="text-left group cursor-pointer">
            <div className="text-xs text-ink-muted">Expedientes RDM-TOS</div>
            <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-ink group-hover:text-gold">
              {kernel.expedientes.length}
            </div>
            <div className="text-xs text-ink-subtle font-mono">
              {activeAlerts} alertas activas
            </div>
          </button>

          <button type="button" onClick={() => onNavigate('federacion')} className="text-left group cursor-pointer">
            <div className="text-xs text-ink-muted">Nodos F1–F7</div>
            <div className={`mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${openBreakers > 0 ? 'text-[#F87171]' : 'text-teal'}`}>
              {kernel.nodos.length - openBreakers}/{kernel.nodos.length}
            </div>
            <div className="text-xs text-ink-subtle font-mono">
              {openBreakers === 0 ? 'circuitos cerrados' : `${openBreakers} circuito abierto`}
            </div>
          </button>

          <button type="button" onClick={() => onNavigate('rdm')} className="text-left group cursor-pointer">
            <div className="text-xs text-ink-muted">Balance local MXN</div>
            <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-ink">
              ${kernel.balanceMxn.toLocaleString('es-MX')}
            </div>
            <div className="text-xs text-ink-subtle font-mono">
              {kernel.economia.length} movimientos
            </div>
          </button>

          <div className="text-left">
            <div className="text-xs text-ink-muted">Ledger BookPI</div>
            <div className={`mt-1 font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${kernel.integridad.valid ? 'text-teal' : 'text-[#F87171]'}`}>
              {kernel.ledger.length}
            </div>
            <div className="text-xs text-ink-subtle font-mono">
              {kernel.integridad.valid ? 'firma íntegra' : 'integridad rota'}
            </div>
          </div>
        </div>
      </section>

      {/* Animated Live Topology Graph (3D Interactivo / 2D Esquemático) */}
      <LiveTopologyGraph
        kernel={kernel}
        nodes={kernel.nodos}
        activeRun={activeRun}
        running={running}
        nowMs={nowMs}
        repoCount={repoCount}
        onNavigate={onNavigate}
        onKernelUpdate={onKernelUpdate}
      />

      {/* Interactive Impact & Sync-Drift Simulator on the Causal Map */}
      <FederationImpactSimulator
        kernel={kernel}
        onKernelUpdate={onKernelUpdate}
        compact
      />

      {/* Main Live Causal Pipeline Runner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Ejecutar cadena causal en vivo
            </h2>
            <p className="text-xs text-ink-muted">
              Envía una señal territorial real. El servidor redacta PII, consulta a Isabella IA (Gemini), valida el contrato MD-X4, enruta por F1–F7, persiste un expediente en RDM-TOS y firma el recibo BookPI.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="live-signal" className="block text-xs text-ink-subtle mb-1">
                Señal o solicitud territorial
              </label>
              <textarea
                id="live-signal"
                rows={4}
                value={senal}
                onChange={(e) => setSenal(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-sm leading-relaxed text-ink focus:border-gold focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_SIGNALS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSenal(preset)}
                  className="text-[11px] font-mono text-ink-subtle hover:text-gold border border-border-hairline hover:border-gold/50 rounded-sm px-2.5 py-1 cursor-pointer transition-colors"
                >
                  Ejemplo {idx + 1}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="live-terr" className="block text-xs text-ink-subtle mb-1">
                  Territorio
                </label>
                <input
                  id="live-terr"
                  type="text"
                  value={territorio}
                  onChange={(e) => setTerritorio(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="live-author" className="block text-xs text-ink-subtle mb-1">
                  Actor solicitante
                </label>
                <input
                  id="live-author"
                  type="text"
                  value={autor}
                  onChange={(e) => setAutor(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
            </div>
          </div>

          {pipelineError && (
            <div className="rounded-md border border-[#DC2626]/50 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">
              {pipelineError}
            </div>
          )}

          <button
            type="button"
            disabled={running || senal.trim().length < 6}
            onClick={() => void handleRunPipeline()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md bg-gold px-5 py-2.5 text-sm font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 disabled:cursor-wait cursor-pointer transition-colors"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            <span>{running ? 'Ejecutando cadena causal...' : 'Ejecutar cadena causal'}</span>
          </button>
        </div>

        {/* Live Trace Panel */}
        <div className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Traza de ejecución real
              </h2>
              {activeRun && (
                <div className="font-mono text-xs text-ink-subtle mt-0.5">
                  {activeRun.id} · {activeRun.resultado === 'completada' ? 'completada' : 'bloqueada'}
                </div>
              )}
            </div>
            {activeRun?.proposalId && (
              <button
                type="button"
                onClick={() => onNavigate('isabella')}
                className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:text-gold-soft cursor-pointer"
              >
                <span>Revisar en HITL</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!activeRun ? (
            <div className="rounded-md border border-dashed border-border-strong p-8 text-center space-y-2">
              <p className="text-sm text-ink-muted">Aún no se ha ejecutado ninguna cadena causal.</p>
              <p className="text-xs text-ink-subtle">
                Pulsa «Ejecutar cadena causal» para ver cada capa del ecosistema operando en tiempo real.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-border-hairline border-y border-border-hairline">
              {activeRun.traza.map((step, i) => (
                <li key={`${step.etapa}-${i}`} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {step.estado === 'ok' ? (
                      <CheckCircle2 className="h-4 w-4 text-teal shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#F87171] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium text-ink">{step.etapa}</div>
                      <p className="text-xs leading-relaxed text-ink-muted">{step.detalle}</p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-ink-subtle shrink-0">
                    {step.duracionMs} ms
                  </span>
                </li>
              ))}
            </ol>
          )}

          {activeRun && (activeRun.expedienteId || activeRun.receiptId) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono pt-1">
              {activeRun.proposalId && (
                <div>
                  <span className="text-ink-subtle block">Propuesta</span>
                  <span className="text-gold">{activeRun.proposalId}</span>
                </div>
              )}
              {activeRun.expedienteId && (
                <div>
                  <span className="text-ink-subtle block">Expediente</span>
                  <span className="text-ink">{activeRun.expedienteId}</span>
                </div>
              )}
              {activeRun.receiptId && (
                <div>
                  <span className="text-ink-subtle block">Recibo BookPI</span>
                  <span className="text-teal">{activeRun.receiptId}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Live Federation Mini Grid */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4 border-b border-border-hairline pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">
              Estado vivo de Heptafederación (F1–F7)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('federacion')}
            className="text-xs font-medium text-gold hover:text-gold-soft cursor-pointer"
          >
            Inyectar fallos / enrutar paquetes
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {kernel.nodos.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNavigate('federacion')}
              className="rounded-lg border border-border-hairline bg-surface p-3.5 text-left space-y-1.5 hover:border-border-strong cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-gold font-semibold">{n.id}</span>
                <span className={n.estado === 'cerrado' ? 'text-teal' : n.estado === 'abierto' ? 'text-[#F87171]' : 'text-[#F59E0B]'}>
                  {n.estado}
                </span>
              </div>
              <div className="font-display text-sm font-semibold text-ink">{n.nombre}</div>
              <div className="font-mono text-[11px] tabular-nums text-ink-subtle">
                {n.entregas} ent. · {n.fallos}/{n.umbral} f.
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Live BookPI / MSR Cryptographic Ledger Feed */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-hairline pb-4">
          <div className="flex items-center gap-3">
            {kernel.integridad.valid ? (
              <ShieldCheck className="h-5 w-5 text-teal shrink-0" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-[#F87171] shrink-0" />
            )}
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Ledger BookPI / MSR en vivo ({kernel.ledger.length} recibos)
              </h2>
              <p className={`text-xs font-mono ${kernel.integridad.valid ? 'text-teal' : 'text-[#F87171]'}`}>
                {kernel.integridad.reason}
              </p>
              <p className="text-[11px] font-mono text-ink-subtle mt-0.5 break-all">
                Merkle root: {kernel.merkleRootSha256}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            <a
              href={kernelApi.getExportUrl('json')}
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-2 text-xs font-medium text-ink hover:border-teal hover:text-teal whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar JSON firmado</span>
            </a>
            <a
              href={kernelApi.getExportUrl('csv')}
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar CSV</span>
            </a>
            <button
              type="button"
              disabled={busyAction === 'tamper'}
              onClick={() => void handleTamper()}
              className="rounded-md border border-border-strong px-3 py-2 text-xs font-medium text-ink-muted hover:text-[#F87171] hover:border-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              Simular alteración
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
              <tr>
                <th className="py-2.5 px-4 font-medium">#</th>
                <th className="py-2.5 px-4 font-medium">Recibo</th>
                <th className="py-2.5 px-4 font-medium">Fed.</th>
                <th className="py-2.5 px-4 font-medium">Evento</th>
                <th className="py-2.5 px-4 font-medium">SHA-256 / HMAC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {[...kernel.ledger].reverse().slice(0, 12).map((r) => {
                const isBroken = kernel.integridad.brokenAt === r.index;
                return (
                  <tr
                    key={r.id}
                    className={isBroken ? 'bg-[#DC2626]/10' : 'hover:bg-surface-elevated/35 transition-colors'}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-ink-subtle">{r.index}</td>
                    <td className="py-2.5 px-4 font-mono text-gold whitespace-nowrap">{r.id}</td>
                    <td className="py-2.5 px-4 font-mono text-ink-muted whitespace-nowrap">{r.federation}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-ink">{r.action}</div>
                      <div className="text-ink-muted line-clamp-1">{r.payloadSummary}</div>
                    </td>
                    <td className={`py-2.5 px-4 font-mono text-[11px] whitespace-nowrap ${isBroken ? 'text-[#F87171]' : 'text-teal'}`}>
                      {r.hash.slice(0, 12)}… / {r.hmac.slice(0, 8)}…
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
