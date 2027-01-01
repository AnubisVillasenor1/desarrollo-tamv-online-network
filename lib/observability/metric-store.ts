import { pool } from "@/lib/db/pool.ts";
import { resolveDatabaseUrl } from "@/lib/db/database-url.ts";
import { sanitizeAttributes, sanitizeMetricName, type MetricAttrs } from "./metrics.ts";

export interface PersistMetricResult {
  persisted: boolean;
  reason?: "not_configured" | "invalid_metric" | "storage_unavailable";
}

export interface PersistedMetricSeries {
  name: string;
  count: number;
  sum: number;
  min: number;
  max: number;
  avg: number;
  p50: number;
  p75: number;
  p95: number;
  p99: number;
}

export type PersistedMetricSummary =
  | { available: true; windowMinutes: number; series: PersistedMetricSeries[] }
  | { available: false; reason: "not_configured" | "storage_unavailable"; windowMinutes: number; series: [] };

function boundedNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

export async function persistMetricPoint(
  name: string,
  value: number,
  attrs?: MetricAttrs,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<PersistMetricResult> {
  const cleanName = sanitizeMetricName(name);
  if (!cleanName || !Number.isFinite(value)) return { persisted: false, reason: "invalid_metric" };
  if (!resolveDatabaseUrl(env)) return { persisted: false, reason: "not_configured" };
  const cleanAttrs = sanitizeAttributes(attrs);
  try {
    await pool.query(
      `INSERT INTO public.tamv_observability_metrics (name, value, attrs)
       VALUES ($1, $2, $3::jsonb)`,
      [cleanName, value, JSON.stringify(cleanAttrs)],
    );
    return { persisted: true };
  } catch {
    return { persisted: false, reason: "storage_unavailable" };
  }
}

export async function getPersistedMetricSummary(
  options: { windowMinutes?: number; limit?: number; env?: Readonly<Record<string, string | undefined>> } = {},
): Promise<PersistedMetricSummary> {
  const windowMinutes = boundedNumber(options.windowMinutes ?? 1_440, 1_440, 1, 10_080);
  const limit = boundedNumber(options.limit ?? 50, 50, 1, 100);
  const env = options.env ?? process.env;
  if (!resolveDatabaseUrl(env)) {
    return { available: false, reason: "not_configured", windowMinutes, series: [] };
  }
  try {
    const result = await pool.query(
      `SELECT name,
              COUNT(*)::int AS count,
              COALESCE(SUM(value), 0)::float8 AS sum,
              COALESCE(MIN(value), 0)::float8 AS min,
              COALESCE(MAX(value), 0)::float8 AS max,
              COALESCE(AVG(value), 0)::float8 AS avg,
              COALESCE(percentile_cont(0.50) WITHIN GROUP (ORDER BY value), 0)::float8 AS p50,
              COALESCE(percentile_cont(0.75) WITHIN GROUP (ORDER BY value), 0)::float8 AS p75,
              COALESCE(percentile_cont(0.95) WITHIN GROUP (ORDER BY value), 0)::float8 AS p95,
              COALESCE(percentile_cont(0.99) WITHIN GROUP (ORDER BY value), 0)::float8 AS p99
         FROM public.tamv_observability_metrics
        WHERE recorded_at >= now() - ($1::int * interval '1 minute')
        GROUP BY name
        ORDER BY count DESC, name ASC
        LIMIT $2`,
      [windowMinutes, limit],
    );
    const series: PersistedMetricSeries[] = result.rows.map((row: Record<string, unknown>) => ({
      name: String(row.name),
      count: Number(row.count ?? 0),
      sum: Number(row.sum ?? 0),
      min: Number(row.min ?? 0),
      max: Number(row.max ?? 0),
      avg: Number(row.avg ?? 0),
      p50: Number(row.p50 ?? 0),
      p75: Number(row.p75 ?? 0),
      p95: Number(row.p95 ?? 0),
      p99: Number(row.p99 ?? 0),
    }));
    return { available: true, windowMinutes, series };
  } catch {
    return { available: false, reason: "storage_unavailable", windowMinutes, series: [] };
  }
}

/** Limpieza acotada para mantenimiento periódico; devuelve las filas eliminadas. */
export async function prunePersistedMetrics(
  retentionDays = 30,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<number> {
  if (!resolveDatabaseUrl(env)) return 0;
  const days = boundedNumber(retentionDays, 30, 1, 365);
  const result = await pool.query(
    "DELETE FROM public.tamv_observability_metrics WHERE recorded_at < now() - ($1::int * interval '1 day')",
    [days],
  );
  return Number(result.rowCount ?? 0);
}
