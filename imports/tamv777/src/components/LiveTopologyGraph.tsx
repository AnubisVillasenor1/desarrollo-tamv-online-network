import { useState } from 'react';
import type { LiveFederationNode, LiveKernelState, LivePipelineRun } from '../lib/runtimeApi';
import type { LiveNavSection } from './TopBar';
import { Heptafederation3D } from './topology3d/Heptafederation3D';

interface LiveTopologyGraphProps {
  kernel: LiveKernelState;
  nodes: LiveFederationNode[];
  activeRun: LivePipelineRun | null;
  running: boolean;
  nowMs: number;
  repoCount?: number;
  onNavigate: (section: LiveNavSection) => void;
  onKernelUpdate?: (next: LiveKernelState) => void;
}

const PIPELINE_STAGES: {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  target: LiveNavSection;
}[] = [
  { id: 'Territorio', label: 'Territorio', sub: 'Señal + PII MX', x: 205, y: 162, target: 'rdm' },
  { id: 'Isabella AI', label: 'Isabella IA', sub: 'Propone + Veritas', x: 342, y: 162, target: 'isabella' },
  { id: 'MD-X4', label: 'MD-X4', sub: 'Fail-Closed F1–F7', x: 480, y: 162, target: 'federacion' },
  { id: 'RDM-TOS', label: 'RDM-TOS', sub: 'Expediente + MXN', x: 618, y: 162, target: 'rdm' },
  { id: 'MSR / BookPI', label: 'BookPI', sub: 'SHA-256 + HMAC', x: 755, y: 162, target: 'ecosistema' },
];

const PURPOSE_PILLARS: { label: string; title: string; detail: string; status: string }[] = [
  {
    label: 'Causa / Razón',
    title: 'Terminar con la opacidad de la IA',
    detail:
      'Las decisiones digitales y comunitarias suelen ocurrir en cajas negras sin evidencia verificable ni opción real de revocar consentimiento.',
    status: 'Origen del proyecto',
  },
  {
    label: 'Objetivo',
    title: 'Separar análisis, permiso y prueba',
    detail:
      'Isabella propone, pero nunca se auto-autoriza. MD-X4 y CROWN validan reglas fail-closed con aprobación humana (HITL) antes de ejecutar.',
    status: 'Real local',
  },
  {
    label: 'Mundo exterior & Open Science',
    title: 'Ingesta filtrada y ciencia auditable',
    detail:
      'Drive, GitHub, reportes y fuentes externas pasan por redacción PII mexicana, hash SHA-256 y cuarentena. Los hallazgos anonimizados se estructuran bajo principios FAIR (DOI/ORCID/Zenodo).',
    status: 'Local + contrato FAIR',
  },
  {
    label: 'Beneficios & Resultados',
    title: 'Entregables comprobables para el usuario',
    detail:
      'Expedientes RDM-TOS versionados, tesorería MXN trazable, alertas comunitarias, recibos Merkle BookPI/MSR y control para impugnar o exportar datos.',
    status: 'Verificable por terceros',
  },
];

export function LiveTopologyGraph({
  kernel,
  nodes,
  activeRun,
  running,
  nowMs,
  repoCount = 163,
  onNavigate,
  onKernelUpdate,
}: LiveTopologyGraphProps) {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const stepMap = new Map(activeRun?.traza.map((t) => [t.etapa, t.estado]) ?? []);

  const nodeColor = (state: LiveFederationNode['estado']) => {
    if (state === 'abierto') return '#E55A66';
    if (state === 'semiabierto') return '#E5A93C';
    return '#35C9B6';
  };

  const remainingSec = (n: LiveFederationNode) => {
    if (n.estado !== 'abierto' || !n.abiertoHasta) return null;
    return Math.max(0, Math.ceil((n.abiertoHasta - nowMs) / 1000));
  };

  const mdx = PIPELINE_STAGES[2];

  return (
    <div className="rounded-lg border border-border-hairline bg-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="space-y-0.5">
          <div className="font-display text-sm font-semibold text-ink">
            Topología viva: ciclo completo, mundo exterior, Open Science y Heptafederación
          </div>
          <div className="text-[11px] text-ink-subtle font-mono">
            Usuario ↔ Ingesta verificada → Cadena causal (F1–F7) ↔ Open Science (FAIR) → Resultados → Retorno al usuario
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Modo de visualización de topología"
            className="inline-flex items-center rounded-md border border-border-hairline bg-obsidian p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-gold text-obsidian'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              3D Interactivo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === '2d'
                  ? 'bg-gold text-obsidian'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              2D Esquemático
            </button>
          </div>
        </div>
      </div>

      {viewMode === '3d' ? (
        <Heptafederation3D
          kernel={kernel}
          activeRun={activeRun}
          running={running}
          nowMs={nowMs}
          repoCount={repoCount}
          onNavigate={onNavigate}
          onKernelUpdate={onKernelUpdate}
        />
      ) : (
        <div className="overflow-hidden rounded-md border border-border-hairline/70 bg-[#0B0F16]">
          <svg
            viewBox="0 0 960 400"
            className="w-full h-auto"
            role="img"
            aria-label="Diagrama completo de cómo el usuario, el mundo exterior, Open Science y el sistema causal TAMV se interconectan y generan resultados verificables"
          >
            <defs>
              <style>{`
                @keyframes tamvDashFlow {
                  from { stroke-dashoffset: 24; }
                  to { stroke-dashoffset: 0; }
                }
                .tamv-flow {
                  stroke-dasharray: 6 6;
                  animation: tamvDashFlow 1.2s linear infinite;
                }
                .tamv-flow-slow {
                  stroke-dasharray: 4 8;
                  animation: tamvDashFlow 2.6s linear infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                  .tamv-flow, .tamv-flow-slow { animation: none; }
                }
              `}</style>
            </defs>

            {/* Background architectural zone guides */}
            <rect x="148" y="114" width="664" height="100" rx="8" fill="#10151D" stroke="#222B38" strokeWidth="1" />
            <text x="480" y="129" textAnchor="middle" fill="#6E7C90" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              NÚCLEO CAUSAL INTERNO (SEPARACIÓN DE PODERES · FAIL-CLOSED)
            </text>

            {/* Outer Loop Paths */}
            {/* Usuario -> Ingesta Exterior */}
            <path d="M 380 54 C 180 54, 78 86, 78 132" fill="none" stroke="#C9A050" strokeWidth="1.4" className="tamv-flow-slow" />
            <text x="195" y="47" textAnchor="middle" fill="#C9A050" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              Consultas, reportes y consentimiento
            </text>

            {/* Ingesta Exterior -> Territorio */}
            <path d="M 134 162 L 154 162" fill="none" stroke="#6EA8C9" strokeWidth="1.6" className="tamv-flow" />

            {/* BookPI -> Open Science Global */}
            <path d="M 806 162 L 826 162" fill="none" stroke="#7AA2D4" strokeWidth="1.6" className="tamv-flow" />

            {/* Open Science -> Isabella feedback (literature / peer review) */}
            <path d="M 882 132 C 882 92, 342 86, 342 136" fill="none" stroke="#7AA2D4" strokeWidth="1" strokeOpacity="0.65" className="tamv-flow-slow" />
            <text x="645" y="94" textAnchor="middle" fill="#7AA2D4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
              Literatura verificable y revisión externa ↔ FAIR / DOI
            </text>

            {/* BookPI + Open Science -> Resultados -> Usuario */}
            <path d="M 882 192 C 882 246, 810 264, 750 264" fill="none" stroke="#35C9B6" strokeWidth="1.3" className="tamv-flow-slow" />
            <path d="M 755 190 L 700 242" fill="none" stroke="#35C9B6" strokeWidth="1.5" className="tamv-flow" />
            <path d="M 618 190 L 650 242" fill="none" stroke="#35C9B6" strokeWidth="1.2" className="tamv-flow-slow" />

            {/* Resultados -> Usuario return loop */}
            <path d="M 750 264 C 930 264, 932 54, 580 54" fill="none" stroke="#35C9B6" strokeWidth="1.35" className="tamv-flow-slow" />
            <text x="765" y="47" textAnchor="middle" fill="#35C9B6" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              Evidencia verificable, exportación e impugnación
            </text>

            {/* Causal pipeline inner edges */}
            {PIPELINE_STAGES.slice(0, -1).map((stage, i) => {
              const next = PIPELINE_STAGES[i + 1];
              const fromState = stepMap.get(stage.id);
              const toState = stepMap.get(next.id);
              const hasFlow = running || (fromState === 'ok' && toState === 'ok');
              const isBlocked = toState === 'bloqueado' || toState === 'error';
              const lineColor = isBlocked ? '#E55A66' : hasFlow ? '#C9A050' : '#313E50';
              return (
                <line
                  key={`c-${i}`}
                  x1={stage.x + 52}
                  y1={stage.y}
                  x2={next.x - 52}
                  y2={next.y}
                  stroke={lineColor}
                  strokeWidth={hasFlow ? 1.8 : 1.3}
                  className={hasFlow && !isBlocked ? 'tamv-flow' : undefined}
                />
              );
            })}

            {/* Federation branches down from MD-X4 */}
            {nodes.map((n, i) => {
              const x = 96 + i * 128;
              const y = 342;
              const color = nodeColor(n.estado);
              return (
                <path
                  key={n.id}
                  d={`M ${mdx.x} ${mdx.y + 26} C ${mdx.x} 280, ${x} 280, ${x} ${y - 24}`}
                  fill="none"
                  stroke={n.estado === 'abierto' ? '#E55A66' : n.estado === 'semiabierto' ? '#E5A93C' : '#253140'}
                  strokeWidth={n.estado === 'abierto' ? 1.5 : 1}
                  strokeOpacity={0.85}
                  data-color={color}
                />
              );
            })}

            {/* Top Center Node: USER / COMMUNITY */}
            <g transform="translate(480, 54)" onClick={() => onNavigate('gobernanza')} className="cursor-pointer">
              <rect x={-100} y={-24} width={200} height={48} rx={7} fill="#141922" stroke="#C9A050" strokeWidth={1.5} />
              <text y={-4} textAnchor="middle" fill="#E5C47B" fontSize="11.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
                Usuario y Comunidad
              </text>
              <text y={12} textAnchor="middle" fill="#9AA7B8" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                Origen · Consentimiento · HITL · Retorno
              </text>
            </g>

            {/* Left Outer Node: EXTERNAL INTAKE & VERIFICATION */}
            <g transform="translate(78, 162)" onClick={() => onNavigate('rdm')} className="cursor-pointer">
              <rect x={-58} y={-30} width={116} height={60} rx={7} fill="#121821" stroke="#6EA8C9" strokeWidth={1.3} />
              <text y={-8} textAnchor="middle" fill="#EEF2F6" fontSize="10.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
                Ingesta Exterior
              </text>
              <text y={6} textAnchor="middle" fill="#6EA8C9" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                Drive · GitHub · APIs
              </text>
              <text y={19} textAnchor="middle" fill="#8B99AC" fontSize="8.2" fontFamily="IBM Plex Mono, monospace">
                PII MX · SHA-256 · filtro
              </text>
            </g>

            {/* Right Outer Node: OPEN SCIENCE GLOBAL */}
            <g transform="translate(882, 162)" onClick={() => onNavigate('toip')} className="cursor-pointer">
              <rect x={-58} y={-30} width={116} height={60} rx={7} fill="#121821" stroke="#7AA2D4" strokeWidth={1.3} strokeDasharray="4 2" />
              <text y={-8} textAnchor="middle" fill="#EEF2F6" fontSize="10.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
                Open Science
              </text>
              <text y={6} textAnchor="middle" fill="#7AA2D4" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                FAIR · DOI · ORCID
              </text>
              <text y={19} textAnchor="middle" fill="#8B99AC" fontSize="8.2" fontFamily="IBM Plex Mono, monospace">
                Contrato sin PII
              </text>
            </g>

            {/* Bottom-Right Outcome Node: VERIFIABLE RESULTS */}
            <g transform="translate(675, 264)" onClick={() => onNavigate('ecosistema')} className="cursor-pointer">
              <rect x={-78} y={-22} width={156} height={44} rx={7} fill="#11191E" stroke="#35C9B6" strokeWidth={1.3} />
              <text y={-3} textAnchor="middle" fill="#35C9B6" fontSize="10.5" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
                Resultados Verificables
              </text>
              <text y={12} textAnchor="middle" fill="#9AA7B8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                Expediente · MXN · Merkle
              </text>
            </g>

            {/* Inner Causal Stage Nodes */}
            {PIPELINE_STAGES.map((stage) => {
              const st = stepMap.get(stage.id);
              const border =
                st === 'ok'
                  ? '#35C9B6'
                  : st === 'bloqueado' || st === 'error'
                  ? '#E55A66'
                  : running
                  ? '#C9A050'
                  : '#2E3A4A';
              return (
                <g
                  key={stage.id}
                  transform={`translate(${stage.x}, ${stage.y})`}
                  onClick={() => onNavigate(stage.target)}
                  className="cursor-pointer"
                >
                  <rect x={-52} y={-24} width={104} height={48} rx={6} fill="#0D1219" stroke={border} strokeWidth={st ? 1.6 : 1.1} />
                  <text y={-3} textAnchor="middle" fill="#EEF2F6" fontSize="11" fontWeight="600" fontFamily="Bricolage Grotesque, sans-serif">
                    {stage.label}
                  </text>
                  <text y={12} textAnchor="middle" fill="#8B99AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                    {stage.sub}
                  </text>
                </g>
              );
            })}

            {/* 7 Federation Circuit Breaker Nodes */}
            {nodes.map((n, i) => {
              const x = 96 + i * 128;
              const y = 342;
              const color = nodeColor(n.estado);
              const secs = remainingSec(n);

              return (
                <g
                  key={n.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onNavigate('federacion')}
                  className="cursor-pointer"
                >
                  <rect
                    x={-52}
                    y={-24}
                    width={104}
                    height={50}
                    rx={6}
                    fill="#0D1219"
                    stroke={color}
                    strokeOpacity={n.estado === 'cerrado' ? 0.45 : 0.9}
                    strokeWidth={n.estado === 'abierto' ? 1.6 : 1}
                  />
                  <text y={-6} textAnchor="middle" fill="#C9A050" fontSize="10.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                    {n.id}
                  </text>
                  <text y={8} textAnchor="middle" fill="#EEF2F6" fontSize="10" fontFamily="Plus Jakarta Sans, sans-serif">
                    {n.nombre}
                  </text>
                  <text y={21} textAnchor="middle" fill={color} fontSize="8.8" fontFamily="IBM Plex Mono, monospace">
                    {secs !== null ? `abierto ${secs}s` : `${n.estado} · ${n.entregas}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Architectural Purpose Strip: Why, Goal, Open Science, Outcomes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        {PURPOSE_PILLARS.map((p) => (
          <div
            key={p.label}
            className="rounded-md border border-[#1E2631] bg-[#0B0F16]/85 p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-wider">
              <span className="text-gold">{p.label}</span>
              <span className="text-ink-subtle">{p.status}</span>
            </div>
            <div className="font-display text-xs font-semibold text-ink leading-snug">
              {p.title}
            </div>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              {p.detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
