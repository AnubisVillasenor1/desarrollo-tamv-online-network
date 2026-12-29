import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldOff,
  ZapOff,
} from 'lucide-react';
import {
  DISRUPTION_CATALOG,
  FEDERATION_META,
  simulateFederationImpact,
  type DefenseControls,
  type DisruptionType,
  type FederationId,
  type SimulatedNodeStatus,
} from '../lib/impactSimulator';
import { kernelApi, type LiveKernelState } from '../lib/runtimeApi';

interface FederationImpactSimulatorProps {
  kernel?: LiveKernelState | null;
  onKernelUpdate?: (next: LiveKernelState) => void;
  compact?: boolean;
}

const FED_IDS: FederationId[] = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];

const STATUS_STYLE: Record<
  SimulatedNodeStatus,
  { stroke: string; fill: string; text: string; label: string }
> = {
  ok: {
    stroke: '#35C9B6',
    fill: '#0F1A1B',
    text: 'text-teal',
    label: 'Intacto',
  },
  degraded: {
    stroke: '#E5A93C',
    fill: '#1D1810',
    text: 'text-[#E5A93C]',
    label: 'Degradado',
  },
  blocked: {
    stroke: '#E55A66',
    fill: '#1E1214',
    text: 'text-[#F87171]',
    label: 'Bloqueado',
  },
  quarantined: {
    stroke: '#E55A66',
    fill: '#231115',
    text: 'text-[#F87171]',
    label: 'Cuarentena',
  },
  isolated: {
    stroke: '#C9A050',
    fill: '#1B1710',
    text: 'text-gold',
    label: 'Modo isla',
  },
};

const CAUSAL_STAGES_POS: { name: string; x: number; y: number }[] = [
  { name: 'Territorio', x: 140, y: 120 },
  { name: 'Isabella IA', x: 245, y: 120 },
  { name: 'MD-X4', x: 350, y: 120 },
  { name: 'RDM-TOS', x: 455, y: 120 },
  { name: 'BookPI', x: 560, y: 120 },
];

const EXTERNAL_POS: { name: string; x: number; y: number }[] = [
  { name: 'Ingesta / Verif.', x: 64, y: 120 },
  { name: 'Open Science', x: 636, y: 120 },
  { name: 'Usuario', x: 350, y: 42 },
  { name: 'Google Drive', x: 64, y: 242 },
  { name: 'GitHub', x: 64, y: 312 },
  { name: 'Resultados', x: 636, y: 242 },
  { name: 'TSLEP / IW 2.2', x: 636, y: 312 },
];

export function FederationImpactSimulator({
  kernel,
  onKernelUpdate,
  compact = false,
}: FederationImpactSimulatorProps) {
  const [target, setTarget] = useState<FederationId>('F3');
  const [disruption, setDisruption] = useState<DisruptionType>('sync_drift');
  const [severity, setSeverity] = useState<number>(68);
  const [durationSec, setDurationSec] = useState<number>(90);
  const [defenses, setDefenses] = useState<DefenseControls>({
    failClosed: true,
    circuitBreakers: true,
    islandMode: true,
    autoQuarantine: true,
  });

  const [busyReal, setBusyReal] = useState(false);
  const [realNotice, setRealNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const result = useMemo(
    () =>
      simulateFederationImpact({
        targetFederation: target,
        disruption,
        severity,
        durationSec,
        defenses,
      }),
    [target, disruption, severity, durationSec, defenses]
  );

  const liveNodeMap = useMemo(() => {
    const map = new Map<string, { estado: string; fallos: number; umbral: number }>();
    kernel?.nodos.forEach((n) =>
      map.set(n.id, { estado: n.estado, fallos: n.fallos, umbral: n.umbral })
    );
    return map;
  }, [kernel?.nodos]);

  const toggleDefense = (key: keyof DefenseControls) => {
    setDefenses((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetSimulation = () => {
    setTarget('F3');
    setDisruption('sync_drift');
    setSeverity(68);
    setDurationSec(90);
    setDefenses({
      failClosed: true,
      circuitBreakers: true,
      islandMode: true,
      autoQuarantine: true,
    });
    setRealNotice(null);
  };

  const handleInjectRealFault = async () => {
    if (!onKernelUpdate) return;
    setBusyReal(true);
    setRealNotice(null);
    try {
      const res = await kernelApi.transmitNode({
        federationId: target,
        mensaje: `Prueba controlada desde Simulador de Impacto: ${DISRUPTION_CATALOG[disruption].shortLabel}`,
        simularFallo: true,
      });
      onKernelUpdate(res.state);
      setRealNotice({
        ok: false,
        text: `Fallo real registrado en ${target}: ${res.outcome.detalle}`,
      });
    } catch (err) {
      setRealNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'No se pudo enviar fallo real al kernel.',
      });
    } finally {
      setBusyReal(false);
    }
  };

  const handleResetRealNode = async () => {
    if (!onKernelUpdate) return;
    setBusyReal(true);
    setRealNotice(null);
    try {
      const next = await kernelApi.resetNodes(target);
      onKernelUpdate(next);
      setRealNotice({
        ok: true,
        text: `Circuit breaker real de ${target} reiniciado a estado cerrado.`,
      });
    } catch (err) {
      setRealNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'No se pudo reiniciar el circuito.',
      });
    } finally {
      setBusyReal(false);
    }
  };

  // Coordinates for the 7 federation nodes arranged in a clean architectural arc
  const fedPositions = useMemo(() => {
    const pos: Record<FederationId, { x: number; y: number }> = {} as Record<
      FederationId,
      { x: number; y: number }
    >;
    FED_IDS.forEach((id, i) => {
      pos[id] = {
        x: 158 + i * 64,
        y: i % 2 === 0 ? 236 : 292,
      };
    });
    return pos;
  }, []);

  const targetLive = liveNodeMap.get(target);

  return (
    <div className={`rounded-lg border border-border-hairline bg-surface ${compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'} space-y-5`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-border-hairline pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="font-mono text-[10px] uppercase tracking-wider text-gold">
            Simulación lógica local · sin alterar redes ni hardware externos
          </div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-ink">
            Simulador de impacto y sincronización en la Heptafederación
          </h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            Selecciona una federación objetivo, inyecta una alteración externa o falla de sincronización y compara el radio de impacto con y sin contención (Fail-Closed, Circuit Breakers, Modo Isla y Cuarentena).
          </p>
        </div>

        <button
          type="button"
          onClick={resetSimulation}
          className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-1.5 text-xs text-ink-muted hover:text-gold hover:border-gold cursor-pointer shrink-0 self-start md:self-auto"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restablecer escenario</span>
        </button>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-4">
          {/* Target Federation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono uppercase tracking-wider text-ink-subtle">
                1. Nodo origen (F1–F7)
              </span>
              <span className="font-mono text-gold">
                {target} · {FEDERATION_META[target].shortName}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {FED_IDS.map((fid) => {
                const live = liveNodeMap.get(fid);
                const selected = target === fid;
                const st = STATUS_STYLE[result.federations[fid].status];
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => setTarget(fid)}
                    title={`${fid}: ${FEDERATION_META[fid].name}`}
                    className={`rounded border py-1.5 font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      selected
                        ? 'border-gold bg-gold text-[#0B0F16]'
                        : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink hover:border-border-strong'
                    }`}
                  >
                    <span className="block">{fid}</span>
                    <span
                      className="mx-auto mt-1 block h-1 w-4 rounded-full"
                      style={{
                        backgroundColor: selected
                          ? '#0B0F16'
                          : live?.estado === 'abierto'
                          ? '#E55A66'
                          : st.stroke,
                        opacity: selected ? 0.65 : 0.9,
                      }}
                    />
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-ink-subtle">
              {FEDERATION_META[target].domain}
            </p>
          </div>

          {/* Scenario selector */}
          <div className="space-y-1.5">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
              2. Tipo de alteración o falla
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {(Object.keys(DISRUPTION_CATALOG) as DisruptionType[]).map((did) => {
                const item = DISRUPTION_CATALOG[did];
                const active = disruption === did;
                return (
                  <button
                    key={did}
                    type="button"
                    onClick={() => setDisruption(did)}
                    className={`rounded-md border px-2.5 py-2 text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-gold/70 bg-surface-elevated text-ink'
                        : 'border-border-hairline bg-obsidian/70 text-ink-muted hover:text-ink hover:border-border-strong'
                    }`}
                  >
                    <div className={`text-[11px] font-medium ${active ? 'text-gold' : 'text-ink'}`}>
                      {item.shortLabel}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              {DISRUPTION_CATALOG[disruption].description}
            </p>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 gap-4 rounded-md border border-border-hairline bg-obsidian/60 p-3 text-xs">
            <label className="space-y-1.5">
              <span className="flex justify-between font-mono text-[10px]">
                <span className="text-ink-subtle">Severidad</span>
                <span className="text-ink tabular-nums">{severity}%</span>
              </span>
              <input
                type="range"
                min={15}
                max={100}
                step={1}
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
                className="w-full accent-[#D4A853]"
              />
            </label>
            <label className="space-y-1.5">
              <span className="flex justify-between font-mono text-[10px]">
                <span className="text-ink-subtle">Duración</span>
                <span className="text-ink tabular-nums">{durationSec}s</span>
              </span>
              <input
                type="range"
                min={10}
                max={300}
                step={10}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full accent-[#35C9B6]"
              />
            </label>
          </div>

          {/* Defense toggles */}
          <div className="space-y-1.5">
            <span className="block font-mono text-[11px] uppercase tracking-wider text-ink-subtle">
              3. Mecanismos de contención
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { key: 'failClosed', label: 'Fail-Closed MD-X4' },
                  { key: 'circuitBreakers', label: 'Circuit Breakers' },
                  { key: 'islandMode', label: 'Modo Isla SSAC' },
                  { key: 'autoQuarantine', label: 'Cuarentena auto' },
                ] as { key: keyof DefenseControls; label: string }[]
              ).map((d) => {
                const enabled = defenses[d.key];
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => toggleDefense(d.key)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] cursor-pointer transition-colors ${
                      enabled
                        ? 'border-teal/45 bg-teal/10 text-teal'
                        : 'border-border-hairline bg-obsidian text-ink-subtle hover:text-ink'
                    }`}
                  >
                    {enabled ? (
                      <Shield className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ShieldOff className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional live kernel test action */}
          {onKernelUpdate && (
            <div className="rounded-md border border-border-hairline bg-[#0B0F16] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                <span className="text-ink-subtle uppercase tracking-wider">
                  Prueba real en kernel local
                </span>
                {targetLive && (
                  <span
                    className={
                      targetLive.estado === 'abierto'
                        ? 'text-[#F87171]'
                        : targetLive.estado === 'semiabierto'
                        ? 'text-[#E5A93C]'
                        : 'text-teal'
                    }
                  >
                    {target}: {targetLive.estado} ({targetLive.fallos}/{targetLive.umbral})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyReal}
                  onClick={() => void handleInjectRealFault()}
                  className="inline-flex items-center gap-1.5 rounded border border-[#E55A66]/45 bg-[#E55A66]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#F87171] hover:bg-[#E55A66]/20 cursor-pointer disabled:opacity-50"
                >
                  <ZapOff className="h-3 w-3" />
                  <span>Inyectar fallo real en {target}</span>
                </button>
                <button
                  type="button"
                  disabled={busyReal}
                  onClick={() => void handleResetRealNode()}
                  className="inline-flex items-center gap-1.5 rounded border border-border-strong px-2.5 py-1.5 text-[11px] text-ink hover:border-teal hover:text-teal cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reiniciar {target}</span>
                </button>
              </div>
              {realNotice && (
                <div
                  className={`font-mono text-[10px] leading-snug ${
                    realNotice.ok ? 'text-teal' : 'text-[#F87171]'
                  }`}
                >
                  {realNotice.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Interactive SVG Propagation Map + Summary */}
        <div className="lg:col-span-7 space-y-4">
          <div className="overflow-hidden rounded-md border border-border-hairline bg-[#0B0F16]">
            <svg
              viewBox="0 0 700 352"
              className="w-full h-auto"
              role="img"
              aria-label="Mapa interactivo de propagación de impacto en la Heptafederación F1–F7, cadena causal y puentes externos"
            >
              {/* Zone framing */}
              <rect
                x="108"
                y="84"
                width="484"
                height="68"
                rx="6"
                fill="#10151D"
                stroke="#1E2733"
              />
              <text
                x="350"
                y="98"
                textAnchor="middle"
                fill="#6C798C"
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                CADENA CAUSAL INTERNA
              </text>

              {/* Edges between causal stages */}
              {CAUSAL_STAGES_POS.slice(0, -1).map((st, idx) => {
                const next = CAUSAL_STAGES_POS[idx + 1];
                const stateA = result.causalStages[st.name] ?? 'ok';
                const stateB = result.causalStages[next.name] ?? 'ok';
                const color =
                  stateA === 'blocked' || stateB === 'blocked'
                    ? '#E55A66'
                    : stateA === 'degraded' || stateB === 'degraded'
                    ? '#E5A93C'
                    : '#2F3D4F';
                return (
                  <line
                    key={`ce-${idx}`}
                    x1={st.x + 42}
                    y1={st.y}
                    x2={next.x - 42}
                    y2={next.y}
                    stroke={color}
                    strokeWidth="1.5"
                  />
                );
              })}

              {/* Ring edges between F1-F7 */}
              {FED_IDS.slice(0, -1).map((fid, i) => {
                const next = FED_IDS[i + 1];
                const p1 = fedPositions[fid];
                const p2 = fedPositions[next];
                const s1 = result.federations[fid].status;
                const s2 = result.federations[next].status;
                const color =
                  s1 === 'blocked' || s1 === 'quarantined' || s2 === 'blocked' || s2 === 'quarantined'
                    ? '#E55A66'
                    : s1 === 'degraded' || s2 === 'degraded'
                    ? '#E5A93C'
                    : '#2A3646';
                return (
                  <line
                    key={`fe-${fid}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={color}
                    strokeWidth="1.6"
                  />
                );
              })}

              {/* Link target federation to its causal stages */}
              {FED_IDS.map((fid) => {
                const meta = FEDERATION_META[fid];
                const fp = fedPositions[fid];
                const fs = result.federations[fid].status;
                return meta.causalLinks.map((stageName) => {
                  const sp = CAUSAL_STAGES_POS.find((c) => c.name === stageName);
                  if (!sp) return null;
                  const stroke =
                    fid === target
                      ? STATUS_STYLE[fs].stroke
                      : fs === 'ok'
                      ? '#1F2A38'
                      : STATUS_STYLE[fs].stroke;
                  return (
                    <line
                      key={`fl-${fid}-${stageName}`}
                      x1={fp.x}
                      y1={fp.y - 22}
                      x2={sp.x}
                      y2={sp.y + 18}
                      stroke={stroke}
                      strokeOpacity={fid === target ? 0.9 : 0.45}
                      strokeWidth={fid === target ? 1.8 : 1}
                      strokeDasharray={fs === 'blocked' || fs === 'quarantined' ? '4 3' : undefined}
                    />
                  );
                });
              })}

              {/* External bridge connectors */}
              <line x1={108} y1={120} x2={98} y2={120} stroke="#36465A" strokeWidth="1.2" />
              <line x1={592} y1={120} x2={602} y2={120} stroke="#36465A" strokeWidth="1.2" />
              <line x1={350} y1={62} x2={350} y2={84} stroke="#36465A" strokeWidth="1.2" />

              {/* External Nodes */}
              {EXTERNAL_POS.map((ext) => {
                const st = result.externalBridges[ext.name] ?? 'ok';
                const sty = STATUS_STYLE[st];
                return (
                  <g key={ext.name} transform={`translate(${ext.x}, ${ext.y})`}>
                    <rect
                      x={-48}
                      y={-18}
                      width={96}
                      height={36}
                      rx={5}
                      fill={sty.fill}
                      stroke={sty.stroke}
                      strokeOpacity={st === 'ok' ? 0.45 : 0.9}
                      strokeWidth={st === 'ok' ? 1 : 1.4}
                    />
                    <text
                      y={-2}
                      textAnchor="middle"
                      fill="#E6ECF2"
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {ext.name}
                    </text>
                    <text
                      y={10}
                      textAnchor="middle"
                      fill={sty.stroke}
                      fontSize="8"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {sty.label}
                    </text>
                  </g>
                );
              })}

              {/* Causal Stage Nodes */}
              {CAUSAL_STAGES_POS.map((stage) => {
                const st = result.causalStages[stage.name] ?? 'ok';
                const sty = STATUS_STYLE[st];
                return (
                  <g key={stage.name} transform={`translate(${stage.x}, ${stage.y})`}>
                    <rect
                      x={-42}
                      y={-18}
                      width={84}
                      height={36}
                      rx={5}
                      fill={sty.fill}
                      stroke={sty.stroke}
                      strokeOpacity={st === 'ok' ? 0.5 : 0.95}
                      strokeWidth={st === 'ok' ? 1 : 1.5}
                    />
                    <text
                      y={-2}
                      textAnchor="middle"
                      fill="#EEF2F6"
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="Bricolage Grotesque, sans-serif"
                    >
                      {stage.name}
                    </text>
                    <text
                      y={10}
                      textAnchor="middle"
                      fill={sty.stroke}
                      fontSize="7.8"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {sty.label}
                    </text>
                  </g>
                );
              })}

              {/* Interactive F1-F7 Federation Nodes */}
              {FED_IDS.map((fid) => {
                const pos = fedPositions[fid];
                const res = result.federations[fid];
                const sty = STATUS_STYLE[res.status];
                const isTarget = fid === target;
                return (
                  <g
                    key={fid}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setTarget(fid)}
                    className="cursor-pointer"
                  >
                    {isTarget && (
                      <rect
                        x={-34}
                        y={-26}
                        width={68}
                        height={52}
                        rx={8}
                        fill="none"
                        stroke="#C9A050"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                      />
                    )}
                    <rect
                      x={-30}
                      y={-22}
                      width={60}
                      height={44}
                      rx={6}
                      fill={sty.fill}
                      stroke={isTarget ? '#C9A050' : sty.stroke}
                      strokeWidth={isTarget ? 1.8 : 1.2}
                    />
                    <text
                      y={-6}
                      textAnchor="middle"
                      fill={isTarget ? '#E5C47B' : '#EEF2F6'}
                      fontSize="11"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {fid}
                    </text>
                    <text
                      y={6}
                      textAnchor="middle"
                      fill={sty.stroke}
                      fontSize="7.8"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {res.impactScore}% imp.
                    </text>
                    <text
                      y={16}
                      textAnchor="middle"
                      fill="#9AA7B8"
                      fontSize="7.2"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {isTarget ? 'ORIGEN' : sty.label}
                    </text>
                  </g>
                );
              })}

              {/* Legend */}
              <text
                x="350"
                y="340"
                textAnchor="middle"
                fill="#7D8B9E"
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                Haz clic en cualquier nodo F1–F7 del diagrama para simular la alteración desde ese punto
              </text>
            </svg>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-md border border-border-hairline bg-obsidian/70 p-2.5">
              <div className="font-mono text-[9px] uppercase text-ink-subtle">Plan sugerido</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-gold">
                {result.emergencyPlan}
              </div>
              <div className="font-mono text-[10px] text-ink-subtle">{result.ssacState}</div>
            </div>
            <div className="rounded-md border border-border-hairline bg-obsidian/70 p-2.5">
              <div className="font-mono text-[9px] uppercase text-ink-subtle">Disponibilidad</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-teal tabular-nums">
                {result.withDefenses.availabilityPct}%
              </div>
              <div className="font-mono text-[10px] text-ink-subtle tabular-nums">
                sin def: {result.withoutDefenses.availabilityPct}%
              </div>
            </div>
            <div className="rounded-md border border-border-hairline bg-obsidian/70 p-2.5">
              <div className="font-mono text-[9px] uppercase text-ink-subtle">Radio impacto</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                {result.withDefenses.blastRadiusPct}%
              </div>
              <div className="font-mono text-[10px] text-ink-subtle tabular-nums">
                sin def: {result.withoutDefenses.blastRadiusPct}%
              </div>
            </div>
            <div className="rounded-md border border-border-hairline bg-obsidian/70 p-2.5">
              <div className="font-mono text-[9px] uppercase text-ink-subtle">Latencia est.</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                {result.withDefenses.estimatedLatencyMs} ms
              </div>
              <div className="font-mono text-[10px] text-ink-subtle tabular-nums">
                contención: {result.withDefenses.containmentPct}%
              </div>
            </div>
          </div>

          {/* Comparison Bars: With vs Without Defenses */}
          <div className="rounded-md border border-border-hairline bg-obsidian/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono uppercase tracking-wider text-ink-subtle">
                Comparativa: riesgo de propagación o corrupción
              </span>
              <span className="font-mono text-[10px] text-teal">
                {result.withDefenses.dataLossRiskPct}% vs {result.withoutDefenses.dataLossRiskPct}%
              </span>
            </div>
            <div className="space-y-1.5 text-[10px] font-mono">
              <div className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-teal">Con defensas</span>
                <div className="flex-1 h-2 rounded bg-[#18202B] overflow-hidden">
                  <div
                    className="h-full bg-[#35C9B6] transition-all duration-300"
                    style={{ width: `${result.withDefenses.dataLossRiskPct}%` }}
                  />
                </div>
                <span className="w-9 text-right text-ink tabular-nums">
                  {result.withDefenses.dataLossRiskPct}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-[#F87171]">Sin defensas</span>
                <div className="flex-1 h-2 rounded bg-[#18202B] overflow-hidden">
                  <div
                    className="h-full bg-[#E55A66] transition-all duration-300"
                    style={{ width: `${result.withoutDefenses.dataLossRiskPct}%` }}
                  />
                </div>
                <span className="w-9 text-right text-ink tabular-nums">
                  {result.withoutDefenses.dataLossRiskPct}%
                </span>
              </div>
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed pt-1 border-t border-border-hairline/70">
              {result.summaryNote}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom: Propagation Timeline + Recovery Playbook */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1 border-t border-border-hairline">
        <div className="lg:col-span-7 space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
            <GitBranch className="h-3.5 w-3.5 text-gold" />
            <span>Secuencia causal simulada</span>
          </div>
          <ol className="space-y-1.5">
            {result.timeline.map((step) => {
              const icon =
                step.outcome === 'contained' || step.outcome === 'recovered' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal shrink-0 mt-0.5" />
                ) : step.outcome === 'exposed' ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#F87171] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-[#E5A93C] shrink-0 mt-0.5" />
                );
              return (
                <li
                  key={step.phase}
                  className="flex items-start gap-2.5 rounded-md border border-border-hairline bg-obsidian/55 px-3 py-2 text-xs"
                >
                  {icon}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span className="text-gold">{step.phase}</span>
                      <span className="text-ink-subtle">·</span>
                      <span className="text-ink font-medium">{step.actor}</span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-snug mt-0.5">
                      {step.action}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
            <Shield className="h-3.5 w-3.5 text-teal" />
            <span>Pasos de verificación y recuperación</span>
          </div>
          <ul className="space-y-1.5">
            {result.recoverySteps.map((rec, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-md border border-border-hairline bg-obsidian/55 px-3 py-2 text-[11px] text-ink-muted leading-relaxed"
              >
                <span className="font-mono text-gold shrink-0">0{idx + 1}.</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
