import { getPublicProjects, PublicCollectionLimitError } from "@/lib/research/queries"
import { apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-research-projects-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const projects = await getPublicProjects()
    return apiJson({
      version: "1.0",
      records: projects.map(({ id, slug, category, titleEs, titleEn, subtitleEs, subtitleEn, descriptionEs, descriptionEn, maturity, limitsEs, limitsEn, sourceUrl, sourceCommit, license, verificationStatus, updatedAt }) => ({
        id,
        slug,
        category,
        title: { es: titleEs, en: titleEn },
        subtitle: { es: subtitleEs, en: subtitleEn },
        description: { es: descriptionEs, en: descriptionEn },
        maturity,
        limits: { es: limitsEs, en: limitsEn },
        provenance: { sourceUrl, sourceCommit, license, verificationStatus, updatedAt },
      })),
      note: "La madurez y verificación corresponden al registro documentado; no certifican despliegue, seguridad o impacto.",
    })
  } catch (error) {
    if (error instanceof PublicCollectionLimitError) {
      return apiJson({ error: "El catálogo supera el límite operativo; no se devuelve una lista truncada.", code: "public_collection_limit_exceeded" }, 503)
    }
    return apiJson({ error: "El catálogo de proyectos no está disponible." }, 503)
  }
}
