export type MetricAttrs = Record<string, string | number | boolean | null | undefined>;

export interface MetricPoint {
  name: string;
  value: number;
  attrs?: MetricAttrs;
  at: string;
}

const MAX_POINTS = 2000;
const points: MetricPoint[] = [];
const counters = new Map<string, number>();

function sanitizeName(name: string): string {
  const clean = name.replace(/[^A-Za-z0-9._\/-]/g, "_").slice(0, 64);
  return clean || "metric.invalid";
}

export function metric(name: string, value: number, attrs?: MetricAttrs): void {
  if (!Number.isFinite(value)) return;
  const point: MetricPoint = { name: sanitizeName(name), value, ...(attrs ? { attrs } : {}), at: new Date().toISOString() };
  points.push(point);
  if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);
}

export function increment(name: string, by = 1, attrs?: MetricAttrs): number {
  const key = sanitizeName(name);
  const next = (counters.get(key) ?? 0) + by;
  counters.set(key, next);
  metric(key, next, attrs);
  return next;
}

export function observeDuration(name: string, startedAtMs: number, attrs?: MetricAttrs): number {
  const ms = Math.max(0, Date.now() - startedAtMs);
  metric(name, ms, { ...attrs, unit: "ms" });
  return ms;
}

export function getMetricSnapshot(limit = 200) {
  const safe = Math.max(1, Math.min(MAX_POINTS, Math.floor(limit)));
  const byName: Record<string, { count: number; sum: number; min: number; max: number; last: number }> = {};
  for (const p of points) {
    const s = byName[p.name] ?? { count: 0, sum: 0, min: p.value, max: p.value, last: p.value };
    s.count += 1;
    s.sum += p.value;
    s.min = Math.min(s.min, p.value);
    s.max = Math.max(s.max, p.value);
    s.last = p.value;
    byName[p.name] = s;
  }
  return {
    schema: "tamv.observability.metrics.v1",
    generatedAt: new Date().toISOString(),
    totalPoints: points.length,
    counters: Object.fromEntries(counters.entries()),
    series: Object.entries(byName).map(([name, s]) => ({ name, ...s, avg: s.count ? s.sum / s.count : 0 })),
    recent: points.slice(-safe).reverse(),
  };
}

export function resetMetricsForTests(): void {
  points.length = 0;
  counters.clear();
}
