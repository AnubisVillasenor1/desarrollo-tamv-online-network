"use client";

import { useCallback, useEffect, useState } from "react";

type CitemeshNode = {
  nodeId: string;
  region: string;
  httpUrl: string;
  wsUrl: string;
  reportedHealth: string;
  effectiveHealth: string;
  heartbeatFresh: boolean;
  heartbeatAgeMs: number | null;
  activeRooms: number;
  participants: number;
  capacity: number;
  producers: number;
  cpuPercent: number | null;
  memoryPercent: number | null;
  meshLinks: Array<{ nodeId: string; connectedRooms: number; latencyMs: number | null }>;
  serverP95LatencyMs: number | null;
  packetLossPct: number | null;
  version: string;
  startedAt: string;
  lastSeenAt: string;
  lastErrorCode: string | null;
};

type RegionQuality = {
  region: string;
  samples: number;
  rttP50Ms: number | null;
  rttP95Ms: number | null;
  jitterP50Ms: number | null;
  jitterP95Ms: number | null;
  packetLossP50Pct: number | null;
  packetLossP95Pct: number | null;
  availableBitrateP50Bps: number | null;
  lowTierSamples: number;
  balancedTierSamples: number;
  highTierSamples: number;
};

type MonitorState = {
  generatedAt: string;
  staleAfterMs: number;
  sampleWindowMinutes: number;
  summary: {
    totalNodes: number;
    liveNodes: number;
    degradedNodes: number;
    unhealthyOrStaleNodes: number;
    availableRooms: number;
    activeRegionalRoomInstances: number;
    activeParticipants: number;
    activeProducers: number;
    meshPeerLinks: number;
    federatedMeshReady: boolean;
  };
  nodes: CitemeshNode[];
  qualityByRegion: RegionQuality[];
};

function formatMs(value: number | null) {
  return value === null ? "—" : Math.round(value) + " ms";
}

function formatPct(value: number | null) {
  return value === null ? "—" : value.toFixed(2) + "%";
}

function formatBitrate(value: number | null) {
  if (value === null) return "—";
  return value >= 1_000_000 ? (value / 1_000_000).toFixed(2) + " Mbps" : Math.round(value / 1000) + " kbps";
}

function statusClass(status: string) {
  if (status === "healthy") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "degraded") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-rose-200 bg-rose-50 text-rose-800";
}

export function CitemeshMonitor() {
  const [data, setData] = useState<MonitorState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await fetch("/api/v1/citemesh/monitoring", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok || !payload || typeof payload !== "object" ||
          (payload as { success?: unknown }).success !== true ||
          !(payload as { data?: unknown }).data) {
        const detail = payload && typeof payload === "object" &&
          typeof (payload as { detail?: unknown }).detail === "string"
          ? (payload as { detail: string }).detail
          : "No se pudo consultar la monitorización CITEMESH.";
        throw new Error(detail);
      }
      setData((payload as { data: MonitorState }).data);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Error de monitorización.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => { void refresh(true); }, 15_000);
    return () => clearInterval(timer);
  }, [refresh]);

  if (loading && !data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-7 text-sm text-slate-600">Consultando heartbeats y muestras de calidad…</div>;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">CITEMESH · observabilidad de medios</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Estado de la red SFU</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Estado derivado de heartbeats HMAC firmados y telemetría persistida de WebRTC. Un nodo es vivo sólo si su último heartbeat tiene menos de 45 segundos.
            </p>
          </div>
          <button type="button" onClick={() => void refresh(true)} disabled={refreshing} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-sky-600 disabled:opacity-50">
            {refreshing ? "Actualizando…" : "Actualizar"}
          </button>
        </div>
        {data && (
          <p className="mt-3 text-xs text-slate-500">Última lectura: {new Date(data.generatedAt).toLocaleString()} · muestreo QoE: últimos {data.sampleWindowMinutes} minutos · umbral stale: {Math.round(data.staleAfterMs / 1000)} s.</p>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
      </section>

      {data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Nodos vivos", value: data.summary.liveNodes + " / " + data.summary.totalNodes, detail: "Heartbeats recientes" },
              { label: "Salas registradas", value: String(data.summary.availableRooms), detail: "Disponibles para nuevas llamadas" },
              { label: "Participantes", value: String(data.summary.activeParticipants), detail: "Conexiones locales a los SFU vivos" },
              { label: "Enlaces de malla", value: String(data.summary.meshPeerLinks), detail: "Relays regionales conectados" },
            ].map((item) => (
              <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-600">{item.label}</p>
                <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-slate-950">{item.value}</p>
                <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
              </article>
            ))}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-950">Nodos regionales</h3>
              <span className={"rounded-full border px-3 py-1.5 text-xs font-semibold " + (data.summary.federatedMeshReady ? statusClass("healthy") : statusClass("degraded"))}>
                {data.summary.federatedMeshReady
                ? (data.summary.meshPeerLinks > 0
                  ? "Relays interregionales activos"
                  : "Regiones vivas; sin relay de medios en curso")
                : "Menos de dos regiones vivas o enlaces pendientes"}
              </span>
            </div>
            {data.nodes.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">
                Aún no hay nodos registrados. Despliega un servicio CITEMESH SFU, configura el heartbeat del control plane y espera una respuesta firmada.
              </div>
            ) : (
              <div className="mt-4 grid gap-3 xl:grid-cols-2">
                {data.nodes.map((node) => (
                  <article key={node.nodeId} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all font-semibold text-slate-950">{node.nodeId}</p>
                        <p className="mt-1 text-sm text-slate-600">{node.region} · v{node.version}</p>
                      </div>
                      <span className={"rounded-full border px-2.5 py-1 text-xs font-semibold " + statusClass(node.effectiveHealth)}>
                        {node.effectiveHealth}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                      <div><p className="text-xs text-slate-500">Último heartbeat</p><p className="mt-1 font-medium text-slate-900">{node.heartbeatAgeMs === null ? "—" : Math.round(node.heartbeatAgeMs / 1000) + " s"}</p></div>
                      <div><p className="text-xs text-slate-500">Salas / participantes</p><p className="mt-1 font-medium text-slate-900">{node.activeRooms} / {node.participants}</p></div>
                      <div><p className="text-xs text-slate-500">Capacidad nominal</p><p className="mt-1 font-medium text-slate-900">{node.capacity}</p></div>
                      <div><p className="text-xs text-slate-500">CPU / memoria</p><p className="mt-1 font-medium text-slate-900">{node.cpuPercent === null ? "—" : node.cpuPercent.toFixed(1) + "%"} / {node.memoryPercent === null ? "—" : node.memoryPercent.toFixed(1) + "%"}</p></div>
                      <div><p className="text-xs text-slate-500">Latencia local p95</p><p className="mt-1 font-medium text-slate-900">{formatMs(node.serverP95LatencyMs)}</p></div>
                      <div><p className="text-xs text-slate-500">Pérdida p50</p><p className="mt-1 font-medium text-slate-900">{formatPct(node.packetLossPct)}</p></div>
                    </div>
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Relays interregionales</p>
                      {node.meshLinks.length === 0 ? (
                        <p className="mt-1 text-sm text-slate-600">Sin enlaces de malla reportados.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {node.meshLinks.map((link) => (
                            <li key={link.nodeId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="break-all text-slate-800">{link.nodeId}</span>
                              <span className="text-xs tabular-nums text-slate-500">{link.connectedRooms} salas · RTT de enlace {formatMs(link.latencyMs)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    {node.lastErrorCode && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Último código operativo: {node.lastErrorCode}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div>
              <h3 className="text-lg font-semibold text-slate-950">Calidad percibida por región</h3>
              <p className="mt-1 text-sm text-slate-600">Percentiles calculados con muestras de clientes autenticados; ventana móvil de 30 minutos.</p>
            </div>
            {data.qualityByRegion.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">
                Sin muestras de calidad recientes. Cuando una llamada envíe telemetría, aparecerán RTT, jitter, pérdida y tasa de bits medidos.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3">Región</th><th className="px-3 py-3">Muestras</th><th className="px-3 py-3">RTT p50 / p95</th><th className="px-3 py-3">Jitter p50 / p95</th><th className="px-3 py-3">Pérdida p50 / p95</th><th className="px-3 py-3">Subida disponible p50</th><th className="px-3 py-3">Capas low / mid / high</th>
                  </tr></thead>
                  <tbody>
                    {data.qualityByRegion.map((quality) => (
                      <tr key={quality.region} className="border-b border-slate-100 last:border-0">
                        <td className="px-3 py-3 font-semibold text-slate-900">{quality.region}</td>
                        <td className="px-3 py-3 tabular-nums">{quality.samples}</td>
                        <td className="px-3 py-3 tabular-nums">{formatMs(quality.rttP50Ms)} / {formatMs(quality.rttP95Ms)}</td>
                        <td className="px-3 py-3 tabular-nums">{formatMs(quality.jitterP50Ms)} / {formatMs(quality.jitterP95Ms)}</td>
                        <td className="px-3 py-3 tabular-nums">{formatPct(quality.packetLossP50Pct)} / {formatPct(quality.packetLossP95Pct)}</td>
                        <td className="px-3 py-3 tabular-nums">{formatBitrate(quality.availableBitrateP50Bps)}</td>
                        <td className="px-3 py-3 tabular-nums">{quality.lowTierSamples} / {quality.balancedTierSamples} / {quality.highTierSamples}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
