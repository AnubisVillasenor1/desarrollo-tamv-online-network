import { contractHeaders, elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { loadCorpus } from "@/lib/isabella/api";
import { measureIsabellaStatus } from "@/lib/isabella/status";
import { getIsabellaWiringStatus } from "@/lib/isabella/orchestrator";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Readiness de Isabella: corpus local y latencia medida en proceso.
 * 503 sólo si el corpus no está disponible; la inferencia externa sin
 * claves se declara `not_configured` sin degradar los modos locales.
 * Incluye además estado de cableado/interconexión (UNVERIFIED).
 */
export async function GET(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-status",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  const status = measureIsabellaStatus(process.env);
  const corpus = loadCorpus(process.cwd());
  const wiring = getIsabellaWiringStatus({ env: process.env, corpus, now: new Date() });
  return Response.json(
    { success: status.status === "ready", requestId, data: { ...status, wiring } },
    {
      status: status.status === "ready" ? 200 : 503,
      headers: contractHeaders(requestId, elapsedMs(started)),
    },
  );
}
