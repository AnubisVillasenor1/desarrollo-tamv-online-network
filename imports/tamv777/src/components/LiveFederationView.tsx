import { useEffect, useState } from 'react';
import { Lock, RotateCcw, Send, ShieldCheck, ZapOff } from 'lucide-react';
import { kernelApi, type LiveKernelState } from '../lib/runtimeApi';
import type { LiveNavSection } from './TopBar';
import { Heptafederation3D } from './topology3d/Heptafederation3D';

interface LiveFederationViewProps {
  kernel: LiveKernelState;
  onKernelUpdate: (next: LiveKernelState) => void;
  onNavigate?: (section: LiveNavSection) => void;
  repoCount?: number;
}

const DEFAULT_CONTRACT = JSON.stringify(
  {
    tenant: 'rdm-nodo-cero',
    federation: 'F3',
    action: 'publish_verified',
    sovereigntyMode: 'territorial-mx',
    consentGranted: true,
    humanApproved: true,
    expiresAt: new Date(Date.now() + 86400 * 1000 * 7).toISOString(),
  },
  null,
  2
);

export function LiveFederationView({
  kernel,
  onKernelUpdate,
  onNavigate = () => {},
  repoCount = 163,
}: LiveFederationViewProps) {
  const [message, setMessage] = useState('Paquete operativo de prueba MD-X4');
  const [nodeFeedback, setNodeFeedback] = useState<{ fed: string; ok: boolean; text: string } | null>(null);
  const [busyNode, setBusyNode] = useState<string | null>(null);

  const [contractText, setContractText] = useState(DEFAULT_CONTRACT);
  const [contractResult, setContractResult] = useState<{
    decision: 'PERMIT' | 'DENY';
    checks: { id: string; label: string; pass: boolean; detail: string }[];
  } | null>(null);
  const [contractError, setContractError] = useState<string | null>(null);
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

  const handleSend = async (fedId: string, simularFallo: boolean) => {
    setBusyNode(`${fedId}-${simularFallo}`);
    try {
      const res = await kernelApi.transmitNode({
        federationId: fedId,
        mensaje: message || 'Operación MD-X4',
        simularFallo,
      });
      onKernelUpdate(res.state);
      setNodeFeedback({ fed: fedId, ok: res.outcome.ok, text: res.outcome.detalle });
    } catch (err) {
      setNodeFeedback({
        fed: fedId,
        ok: false,
        text: err instanceof Error ? err.message : 'Error de enrutamiento',
      });
    } finally {
      setBusyNode(null);
    }
  };

  const handleReset = async (fedId?: string) => {
    const next = await kernelApi.resetNodes(fedId);
    onKernelUpdate(next);
    setNodeFeedback({
      fed: fedId || 'F1–F7',
      ok: true,
      text: `Circuit breaker reiniciado en ${fedId || 'todas las federaciones'}.`,
    });
  };

  const handleValidateContract = async () => {
    setContractError(null);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(contractText) as Record<string, unknown>;
    } catch {
      setContractError('El texto no es un JSON válido.');
      return;
    }
    try {
      const result = await kernelApi.validateContract(parsed);
      setContractResult(result);
    } catch (err) {
      setContractError(err instanceof Error ? err.message : 'Error al validar contrato.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-14 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border-hairline pb-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono text-gold">
            Enrutador MD-X4 con circuit breakers reales y aislamiento de fallos
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Nodos vivos de Heptafederación (F1–F7)
          </h1>
          <p className="text-sm sm:text-base text-ink-muted">
            Envía paquetes reales o inyecta fallos para comprobar cómo cada nodo abre su circuit breaker al llegar a <span className="font-mono text-ink">3/3 fallos</span>, bloquea tráfico durante 15 segundos y se recupera tras enfriamiento o reinicio manual.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleReset()}
          className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-4 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reiniciar todos los circuitos</span>
        </button>
      </div>

      {/* Control bar */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Payload del paquete a transmitir..."
          className="w-full max-w-md rounded-md border border-border-hairline bg-surface px-3.5 py-2 text-sm text-ink focus:border-gold focus:outline-none"
        />
        {nodeFeedback && (
          <div
            className={`text-xs font-mono px-3 py-2 rounded-md border ${
              nodeFeedback.ok
                ? 'border-teal/40 bg-teal/5 text-teal'
                : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
            }`}
          >
            [{nodeFeedback.fed}] {nodeFeedback.text}
          </div>
        )}
      </div>

      {/* Live 3D Heptafederation Packet Flow */}
      <Heptafederation3D
        kernel={kernel}
        activeRun={kernel.ejecuciones[0] ?? null}
        running={busyNode !== null}
        nowMs={nowMs}
        repoCount={repoCount}
        onNavigate={onNavigate}
        onKernelUpdate={onKernelUpdate}
        compact
      />

      {/* Live 7-Node Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {kernel.nodos.map((n) => {
          const stateColor =
            n.estado === 'cerrado'
              ? 'text-teal'
              : n.estado === 'abierto'
              ? 'text-[#F87171]'
              : 'text-[#F59E0B]';
          return (
            <div
              key={n.id}
              className="rounded-lg border border-border-hairline bg-surface p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-gold font-semibold">{n.id} · {n.zona}</span>
                  <span className={`font-semibold ${stateColor}`}>
                    {n.estado === 'abierto' && n.abiertoHasta
                      ? `abierto (${Math.max(0, Math.ceil((n.abiertoHasta - nowMs) / 1000))}s)`
                      : n.estado}
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-ink">{n.nombre}</h2>
                <p className="text-xs leading-relaxed text-ink-muted">{n.responsabilidad}</p>

                <dl className="grid grid-cols-2 gap-2 pt-3 border-t border-border-hairline text-xs font-mono">
                  <div>
                    <dt className="text-ink-subtle">Entregas</dt>
                    <dd className="text-ink tabular-nums">{n.entregas}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Fallos</dt>
                    <dd className={`tabular-nums ${n.fallos > 0 ? 'text-[#F87171]' : 'text-ink'}`}>
                      {n.fallos} / {n.umbral}
                    </dd>
                  </div>
                </dl>

                {n.ultimoError && (
                  <div className="text-[11px] font-mono text-[#F87171] line-clamp-2">
                    {n.ultimoError}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-border-hairline">
                <button
                  type="button"
                  disabled={busyNode === `${n.id}-false`}
                  onClick={() => void handleSend(n.id, false)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal/15 border border-teal/40 px-3 py-1.5 text-xs font-medium text-teal hover:bg-teal/25 cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  <span>Transmitir</span>
                </button>
                <button
                  type="button"
                  disabled={busyNode === `${n.id}-true`}
                  onClick={() => void handleSend(n.id, true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/50 px-3 py-1.5 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
                >
                  <ZapOff className="h-3 w-3" />
                  <span>Inyectar fallo</span>
                </button>
                {n.estado !== 'cerrado' && (
                  <button
                    type="button"
                    onClick={() => void handleReset(n.id)}
                    className="rounded-md border border-border-strong px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cerrar
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Server-side MD-X4 Fail-Closed Contract Validator */}
      <section className="space-y-5 border-t border-border-hairline pt-10">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Validador MD-X4 fail-closed (en servidor)
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Edita el contrato JSON y ejecútalo contra las reglas soberanas reales en <span className="font-mono text-ink">/api/kernel/mdx4/validate</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            <textarea
              rows={12}
              value={contractText}
              onChange={(e) => setContractText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-ink focus:border-gold focus:outline-none"
            />
            {contractError && <p className="text-xs text-[#F87171]">{contractError}</p>}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleValidateContract()}
                className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                Validar en servidor
              </button>
              <button
                type="button"
                onClick={() => setContractText(DEFAULT_CONTRACT)}
                className="rounded-md border border-border-strong px-3.5 py-2 text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                Restaurar contrato válido
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            {!contractResult ? (
              <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center text-sm text-ink-muted">
                Pulsa «Validar en servidor» para evaluar cada invariante MD-X4.
              </div>
            ) : (
              <>
                <div
                  className={`rounded-lg border p-4 flex items-center justify-between ${
                    contractResult.decision === 'PERMIT'
                      ? 'border-teal/40 bg-teal/5'
                      : 'border-[#DC2626]/50 bg-[#DC2626]/10'
                  }`}
                >
                  <div>
                    <div className="text-xs font-mono text-ink-subtle">Decisión servidor</div>
                    <div className={`font-display text-2xl font-bold ${contractResult.decision === 'PERMIT' ? 'text-teal' : 'text-[#F87171]'}`}>
                      {contractResult.decision}
                    </div>
                  </div>
                  {contractResult.decision === 'PERMIT' ? (
                    <ShieldCheck className="h-7 w-7 text-teal" />
                  ) : (
                    <Lock className="h-7 w-7 text-[#F87171]" />
                  )}
                </div>

                <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
                  {contractResult.checks.map((c) => (
                    <div key={c.id} className="p-3.5 flex items-start justify-between gap-4">
                      <div>
                        <div className="text-sm text-ink">{c.label}</div>
                        <div className="font-mono text-xs text-ink-subtle">{c.detail}</div>
                      </div>
                      <span className={`font-mono text-xs shrink-0 ${c.pass ? 'text-teal' : 'text-[#F87171]'}`}>
                        {c.pass ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
