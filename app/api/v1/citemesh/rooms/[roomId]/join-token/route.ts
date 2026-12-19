import { createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { apiError, isSameOriginRequest } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const TOKEN_ISSUER = "tamv-citemesh";
const TOKEN_AUDIENCE = "citemesh-sfu";
const ROOM_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

function parseAllowedSfuOrigins(): { origins: string[] } | { error: string } {
  const origins = new Set<string>();
  for (const part of (process.env.CITEMESH_SFU_ORIGINS ?? "").split(",")) {
    const value = part.trim();
    if (!value) continue;
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return { error: "CITEMESH_SFU_ORIGINS contiene una entrada inválida." };
    }
    if (parsed.protocol !== "https:" || parsed.origin !== value) {
      return { error: "CITEMESH_SFU_ORIGINS sólo admite orígenes HTTPS exactos, sin rutas ni credenciales." };
    }
    origins.add(parsed.origin);
  }
  return { origins: [...origins].sort() };
}

function signJoinToken(claims: Record<string, unknown>, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const unsigned = header + "." + payload;
  const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return unsigned + "." + signature;
}

type Context = { params: Promise<{ roomId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforcePublicRateLimit(request, {
    scope: "citemesh-room-join-token",
    limit: 20,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return apiError("No fue posible comprobar la sesión.", 503);
  }
  if (!session?.user) return apiError("Inicia sesión para unirte a una sala.", 401);

  const { roomId } = await context.params;
  if (!ROOM_ID_RE.test(roomId)) return apiError("Identificador de sala inválido.", 400);

  const secret = process.env.CITEMESH_JOIN_TOKEN_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return apiError("CITEMESH_JOIN_TOKEN_SECRET no está configurado en el control plane.", 503);
  }
  const allowedOrigins = parseAllowedSfuOrigins();
  if ("error" in allowedOrigins) return apiError(allowedOrigins.error, 503);
  if (allowedOrigins.origins.length === 0) {
    return apiError("CITEMESH_SFU_ORIGINS no está configurado en el control plane.", 503);
  }

  try {
    const lookup = await pool.query(
      `SELECT r.room_id, r.title, r.visibility, r.status, r.created_by,
              m.role AS member_role
         FROM public.citemesh_rooms r
         LEFT JOIN public.citemesh_room_members m
           ON m.room_id = r.room_id AND m.user_id = $2
        WHERE r.room_id = $1
        LIMIT 1`,
      [roomId, session.user.id],
    );
    const room = lookup.rows[0] as {
      room_id: string;
      title: string;
      visibility: string;
      status: string;
      created_by: string;
      member_role: string | null;
    } | undefined;
    if (!room || room.status !== "active") return apiError("La sala no existe o ya terminó.", 404);
    if (
      room.visibility === "private" &&
      room.created_by !== session.user.id &&
      room.member_role === null
    ) {
      return apiError("No tienes permiso para entrar en esta sala privada.", 404);
    }

    const nodeResult = await pool.query(
      `SELECT node_id, region, public_http_url, public_ws_url, health,
              active_rooms, participants, capacity, server_p95_latency_ms,
              packet_loss_pct, last_seen_at
         FROM public.citemesh_sfu_nodes
        WHERE last_seen_at >= clock_timestamp() - interval '45 seconds'
          AND health <> 'unhealthy'
          AND public_http_url = ANY($1::text[])
        ORDER BY region, node_id
        LIMIT 32`,
      [allowedOrigins.origins],
    );
    if (nodeResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: "CITEMESH_NO_LIVE_SFU_NODES",
        detail: "No hay nodos SFU con heartbeat reciente. La llamada no se simulará ni se enviará a un endpoint desconocido.",
      }, { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } });
    }

    const memberRole = room.created_by === session.user.id
      ? "owner"
      : room.member_role === "moderator" ? "moderator" : "participant";
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + 3600;
    const token = signJoinToken({
      iss: TOKEN_ISSUER,
      aud: TOKEN_AUDIENCE,
      sub: session.user.id,
      roomId,
      role: memberRole,
      jti: randomUUID(),
      iat: issuedAt,
      exp: expiresAt,
    }, secret);

    const regions = nodeResult.rows.map((node) => ({
      nodeId: node.node_id,
      region: node.region,
      httpUrl: node.public_http_url,
      wsUrl: node.public_ws_url,
      health: node.health,
      activeRooms: Number(node.active_rooms),
      participants: Number(node.participants),
      capacity: Number(node.capacity),
      p95ServerLatencyMs: node.server_p95_latency_ms === null ? null : Number(node.server_p95_latency_ms),
      packetLossPct: node.packet_loss_pct === null ? null : Number(node.packet_loss_pct),
      lastHeartbeatAt: new Date(node.last_seen_at).toISOString(),
    }));

    return NextResponse.json({
      success: true,
      data: {
        room: { roomId, title: room.title, role: memberRole },
        token,
        expiresAt: new Date(expiresAt * 1000).toISOString(),
        tokenTtlSeconds: 3600,
        regions,
        regionProbePath: "/healthz",
        clientPath: "/app",
        routing: "CLIENT_MEASURED_RTT_PLUS_NODE_LOAD",
        transport: "WEBRTC_SFU",
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" } });
  } catch {
    return apiError("No se pudo emitir el token CITEMESH. Comprueba que la migración 0048 esté aplicada.", 503);
  }
}
