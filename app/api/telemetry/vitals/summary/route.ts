import { pool } from "@/lib/db"
import { createSingleFlightTtlCache } from "@/lib/health"
import {
  classifyWebVital,
  WEB_VITAL_NAMES,
  type WebVitalName,
  type WebVitalRating,
} from "@/lib/observability/web-vitals"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const WINDOW_DAYS = 28
const SUMMARY_TTL_MS = 60_000

type SummaryRow = {
  metric: string
  samples: string | number
  p75: string | number | null
  good: string | number
  needs_improvement: string | number
  poor: string | number
  measured_at: string | Date | null
}

type MetricSummary = {
  metric: WebVitalName
  samples: number
  p75: number | null
  rating: WebVitalRating | null
  good: number
  needsImprovement: number
  poor: number
}

type VitalsSummary = {
  status: "measured" | "not_ready"
  windowDays: number
  metrics: MetricSummary[]
  measuredAt: string
}

const EMPTY_SUMMARY: VitalsSummary = {
  status: "not_ready",
  windowDays: WINDOW_DAYS,
  metrics: [],
  measuredAt: new Date().toISOString(),
}

function toNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function roundP75(name: WebVitalName, value: number): number {
  return name === "CLS" ? Math.round(value * 1_000) / 1_000 : Math.round(value)
}

async function measureSummary(): Promise<VitalsSummary> {
  const result = await pool.query<SummaryRow>(
    `SELECT metric, samples, p75, good, needs_improvement, poor, measured_at
       FROM public.web_vitals_p75_28d`,
  )

  const rows = new Map(result.rows.map((row) => [row.metric, row]))
  const metrics: MetricSummary[] = []

  for (const name of WEB_VITAL_NAMES) {
    const row = rows.get(name)
    if (!row) continue
    const p75 = row.p75 === null ? null : roundP75(name, toNumber(row.p75))
    metrics.push({
      metric: name,
      samples: Math.trunc(toNumber(row.samples)),
      p75,
      rating: p75 === null ? null : classifyWebVital(name, p75),
      good: Math.trunc(toNumber(row.good)),
      needsImprovement: Math.trunc(toNumber(row.needs_improvement)),
      poor: Math.trunc(toNumber(row.poor)),
    })
  }

  return {
    status: "measured",
    windowDays: WINDOW_DAYS,
    metrics,
    measuredAt: new Date().toISOString(),
  }
}

// Cache both success and failure briefly: a missing table (migration not applied)
// must not turn every page view into another failing query.
const getSummary = createSingleFlightTtlCache(async () => {
  try {
    return await measureSummary()
  } catch {
    return EMPTY_SUMMARY
  }
}, SUMMARY_TTL_MS)

/**
 * Anonymous 28-day p75 per Core Web Vital. Aggregated data is public and cacheable
 * at the edge; no user-level row is ever exposed.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "telemetry-vitals-summary-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const body = process.env.DATABASE_URL
    ? await getSummary()
    : {
        status: "not_configured" as const,
        windowDays: WINDOW_DAYS,
        metrics: [],
        measuredAt: new Date().toISOString(),
      }

  return Response.json(body, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
