import { z } from "zod";

import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { elapsedMs, requestBodyErrorStatus, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { generateWithLocalLm, localLmStatus, perplexity } from "@/lib/isabella/lm/char-lm";
import { loadLocalLm } from "@/lib/isabella/lm/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Modelo de lenguaje propio de Isabella: estado y generación determinista.
 *
 * Usa el artefacto entrenado en el repositorio (char-ngram con backoff).
 * No requiere base de datos ni proveedor externo; falla cerrado si el
 * artefacto no está presente o está corrupto.
 */
const generateSchema = z.object({
  prompt: z.string().trim().min(1).max(200),
  maxChars: z.number().int().min(1).max(600).optional(),
  temperature: z.number().min(0.05).max(2).optional(),
  seed: z.number().int().nonnegative().max(0xffffffff).optional(),
}).strict();

export async function GET(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403, { requestId, code: "ORIGIN_NOT_AUTHORIZED" });
  const limited = await enforcePublicRateLimit(request, { scope: "isabella-local-lm-get", limit: 60, windowMs: 60_000 });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));
  const model = loadLocalLm();
  if (!model) return apiError("El modelo local de Isabella no está disponible.", 503, { requestId, code: "LOCAL_LM_UNAVAILABLE" });
  return apiJson({ success: true, requestId, data: localLmStatus(model) });
}

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const fail = (message: string, status: number, code: string) =>
    apiError(message, status, { requestId, code, durationMs: elapsedMs(started) });
  if (!isSameOriginRequest(request)) return fail("Origen no autorizado.", 403, "ORIGIN_NOT_AUTHORIZED");
  const limited = await enforcePublicRateLimit(request, { scope: "isabella-local-lm", limit: 20, windowMs: 60_000 });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  let body: unknown;
  try {
    body = await readJsonBody(request, 4_096);
  } catch (error) {
    const code = error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_REQUEST";
    return fail(error instanceof RequestBodyError ? error.message : "Solicitud no válida.",
      error instanceof RequestBodyError ? requestBodyErrorStatus(error.code) : 400, code);
  }
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) return fail("Solicitud no válida para el modelo local.", 422, "VALIDATION_FAILED");
  const model = loadLocalLm();
  if (!model) return fail("El modelo local de Isabella no está disponible.", 503, "LOCAL_LM_UNAVAILABLE");

  const result = generateWithLocalLm(model, parsed.data.prompt, {
    maxChars: parsed.data.maxChars,
    temperature: parsed.data.temperature,
    seed: parsed.data.seed,
  });
  return apiJson({
    success: true,
    requestId,
    data: {
      ...result,
      promptPerplexity: Number.isFinite(perplexity(model, parsed.data.prompt))
        ? Number(perplexity(model, parsed.data.prompt).toFixed(2))
        : null,
      note: "Generación estadística determinista de un modelo propio pequeño; no es un LLM fundacional.",
    },
  });
}
