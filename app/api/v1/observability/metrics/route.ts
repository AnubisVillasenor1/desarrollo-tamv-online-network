import { z } from "zod";
import { apiJson, readJsonBody } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { getMetricSnapshot, metric } from "@/lib/observability/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const MetricSchema = z.object({
  name: z.string().min(1).max(64),
  value: z.number().finite(),
  attrs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-metrics-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "100");
  return apiJson({ ok: true, ...getMetricSnapshot(Number.isFinite(limit) ? limit : 100) }, 200);
}

export async function POST(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-metrics-post", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const body = await readJsonBody(request);
    const parsed = MetricSchema.safeParse(body);
    if (!parsed.success) return apiJson({ ok: false, error: "INVALID_METRIC" }, 422);
    metric(parsed.data.name, parsed.data.value, parsed.data.attrs as Record<string, string | number | boolean | null | undefined>);
    return apiJson({ ok: true, accepted: true }, 200);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "unsupported_media_type") return apiJson({ ok: false, error: "UNSUPPORTED_MEDIA_TYPE" }, 415);
    if (code === "invalid_json" || code === "invalid_utf8") return apiJson({ ok: false, error: "INVALID_JSON" }, 400);
    return apiJson({ ok: false, error: "INVALID_REQUEST" }, 400);
  }
}

