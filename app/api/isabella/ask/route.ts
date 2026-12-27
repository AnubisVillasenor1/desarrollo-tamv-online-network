import { z } from "zod";

import { findRelatedTopics } from "@/lib/forum/related";
import { answerQuestion, questionTerms } from "@/lib/isabella/answer";
import { loadCorpus } from "@/lib/isabella/api";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { elapsedMs, requestBodyErrorStatus, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Conversación local con Isabella: respuestas extractivas con fuentes.
 *
 * Sin sesión, sin proveedor de modelo y sin guardar la conversación. Sigue
 * disponible aunque PostgreSQL falle; sólo se pierden los temas relacionados.
 */
const askSchema = z.object({
  question: z.string().trim().min(2).max(500),
  previous_question: z.string().trim().max(500).optional(),
}).strict();

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const fail = (message: string, status: number, code: string) =>
    apiError(message, status, { requestId, code, durationMs: elapsedMs(started) });
  if (!isSameOriginRequest(request)) return fail("Origen no autorizado.", 403, "ORIGIN_NOT_AUTHORIZED");

  const limited = await enforceReadOnlyRateLimit(request, { scope: "isabella-ask", limit: 30, windowMs: 60_000 });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    const code = error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_REQUEST";
    return fail(error instanceof RequestBodyError ? error.message : "Solicitud no válida.",
      error instanceof RequestBodyError ? requestBodyErrorStatus(error.code) : 400, code);
  }
  const parsed = askSchema.safeParse(body);
  if (!parsed.success) return fail("Pregunta no válida. Usa entre 2 y 500 caracteres.", 422, "VALIDATION_FAILED");

  const corpus = loadCorpus();
  if (!corpus) return fail("El corpus local de Isabella no está disponible.", 503, "ISABELLA_CORPUS_UNAVAILABLE");

  const result = answerQuestion(corpus, parsed.data.question, parsed.data.previous_question);
  const relatedTopics = result.intent === "knowledge" || result.intent === "no_evidence"
    ? await findRelatedTopics(questionTerms(parsed.data.question).map((term) => term.word))
    : [];

  return apiJson({ success: true, requestId, data: { ...result, relatedTopics } }, 200,
    { requestId, durationMs: elapsedMs(started) });
}
