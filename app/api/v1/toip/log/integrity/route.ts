import { handleToipRouteError, toipJson } from "@/lib/toip/http.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-toip-log-integrity-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;
  try {
    const runtime = await getToipRuntime();
    return toipJson(await runtime.service.integrity());
  } catch (error) {
    return handleToipRouteError(error);
  }
}
