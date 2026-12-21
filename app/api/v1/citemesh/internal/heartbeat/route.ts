import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { resolveCitemeshSfuOrigins, validateCitemeshSfuEndpoint } from "@/lib/citemesh/sfu-origins";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_BODY_BYTES = 64 * 1024;
const CLOCK_SKEW_MS = 60_000;
const UUID_RE = /^[0-9a-f-]{36}$/iu;
const NODE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u;

const meshLinkSchema = z.object({
  nodeId: z.string().min(3).max(128).regex(NODE_ID_RE),
  connectedRooms: z.number().int().min(0).max(100000),
  latencyMs: z.number().min(0).max(60000).nullable(),
}).strict();

const heartbeatSchema = z.object({
  nodeId: z.string().min(3).max(128).regex(NODE_ID_RE),
  region: z.string().min(2).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/u),
  publicHttpUrl: z.string().url().max(2048),
  publicWsUrl: z.string().url().max(2048),
  version: z.string().min(1).max(64),
  health: z.enum(["healthy", "degraded", "unhealthy"]),
  activeRooms: z.number().int().min(0).max(100000),
  participants: z.number().int().min(0).max(1000000),
  producers: z.number().int().min(0).max(1000000),
  capacity: z.number().int().min(1).max(1000000),
  cpuPercent: z.number().min(0).max(100).nullable(),
  memoryPercent: z.number().min(0).max(100).nullable(),
  meshLinks: z.array(meshLinkSchema).max(32),
  meshLatency: z.record(z.string(), z.number().min(0).max(60000)),
  serverP95LatencyMs: z.number().min(0).max(60000).nullable(),
  packetLossPct: z.number().min(0).max(100).nullable(),
  telemetrySamples: z.number().int().min(0).max(100000000),
  startedAt: z.string().datetime({ offset: true }),
  lastErrorCode: z.string().max(128).regex(/^[A-Z0-9._:-]*$/u).nullable(),
}).strict();

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function signedRequestDigest(input: {
  method: string;
  pathname: string;
  timestamp: string;
  nonce: string;
  nodeId: string;
  rawBody: string;
  secret: string;
}): string {
  const bodyHash = createHash("sha256").update(input.rawBody, "utf8").digest("hex");
  const signed = [
    "CITEMESH:INTERNAL:V1",
    input.method.toUpperCase(),
    input.pathname,
    input.timestamp,
    input.nonce,
    input.nodeId,
    bodyHash,
  ].join("\n");
  return createHmac("sha256", input.secret).update(signed, "utf8").digest("hex");
}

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

async function readLimitedText(request: Request): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    totalBytes += part.value.byteLength;
    if (totalBytes > MAX_BODY_BYTES) {
      try { await reader.cancel(); } catch { /* body already cancelled */ }
      throw new Error("HEARTBEAT_BODY_TOO_LARGE");
    }
    chunks.push(Buffer.from(part.value));
  }
  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-citemesh-internal-heartbeat-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const secret = process.env.CITEMESH_CONTROL_PLANE_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return problem(503, "CITEMESH_MONITORING_NOT_CONFIGURED", "El secreto de monitorización no está configurado.");
  }

  let rawBody: string;
  try {
    rawBody = await readLimitedText(request);
  } catch {
    return problem(413, "HEARTBEAT_BODY_TOO_LARGE", "El heartbeat supera el límite permitido.");
  }

  const nodeId = request.headers.get("x-citemesh-node-id")?.trim() ?? "";
  const timestamp = request.headers.get("x-citemesh-timestamp")?.trim() ?? "";
  const nonce = request.headers.get("x-citemesh-nonce")?.trim() ?? "";
  const signature = request.headers.get("x-citemesh-signature")?.trim() ?? "";
  if (
    !NODE_ID_RE.test(nodeId) ||
    !/^\d{13}$/u.test(timestamp) ||
    !UUID_RE.test(nonce) ||
    !/^[0-9a-f]{64}$/u.test(signature)
  ) {
    return problem(401, "CITEMESH_HEARTBEAT_HEADERS_INVALID", "Las cabeceras de firma del nodo son inválidas.");
  }

  const now = Date.now();
  if (Math.abs(now - Number(timestamp)) > CLOCK_SKEW_MS) {
    return problem(401, "CITEMESH_HEARTBEAT_CLOCK_SKEW", "El timestamp del heartbeat está fuera de la ventana permitida.");
  }

  const pathname = new URL(request.url).pathname;
  const expectedSignature = signedRequestDigest({
    method: request.method,
    pathname,
    timestamp,
    nonce,
    nodeId,
    rawBody,
    secret,
  });
  if (!safeEqual(expectedSignature, signature)) {
    return problem(401, "CITEMESH_HEARTBEAT_SIGNATURE_INVALID", "La firma del heartbeat no es válida.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody) as unknown;
  } catch {
    return problem(400, "CITEMESH_HEARTBEAT_JSON_INVALID", "El heartbeat debe contener JSON válido.");
  }
  const parsed = heartbeatSchema.safeParse(parsedJson);
  if (!parsed.success || parsed.data.nodeId !== nodeId) {
    return problem(422, "CITEMESH_HEARTBEAT_SCHEMA_INVALID", "El heartbeat no coincide con el contrato operativo del nodo.");
  }
  const data = parsed.data;
  const originPolicy = resolveCitemeshSfuOrigins(process.env.CITEMESH_SFU_ORIGINS);
  if (!originPolicy.ok) {
    return problem(
      503,
      originPolicy.reason === "not_configured" ? "CITEMESH_SFU_ORIGINS_NOT_CONFIGURED" : "CITEMESH_SFU_ORIGINS_INVALID",
      "El registro regional está cerrado hasta configurar una lista válida de orígenes SFU HTTPS.",
    );
  }
  const endpoint = validateCitemeshSfuEndpoint(data.publicHttpUrl, data.publicWsUrl, originPolicy.origins);
  if (!endpoint.ok) {
    return endpoint.reason === "origin_not_allowed"
      ? problem(403, "CITEMESH_SFU_ORIGIN_NOT_ALLOWED", "El nodo anunció un origen SFU que no está aprobado por TAMV.")
      : problem(422, "CITEMESH_HEARTBEAT_PUBLIC_ENDPOINT_INVALID", "El nodo debe anunciar un origen HTTPS y un endpoint WSS /ws en el mismo host.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "DELETE FROM public.citemesh_sfu_heartbeat_nonces WHERE expires_at <= clock_timestamp()",
    );
    try {
      await client.query(
        `INSERT INTO public.citemesh_sfu_heartbeat_nonces (node_id, nonce, expires_at)
         VALUES ($1,$2,clock_timestamp() + interval '2 minutes')`,
        [nodeId, nonce],
      );
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        await client.query("ROLLBACK");
        return problem(409, "CITEMESH_HEARTBEAT_REPLAYED", "El nonce del heartbeat ya fue utilizado.");
      }
      throw error;
    }

    const write = await client.query(
      `INSERT INTO public.citemesh_sfu_nodes
        (node_id, region, public_http_url, public_ws_url, health, active_rooms,
         participants, capacity, producers, cpu_percent, memory_percent, mesh_links,
         mesh_latency, server_p95_latency_ms, packet_loss_pct, version, started_at,
         last_seen_at, last_error_code, updated_at)
       VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,
         to_timestamp($18::double precision / 1000),$19,clock_timestamp())
       ON CONFLICT (node_id) DO UPDATE SET
         region = EXCLUDED.region,
         public_http_url = EXCLUDED.public_http_url,
         public_ws_url = EXCLUDED.public_ws_url,
         health = EXCLUDED.health,
         active_rooms = EXCLUDED.active_rooms,
         participants = EXCLUDED.participants,
         capacity = EXCLUDED.capacity,
         producers = EXCLUDED.producers,
         cpu_percent = EXCLUDED.cpu_percent,
         memory_percent = EXCLUDED.memory_percent,
         mesh_links = EXCLUDED.mesh_links,
         mesh_latency = EXCLUDED.mesh_latency,
         server_p95_latency_ms = EXCLUDED.server_p95_latency_ms,
         packet_loss_pct = EXCLUDED.packet_loss_pct,
         version = EXCLUDED.version,
         started_at = EXCLUDED.started_at,
         last_seen_at = EXCLUDED.last_seen_at,
         last_error_code = EXCLUDED.last_error_code,
         updated_at = clock_timestamp()
       WHERE public.citemesh_sfu_nodes.last_seen_at <= EXCLUDED.last_seen_at
       RETURNING node_id, last_seen_at`,
      [
        data.nodeId,
        data.region,
        endpoint.httpOrigin,
        endpoint.wsEndpoint,
        data.health,
        data.activeRooms,
        data.participants,
        data.capacity,
        data.producers,
        data.cpuPercent,
        data.memoryPercent,
        JSON.stringify(data.meshLinks),
        JSON.stringify(data.meshLatency),
        data.serverP95LatencyMs,
        data.packetLossPct,
        data.version,
        data.startedAt,
        Number(timestamp),
        data.lastErrorCode,
      ],
    );
    if (write.rowCount === 0) {
      await client.query("ROLLBACK");
      return problem(409, "CITEMESH_HEARTBEAT_STALE", "Se descartó un heartbeat anterior al estado ya registrado.");
    }
    await client.query("COMMIT");
    return NextResponse.json({
      success: true,
      data: {
        nodeId: data.nodeId,
        region: data.region,
        acceptedAt: new Date().toISOString(),
        nextHeartbeatAfterMs: 15000,
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
    return problem(503, "CITEMESH_HEARTBEAT_PERSISTENCE_FAILED", "No se pudo persistir el estado regional.");
  } finally {
    client.release();
  }
}
