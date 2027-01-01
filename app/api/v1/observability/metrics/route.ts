import { z } from "zod";
import { apiJson, readJsonBody } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { getMetricSnapshot, metric, sanitizeMetricName, type MetricAttrs } from "@/lib/observability/metrics";
import { getPersistedMetricSummary, persistMetricPoint } from "@/lib/observability/metric-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const attrValue = z.union([z.string().max(80), z.number().finite(), z.boolean(), z.null()]);

const MetricSchema = z.object({
  name: z.string().min(1).max(64),
  value: z.number().finite(),
  attrs: z.record(z.string(), attrValue)
    .refine((value) => Object.keys(value).length <= 12, { message: "too_many_attributes" })
    .refine((value) => Object.entries(value).every(([key, item]) => key.length <= 40 && (typeof item !== "string" || item.length <= 80)), { message: "attribute_too_long" })
    .optional(),
});

function boundedInteger(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw === null || !/^\d+$/u.test(raw)) return fallback;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-metrics-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const url = new URL(request.url);
  const limit = boundedInteger(url.searchParams.get("limit"), 100, 1, 500);
  const windowMinutes = boundedInteger(url.searchParams.get("windowMinutes"), 1_440, 1, 10_080);
  const persisted = await getPersistedMetricSummary({ windowMinutes, limit: 25 });
  return apiJson({ ok: true, ...getMetricSnapshot(limit), persisted }, 200);
}

export async function POST(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-metrics-post", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const body = await readJsonBody(request, 4_096);
    const parsed = MetricSchema.safeParse(body);
    if (!parsed.success) return apiJson({ ok: false, error: "INVALID_METRIC" }, 422);
    const cleanName = sanitizeMetricName(parsed.data.name);
    if (!cleanName || !metric(cleanName, parsed.data.value, parsed.data.attrs as MetricAttrs)) {
      return apiJson({ ok: false, error: "INVALID_METRIC" }, 422);
    }
    const persistence = await persistMetricPoint(cleanName, parsed.data.value, parsed.data.attrs as MetricAttrs);
    return apiJson({ ok: true, accepted: true, persisted: persistence.persisted }, 200);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "unsupported_media_type") return apiJson({ ok: false, error: "UNSUPPORTED_MEDIA_TYPE" }, 415);
    if (code === "invalid_json" || code === "invalid_utf8") return apiJson({ ok: false, error: "INVALID_JSON" }, 400);
    if (code === "payload_too_large") return apiJson({ ok: false, error: "PAYLOAD_TOO_LARGE" }, 413);
    return apiJson({ ok: false, error: "INVALID_REQUEST" }, 400);
  }
}
