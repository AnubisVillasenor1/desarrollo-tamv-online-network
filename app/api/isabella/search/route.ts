import { z } from "zod";

import { loadCorpus } from "@/lib/isabella/api";
import { searchCorpus } from "@/lib/isabella/orion";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { elapsedMs, requestBodyErrorStatus, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Búsqueda lexical pública sobre el corpus curado de Isabella.
 *
 * No requiere sesión, base de datos ni proveedor de modelo: lee el corpus
 * versionado (`data/isabella/corpus.json`) y devuelve extractos con su fuente.
 * Es recuperación determinista, no generación; los vacíos se declaran.
 */
const searchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  limit: z.number().int().min(1).max(8).optional(),
}).strict();

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const fail = (message: string, status: number, code: string) =>
    apiError(message, status, { requestId, code, durationMs: elapsedMs(started) });
  if (!isSameOriginRequest(request)) return fail("Origen no autorizado.", 403, "ORIGIN_NOT_AUTHORIZED");

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-search",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    const code = error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_REQUEST";
    return fail(error instanceof RequestBodyError ? error.message : "Solicitud no válida.",
      error instanceof RequestBodyError ? requestBodyErrorStatus(error.code) : 400, code);
  }

  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) return fail("Consulta no válida. Usa entre 2 y 200 caracteres.", 422, "VALIDATION_FAILED");

  const corpus = loadCorpus();
  if (!corpus) return fail("El corpus local de Isabella no está disponible.", 503, "ISABELLA_CORPUS_UNAVAILABLE");

  const result = searchCorpus(corpus, {
    query: parsed.data.query,
    limit: parsed.data.limit ?? 5,
  });

  return apiJson({
    success: true,
    requestId,
    data: {
      query: result.query,
      provenance: result.provenance,
      searched_documents: result.searchedDocuments,
      artifacts: result.artifacts.map((artifact) => ({
        id: artifact.artifactId,
        title: artifact.title,
        summary: artifact.summary,
        section: artifact.section ?? null,
        source: artifact.source,
        score: artifact.score,
        verified: artifact.verified,
      })),
      gaps: result.gaps.map((gap) => ({
        kind: gap.kind,
        detail: gap.detail,
        terms: gap.terms ?? [],
      })),
      limits: [
        "Recuperación lexical determinista sobre el corpus local; no es un modelo generativo.",
        "Cada extracto conserva su fuente; los términos no cubiertos se declaran y no se rellenan.",
        "No sustituye revisión humana ni certificación externa.",
      ],
    },
  }, 200, { requestId, durationMs: elapsedMs(started) });
}
