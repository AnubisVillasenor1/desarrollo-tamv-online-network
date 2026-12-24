import { handleToipRouteError, toipJson } from "@/lib/toip/http.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-toip-health-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;
  try {
    const runtime = await getToipRuntime();
    const entries = await runtime.service.store.size();
    return toipJson({
      status: "ok",
      protocol: "0.2",
      entries,
      persistence: runtime.persistence,
      operator: runtime.operator,
      bookpi: runtime.persistence === "postgres" ? "postgres" : "unavailable",
      anchor: runtime.persistence === "postgres" ? "postgres-append-only-anchor-journal" : "simulated",
    });
  } catch (error) {
    return handleToipRouteError(error);
  }
}
