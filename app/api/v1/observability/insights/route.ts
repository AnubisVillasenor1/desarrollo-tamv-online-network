import { apiJson } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { buildTamvInsights } from "@/lib/observability/tamv-insights";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-insights-get", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const data = await buildTamvInsights(process.env);
  return apiJson({ ok: true, ...data }, 200);
}
