import test from "node:test";
import assert from "node:assert/strict";
import { BiblioGraphCoreV3, BiblioGraphError } from "../lib/isabella/biblio-graph/core-v3.ts";

function authorization(overrides = {}) {
  return {
    async authorize(input) {
      return {
        decisionId: "decision-1",
        principalId: input.principalId,
        resourceId: input.resourceId,
        action: input.action,
        permitted: true,
        policyVersion: input.expectedPolicyVersion,
        evaluatedAtIso: new Date().toISOString(),
        constraints: [],
        ...overrides,
      };
    },
  };
}
function entity(id, kind = "DOCUMENT") {
  return { id, kind, title: id, identifiers: [], language: "es", tags: [], provenanceIds: [], evidenceIds: [] };
}

test("new entities are always DISCOVERED and returned objects are defensive copies", async () => {
  const graph = new BiblioGraphCoreV3(authorization(), "policy-v1");
  const created = await graph.registerEntity("principal-1", entity("doc-1"));
  assert.equal(created.state, "DISCOVERED");
  created.tags.push("mutated");
  assert.deepEqual(graph.getEntity("doc-1").tags, []);
});

test("client-like denied decisions cannot write", async () => {
  const graph = new BiblioGraphCoreV3(authorization({ permitted: false }), "policy-v1");
  await assert.rejects(() => graph.registerEntity("principal-1", entity("doc-1")), (error) => error instanceof BiblioGraphError && error.code === "AUTHORIZATION_DENIED");
  assert.equal(graph.nodeCount, 0);
});

test("authorization decision bound to another resource is rejected", async () => {
  const graph = new BiblioGraphCoreV3(authorization({ resourceId: "attacker-resource" }), "policy-v1");
  await assert.rejects(() => graph.registerEntity("principal-1", entity("doc-1")), /frontera de autorización/);
});

test("scientific edges require evidence and compatible endpoint types", async () => {
  const graph = new BiblioGraphCoreV3(authorization(), "policy-v1");
  await graph.registerEntity("principal-1", entity("claim-1", "CLAIM"));
  await graph.registerEntity("principal-1", entity("paper-1", "PAPER"));
  await graph.registerEntity("principal-1", entity("evidence-1", "EVIDENCE"));
  await assert.rejects(() => graph.proposeEdge("principal-1", {
    sourceId: "paper-1", targetId: "claim-1", relation: "SUPPORTS", direction: "DIRECTED",
    weight: 0.9, evidenceIds: [], provenanceId: "prov-1",
  }), (error) => error instanceof BiblioGraphError && error.code === "EDGE_EVIDENCE_REQUIRED");
  await assert.rejects(() => graph.proposeEdge("principal-1", {
    sourceId: "paper-1", targetId: "claim-1", relation: "CITES", direction: "DIRECTED",
    weight: 0.9, evidenceIds: ["evidence-1"], provenanceId: "prov-1",
  }), (error) => error instanceof BiblioGraphError && error.code === "EDGE_TYPE_PAIR_INVALID");
  await assert.rejects(() => graph.proposeEdge("principal-1", {
    sourceId: "paper-1", targetId: "claim-1", relation: "GENERATED_BY", direction: "DIRECTED",
    weight: null, evidenceIds: [], provenanceId: "prov-1",
  }), (error) => error instanceof BiblioGraphError && error.code === "EDGE_RELATION_PAIR_UNDEFINED");
});

test("optimistic revision prevents stale promotion and VERIFIED needs evidence", async () => {
  const graph = new BiblioGraphCoreV3(authorization(), "policy-v1");
  await graph.registerEntity("principal-1", entity("claim-1", "CLAIM"));
  await assert.rejects(() => graph.promoteState("principal-1", "claim-1", "VERIFIED", 1), /exige referencias de evidencia/);
  const revised = await graph.promoteState("principal-1", "claim-1", "IDENTIFIED", 1);
  assert.equal(revised.temporal.revision, 2);
  await assert.rejects(() => graph.promoteState("principal-1", "claim-1", "DOCUMENTED", 1), (error) => error instanceof BiblioGraphError && error.code === "REVISION_CONFLICT");
  await graph.registerEntity("principal-1", entity("evidence-1", "EVIDENCE"));
  const documented = await graph.promoteState("principal-1", "claim-1", "DOCUMENTED", 2);
  assert.equal(documented.temporal.revision, 3);
  const anchored = await graph.promoteState("principal-1", "claim-1", "EVIDENCE_ANCHORED", 3, ["evidence-1"]);
  assert.equal(anchored.state, "EVIDENCE_ANCHORED");
  const verified = await graph.promoteState("principal-1", "claim-1", "VERIFIED", 4, ["evidence-1"]);
  assert.equal(verified.state, "VERIFIED");
});

test("audit events form a verifiable append-only hash chain", async () => {
  const graph = new BiblioGraphCoreV3(authorization(), "policy-v1");
  await graph.registerEntity("principal-1", entity("doc-1"));
  await graph.registerEntity("principal-1", entity("doc-2"));
  assert.deepEqual(graph.verifyAuditChain(), { valid: true, eventCount: 2 });
  const snapshot = graph.auditEvents;
  snapshot[0].action = "TAMPERED";
  assert.deepEqual(graph.verifyAuditChain(), { valid: true, eventCount: 2 });
});

test("policy version mismatch fails closed", async () => {
  const graph = new BiblioGraphCoreV3(authorization({ policyVersion: "policy-old" }), "policy-v1");
  await assert.rejects(() => graph.registerEntity("principal-1", entity("doc-1")), (error) => error instanceof BiblioGraphError && error.code === "POLICY_VERSION_MISMATCH");
});
