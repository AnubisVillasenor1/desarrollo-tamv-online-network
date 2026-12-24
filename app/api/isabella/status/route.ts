import { contractHeaders, elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { measureIsabellaStatus } from "@/lib/isabella/status";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Readiness de Isabella: corpus local y latencia medida en proceso.
 * 503 sólo si el corpus no está disponible; la inferencia externa sin
 * claves se declara `not_configured` sin degradar los modos locales.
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
  return Response.json(
    { success: status.status === "ready", requestId, data: status },
    {
      status: status.status === "ready" ? 200 : 503,
      headers: contractHeaders(requestId, elapsedMs(started)),
    },
  );
}
