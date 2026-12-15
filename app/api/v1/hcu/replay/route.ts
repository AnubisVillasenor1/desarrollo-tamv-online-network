import { z } from "zod";

import { replayHcuRequest, validateEvidenceOrder } from "@/lib/hcu/governance-spec";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  sequence: z.array(z.string().min(1).max(32)).min(1).max(64).optional(),
  events: z.array(z.object({
    kind: z.enum(["PRE_RECEIPT", "CLAIM", "EFFECT", "RESULT_RECEIPT"]),
  }).strict()).min(1).max(64).optional(),
}).strict().refine((v) => v.sequence || v.events, { message: "sequence or events required" });

/**
 * Validador determinista de maquina de estados / evidencia-antes-del-efecto.
 * Compute-only, sin DB ni efectos externos.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforceReadOnlyRateLimit(request, { scope: "hcu-replay", limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_000);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no valida.", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return apiError("Solicitud no valida: proporciona 'sequence' y/o 'events'.", 422);
  }

  return apiJson({
    success: true,
    data: {
      replay: parsed.data.sequence ? replayHcuRequest(parsed.data.sequence) : undefined,
      evidence: parsed.data.events ? validateEvidenceOrder(parsed.data.events) : undefined,
    },
  });
}
