import { buildCapabilities } from "@/lib/api/capabilities";
import { contractHeaders, elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { loadCorpus } from "@/lib/isabella/api";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Descubrimiento público y veraz de la API de METAVERSO TAMV: superficies
 * reales, clase de acceso, límites y estado de configuración por presencia
 * de variables. No expone valores ni certifica despliegue.
 */
export async function GET(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const limited = await enforcePublicRateLimit(request, {
    scope: "api-capabilities",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  const data = buildCapabilities(process.env, loadCorpus() !== null);
  return Response.json(
    { success: true, requestId, data },
    { status: 200, headers: contractHeaders(requestId, elapsedMs(started)) },
  );
}
