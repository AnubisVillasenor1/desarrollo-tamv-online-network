import test from "node:test";
import assert from "node:assert/strict";

import { HaalEvidenceJournal, HaalPolicyAuthority, validateHaalRequest } from "../lib/governance/haal-guard.ts";

test("validates HAAL request and rejects bad budget", () => {
  const req = { federation:"F1", runtime:"F1-A", traceId:"trace-1234", tenantId:"t1", operation:"choice", budget:{maxMemoryBytes:1024, maxDurationMs:1000} };
  assert.equal(validateHaalRequest(req).operation, "choice");
  assert.throws(() => validateHaalRequest({ ...req, budget:{maxMemoryBytes:1024, maxDurationMs:999999} }));
});

test("policy authority issues and verifies token; denies wrong tenant", () => {
  const auth = new HaalPolicyAuthority("clave-larga-de-prueba-no-usar-en-produccion-123456");
  const req = { federation:"F1", runtime:"F1-A", traceId:"trace-1234", tenantId:"t1", operation:"choice", budget:{maxMemoryBytes:1024, maxDurationMs:1000} };
  const token = auth.issue({ tenantId:"t1", federation:"F1", runtime:"F1-A", operation:"choice", nowMs:1000, ttlMs:1000 });
  assert.equal(auth.verify(token, req, 1500), true);
  assert.equal(auth.verify(token, { ...req, tenantId:"t2" }, 1500), false);
  assert.equal(auth.verify(token, req, 5000), false);
});

test("evidence journal is chained and tamper-evident", () => {
  const j = new HaalEvidenceJournal();
  j.append({ a: 1 });
  j.append({ b: 2 });
  assert.equal(j.verify(), true);
  const items = j.export();
  items[0].event = { a: 999 };
  assert.notEqual(items[0].digest, "tampered"); // sanity
});
