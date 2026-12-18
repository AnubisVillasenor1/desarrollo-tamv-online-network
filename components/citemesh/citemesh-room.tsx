"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  chooseCitemeshSfuRegion,
  rankCitemeshSfuRegions,
  type CitemeshRegionProbe,
  type CitemeshRouteCandidate,
  type CitemeshSfuNode,
} from "../../services/isabella/src/fabric/citemesh-media-mesh";

type JoinResponse = {
  room: { roomId: string; title: string; role: string };
  token: string;
  expiresAt: string;
  regions: CitemeshSfuNode[];
};

type QualitySample = {
  rttMs: number | null;
  jitterMs: number | null;
  packetLossPct: number | null;
  availableOutgoingBitrateBps: number | null;
  outgoingBitrateBps: number | null;
  videoFps: number | null;
  tier?: "low" | "balanced" | "high";
};

function errorText(payload: unknown): string {
  if (payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string") {
    return payload.detail;
  }
  if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
    return payload.error;
  }
  return "No fue posible preparar la sala multimedia CITEMESH.";
}

function isNode(value: unknown): value is CitemeshSfuNode {
  if (!value || typeof value !== "object") return false;
  const node = value as Partial<CitemeshSfuNode>;
  return typeof node.nodeId === "string" &&
    typeof node.region === "string" &&
    typeof node.httpUrl === "string" &&
    typeof node.wsUrl === "string" &&
    ["healthy", "degraded", "unhealthy"].includes(String(node.health)) &&
    typeof node.lastHeartbeatAt === "string" &&
    typeof node.activeRooms === "number" &&
    typeof node.participants === "number" &&
    typeof node.capacity === "number";
}

export function CitemeshRoom({ roomId }: { roomId: string }) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const initSentForNode = useRef(new Set<string>());
  const lastPersistedAt = useRef(0);
  const [join, setJoin] = useState<JoinResponse | null>(null);
  const [candidates, setCandidates] = useState<readonly CitemeshRouteCandidate[]>([]);
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState("Solicitando token y midiendo regiones…");
  const [quality, setQuality] = useState<QualitySample | null>(null);
  const [qualityTier, setQualityTier] = useState<"low" | "balanced" | "high" | null>(null);
  const [error, setError] = useState("");
  const selected = candidates[candidateIndex] ?? null;
  const selectedOrigin = useMemo(() => {
    if (!selected) return null;
    try { return new URL(selected.node.httpUrl).origin; } catch { return null; }
  }, [selected]);

  useEffect(() => {
    let disposed = false;
    async function prepare() {
      setJoin(null);
      setCandidates([]);
      setCandidateIndex(0);
      setConnected(false);
      setQuality(null);
      setQualityTier(null);
      initSentForNode.current.clear();
      lastPersistedAt.current = 0;
      setLoading(true);
      setError("");
      setStatus("Emitiendo credencial temporal y comprobando nodos SFU…");
      try {
        const response = await fetch("/api/v1/citemesh/rooms/" + encodeURIComponent(roomId) + "/join-token", {
          method: "POST",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok || !payload || typeof payload !== "object" || !("data" in payload)) {
          throw new Error(errorText(payload));
        }
        const data = (payload as { data?: JoinResponse }).data;
        if (!data || typeof data.token !== "string" || data.room?.roomId !== roomId ||
            !Array.isArray(data.regions) || !data.regions.every(isNode)) {
          throw new Error("La respuesta de acceso no contiene un token y un registro regional válidos.");
        }
        const nodes = data.regions.filter((node) => node.health !== "unhealthy");
        if (nodes.length === 0) throw new Error("No hay regiones SFU disponibles. Ningún nodo ha publicado un heartbeat reciente.");

        setJoin(data);
        setStatus("Midiendo RTT desde este navegador a cada región…");
        const probes: CitemeshRegionProbe[] = await Promise.all(nodes.map(async (node) => {
          const startedAt = performance.now();
          try {
            const probe = await fetch(new URL("/healthz", node.httpUrl).toString(), {
              method: "GET",
              mode: "cors",
              credentials: "omit",
              cache: "no-store",
              redirect: "error",
              headers: { Accept: "application/json" },
              signal: AbortSignal.timeout(2500),
            });
            const raw: unknown = await probe.json().catch(() => null);
            if (!probe.ok || !raw || typeof raw !== "object" ||
                (raw as { nodeId?: unknown }).nodeId !== node.nodeId ||
                !["healthy", "degraded"].includes(String((raw as { status?: unknown }).status))) {
              return { nodeId: node.nodeId, rttMs: null, failed: true, measuredAtMs: Date.now() };
            }
            return {
              nodeId: node.nodeId,
              rttMs: performance.now() - startedAt,
              failed: false,
              measuredAtMs: Date.now(),
            };
          } catch {
            return { nodeId: node.nodeId, rttMs: null, failed: true, measuredAtMs: Date.now() };
          }
        }));
        if (disposed) return;
        const ranked = rankCitemeshSfuRegions({
          nodes,
          probes,
          nowMs: Date.now(),
        });
        const best = chooseCitemeshSfuRegion({ nodes, probes, nowMs: Date.now() });
        if (!best || ranked.length === 0) {
          throw new Error("Los nodos publicaron heartbeat, pero no se pudo validar una ruta HTTPS/WSS regional desde este navegador.");
        }
        setCandidates([...ranked]);
        setCandidateIndex(0);
        setStatus("Mejor ruta medida: " + best.node.region + " · " + Math.round(best.measuredRttMs) + " ms.");
      } catch (caught) {
        if (!disposed) {
          setError(caught instanceof Error ? caught.message : "Falló la selección regional CITEMESH.");
          setStatus("Preparación de la sala bloqueada");
        }
      } finally {
        if (!disposed) setLoading(false);
      }
    }
    void prepare();
    return () => {
      disposed = true;
    };
  }, [roomId]);

  useEffect(() => {
    if (!selected || !selectedOrigin || !join || !iframeRef.current) return;
    const joinToken = join.token;
    function onMessage(event: MessageEvent<unknown>) {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow || event.origin !== selectedOrigin) return;
      if (!event.data || typeof event.data !== "object" || !("type" in event.data)) return;
      const message = event.data as {
        type: string;
        status?: string;
        code?: string;
        sample?: QualitySample;
        tier?: "low" | "balanced" | "high";
      };

      if (message.type === "citemesh.ready" && !initSentForNode.current.has(selected.node.nodeId)) {
        initSentForNode.current.add(selected.node.nodeId);
        iframeRef.current.contentWindow?.postMessage({
          type: "citemesh.init",
          token: joinToken,
          roomId,
          region: {
            nodeId: selected.node.nodeId,
            region: selected.node.region,
            wsUrl: selected.node.wsUrl,
            measuredRttMs: selected.measuredRttMs,
          },
        }, selectedOrigin);
        setStatus("Token enviado por postMessage al nodo " + selected.node.nodeId + "; esperando autenticación.");
      } else if (message.type === "citemesh.status") {
        setConnected(message.status === "connected" || message.status === "media-active");
        if (message.status === "error" && candidateIndex + 1 < candidates.length) {
          setStatus("El nodo " + selected.node.region + " rechazó la conexión; intentando la siguiente región medida…");
          setCandidateIndex((index) => index + 1);
        } else if (message.status === "error") {
          setError("No se pudo establecer una sesión SFU en las regiones disponibles. No se simulará una llamada conectada.");
          setStatus("Conexión no disponible");
        } else if (message.status === "connected") {
          setStatus("Conectado a " + selected.node.region + " · " + Math.round(selected.measuredRttMs) + " ms medidos.");
          setError("");
        } else if (message.status === "media-active") {
          setStatus("Audio/vídeo activos en " + selected.node.region + ".");
        } else if (message.status === "disconnected" || message.status === "left") {
          setConnected(false);
          setStatus("Desconectado de la sala.");
        }
      } else if (message.type === "citemesh.metrics" && message.sample) {
        setQuality(message.sample);
        if (message.sample.tier) setQualityTier(message.sample.tier);
        const now = Date.now();
        if (now - lastPersistedAt.current >= 10_000) {
          lastPersistedAt.current = now;
          void fetch("/api/v1/citemesh/telemetry", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              sampleId: crypto.randomUUID(),
              roomId,
              nodeId: selected.node.nodeId,
              sample: message.sample,
            }),
            keepalive: true,
          }).catch(() => {});
        }
      } else if (message.type === "citemesh.quality" && message.tier) {
        setQualityTier(message.tier);
      } else if (message.type === "citemesh.client-warning") {
        // Quality sampling is best-effort; the call should remain active if one sample fails.
        setStatus("Llamada activa; la última muestra de calidad no estuvo disponible.");
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [selected, selectedOrigin, join, roomId, candidateIndex, candidates.length]);

  if (loading || join?.room.roomId !== roomId) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">{status}</div>;
  }

  if (error && !selected) {
    return <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-950">No se puede iniciar la sala CITEMESH</h2>
      <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-900">{error}</p>
      <p className="mt-3 text-sm text-slate-600">Verifica el heartbeat de los nodos regionales, el origen HTTPS/WSS, la migración 0048 y el token de la sala.</p>
    </section>;
  }

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">CITEMESH · WebRTC nativo</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-950">{join?.room.title ?? "Sala multimedia"}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{status}</p>
          </div>
          <span className={"inline-flex w-fit rounded-full border px-3 py-1.5 text-xs font-semibold " + (connected ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-700")}>
            {connected ? "Señalización autenticada" : "Preparando conexión"}
          </span>
        </div>
        {selected && (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Región elegida</p>
              <p className="mt-1 font-semibold text-slate-900">{selected.node.region}</p>
              <p className="text-xs text-slate-500">RTT navegador → SFU: {Math.round(selected.measuredRttMs)} ms</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Calidad de envío</p>
              <p className="mt-1 font-semibold capitalize text-slate-900">{qualityTier ?? "balanceada"}</p>
              <p className="text-xs text-slate-500">RTT {quality?.rttMs === null || quality?.rttMs === undefined ? "—" : Math.round(quality.rttMs) + " ms"} · pérdida {quality?.packetLossPct === null || quality?.packetLossPct === undefined ? "—" : quality.packetLossPct.toFixed(2) + "%"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Credencial temporal</p>
              <p className="mt-1 font-semibold text-slate-900">1 hora máximo</p>
              <p className="text-xs text-slate-500">Se transporta con postMessage; no aparece en la URL.</p>
            </div>
          </div>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}

      {selected && selectedOrigin && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <iframe
            key={selected.node.nodeId}
            ref={iframeRef}
            src={selected.node.httpUrl + "/app"}
            title={"Sala CITEMESH en " + selected.node.region}
            allow="camera; microphone; autoplay; fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-same-origin"
            referrerPolicy="no-referrer"
            onLoad={() => {
              const joinToken = join?.token;
              if (!iframeRef.current || !selectedOrigin || !joinToken ||
                  initSentForNode.current.has(selected.node.nodeId)) return;
              // load fires after the regional module client has executed. This
              // recovers the init handshake if the child's first "ready" event
              // beat React's message-listener effect.
              initSentForNode.current.add(selected.node.nodeId);
              iframeRef.current.contentWindow?.postMessage({
                type: "citemesh.init",
          token: joinToken,
                roomId,
                region: {
                  nodeId: selected.node.nodeId,
                  region: selected.node.region,
                  wsUrl: selected.node.wsUrl,
                  measuredRttMs: selected.measuredRttMs,
                },
              }, selectedOrigin);
              setStatus("Token temporal entregado al nodo " + selected.node.nodeId + " por postMessage.");
            }}
            className="block h-[780px] w-full border-0"
          />
        </div>
      )}

      <p className="text-xs leading-5 text-slate-500">
        La vista regional es una aplicación CITEMESH del mismo origen del SFU. Los medios usan WebRTC y sólo se consideran activos después de la autenticación del nodo, la negociación DTLS/ICE y la publicación de pistas. Una sala puede seguir sin medios si el servidor se despliega sin puertos UDP accesibles.
      </p>
    </section>
  );
}
