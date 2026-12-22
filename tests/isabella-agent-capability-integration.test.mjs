import assert from "node:assert/strict";
import test from "node:test";
import { handleIsabellaRequest } from "../lib/isabella/api.ts";
import { evaluateCapability } from "../lib/isabella/agent-capability-policy.ts";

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

test("a capability denial blocks Isabella dispatch before its handler runs", async () => {
  let policyCalls = 0;
  const request = new Request("http://localhost/api/v1/isabella/mnemos/verify", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ entry: { malformed: true } }),
  });
  const response = await handleIsabellaRequest(request, ["mnemos", "verify"], {
    env,
    corpus,
    capabilityAuthorize: () => {
      policyCalls += 1;
      return {
        allowed: false,
        policyVersion: "tamv-agent-capability-policy/1.1.0",
        capability: "evidence.verify",
        reasonCode: "MISSING_SCOPE",
        reason: "The principal lacks one or more required scopes.",
        missingScopes: ["evidence:verify"],
      };
    },
  });
  assert.equal(policyCalls, 1);
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "CAPABILITY_POLICY_MISSING_SCOPE");
});

test("a signed-governance denial blocks the AI Gateway adapter", async () => {
  let generationCalls = 0;
  const request = new Request("http://localhost/api/v1/isabella/model/chat", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: "Summarize this request" }),
  });
  const response = await handleIsabellaRequest(request, ["model", "chat"], {
    env,
    corpus,
    governanceAuthorize: () => ({
      ok: false,
      status: 403,
      code: "LATAMV_GOVERNANCE_DENIED",
      reason: "No matching approval.",
    }),
    model: {
      config: { model: "gateway/test-model", maxOutputTokens: 128, timeoutMs: 1_000, reasoning: "off" },
      generate: async () => {
        generationCalls += 1;
        return { text: "should not be generated" };
      },
    },
  });
  assert.equal(response.status, 403);
  assert.equal(generationCalls, 0);
});

test("internal Isabella routes reject unauthenticated callers before dispatch", async () => {
  const request = new Request("http://localhost/api/v1/isabella/orion/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "TAMV governance" }),
  });
  const response = await handleIsabellaRequest(request, ["orion", "search"], {
    env,
    corpus,
    now: () => new Date("2026-12-13T00:00:00.000Z"),
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "UNAUTHORIZED");
});

test("capability policy fails closed for identity, scope, rollout, approval and environment", () => {
  const common = { grantedScopes: ["connector:invoke"], purpose: "approved-use", environment: "development" };
  assert.equal(evaluateCapability("knowledge.search", { ...common, authenticated: false }).reasonCode, "UNAUTHENTICATED");
  assert.equal(evaluateCapability("knowledge.search", { ...common, authenticated: true }).reasonCode, "MISSING_SCOPE");
  assert.equal(evaluateCapability("connector.invoke", { ...common, authenticated: true }).reasonCode, "DISABLED_BY_DEFAULT");
  assert.equal(evaluateCapability("connector.invoke", {
    ...common,
    authenticated: true,
    enabledCapabilities: ["connector.invoke"],
  }).reasonCode, "APPROVAL_REQUIRED");
  assert.equal(evaluateCapability("connector.invoke", {
    ...common,
    authenticated: true,
    environment: "production",
    enabledCapabilities: ["connector.invoke"],
    approvalGranted: true,
  }).reasonCode, "ENVIRONMENT_NOT_ALLOWED");
});

test("ORION rejects malformed filters and client authority instead of expanding a search", async () => {
  for (const bad of [{ scopes: [42] }, { tags: ["a", "a"] }, { limit: 21 }, { query: "" }, { governancePassed: true }]) {
    const request = new Request("http://localhost/api/v1/isabella/orion/search", {
      method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ query: "BookPI", ...bad }),
    });
    const response = await handleIsabellaRequest(request, ["orion", "search"], { env, corpus });
    assert.equal(response.status, 422);
  }
});

test("authenticated kernel validates telemetry and returns advisory Guardian modes only", async () => {
  async function call(body, route = "kernel/aesthetic", authorized = true) {
    return handleIsabellaRequest(new Request("http://localhost/api/v1/isabella/" + route, {
      method: "POST",
      headers: { "content-type": "application/json", ...(authorized ? { authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body),
    }), route.split("/"), { env, corpus });
  }
  const metrics = { errorRate: 0, latencyMs: 20 };
  const load = { cpuLoad: 0.8, requestPerSecond: 1000, latencyP95: 2000 };
  assert.equal((await call({ metrics }, "kernel/aesthetic", false)).status, 401);
  assert.equal((await (await call({ metrics })).json()).data.guardian, undefined);
  for (const [patch, mode] of [[{}, "NORMAL"], [{ cpuLoad: 0.9 }, "SAFE"], [{ latencyP95: 2001, cpuLoad: 1 }, "EMERGENCY"]]) {
    const { data } = await (await call({ metrics: { ...metrics, load: { ...load, ...patch } } })).json();
    assert.equal(data.guardian.mode, mode);
    assert.equal(data.guardian.grantsAuthority, false);
  }
  for (const invalid of [{ load: {} }, { errorRate: -1 }, { action: "allow" }, { load: { ...load, cpuLoad: 2 } }]) {
    assert.equal((await call({ metrics: { ...metrics, ...invalid } })).status, 422);
  }
  const node = { nodeId: "n", online: true, capacity: 1 };
  assert.equal((await call({ nodes: [node, node] }, "kernel/mesh")).status, 422);
  assert.equal((await call({ nodes: [null] }, "kernel/resonance")).status, 422);
  assert.equal((await call({ nodes: [{ id: "x", agent: "a", capability: "c", risk: "unknown" }] }, "pipeline/plan")).status, 422);
});
