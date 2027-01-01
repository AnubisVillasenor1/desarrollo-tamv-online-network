export type MetricAttrs = Record<string, string | number | boolean | null | undefined>;

export interface MetricPoint {
  name: string;
  value: number;
  attrs?: Record<string, string>;
  at: string;
}

export interface MetricSeriesSummary {
  name: string;
  count: number;
  sum: number;
  min: number;
  max: number;
  last: number;
  avg: number;
  p50: number;
  p75: number;
  p95: number;
  p99: number;
}

export interface MetricReport {
  count: number;
  sum: number;
  p50: number;
  p75: number;
  p95: number;
  p99: number;
}

const MAX_POINTS = 5000;
const MAX_ATTR_VALUE_CHARS = 40;
const ALLOWED_ATTR_KEYS = new Set(["federation", "product", "tier", "outcome", "route", "pipeline", "unit"]);
const METRIC_NAME_PATTERN = /^[a-z][a-z0-9_.-]{1,62}$/u;
const TRACE_PATTERN = /^[a-f0-9-]{16,64}$/iu;

export function sanitizeAttributes(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!ALLOWED_ATTR_KEYS.has(key)) continue;
    let text: string;
    if (typeof value === "string") text = value;
    else if (typeof value === "number" && Number.isFinite(value)) text = String(value);
    else if (typeof value === "boolean") text = value ? "true" : "false";
    else continue;
    const clean = text.toLowerCase().replace(/[^a-z0-9_.-]/gu, "_").slice(0, MAX_ATTR_VALUE_CHARS);
    if (clean) output[key] = clean;
  }
  return output;
}

export function sanitizeMetricName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9_.-]/gu, "_").slice(0, 64);
  return METRIC_NAME_PATTERN.test(clean) ? clean : null;
}

/** Calcula percentiles por rango más cercano (ceil) sobre una lista ya ordenada. */
function percentileFromSorted(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1));
  return sorted[index] ?? 0;
}

export function percentiles(values: readonly number[]): MetricReport {
  const sorted = [...values].filter((value) => Number.isFinite(value)).sort((left, right) => left - right);
  const count = sorted.length;
  const sum = sorted.reduce((total, value) => total + value, 0);
  return {
    count,
    sum,
    p50: percentileFromSorted(sorted, 0.5),
    p75: percentileFromSorted(sorted, 0.75),
    p95: percentileFromSorted(sorted, 0.95),
    p99: percentileFromSorted(sorted, 0.99),
  };
}

interface InternalPoint {
  name: string;
  value: number;
  attrs?: Record<string, string>;
  atMs: number;
}

export class ObservabilityBuffer {
  private readonly max: number;
  private readonly events: InternalPoint[] = [];
  private readonly counters = new Map<string, number>();
  private dropped = 0;

  constructor(options: { max?: number } = {}) {
    const requested = Number.isInteger(options.max) && (options.max ?? 0) > 0 ? options.max as number : MAX_POINTS;
    this.max = Math.min(requested, 50_000);
  }

  record(name: string, value: number, attrs?: MetricAttrs): boolean {
    const cleanName = sanitizeMetricName(name);
    if (!cleanName || !Number.isFinite(value)) return false;
    const cleanAttrs = sanitizeAttributes(attrs);
    this.events.push({
      name: cleanName,
      value,
      ...(Object.keys(cleanAttrs).length > 0 ? { attrs: cleanAttrs } : {}),
      atMs: Date.now(),
    });
    if (this.events.length > this.max) {
      const excess = this.events.length - this.max;
      this.events.splice(0, excess);
      this.dropped += excess;
    }
    return true;
  }

  increment(name: string, by = 1, attrs?: MetricAttrs): number {
    const cleanName = sanitizeMetricName(name) ?? "metric.invalid";
    const next = (this.counters.get(cleanName) ?? 0) + (Number.isFinite(by) ? by : 0);
    this.counters.set(cleanName, next);
    this.record(cleanName, next, attrs);
    return next;
  }

  report(name: string): MetricReport {
    const cleanName = sanitizeMetricName(name);
    if (!cleanName) return percentiles([]);
    return percentiles(this.events.filter((event) => event.name === cleanName).map((event) => event.value));
  }

  snapshot(limit = 200) {
    const safe = Math.max(1, Math.min(MAX_POINTS, Math.floor(Number.isFinite(limit) ? limit : 200)));
    const byName = new Map<string, number[]>();
    for (const event of this.events) {
      const values = byName.get(event.name);
      if (values) values.push(event.value);
      else byName.set(event.name, [event.value]);
    }
    const series: MetricSeriesSummary[] = [...byName.entries()].map(([name, values]) => {
      const stats = percentiles(values);
      return {
        name,
        count: stats.count,
        sum: stats.sum,
        min: values.length ? Math.min(...values) : 0,
        max: values.length ? Math.max(...values) : 0,
        last: values.length ? values[values.length - 1] : 0,
        avg: stats.count ? stats.sum / stats.count : 0,
        p50: stats.p50,
        p75: stats.p75,
        p95: stats.p95,
        p99: stats.p99,
      };
    });
    series.sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
    return {
      schema: "tamv.observability.metrics.v1" as const,
      generatedAt: new Date().toISOString(),
      totalPoints: this.events.length,
      droppedPoints: this.dropped,
      maxPoints: this.max,
      counters: Object.fromEntries(this.counters.entries()),
      series,
      recent: this.events.slice(-safe).reverse().map((event) => ({
        name: event.name,
        value: event.value,
        ...(event.attrs ? { attrs: event.attrs } : {}),
        at: new Date(event.atMs).toISOString(),
      })),
    };
  }

  reset(): void {
    this.events.length = 0;
    this.counters.clear();
    this.dropped = 0;
  }
}

const defaultBuffer = new ObservabilityBuffer({ max: MAX_POINTS });

export function metric(name: string, value: number, attrs?: MetricAttrs): boolean {
  return defaultBuffer.record(name, value, attrs);
}

export function increment(name: string, by = 1, attrs?: MetricAttrs): number {
  return defaultBuffer.increment(name, by, attrs);
}

export function observeDuration(name: string, startedAtMs: number, attrs?: MetricAttrs): number {
  const ms = Math.max(0, Date.now() - startedAtMs);
  metric(name, ms, { ...attrs, unit: "ms" });
  return ms;
}

export function getMetricSnapshot(limit = 200) {
  return defaultBuffer.snapshot(limit);
}

export function resetMetricsForTests(): void {
  defaultBuffer.reset();
}

/** Log seguro por lista permitida: nunca serializa campos arbitrarios del evento. */
export function safeLog(event: unknown): string {
  const source = event && typeof event === "object" ? (event as Record<string, unknown>) : {};
  const type = String(source.type ?? "event").replace(/[^a-zA-Z0-9_.-]/gu, "_").slice(0, 48) || "event";
  const code = String(source.code ?? "").replace(/[^a-zA-Z0-9_.:-]/gu, "_").slice(0, 48);
  const trace = typeof source.trace === "string" && TRACE_PATTERN.test(source.trace) ? source.trace : undefined;
  return JSON.stringify({ type, ...(code ? { code } : {}), ...(trace ? { trace } : {}) });
}
