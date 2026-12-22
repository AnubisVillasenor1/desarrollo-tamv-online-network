import { NextResponse } from "next/server";
import { z } from "zod";

import { authorizeEvolutionApi } from "@/lib/governance/evolution-api-auth";
import { readJsonBody, RequestBodyError } from "@/lib/http";
import {
  ackBookPiOutbox,
  failBookPiOutbox,
  leaseBookPiOutbox,
} from "@/lib/msr/v2/bookpi-outbox";
import { dispatchBookPiOutboxBatch } from "@/lib/msr/v2/bookpi-sink";
import { pool } from "@/lib/db";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function problem(status: number, code: string, detail: string): Response {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

const leaseSchema = z.object({
  workerId: z.string().trim().min(1).max(128),
  batchSize: z.number().int().min(1).max(100).optional(),
  leaseSeconds: z.number().int().min(5).max(3600).optional(),
}).strict();

const ackSchema = z.object({
  workerId: z.string().trim().min(1).max(128),
  eventId: z.string().min(1).max(256),
}).strict();

const failSchema = z.object({
  workerId: z.string().trim().min(1).max(128),
  eventId: z.string().min(1).max(256),
  error: z.string().max(4096).default("BookPI delivery failed"),
  retryDelaySeconds: z.number().int().min(1).max(3600).optional(),
}).strict();

const dispatchSchema = leaseSchema.extend({
  retryDelaySeconds: z.number().int().min(1).max(3600).optional(),
}).strict();

const actionSchema = z.enum(["lease", "ack", "fail", "dispatch"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> },
): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "v2-msr-federation-bookpi-outbox-action-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const configuredToken = process.env.TAMV_BOOKPI_OUTBOX_TOKEN;
  const auth = authorizeEvolutionApi(request.headers.get("authorization"), configuredToken);
  if (!auth.ok) {
    return auth.reason === "not_configured"
      ? problem(503, "BOOKPI_OUTBOX_NOT_CONFIGURED", "El token interno del outbox BookPI no está configurado.")
      : problem(401, "UNAUTHORIZED", "Token interno no válido.");
  }
  if (!process.env.DATABASE_URL) {
    return problem(503, "DATABASE_UNAVAILABLE", "La base de datos no está configurada.");
  }

  const { action: rawAction } = await context.params;
  const action = actionSchema.safeParse(rawAction);
  if (!action.success) return problem(404, "ACTION_NOT_FOUND", "Acción del outbox no reconocida.");

  let body: unknown;
  try {
    body = await readJsonBody(request, 16 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return problem(status, error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_BODY",
      error instanceof RequestBodyError ? error.message : "Se requiere JSON válido.");
  }

  try {
    if (action.data === "lease") {
      const parsed = leaseSchema.safeParse(body);
      if (!parsed.success) return problem(422, "BOOKPI_LEASE_SCHEMA_INVALID", "La solicitud de leasing no cumple el esquema.");
      const events = await leaseBookPiOutbox(pool, parsed.data);
      return NextResponse.json({ success: true, data: { count: events.length, events } }, { headers: NO_STORE });
    }

    if (action.data === "dispatch") {
      const parsed = dispatchSchema.safeParse(body);
      if (!parsed.success) return problem(422, "BOOKPI_DISPATCH_SCHEMA_INVALID", "La solicitud de despacho no cumple el esquema.");
      if (!process.env.BOOKPI_INTEGRITY_SECRET || process.env.BOOKPI_INTEGRITY_SECRET.length < 32) {
        return problem(503, "BOOKPI_INTEGRITY_SECRET_NOT_CONFIGURED", "El sello de integridad BookPI no está configurado.");
      }
      const result = await dispatchBookPiOutboxBatch(pool, parsed.data);
      return NextResponse.json({
        success: result.failed === 0,
        data: result,
        delivery: "POSTGRES_ATOMIC_BOOKPI_APPEND_AND_OUTBOX_ACK",
        note: "El evento BookPI y la confirmación del outbox se confirman o revierten en la misma transacción PostgreSQL.",
      }, {
        status: result.failed === 0 ? 200 : 207,
        headers: NO_STORE,
      });
    }

    if (action.data === "ack") {
      const parsed = ackSchema.safeParse(body);
      if (!parsed.success) return problem(422, "BOOKPI_ACK_SCHEMA_INVALID", "La confirmación no cumple el esquema.");
      const acknowledged = await ackBookPiOutbox(pool, parsed.data);
      return acknowledged
        ? NextResponse.json({ success: true, acknowledged: true }, { headers: NO_STORE })
        : problem(409, "BOOKPI_LEASE_NOT_ACKNOWLEDGED", "La concesión expiró o pertenece a otro worker.");
    }

    const parsed = failSchema.safeParse(body);
    if (!parsed.success) return problem(422, "BOOKPI_FAIL_SCHEMA_INVALID", "El registro de fallo no cumple el esquema.");
    const status = await failBookPiOutbox(pool, parsed.data);
    return NextResponse.json({ success: true, status }, { headers: NO_STORE });
  } catch (error) {
    const candidate = error as { code?: unknown; status?: unknown; message?: unknown };
    const status = typeof candidate?.status === "number" ? candidate.status : 503;
    const code = typeof candidate?.code === "string" ? candidate.code : "BOOKPI_OUTBOX_UNAVAILABLE";
    const detail = typeof candidate?.message === "string" ? candidate.message : "No fue posible operar el outbox BookPI.";
    return problem(status, code, detail);
  }
}
