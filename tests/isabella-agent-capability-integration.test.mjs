import assert from "node:assert/strict";
import test from "node:test";
import { handleIsabellaRequest } from "../lib/isabella/api.ts";

const token = "tamv-internal-test-token-that-is-long-enough-0001";
const env = { TAMV_INTERNAL_API_TOKEN: token, NODE_ENV: "test" };
const corpus = { schemaVersion: 1, documents: [] };

test("ORION search passes the capability gate after internal authentication", async () => {
  const request = new Request("http://localhost/api/v1/isabella/orion/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: "TAMV governance" }),
  });
  const response = await handleIsabellaRequest(request, ["orion", "search"], {
    env,
    corpus,
    now: () => new Date("2026-12-13T00:00:00.000Z"),
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.success, true);
  assert.equal(payload.data.searchedDocuments, 0);
});

test("MNEMOS verification is guarded as evidence verification, not a write", async () => {
  const request = new Request("http://localhost/api/v1/isabella/mnemos/verify", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      entry: {
        category: "patrimonio", who: "test", what: "test", when: "2026-12-13",
        where: "test", why: "test", retention: "permanent", evidence: [], relatedIds: [],
        hash: "sha256:invalid", recordId: "mnemos:invalid",
      },
    }),
  });
  const response = await handleIsabellaRequest(request, ["mnemos", "verify"], {
    env,
    corpus,
    now: () => new Date("2026-12-13T00:00:00.000Z"),
  });
  const payload = await response.json();
  assert.equal(response.status, 422);
  assert.equal(payload.success, false);
  assert.equal(payload.data.ok, false);
});

test("MNEMOS record reads pass the explicit memory.read capability gate", async () => {
  const request = new Request("http://localhost/api/v1/isabella/mnemos/record/mnemos:missing", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  const response = await handleIsabellaRequest(request, ["mnemos", "record", "mnemos:missing"], {
    env,
    corpus,
    now: () => new Date("2026-12-13T00:00:00.000Z"),
  });
  const payload = await response.json();
  // A 404 proves the authenticated request passed the capability gate and
  // reached storage lookup; it does not imply that a record exists.
  assert.equal(response.status, 404);
  assert.equal(payload.error, "RECORD_NOT_FOUND");
});
