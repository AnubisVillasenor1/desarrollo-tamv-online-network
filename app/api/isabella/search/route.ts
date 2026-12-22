import { z } from "zod";

import { loadCorpus } from "@/lib/isabella/api";
import { searchCorpus } from "@/lib/isabella/orion";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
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
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-search",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) return apiError("Consulta no válida. Usa entre 2 y 200 caracteres.", 422);

  const corpus = loadCorpus();
  if (!corpus) return apiError("El corpus local de Isabella no está disponible.", 503);

  const result = searchCorpus(corpus, {
    query: parsed.data.query,
    limit: parsed.data.limit ?? 5,
  });

  return apiJson({
    success: true,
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
  });
}
