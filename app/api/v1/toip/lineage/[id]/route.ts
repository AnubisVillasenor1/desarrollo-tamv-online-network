import { handleToipRouteError, toipJson, toipProblem } from "@/lib/toip/http.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-toip-lineage-id-get",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;
  try {
    const { id } = await context.params;
    if (!id || id.length > 200) return toipProblem(400, "TOIP_RECORD_ID_INVALID", "record_id inválido.");
    const runtime = await getToipRuntime();
    const lineage = await runtime.service.lineage(id);
    if (lineage.status === "NOT_FOUND") {
      return toipJson(lineage, 404);
    }
    return toipJson(lineage);
  } catch (error) {
    return handleToipRouteError(error);
  }
}
