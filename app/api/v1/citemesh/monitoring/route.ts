import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { isSameOriginRequest } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function problem(status: number, code: string, detail: string): Response {
  return NextResponse.json({ type: "about:blank", title: code, status, code, detail }, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": "application/problem+json",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return problem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  const limited = await enforcePublicRateLimit(request, {
    scope: "citemesh-monitoring",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return problem(503, "SESSION_VERIFICATION_UNAVAILABLE", "No se pudo verificar la sesión.");
  }
  if (!session?.user) return problem(401, "AUTH_REQUIRED", "Inicia sesión para ver la monitorización.");
  let role: string;
  try {
    role = await getAppRole(session.user.id);
  } catch {
    return problem(503, "ROLE_LOOKUP_UNAVAILABLE", "No se pudo consultar el rol.");
  }
  if (role !== "admin") return problem(403, "CITEMESH_ADMIN_REQUIRED", "La consola de monitorización requiere rol admin.");

  try {
    const [nodeResult, qualityResult, roomResult] = await Promise.all([
      pool.query(
        \`SELECT node_id, region, public_http_url, public_ws_url, health,
                active_rooms, participants, capacity, producers, cpu_percent,
                memory_percent, mesh_links, mesh_latency, server_p95_latency_ms,
                packet_loss_pct, version, started_at, last_seen_at, last_error_code,
                (last_seen_at >= clock_timestamp() - interval '45 seconds') AS heartbeat_fresh
           FROM public.citemesh_sfu_nodes
          ORDER BY region, node_id\`,
      ),
      pool.query(
        \`SELECT region,
                count(*)::integer AS samples,
                percentile_cont(0.50) WITHIN GROUP (ORDER BY rtt_ms)
                  FILTER (WHERE rtt_ms IS NOT NULL) AS rtt_p50_ms,
                percentile_cont(0.95) WITHIN GROUP (ORDER BY rtt_ms)
                  FILTER (WHERE rtt_ms IS NOT NULL) AS rtt_p95_ms,
                percentile_cont(0.50) WITHIN GROUP (ORDER BY jitter_ms)
                  FILTER (WHERE jitter_ms IS NOT NULL) AS jitter_p50_ms,
                percentile_cont(0.95) WITHIN GROUP (ORDER BY jitter_ms)
                  FILTER (WHERE jitter_ms IS NOT NULL) AS jitter_p95_ms,
                percentile_cont(0.50) WITHIN GROUP (ORDER BY packet_loss_pct)
                  FILTER (WHERE packet_loss_pct IS NOT NULL) AS loss_p50_pct,
                percentile_cont(0.95) WITHIN GROUP (ORDER BY packet_loss_pct)
                  FILTER (WHERE packet_loss_pct IS NOT NULL) AS loss_p95_pct,
                percentile_cont(0.50) WITHIN GROUP (ORDER BY available_outgoing_bitrate_bps)
                  FILTER (WHERE available_outgoing_bitrate_bps IS NOT NULL) AS available_bitrate_p50_bps,
                count(*) FILTER (WHERE quality_tier = 'low')::integer AS low_tier_samples,
                count(*) FILTER (WHERE quality_tier = 'balanced')::integer AS balanced_tier_samples,
                count(*) FILTER (WHERE quality_tier = 'high')::integer AS high_tier_samples
           FROM public.citemesh_media_quality_samples
          WHERE sample_at >= clock_timestamp() - interval '30 minutes'
          GROUP BY region
          ORDER BY region\`,
      ),
      pool.query(
        \`SELECT count(*) FILTER (WHERE status = 'active')::integer AS active_rooms,
                count(*) FILTER (WHERE status = 'ended')::integer AS ended_rooms
           FROM public.citemesh_rooms\`,
      ),
    ]);

    const nowMs = Date.now();
    const nodes = nodeResult.rows.map((row) => {
      const heartbeatAt = new Date(row.last_seen_at).getTime();
      const heartbeatFresh = row.heartbeat_fresh === true && nowMs - heartbeatAt <= 45_000;
      return {
        nodeId: row.node_id,
        region: row.region,
        httpUrl: row.public_http_url,
        wsUrl: row.public_ws_url,
        reportedHealth: row.health,
        effectiveHealth: heartbeatFresh ? row.health : "unhealthy",
        heartbeatFresh,
        heartbeatAgeMs: Number.isFinite(heartbeatAt) ? Math.max(0, nowMs - heartbeatAt) : null,
        activeRooms: Number(row.active_rooms),
        participants: Number(row.participants),
        capacity: Number(row.capacity),
        producers: Number(row.producers),
        cpuPercent: row.cpu_percent === null ? null : Number(row.cpu_percent),
        memoryPercent: row.memory_percent === null ? null : Number(row.memory_percent),
        meshLinks: row.mesh_links,
        meshLatency: row.mesh_latency,
        serverP95LatencyMs: row.server_p95_latency_ms === null ? null : Number(row.server_p95_latency_ms),
        packetLossPct: row.packet_loss_pct === null ? null : Number(row.packet_loss_pct),
        version: row.version,
        startedAt: new Date(row.started_at).toISOString(),
        lastSeenAt: new Date(row.last_seen_at).toISOString(),
        lastErrorCode: row.last_error_code,
      };
    });

    const liveNodes = nodes.filter((node) => node.heartbeatFresh);
    const availableRooms = Number(roomResult.rows[0]?.active_rooms ?? 0);
    const activeRegionalRoomInstances = liveNodes.reduce((sum, node) => sum + node.activeRooms, 0);
    const activeParticipants = liveNodes.reduce((sum, node) => sum + node.participants, 0);
    const activeProducers = liveNodes.reduce((sum, node) => sum + node.producers, 0);
    const meshPeerLinks = liveNodes.reduce((sum, node) => {
      return sum + (Array.isArray(node.meshLinks)
        ? node.meshLinks.filter((link) => link && typeof link === "object" && (link as { connectedRooms?: unknown }).connectedRooms !== 0).length
        : 0);
    }, 0);

    const qualityByRegion = qualityResult.rows.map((row) => ({
      region: row.region ?? "unknown",
      samples: Number(row.samples),
      rttP50Ms: row.rtt_p50_ms === null ? null : Number(row.rtt_p50_ms),
      rttP95Ms: row.rtt_p95_ms === null ? null : Number(row.rtt_p95_ms),
      jitterP50Ms: row.jitter_p50_ms === null ? null : Number(row.jitter_p50_ms),
      jitterP95Ms: row.jitter_p95_ms === null ? null : Number(row.jitter_p95_ms),
      packetLossP50Pct: row.loss_p50_pct === null ? null : Number(row.loss_p50_pct),
      packetLossP95Pct: row.loss_p95_pct === null ? null : Number(row.loss_p95_pct),
      availableBitrateP50Bps: row.available_bitrate_p50_bps === null ? null : Number(row.available_bitrate_p50_bps),
      lowTierSamples: Number(row.low_tier_samples),
      balancedTierSamples: Number(row.balanced_tier_samples),
      highTierSamples: Number(row.high_tier_samples),
    }));

    return NextResponse.json({
      success: true,
      data: {
        generatedAt: new Date().toISOString(),
        staleAfterMs: 45_000,
        sampleWindowMinutes: 30,
        summary: {
          totalNodes: nodes.length,
          liveNodes: liveNodes.length,
          degradedNodes: liveNodes.filter((node) => node.effectiveHealth === "degraded").length,
          unhealthyOrStaleNodes: nodes.filter((node) => node.effectiveHealth === "unhealthy").length,
          availableRooms,
          activeRegionalRoomInstances,
          activeParticipants,
          activeProducers,
          meshPeerLinks,
          federatedMeshReady: liveNodes.length >= 2 && nodes.length === liveNodes.length &&
            nodes.every((node) => node.effectiveHealth !== "unhealthy") &&
            (activeRegionalRoomInstances === 0 || meshPeerLinks > 0),
        },
        nodes,
        qualityByRegion,
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return problem(503, "CITEMESH_MONITORING_PERSISTENCE_UNAVAILABLE", "No se pudo consultar la monitorización. Comprueba que la migración 0048 esté aplicada.");
  }
}
