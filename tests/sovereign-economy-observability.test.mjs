import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  CATALOG,
  REVENUE_CATALOG,
  EconomyError,
  calculateEconomics,
  classifyRevenue,
  getRevenueLine,
  splitRevenue,
} from "../lib/economy/catalog.ts";
import {
  ObservabilityBuffer,
  getMetricSnapshot,
  observeDuration,
  percentiles,
  resetMetricsForTests,
  safeLog,
  sanitizeAttributes,
  sanitizeMetricName,
} from "../lib/observability/metrics.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("TAMV sovereign economy catalog exposes the 40 proposed lines", () => {
  assert.equal(CATALOG.length, 40);
  assert.equal(REVENUE_CATALOG.length, 40);
  assert.equal(new Set(CATALOG.map((line) => line.id)).size, 40);
  assert.ok(CATALOG.every((line) => line.status === "proposed"));
  assert.deepEqual(getRevenueLine("marketplace.skills"), {
    id: "marketplace.skills",
    model: "marketplace",
    status: "proposed",
  });
  assert.equal(getRevenueLine("not.a.line"), null);
  assert.equal(getRevenueLine("../../etc/passwd"), null);
  const models = new Set(CATALOG.map((line) => line.model));
  for (const model of ["subscription", "usage", "license", "service", "membership", "sponsorship", "donation", "partnership", "marketplace", "investment", "grant"]) {
    assert.ok(models.has(model), `missing revenue model ${model}`);
  }
});

test("marketplace split is 25% TAMV / 75% creator and restricted models fail closed", () => {
  assert.deepEqual(splitRevenue(10001n, "marketplace"), { tamv: 2500n, creator: 7501n });
  assert.deepEqual(splitRevenue(10001n, "subscription"), { tamv: 10001n, creator: 0n });
  for (const model of ["donation", "grant", "investment"]) {
    assert.throws(() => splitRevenue(100n, model), (error) => error instanceof EconomyError && error.code === "SEPARATE_ACCOUNTING");
    assert.deepEqual(classifyRevenue(100n, model), { total: 100n, tamv: 0n, creator: 0n, restricted: 100n });
  }
  assert.throws(() => splitRevenue(-1n, "subscription"), (error) => error.code === "INVALID_AMOUNT");
  assert.throws(() => splitRevenue(100n, "unknown"), (error) => error.code === "INVALID_MODEL");
});

test("unit economics scenario uses integer minor units and computes operating result", () => {
  const result = calculateEconomics({
    fixedMinor: 10000n,
    lines: [
      { units: 10, priceMinor: 5000n, unitCostMinor: 1000n, paymentFeeMinor: 200n, model: "subscription" },
    ],
  });
  assert.deepEqual(result, {
    gross: 50000n,
    cost: 10000n,
    fees: 2000n,
    fixed: 10000n,
    contribution: 38000n,
    operating: 28000n,
  });
  assert.throws(
    () => calculateEconomics({ fixedMinor: -1n, lines: [] }),
    (error) => error.code === "INVALID_FIXED",
  );
  assert.throws(
    () => calculateEconomics({ fixedMinor: 0n, lines: [{ units: 1, priceMinor: 1n, unitCostMinor: 0n, paymentFeeMinor: 0n, model: "donation" }] }),
    (error) => error.code === "SEPARATE_ACCOUNTING",
  );
});

test("observability metrics are sanitized, bounded and expose P50/P75/P95/P99", () => {
  const buffer = new ObservabilityBuffer({ max: 2 });
  assert.equal(buffer.record("tamv.latency_ms", 10, { product: "Isabella", userId: "secret", token: "abc" }), true);
  assert.equal(buffer.record("tamv.latency_ms", 30, { product: "isabella" }), true);
  assert.equal(buffer.record("tamv.latency_ms", 20, { product: "isabella" }), true);
  assert.equal(buffer.record("1bad", 1), false);
  assert.equal(buffer.record("tamv.latency_ms", Number.NaN), false);

  const report = buffer.report("tamv.latency_ms");
  assert.deepEqual(report, { count: 2, sum: 50, p50: 20, p75: 30, p95: 30, p99: 30 });

  const snapshot = buffer.snapshot(10);
  assert.equal(snapshot.totalPoints, 2);
  assert.equal(snapshot.droppedPoints, 1);
  assert.equal(snapshot.series.length, 1);
  assert.equal(snapshot.series[0].p50, 20);
  assert.equal(snapshot.series[0].p95, 30);
  assert.deepEqual(snapshot.recent[0].attrs, { product: "isabella" });

  assert.deepEqual(sanitizeAttributes({ product: "Isabella Core", token: "abc", tier: "PRO" }), {
    product: "isabella_core",
    tier: "pro",
  });
  assert.equal(sanitizeAttributes({ product: "x".repeat(100) }).product.length, 40);
  assert.equal(sanitizeMetricName("TAMV.Latency_ms"), "tamv.latency_ms");
  assert.equal(sanitizeMetricName("1bad"), null);
  assert.deepEqual(percentiles([40, 10, 30, 20, 50]), { count: 5, sum: 150, p50: 30, p75: 40, p95: 50, p99: 50 });
  assert.deepEqual(percentiles([]), { count: 0, sum: 0, p50: 0, p75: 0, p95: 0, p99: 0 });
});

test("safeLog only serializes allowlisted fields and default metric helpers work", () => {
  const line = safeLog({ type: "webhook", code: "ok", trace: "abcdef0123456789", secret: "s3cr3t", email: "a@b.c" });
  assert.deepEqual(JSON.parse(line), { type: "webhook", code: "ok", trace: "abcdef0123456789" });
  assert.ok(!line.includes("s3cr3t"));
  assert.ok(!line.includes("a@b.c"));
  assert.equal(safeLog({ type: "bad type!", code: "x".repeat(100) }).includes("secret"), false);

  resetMetricsForTests();
  observeDuration("tamv.test.duration_ms", Date.now() - 5, { product: "test" });
  const snapshot = getMetricSnapshot(10);
  assert.equal(snapshot.schema, "tamv.observability.metrics.v1");
  assert.equal(snapshot.totalPoints, 1);
  assert.equal(snapshot.recent[0].attrs.unit, "ms");
  resetMetricsForTests();
});

test("migration 0073 and runtime routes persist economy and observability securely", () => {
  const migration = read("migrations/0073_sovereign_economy_observability.sql");
  for (const table of [
    "tamv_economy_ledger_entries",
    "tamv_economy_fixed_costs",
    "tamv_observability_metrics",
  ]) {
    assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}`));
  }
  assert.match(migration, /UNIQUE \(source, external_id\)/);
  assert.match(migration, /tamv_economy_ledger_split_math_chk/);
  assert.match(migration, /restricted_minor >= 0/);

  const webhook = read("app/api/webhooks/stripe/route.ts");
  assert.match(webhook, /buildStripeEconomyInput\(event, event\.data\.object as Record<string, unknown>\)/);
  assert.match(webhook, /recordRevenueEvent\(revenueInput\)/);
  assert.doesNotMatch(webhook, /transaction\.insert\(economyLedgerEntries\)/);
  assert.doesNotMatch(webhook, /prepareRevenueEntry/);
  assert.match(webhook, /outcome === "processed"/);
  assert.ok(webhook.indexOf("recordRevenueEvent(revenueInput)") > webhook.indexOf("await db.transaction("), "economy ledger must record post-commit");

  const economyRoute = read("app/api/v1/economy/route.ts");
  assert.match(economyRoute, /getAppRole\(session\.user\.id\)/);
  assert.match(economyRoute, /role !== "admin"/);
  assert.match(economyRoute, /isSameOriginRequest\(request\)/);

  const metricsRoute = read("app/api/v1/observability/metrics/route.ts");
  assert.match(metricsRoute, /persistMetricPoint/);
  assert.match(metricsRoute, /getPersistedMetricSummary/);
});
