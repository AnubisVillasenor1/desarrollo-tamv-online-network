import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const roomIdSchema = z.string().uuid();
const optionalMetric = (min: number, max: number) => z.number().finite().min(min).max(max).nullable().optional();

const telemetrySchema = z.object({
  sampleId: z.string().uuid(),
  roomId: roomIdSchema,
  nodeId: z.string().min(3).max(128).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u),
  sample: z.object({
    rttMs: optionalMetric(0, 60000),
    jitterMs: optionalMetric(0, 60000),
    packetLossPct: optionalMetric(0, 100),
    availableOutgoingBitrateBps: optionalMetric(0, 1_000_000_000),
    outgoingBitrateBps: optionalMetric(0, 1_000_000_000),
    videoFps: optionalMetric(0, 240),
    tier: z.enum(["low", "balanced", "high"]).optional(),
  }).strict(),
}).strict();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforcePublicRateLimit(request, {
    scope: "citemesh-media-telemetry",
    limit: 40,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return apiError("No fue posible comprobar la sesión.", 503);
  }
  if (!session?.user) return apiError("Inicia sesión para enviar telemetría de la llamada.", 401);

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    const status = error instanceof RequestBodyError && error.code === "payload_too_large" ? 413 : 400;
    return apiError(error instanceof Error ? error.message : "Solicitud no válida.", status);
  }
  const parsed = telemetrySchema.safeParse(body);
  if (!parsed.success) return apiError("El esquema de telemetría CITEMESH no es válido.", 422);

  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    const access = await client.query(
      \`SELECT r.room_id
         FROM public.citemesh_rooms r
         LEFT JOIN public.citemesh_room_members m
           ON m.room_id = r.room_id AND m.user_id = $2
        WHERE r.room_id = $1 AND r.status = 'active'
          AND (
            r.created_by = $2 OR m.user_id = $2
            OR r.visibility IN ('public','unlisted')
          )
        LIMIT 1\`,
      [parsed.data.roomId, session.user.id],
    );
    if (access.rowCount === 0) {
      await client.query("COMMIT");
      return apiError("No tienes acceso a esta sala activa.", 404);
    }
    const node = await client.query(
      \`SELECT region
         FROM public.citemesh_sfu_nodes
        WHERE node_id = $1
          AND health <> 'unhealthy'
          AND last_seen_at >= clock_timestamp() - interval '45 seconds'
        LIMIT 1\`,
      [parsed.data.nodeId],
    );
    if (node.rowCount === 0) {
      await client.query("COMMIT");
      return apiError("El nodo SFU ya no se considera vivo.", 409);
    }
    await client.query("COMMIT");

    const values = parsed.data.sample;
    try {
      await pool.query(
        \`INSERT INTO public.citemesh_media_quality_samples
          (node_id, room_id, user_id, rtt_ms, jitter_ms, packet_loss_pct,
           available_outgoing_bitrate_bps, outgoing_bitrate_bps, video_fps,
           quality_tier, source, region, sample_idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'client',$11,$12)
         ON CONFLICT (sample_idempotency_key) DO NOTHING\`,
        [
          parsed.data.nodeId,
          parsed.data.roomId,
          session.user.id,
          values.rttMs ?? null,
          values.jitterMs ?? null,
          values.packetLossPct ?? null,
          values.availableOutgoingBitrateBps ?? null,
          values.outgoingBitrateBps ?? null,
          values.videoFps ?? null,
          values.tier ?? null,
          node.rows[0].region,
          session.user.id + ":" + parsed.data.sampleId,
        ],
      );
    } catch {
      return apiError("No se pudo guardar la muestra de calidad de llamada.", 503);
    }

    return NextResponse.json({ success: true, data: { accepted: true, region: node.rows[0].region } }, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
    return apiError("El servicio de telemetría CITEMESH no está disponible.", 503);
  } finally {
    client.release();
  }
}
