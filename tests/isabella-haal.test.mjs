import test from "node:test";
import assert from "node:assert/strict";

import { PolicyAuthority, HAAL, EvidenceJournal, FEDERATIONS, MATURITY, checkModel, runDeterministicDecision } from "../lib/isabella/haal/core.ts";

const authority = new PolicyAuthority("0123456789abcdef0123456789abcdef");
const request = { traceId: "trace-12345", tenantId: "tenant1", federation: "F2", runtime: "F2-B", operation: "score", budget: { maxMemoryBytes: 1024, maxDurationMs: 1000 } };

test("HAAL: 14 polos federados", () => {
  assert.equal(Object.values(FEDERATIONS).flat().length, 14);
});

test("HAAL: score determinista", () => {
  const r = runDeterministicDecision({ type: "score", labels: ["a", "b", "c"], probabilities: [0, 0.5, 0.5] });
  assert.equal(r.expectedScore, 0.75); // (0*0 + 0.5*1 + 0.5*2)/2
});

test("HAAL: rechaza noul sin probabilidad (ausencia != cero)", () => {
  const r = runDeterministicDecision({ type: "noul", hypothesis: "X", supportProbability: null });
  assert.equal(r.status, "unknown");
});

test("HAAL: rechaza masa cero", () => {
  assert.throws(() => runDeterministicDecision({ type: "score", labels: ["a", "b"], probabilities: [0, 0] }));
});

test("HAAL: denegación sin política", async () => {
  const h = new HAAL({ authority });
  await assert.rejects(h.execute(request, null, { type: "score", labels: ["a", "b"], probabilities: [1, 0] }), (e) => e.code === "DENIED_POLICY");
});

test("HAAL: denegación entre tenants", async () => {
  const h = new HAAL({ authority });
  const policy = authority.issue({ ...request, tenantId: "other" });
  await assert.rejects(h.execute(request, policy, { type: "score", labels: ["a", "b"], probabilities: [1, 0] }), (e) => e.code === "DENIED_POLICY");
});

test("HAAL: ejecución + evidencia hash-chain", async () => {
  const journal = new EvidenceJournal();
  const h = new HAAL({ authority, journal });
  const policy = authority.issue(request);
  const r = await h.execute(request, policy, { type: "score", labels: ["a", "b"], probabilities: [0.2, 0.8] });
  assert.equal(r.status, "COMPLETED");
  assert.equal(r.result.topLabel, "b");
  assert.ok(journal.verify());
  assert.equal(journal.export().length, 1);
});

test("HAAL: sin backend no ejecuta", async () => {
  const h = new HAAL({ authority, backends: [] });
  await assert.rejects(h.execute(request, authority.issue(request), { type: "noul", hypothesis: "X", supportProbability: 0.5 }), (e) => e.code === "BACKEND_UNAVAILABLE");
});

import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

test("HAAL: journal persiste en disco y verifica cadena", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "haal-"));
  const file = path.join(dir, "journal.jsonl");
  const j1 = new EvidenceJournal({ filePath: file });
  const h = new HAAL({ authority, journal: j1 });
  const policy = authority.issue(request);
  await h.execute(request, policy, { type: "noul", hypothesis: "X", supportProbability: 0.7, evidenceIds: ["e1"] });
  const j2 = new EvidenceJournal({ filePath: file });
  assert.equal(j2.verify(), true);
  assert.equal(j2.export().length, 1);
});

test("HAAL: madurez v3.2 y manifiesto de modelo", () => {
  assert.deepEqual([...MATURITY], ["IDENTIFIED", "PROPOSED", "VERIFIED", "VALIDATED"]);
  const manifest = { id: "cpu-detect", sha256: "a".repeat(64), format: "DETERMINISTIC", license: "Apache-2.0" };
  assert.deepEqual(checkModel(manifest), manifest);
  assert.throws(() => checkModel({ ...manifest, sha256: "no-es-sha256" }), (e) => e.code === "MODEL_MANIFEST_INVALID");
  assert.throws(() => checkModel({ ...manifest, license: "" }), (e) => e.code === "MODEL_MANIFEST_INVALID");
  assert.throws(() => checkModel(null), (e) => e.code === "MODEL_MANIFEST_INVALID");
});
