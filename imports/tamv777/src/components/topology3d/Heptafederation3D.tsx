import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Filter,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  X,
  Zap,
} from 'lucide-react';
import { hypercoreApi, type HaalSnapshot } from '../../lib/hypercoreApi';
import { kernelApi, type LiveKernelState, type LivePipelineRun } from '../../lib/runtimeApi';
import type { LiveNavSection } from '../TopBar';
import { createTopologyScene, type TopologySceneController } from './buildTopologyScene';
import {
  CAMERA_PRESETS,
  FALLBACK_SUBSYSTEMS_24,
  HCU_SCENARIO_FACTORS,
  PURPOSE_JOURNEY_STEPS,
} from './topologyData';
import type {
  CameraPresetId,
  HcuScenarioId,
  LayerFilter,
  ProjectedLabel,
  SelectedTopologyEntity,
  TopologyEdgeSpec,
  TopologyNodeSpec,
  TrkiTopologySnapshot,
} from './topologyTypes';

interface Heptafederation3DProps {
  kernel: LiveKernelState;
  activeRun: LivePipelineRun | null;
  running: boolean;
  nowMs: number;
  repoCount?: number;
  onNavigate: (section: LiveNavSection) => void;
  onKernelUpdate?: (next: LiveKernelState) => void;
  compact?: boolean;
}

const LAYER_FILTERS: { id: LayerFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'purpose', label: 'Ciclo completo' },
  { id: 'causal', label: 'Causal' },
  { id: 'federations', label: 'F1–F7' },
  { id: 'runtimes', label: '14 Runtimes' },
  { id: 'subsystems', label: '24 TRKI' },
  { id: 'hcu', label: '21 HCU' },
  { id: 'external', label: 'Exterior' },
];

const KIND_LABELS: Record<TopologyNodeSpec['kind'], string> = {
  core: 'Núcleo',
  causal: 'Etapa causal',
  federation: 'Federación',
  runtime: 'Runtime',
  subsystem: 'TRKI',
  hcu: 'Átomo HCU',
  external: 'Externo',
  user: 'Usuario',
  intake: 'Ingesta',
  openscience: 'Open Science',
  outcome: 'Resultado',
};

const CHANNEL_LABELS: Record<TopologyEdgeSpec['channel'], string> = {
  causal: 'Causal',
  feedback: 'Retorno',
  federation: 'Federación',
  duality: 'Dualidad',
  tslep: 'TSLEP/1',
  subsystem: 'Subsistema',
  hcu: 'HCU',
  external: 'Externo',
  bookpi: 'BookPI',
  user: 'Usuario / HITL',
  intake: 'Verificación',
  openscience: 'Open Science',
  outcome: 'Resultado',
};

const MATURITY_LABELS: Record<NonNullable<TopologyNodeSpec['maturity']>, string> = {
  LOCAL_REAL: 'REAL LOCAL',
  CONTRACT_READY: 'CONTRATO LISTO',
  CONCEPTUAL: 'DISEÑO ABIERTO',
};

const SPEEDS = [0.5, 1, 2] as const;

export function Heptafederation3D({
  kernel,
  activeRun,
  running,
  nowMs,
  repoCount = 163,
  onNavigate,
  onKernelUpdate,
  compact = false,
}: Heptafederation3DProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<TopologySceneController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [haal, setHaal] = useState<HaalSnapshot | null>(null);
  const [trki, setTrki] = useState<TrkiTopologySnapshot | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [allNodes, setAllNodes] = useState<TopologyNodeSpec[]>([]);
  const [allEdges, setAllEdges] = useState<TopologyEdgeSpec[]>([]);
  const [stats, setStats] = useState({
    activePackets: 0,
    activeEdges: 0,
    blockedEdges: 0,
    isSoftwareGl: false,
  });

  const [filter, setFilter] = useState<LayerFilter>('all');
  const [scenarioId, setScenarioId] = useState<HcuScenarioId>('baseline');
  const [preset, setPreset] = useState<CameraPresetId>('orbital');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [showLabels, setShowLabels] = useState(true);
  const [isolateMode, setIsolateMode] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<TopologyNodeSpec | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [journeyIndex, setJourneyIndex] = useState<number | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [sendingReal, setSendingReal] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const subsystems = trki?.ssac?.subsystems24 ?? FALLBACK_SUBSYSTEMS_24;

  // Hydrate HAAL + TRKI/SSAC live state
  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      try {
        const [haalRes, trkiRes] = await Promise.all([
          hypercoreApi.getState().catch(() => null),
          fetch('/api/trki/v1/state')
            .then((r) => (r.ok ? (r.json() as Promise<TrkiTopologySnapshot>) : null))
            .catch(() => null),
        ]);
        if (!active) return;
        if (haalRes) setHaal(haalRes);
        if (trkiRes) setTrki(trkiRes);
      } catch {
        // Keep scene live with kernel data even if secondary telemetry is offline
      }
    };
    void fetchAll();
    return () => {
      active = false;
    };
  }, [kernel.ledger.length]);

  // Mount Three.js scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    let ctrl: TopologySceneController | null = null;
    try {
      ctrl = createTopologyScene({
        container: mount,
        subsystems: FALLBACK_SUBSYSTEMS_24,
        repoCount,
        onSelectNode: (node) => {
          setSelectedNode(node);
          setActionMsg(null);
          if (!node) setIsolateMode(false);
        },
        onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
        onStats: (nextStats) => setStats(nextStats),
        onContextLost: () => {
          setWebglError('Se perdió el contexto WebGL. Cambia a la vista 2D o recarga la sección.');
        },
      });
      controllerRef.current = ctrl;
      setAllNodes(ctrl.getNodes());
      setAllEdges(ctrl.getEdges());
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? `No se pudo inicializar WebGL 3D (${err.message}).`
          : 'No se pudo inicializar WebGL 3D en este navegador.'
      );
    }

    return () => {
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, [repoCount]);

  // Push live state updates into the 3D scene without recreating WebGL
  useEffect(() => {
    controllerRef.current?.updateLiveState({
      kernel,
      activeRun,
      running,
      haal,
      trki,
      repoCount,
      nowMs,
    });
  }, [kernel, activeRun, running, haal, trki, repoCount, nowMs]);

  useEffect(() => {
    controllerRef.current?.setFilter(filter);
  }, [filter]);

  useEffect(() => {
    controllerRef.current?.setCameraPreset(preset);
  }, [preset]);

  useEffect(() => {
    controllerRef.current?.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    controllerRef.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => {
    controllerRef.current?.setShowLabels(showLabels);
  }, [showLabels]);

  useEffect(() => {
    controllerRef.current?.setSelectedId(selectedNode?.id ?? null);
  }, [selectedNode]);

  useEffect(() => {
    controllerRef.current?.setIsolateMode(isolateMode);
  }, [isolateMode]);

  useEffect(() => {
    controllerRef.current?.setHcuScenarioFactor(HCU_SCENARIO_FACTORS[scenarioId].factor);
  }, [scenarioId]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  // Keyboard shortcuts: H dock, R reset camera, / search, Escape close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (e.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          setSearchQuery('');
        } else if (selectedNode) {
          setSelectedNode(null);
          setIsolateMode(false);
        }
        return;
      }
      if (inField) return;
      const lower = e.key.toLowerCase();
      if (lower === 'h') {
        setDockOpen((prev) => !prev);
      } else if (lower === 'r') {
        setPreset('orbital');
        controllerRef.current?.resetCamera();
      } else if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNode, searchOpen]);

  // Sync React fullscreen state with browser fullscreen API fallback
  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(document.fullscreenElement === wrapperRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        setFullscreen((prev) => !prev);
      }
    } catch {
      setFullscreen((prev) => !prev);
    }
  };

  const nodeMap = useMemo(() => {
    const m = new Map<string, TopologyNodeSpec>();
    allNodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [allNodes]);

  const filteredSearchNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allNodes.filter((n) => {
      if (!q) {
        return (
          n.kind === 'user' ||
          n.kind === 'intake' ||
          n.kind === 'openscience' ||
          n.kind === 'outcome' ||
          n.kind === 'core' ||
          n.kind === 'federation' ||
          n.kind === 'causal' ||
          n.kind === 'external'
        );
      }
      return (
        n.id.toLowerCase().includes(q) ||
        n.label.toLowerCase().includes(q) ||
        n.shortLabel.toLowerCase().includes(q) ||
        n.subLabel.toLowerCase().includes(q) ||
        KIND_LABELS[n.kind].toLowerCase().includes(q)
      );
    });
    return list.slice(0, 16);
  }, [allNodes, searchQuery]);

  const jumpToJourneyStep = (idx: number | null) => {
    setJourneyIndex(idx);
    if (idx === null) {
      setSelectedNode(null);
      setIsolateMode(false);
      setFilter('all');
      return;
    }
    const step = PURPOSE_JOURNEY_STEPS[idx];
    if (!step) return;
    setFilter('purpose');
    setSearchOpen(false);
    const target = nodeMap.get(step.nodeId);
    if (target) {
      setSelectedNode(target);
      setActionMsg(null);
      controllerRef.current?.focusNode(target.id);
      controllerRef.current?.fireBurst(target.id, 'causal');
    }
  };

  const activeJourneyStep = journeyIndex !== null ? PURPOSE_JOURNEY_STEPS[journeyIndex] : null;

  const connections = useMemo(() => {
    if (!selectedNode) return { incoming: [], outgoing: [] };
    const incoming: { edge: TopologyEdgeSpec; node: TopologyNodeSpec }[] = [];
    const outgoing: { edge: TopologyEdgeSpec; node: TopologyNodeSpec }[] = [];
    for (const edge of allEdges) {
      if (edge.to === selectedNode.id) {
        const src = nodeMap.get(edge.from);
        if (src) incoming.push({ edge, node: src });
      } else if (edge.from === selectedNode.id) {
        const dst = nodeMap.get(edge.to);
        if (dst) outgoing.push({ edge, node: dst });
      }
    }
    return { incoming, outgoing };
  }, [selectedNode, allEdges, nodeMap]);

  const selectAndFocusNode = (node: TopologyNodeSpec, shouldFocus = true) => {
    setSelectedNode(node);
    setActionMsg(null);
    setSearchOpen(false);
    setSearchQuery('');
    if (shouldFocus) controllerRef.current?.focusNode(node.id);
    controllerRef.current?.fireBurst(node.id, 'normal');
  };

  const selectedEntity = useMemo<SelectedTopologyEntity | null>(() => {
    if (!selectedNode) return null;
    const fedNode = selectedNode.federationId
      ? kernel.nodos.find((n) => n.id === selectedNode.federationId)
      : undefined;
    const runtime =
      selectedNode.kind === 'runtime'
        ? haal?.runtimes.find((r) => r.id === selectedNode.id)
        : undefined;
    const ssacState =
      selectedNode.kind === 'runtime' ? trki?.ssac?.states?.[selectedNode.id] : undefined;
    const ssacLeaseId =
      selectedNode.kind === 'runtime' ? trki?.ssac?.leases?.[selectedNode.id]?.leaseId : undefined;
    const subsystem =
      selectedNode.kind === 'subsystem'
        ? subsystems.find((s) => s.id === selectedNode.id)
        : undefined;
    const step =
      selectedNode.kind === 'causal' && selectedNode.stageKey
        ? activeRun?.traza.find((t) => t.etapa === selectedNode.stageKey)?.estado ?? 'idle'
        : undefined;

    return {
      spec: selectedNode,
      fedNode,
      runtime,
      ssacState,
      ssacLeaseId,
      subsystem,
      stageStatus: step,
    };
  }, [selectedNode, kernel.nodos, haal, trki, subsystems, activeRun]);

  const handleSendRealPacket = async (fedId: string) => {
    setSendingReal(true);
    setActionMsg(null);
    try {
      const res = await kernelApi.transmitNode({
        federationId: fedId,
        mensaje: `Pulso 3D interactivo hacia ${fedId}`,
        simularFallo: false,
      });
      onKernelUpdate?.(res.state);
      controllerRef.current?.fireBurst(fedId, res.outcome.ok ? 'normal' : 'fault');
      setActionMsg(res.outcome.detalle);
    } catch (err) {
      controllerRef.current?.fireBurst(fedId, 'fault');
      setActionMsg(err instanceof Error ? err.message : 'Error al transmitir paquete real.');
    } finally {
      setSendingReal(false);
    }
  };

  const handleResetCamera = () => {
    setPreset('orbital');
    controllerRef.current?.resetCamera();
  };

  const containerHeightClass = fullscreen
    ? 'fixed inset-0 z-50 h-screen w-screen rounded-none border-0'
    : compact
    ? 'relative h-[480px] sm:h-[540px] w-full rounded-md border border-[#232B36]'
    : 'relative h-[620px] sm:h-[700px] w-full rounded-md border border-[#232B36]';

  if (webglError) {
    return (
      <div className="rounded-md border border-[#232B36] bg-[#0B0F16] p-8 text-center space-y-3">
        <p className="font-display text-base font-semibold text-ink">
          Vista 3D no disponible en este entorno
        </p>
        <p className="text-xs text-ink-muted max-w-md mx-auto">{webglError}</p>
        <button
          type="button"
          onClick={() => setWebglError(null)}
          className="rounded-md border border-[#323D4D] px-3.5 py-2 text-xs text-gold hover:border-gold cursor-pointer"
        >
          Reintentar carga WebGL
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={`${containerHeightClass} overflow-hidden bg-[#0B0F16] select-none`}>
      {/* Dedicated WebGL Mount Container (isolated from React HUD siblings) */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Projected 2D Semantic Labels (toggleable, clickable, zero glow) */}
      {showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {labels.map((lbl) => {
            if (!lbl.visible) return null;
            const isSelected = selectedNode?.id === lbl.id;
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => {
                  const found = nodeMap.get(lbl.id);
                  if (found) selectAndFocusNode(found, false);
                }}
                style={{
                  transform: `translate(-50%, -100%) translate(${lbl.x}px, ${lbl.y}px)`,
                }}
                className={`pointer-events-auto absolute top-0 left-0 flex flex-col items-center cursor-pointer transition-opacity ${
                  lbl.dimmed ? 'opacity-15 hover:opacity-90' : isSelected ? 'opacity-100' : 'opacity-88 hover:opacity-100'
                }`}
              >
                <span
                  className={`block rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap ${
                    isSelected
                      ? 'border-gold bg-[#0B0F16]/96 text-gold'
                      : 'border-[#2A3340] bg-[#0B0F16]/88 text-ink'
                  }`}
                >
                  {lbl.label}
                </span>
                {lbl.sub && (lbl.kind === 'federation' || lbl.kind === 'causal') && (
                  <span
                    className="mt-0.5 block text-[9px] text-ink-muted whitespace-nowrap"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95)' }}
                  >
                    {lbl.sub}
                  </span>
                )}
                <span
                  className="mt-0.5 block h-2 w-px"
                  style={{ backgroundColor: lbl.color, opacity: isSelected ? 0.95 : 0.45 }}
                />
                <span
                  className="block h-1 w-1 rounded-full"
                  style={{ backgroundColor: lbl.color, opacity: isSelected ? 1 : 0.75 }}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Top-Left Architectural Spec & Semantic Legend */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-[#232B36] bg-[#0B0F16]/92 px-3 py-2 space-y-1.5 max-w-[min(370px,78vw)]">
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-xs font-semibold text-ink tracking-tight">
            Heptafederación TAMV · Topología Viva
          </span>
          {haal && haal.emergencyPlan !== 'NORMAL' && (
            <span className="font-mono text-[9px] font-semibold text-amber-400">
              {haal.emergencyPlan}
            </span>
          )}
        </div>
        <div className="font-mono text-[10px] text-ink-subtle tabular-nums">
          {allNodes.length} nodos · {stats.activeEdges} enlaces activos
          {stats.blockedEdges > 0 ? ` · ${stats.blockedEdges} bloqueados` : ''}
          {selectedNode ? ` · Enfoque: ${selectedNode.shortLabel}` : ''}
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 border-t border-[#1C232D] font-mono text-[9px] text-ink-subtle">
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#35C9B6]" />
            Operativo
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E5A93C]" />
            Atención
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E55A66]" />
            Bloqueado
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9A050]" />
            Núcleo
          </span>
        </div>
      </div>

      {/* Top-Right Purpose Journey, Quick Jump Search, Reset Camera & Fullscreen */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => jumpToJourneyStep(journeyIndex === null ? 0 : null)}
          title="Recorrido guiado: ¿para qué existe todo esto?"
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[10px] font-medium cursor-pointer transition-colors ${
            journeyIndex !== null
              ? 'border-gold bg-gold/15 text-gold'
              : 'border-[#232B36] bg-[#0B0F16]/92 text-gold/90 hover:border-gold/60 hover:text-gold'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>{journeyIndex !== null ? 'Cerrar guía' : '¿Para qué?'}</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            title="Buscar nodo (/)"
            aria-label="Buscar nodo"
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[10px] cursor-pointer transition-colors ${
              searchOpen
                ? 'border-gold/70 bg-[#121821] text-gold'
                : 'border-[#232B36] bg-[#0B0F16]/92 text-ink-muted hover:text-ink hover:border-[#364152]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Buscar</span>
          </button>

          {searchOpen && (
            <div className="absolute right-0 mt-1.5 w-[min(290px,82vw)] rounded-md border border-[#2F3A4A] bg-[#0E131B]/96 p-2 space-y-1.5 shadow-xl z-40">
              <div className="flex items-center gap-1.5 rounded border border-[#232B36] bg-[#090C10] px-2 py-1">
                <Search className="h-3 w-3 text-ink-subtle shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="F1–F7, etapa, runtime, HCU..."
                  className="w-full bg-transparent text-[11px] text-ink placeholder:text-ink-subtle focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="max-h-56 overflow-y-auto divide-y divide-[#1A212B]">
                {filteredSearchNodes.length === 0 ? (
                  <div className="px-2 py-3 text-center text-[11px] text-ink-subtle">
                    Sin coincidencias
                  </div>
                ) : (
                  filteredSearchNodes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => selectAndFocusNode(n, true)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left hover:bg-[#161D28] cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] font-medium text-ink truncate">
                          {n.shortLabel}
                        </div>
                        <div className="text-[10px] text-ink-subtle truncate">
                          {n.label}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[9px] text-ink-subtle">
                        {KIND_LABELS[n.kind]}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleResetCamera}
          title="Restablecer cámara (R)"
          aria-label="Restablecer cámara"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#232B36] bg-[#0B0F16]/92 text-ink-muted hover:text-gold hover:border-gold/60 cursor-pointer transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          title={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#232B36] bg-[#0B0F16]/92 text-ink-muted hover:text-gold hover:border-gold/60 cursor-pointer transition-colors"
        >
          {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Guided 6-Step Purpose Journey Card (Right Flank, only when toggled) */}
      {activeJourneyStep && (
        <div className="absolute right-3 top-14 z-30 w-[min(360px,90vw)] rounded-md border border-gold/45 bg-[#0D1219]/96 p-4 space-y-3 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-gold">
                Paso {activeJourneyStep.step}/{PURPOSE_JOURNEY_STEPS.length} · {activeJourneyStep.tag}
              </div>
              <h3 className="font-display text-sm font-semibold text-ink leading-snug mt-0.5">
                {activeJourneyStep.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => jumpToJourneyStep(null)}
              aria-label="Cerrar recorrido"
              className="rounded p-1 text-ink-subtle hover:text-ink cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2 text-[11px] leading-relaxed border-t border-[#1E2631] pt-2.5">
            <div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-ink-subtle block">Causa / por qué</span>
              <p className="text-ink-muted">{activeJourneyStep.why}</p>
            </div>
            <div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-ink-subtle block">Cómo funciona</span>
              <p className="text-ink">{activeJourneyStep.how}</p>
            </div>
            <div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-teal block">Beneficio / resultado</span>
              <p className="text-ink-muted">{activeJourneyStep.benefit}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E2631]">
            <span className="font-mono text-[9px] text-ink-subtle">
              Estado: <span className="text-ink">{activeJourneyStep.maturity}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={journeyIndex === 0}
                onClick={() => jumpToJourneyStep(Math.max(0, (journeyIndex ?? 0) - 1))}
                className="inline-flex items-center gap-1 rounded border border-[#2D3847] px-2 py-1 text-[10px] text-ink hover:border-gold hover:text-gold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3 w-3" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = (journeyIndex ?? 0) + 1;
                  if (next >= PURPOSE_JOURNEY_STEPS.length) {
                    jumpToJourneyStep(null);
                  } else {
                    jumpToJourneyStep(next);
                  }
                }}
                className="inline-flex items-center gap-1 rounded bg-gold px-2.5 py-1 text-[10px] font-medium text-[#0B0F16] hover:bg-gold/90 cursor-pointer"
              >
                <span>
                  {(journeyIndex ?? 0) + 1 >= PURPOSE_JOURNEY_STEPS.length ? 'Finalizar' : 'Siguiente'}
                </span>
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Click-Triggered Architectural Node Inspector with Causal Graph Traversal */}
      {selectedEntity && (
        <div className="absolute left-3 bottom-20 z-30 w-[min(350px,90vw)] max-h-[calc(100%-150px)] overflow-y-auto rounded-md border border-[#2F3A4A] bg-[#0D1219]/96 p-3.5 space-y-2.5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-[10px] text-gold">
                {KIND_LABELS[selectedEntity.spec.kind].toUpperCase()}
                {selectedEntity.spec.maturity ? ` · ${MATURITY_LABELS[selectedEntity.spec.maturity]}` : ''}
                {selectedEntity.spec.federationId ? ` · ${selectedEntity.spec.federationId}` : ''}
                {selectedEntity.fedNode ? ` · ${selectedEntity.fedNode.estado}` : ''}
                {selectedEntity.ssacState ? ` · ${selectedEntity.ssacState}` : ''}
              </div>
              <h3 className="font-display text-sm font-semibold text-ink leading-snug">
                {selectedEntity.spec.label}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedNode(null);
                setIsolateMode(false);
              }}
              aria-label="Cerrar inspector"
              className="rounded p-1 text-ink-subtle hover:text-ink cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            {selectedEntity.spec.description}
          </p>

          {(selectedEntity.fedNode || selectedEntity.runtime || selectedEntity.subsystem || selectedEntity.spec.hcuMeta) && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#1E2631] pt-2 font-mono text-[10px] tabular-nums">
              {selectedEntity.fedNode && (
                <>
                  <div>
                    <dt className="text-ink-subtle">Entregas / Fallos</dt>
                    <dd className="text-ink">
                      {selectedEntity.fedNode.entregas} / {selectedEntity.fedNode.fallos} ({selectedEntity.fedNode.umbral})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Zona</dt>
                    <dd className="text-ink">{selectedEntity.fedNode.zona}</dd>
                  </div>
                </>
              )}
              {selectedEntity.spec.hcuMeta && (
                <>
                  <div className="col-span-2">
                    <dt className="text-ink-subtle">Dominio HCU ({selectedEntity.spec.hcuMeta.status})</dt>
                    <dd className="text-gold">{selectedEntity.spec.hcuMeta.domainNameEs}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Influencia X / Riesgo Y</dt>
                    <dd className="text-ink">
                      {(selectedEntity.spec.hcuMeta.influenceX * HCU_SCENARIO_FACTORS[scenarioId].factor).toFixed(1)} / {selectedEntity.spec.hcuMeta.riskY}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Evidencia Z (sintético)</dt>
                    <dd className="text-teal">{selectedEntity.spec.hcuMeta.evidenceZ}</dd>
                  </div>
                </>
              )}
              {selectedEntity.runtime && (
                <>
                  <div>
                    <dt className="text-ink-subtle">Dualidad / Slots</dt>
                    <dd className="text-teal">
                      {selectedEntity.runtime.dualityMode} · {selectedEntity.runtime.activeSlots}/{selectedEntity.runtime.maxConcurrency}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Aislamiento</dt>
                    <dd className="text-ink">{selectedEntity.runtime.isolation}</dd>
                  </div>
                </>
              )}
              {selectedEntity.ssacLeaseId && (
                <div className="col-span-2">
                  <dt className="text-ink-subtle">Lease SCL Ed25519</dt>
                  <dd className="text-gold truncate">{selectedEntity.ssacLeaseId}</dd>
                </div>
              )}
              {selectedEntity.subsystem && (
                <div className="col-span-2">
                  <dt className="text-ink-subtle">Estado real</dt>
                  <dd className="text-ink">{selectedEntity.subsystem.status}</dd>
                </div>
              )}
            </dl>
          )}

          {/* Causal Traversal Lists (Incoming & Outgoing) */}
          {(connections.incoming.length > 0 || connections.outgoing.length > 0) && (
            <div className="border-t border-[#1E2631] pt-2 space-y-2">
              {connections.incoming.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-ink-subtle">
                    <ArrowDownLeft className="h-3 w-3" />
                    <span>Dependencias entrantes ({connections.incoming.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {connections.incoming.slice(0, 8).map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => selectAndFocusNode(node, true)}
                        title={`${node.label} (${CHANNEL_LABELS[edge.channel]})`}
                        className="rounded border border-[#25303E] bg-[#0B0F16] px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:text-gold hover:border-gold/50 cursor-pointer transition-colors"
                      >
                        {node.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {connections.outgoing.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-ink-subtle">
                    <ArrowUpRight className="h-3 w-3" />
                    <span>Flujo saliente ({connections.outgoing.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {connections.outgoing.slice(0, 8).map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => selectAndFocusNode(node, true)}
                        title={`${node.label} (${CHANNEL_LABELS[edge.channel]})`}
                        className="rounded border border-[#25303E] bg-[#0B0F16] px-1.5 py-0.5 font-mono text-[10px] text-ink-muted hover:text-teal hover:border-teal/50 cursor-pointer transition-colors"
                      >
                        {node.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {actionMsg && (
            <div className="rounded border border-[#232B36] bg-[#090C10] px-2.5 py-1.5 font-mono text-[10px] text-teal">
              {actionMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#1E2631]">
            <button
              type="button"
              onClick={() => controllerRef.current?.focusNode(selectedEntity.spec.id)}
              className="inline-flex items-center gap-1 rounded border border-[#2D3847] px-2 py-1 text-[10px] text-ink hover:border-gold hover:text-gold cursor-pointer"
            >
              <Crosshair className="h-3 w-3" />
              <span>Enfocar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsolateMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] cursor-pointer transition-colors ${
                isolateMode
                  ? 'border-gold bg-gold/15 text-gold'
                  : 'border-[#2D3847] text-ink-muted hover:text-ink hover:border-[#3D4B5E]'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>{isolateMode ? 'Aislado' : 'Aislar'}</span>
            </button>

            {selectedEntity.spec.federationId && selectedEntity.spec.kind === 'federation' && onKernelUpdate ? (
              <button
                type="button"
                disabled={sendingReal}
                onClick={() => void handleSendRealPacket(selectedEntity.spec.federationId!)}
                className="inline-flex items-center gap-1 rounded bg-teal/12 border border-teal/35 px-2 py-1 text-[10px] font-medium text-teal hover:bg-teal/20 cursor-pointer disabled:opacity-60"
              >
                <Send className="h-3 w-3" />
                <span>{sendingReal ? 'Enviando...' : 'Transmitir'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => controllerRef.current?.fireBurst(selectedEntity.spec.id, 'normal')}
                className="inline-flex items-center gap-1 rounded bg-gold/12 border border-gold/35 px-2 py-1 text-[10px] font-medium text-gold hover:bg-gold/20 cursor-pointer"
              >
                <Zap className="h-3 w-3" />
                <span>Pulso</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate(selectedEntity.spec.targetSection)}
              className="inline-flex items-center gap-1 rounded border border-[#2D3847] px-2 py-1 text-[10px] text-ink hover:border-gold hover:text-gold cursor-pointer ml-auto"
            >
              <span>Abrir módulo</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[min(960px,96vw)] w-auto">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-[#232B36] bg-[#0D1219]/94 px-3 py-1 font-mono text-[10px] text-ink-muted hover:text-gold cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          <span>{dockOpen ? 'Ocultar controles (H)' : 'Mostrar controles (H)'}</span>
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-md border border-[#232B36] bg-[#0D1219]/94 px-3 py-2">
            {/* Layer Filters */}
            <div className="flex items-center gap-1 flex-wrap justify-center">
              {LAYER_FILTERS.map((lf) => (
                <button
                  key={lf.id}
                  type="button"
                  onClick={() => setFilter(lf.id)}
                  className={`rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    filter === lf.id
                      ? 'bg-gold text-[#0B0F16]'
                      : 'text-ink-muted hover:text-ink hover:bg-[#161E29]'
                  }`}
                >
                  {lf.label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-[#232B36]" />

            {/* Camera Presets */}
            <div className="flex items-center gap-1 flex-wrap justify-center">
              {CAMERA_PRESETS.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => setPreset(cp.id)}
                  className={`rounded px-2 py-1 text-[11px] font-mono whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    preset === cp.id
                      ? 'bg-[#17262B] text-teal border border-teal/35'
                      : 'text-ink-subtle hover:text-ink border border-transparent'
                  }`}
                >
                  {cp.label}
                </button>
              ))}
            </div>

            <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-[#232B36]" />

            {/* Playback & Burst Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1 rounded border border-[#2D3847] px-2 py-1 text-[11px] text-ink hover:border-gold hover:text-gold cursor-pointer whitespace-nowrap"
              >
                {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{playing ? 'Pausa' : 'Reanudar'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
                  setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
                }}
                className="rounded border border-[#2D3847] px-2 py-1 font-mono text-[11px] tabular-nums text-ink-muted hover:text-ink hover:border-gold cursor-pointer whitespace-nowrap"
                title="Cambiar velocidad de flujo"
              >
                {speed}×
              </button>

              <button
                type="button"
                onClick={() => controllerRef.current?.fireBurst(undefined, 'causal')}
                className="inline-flex items-center gap-1 rounded border border-teal/35 bg-teal/10 px-2 py-1 text-[11px] font-medium text-teal hover:bg-teal/20 cursor-pointer whitespace-nowrap"
              >
                <Zap className="h-3 w-3" />
                <span>Ráfaga</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLabels((s) => !s)}
                aria-label={showLabels ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}
                title={showLabels ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}
                className="inline-flex items-center justify-center rounded border border-[#2D3847] p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>

            {filter === 'hcu' && (
              <>
                <span aria-hidden="true" className="hidden sm:inline-block h-4 w-px bg-[#232B36]" />
                <div className="flex items-center gap-1 flex-wrap justify-center">
                  <span className="font-mono text-[10px] text-ink-subtle mr-1">Escenario HCU:</span>
                  {(Object.keys(HCU_SCENARIO_FACTORS) as HcuScenarioId[]).map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setScenarioId(sid)}
                      className={`rounded px-2 py-1 text-[10px] font-mono whitespace-nowrap cursor-pointer transition-colors ${
                        scenarioId === sid
                          ? 'bg-[#17262B] text-teal border border-teal/35'
                          : 'text-ink-subtle hover:text-ink border border-transparent'
                      }`}
                    >
                      {HCU_SCENARIO_FACTORS[sid].label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
