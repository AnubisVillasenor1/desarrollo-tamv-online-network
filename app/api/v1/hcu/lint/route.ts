import { z } from "zod";

import { lintRequest, HCU_LIMITS } from "@/lib/hcu/hcu-service";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  text: z.string().min(1).max(HCU_LIMITS.maxLintChars),
}).strict();

/**
 * Linter determinista de afirmaciones HCU (sin LLM, sin DB).
 * No decide verdad; reporta formulaciones de riesgo segun reglas declaradas.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforceReadOnlyRateLimit(request, { scope: "hcu-lint", limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request, HCU_LIMITS.maxBodyBytes);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no valida.", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return apiError(`Solicitud no valida: se requiere 'text' (1-${HCU_LIMITS.maxLintChars} caracteres).`, 422);
  }

  const result = lintRequest(parsed.data);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ success: true, data: result.value });
}
