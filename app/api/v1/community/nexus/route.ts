import { apiError, apiJson } from "@/lib/http";
import {
  NEXUS_CANON,
  NEXUS_FEDERATIONS,
  NEXUS_MODULES,
  NEXUS_PROVENANCE,
  NEXUS_SPACES,
  filterNexusModules,
  nexusSummary,
  validateNexusFusion,
} from "@/lib/community/nexus-fusion";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Fusión Nexus legible por máquina: módulos, federaciones y espacios
 * adaptados desde OsoPanda1/metaversotamv4 con estado y pendientes honestos.
 * Falla cerrado si el registro viola sus invariantes.
 */
export async function GET(request: Request) {
  const limited = await enforcePublicRateLimit(request, {
    scope: "community-nexus",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const errors = validateNexusFusion();
  if (errors.length > 0) {
    return apiError("El registro Nexus no supera sus invariantes de honestidad.", 503);
  }

  const url = new URL(request.url);
  const category = url.searchParams.get("categoria") ?? undefined;
  const query = (url.searchParams.get("q") ?? "").slice(0, 120) || undefined;

  return apiJson({
    success: true,
    data: {
      schema: "tamv-community-nexus/v1",
      provenance: NEXUS_PROVENANCE,
      summary: nexusSummary(),
      modules: filterNexusModules(NEXUS_MODULES, { category, query }),
      federations: NEXUS_FEDERATIONS,
      spaces: NEXUS_SPACES,
      canon: NEXUS_CANON,
      limitations: [
        "Estado parcial o declarado: no prueba despliegue, presencia multiusuario, pagos ni certificación.",
        "El muro social de la fuente se sustituye por el foro persistente TAMV (/foro); no existe tabla paralela.",
        "Monetización gated hasta proveedor real y revisión jurídica/fiscal.",
      ],
    },
  });
}
