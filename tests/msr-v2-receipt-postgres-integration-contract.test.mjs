import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const script = await readFile(new URL("scripts/msr-v2-receipt-postgres-integration.mjs", root), "utf8");
const packageJson = JSON.parse(await readFile(new URL("package.json", root), "utf8"));

test("MSR v2 receipt integration is opt-in and rejects non-test databases", () => {
  assert.match(script, /TAMV_MSR_V2_INTEGRATION !== "1"/u);
  assert.match(script, /database name must contain a test marker/u);
  assert.match(script, /application_name: "tamv-msr-v2-receipt-integration"/u);
});

test("MSR v2 receipt integration exercises transactional recovery and concurrency", () => {
  for (const pattern of [
    /same-key replay returns cached response/u,
    /changed payload conflicts/u,
    /same key must be isolated by principal/u,
    /failOutbox: true/u,
    /concurrent same-key request must observe the committed response/u,
    /DELETE FROM public\.msr_outbox/u,
    /DELETE FROM public\.msr_receipts/u,
  ]) assert.match(script, pattern);
  assert.equal(packageJson.scripts["msr:v2:receipts:integration"], "node scripts/msr-v2-receipt-postgres-integration.mjs");
});
