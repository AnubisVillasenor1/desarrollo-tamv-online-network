import { z } from "zod";

import { findRelatedTopics } from "@/lib/forum/related";
import { answerQuestion, questionTerms } from "@/lib/isabella/answer";
import { loadCorpus } from "@/lib/isabella/api";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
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
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforceReadOnlyRateLimit(request, { scope: "isabella-ask", limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = askSchema.safeParse(body);
  if (!parsed.success) return apiError("Pregunta no válida. Usa entre 2 y 500 caracteres.", 422);

  const corpus = loadCorpus();
  if (!corpus) return apiError("El corpus local de Isabella no está disponible.", 503);

  const result = answerQuestion(corpus, parsed.data.question, parsed.data.previous_question);
  const relatedTopics = result.intent === "knowledge" || result.intent === "no_evidence"
    ? await findRelatedTopics(questionTerms(parsed.data.question).map((term) => term.word))
    : [];

  return apiJson({ success: true, data: { ...result, relatedTopics } });
}
