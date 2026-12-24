import test from "node:test";
import assert from "node:assert/strict";
import {
  BookpiEvidenceRegistry,
  verifyBookpiEvidenceRecord,
} from "../lib/isabella/cognitive/bookpi-evidence-registry.ts";
import { evaluateTinaPolicy } from "../lib/isabella/cognitive/tina-policy.ts";
import { classifyTinaRequest } from "../lib/isabella/cognitive/tina-router.ts";
import { cognitiveDecisionToBookpiEvidence, cognitiveDecisionToBookpiRegistryInput } from "../lib/isabella/cognitive/bookpi-adapter.ts";

class MemoryEvidenceStore {
  records = new Map();
  async get(id) { return this.records.get(id) ?? null; }
  async putIfAbsent(record) {
    if (this.records.has(record.id)) return "exists";
    this.records.set(record.id, structuredClone(record));
    return "inserted";
  }
}
const evidence = {
  id: "doc:contract-1",
  kind: "document",
  source: "https://example.invalid/contract",
  title: "Contract test fixture",
  contentSha256: "a".repeat(64),
  createdAt: "2026-12-23T12:00:00.000Z",
  metadata: { sourceType: "fixture" },
};

test("BookPI registry registers, resolves and verifies a canonical digest", async () => {
  const store = new MemoryEvidenceStore();
  const registry = new BookpiEvidenceRegistry(store);
  const created = await registry.register(evidence);
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(verifyBookpiEvidenceRecord(created.value), true);
  const resolved = await registry.resolve(evidence.id);
  assert.equal(resolved.ok, true);
  const refs = await registry.verifyReferences([evidence.id]);
  assert.equal(refs.ok, true);
});

test("BookPI registry rejects invalid records, unknown references and identifier reuse", async () => {
  const store = new MemoryEvidenceStore();
  const registry = new BookpiEvidenceRegistry(store);
  assert.deepEqual(await registry.register({ ...evidence, contentSha256: "not-a-digest" }), { ok: false, code: "EVIDENCE_INVALID" });
  assert.deepEqual(await registry.resolve("missing:1"), { ok: false, code: "EVIDENCE_NOT_FOUND" });
  assert.equal((await registry.register(evidence)).ok, true);
  assert.deepEqual(await registry.register({ ...evidence, title: "different content under same id" }), { ok: false, code: "EVIDENCE_ID_CONFLICT" });
});

test("BookPI detects tampering after persistence", async () => {
  const store = new MemoryEvidenceStore();
  const registry = new BookpiEvidenceRegistry(store);
  assert.equal((await registry.register(evidence)).ok, true);
  const record = store.records.get(evidence.id);
  store.records.set(evidence.id, { ...record, title: "tampered" });
  assert.deepEqual(await registry.resolve(evidence.id), { ok: false, code: "EVIDENCE_DIGEST_MISMATCH" });
});

const policyBase = {
  requestId: "req-1",
  missionStatus: "planned",
  risk: "medium",
  action: "analyze",
  decisionErrors: [],
  evidenceRequired: false,
  evidenceRefs: [],
  evidenceRefsVerified: false,
  humanApproved: false,
  modelOutputRequestedAsAuthorization: false,
};

test("TINA permits analysis only, never authorizes an action", () => {
  const decision = evaluateTinaPolicy(policyBase);
  assert.equal(decision.outcome, "allow_analysis");
  assert.equal(decision.actionAuthorized, false);
  assert.match(decision.traceHash, /^[a-f0-9]{64}$/);
});

test("TINA denies missing, unverified or duplicate evidence and cognitive errors", () => {
  assert.equal(evaluateTinaPolicy({ ...policyBase, evidenceRequired: true }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({ ...policyBase, evidenceRefs: ["doc:1"] }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({ ...policyBase, evidenceRefs: ["doc:1", "doc:1"], evidenceRefsVerified: true }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({ ...policyBase, decisionErrors: ["choice:CHOICE_TIE"] }).outcome, "deny");
});

test("TINA denies model-as-authority and blocks critical side effects", () => {
  assert.equal(evaluateTinaPolicy({ ...policyBase, modelOutputRequestedAsAuthorization: true }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({ ...policyBase, risk: "critical", action: "delete", humanApproved: true }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({ ...policyBase, risk: "high", humanApproved: false }).outcome, "require_review");
});

test("TINA decision trace is deterministic and sensitive to policy input", () => {
  assert.equal(evaluateTinaPolicy(policyBase).traceHash, evaluateTinaPolicy({ ...policyBase }).traceHash);
  assert.notEqual(evaluateTinaPolicy(policyBase).traceHash, evaluateTinaPolicy({ ...policyBase, risk: "high" }).traceHash);
  assert.notEqual(evaluateTinaPolicy(policyBase).inputDigest, evaluateTinaPolicy({ ...policyBase, requestId: "req-2" }).inputDigest);
});


test("TINA classifies requested side effects before the policy gate and cannot downgrade risk", () => {
  assert.deepEqual(classifyTinaRequest({ intent: "summarize" }), { action: "analyze", risk: "medium" });
  assert.deepEqual(classifyTinaRequest({ requestedAction: "delete", risk: "low" }), { action: "delete", risk: "critical" });
  assert.deepEqual(classifyTinaRequest({ action: "publish", risk: "low" }), { action: "publish", risk: "high" });
  assert.deepEqual(classifyTinaRequest({ action: "read", risk: "critical" }), { action: "read", risk: "critical" });
  assert.deepEqual(classifyTinaRequest({ action: "run-shell-command" }), { action: "execute", risk: "critical" });
  assert.equal(evaluateTinaPolicy({
    ...policyBase,
    ...classifyTinaRequest({ requestedAction: "delete" }),
  }).outcome, "deny");
  assert.equal(evaluateTinaPolicy({
    ...policyBase,
    ...classifyTinaRequest({ requestedAction: "publish" }),
  }).outcome, "require_review");
});


test("BookPI registry fails closed without exposing persistence errors", async () => {
  const unavailableStore = {
    async get() { throw new Error("postgres://secret-host/private-db"); },
    async putIfAbsent() { throw new Error("postgres://secret-host/private-db"); },
  };
  const registry = new BookpiEvidenceRegistry(unavailableStore);
  assert.deepEqual(await registry.register(evidence), { ok: false, code: "EVIDENCE_STORE_UNAVAILABLE" });
  assert.deepEqual(await registry.resolve(evidence.id), { ok: false, code: "EVIDENCE_STORE_UNAVAILABLE" });
});

test("cognitive adapter emits the exact BookPI registry input contract", async () => {
  const record = {
    schema: "tamv.isabella.cognitive.decision.v1",
    requestId: "req-adapter-test",
    at: "2026-12-24T12:00:00.000Z",
    intent: "summarize",
    provider: null,
    images: [],
    choice: null,
    noul: null,
    score: null,
    inferenceText: null,
    evidenceRefs: [],
    sources: { choice: null, noul: null, score: null },
    authorization: { authorized: false, reason: "MODEL_OUTPUT_IS_NOT_AUTHORIZATION" },
    evidence: { required: false, imageHashes: [], decisionHash: "a".repeat(64) },
    errors: [],
  };
  const adapted = cognitiveDecisionToBookpiEvidence(record);
  assert.equal(adapted.ref, record.requestId);
  assert.equal(adapted.kind, "evidence");
  assert.equal(adapted.status, "declared");
  assert.equal(adapted.metadata.decisionHash, record.evidence.decisionHash);
  const registryInput = cognitiveDecisionToBookpiRegistryInput(record);
  assert.equal(registryInput.id, `decision:${record.evidence.decisionHash}`);
  assert.equal(registryInput.kind, "decision");
  assert.equal(registryInput.contentSha256, record.evidence.decisionHash);
  assert.equal(registryInput.createdAt, record.at);
  assert.equal(typeof registryInput.source, "string");
  assert.equal(typeof registryInput.title, "string");
  const registry = new BookpiEvidenceRegistry(new MemoryEvidenceStore());
  const registered = await registry.register(registryInput);
  assert.equal(registered.ok, true);
});

test("BookPI runtime does not initialize PostgreSQL when no database URL is configured", async () => {
  const { getBookpiEvidenceRegistry } = await import("../lib/isabella/cognitive/bookpi-runtime.ts");
  assert.equal(await getBookpiEvidenceRegistry({}), null);
});

test("BookPI runtime rejects a database URL that differs from the canonical process pool", async () => {
  const { getBookpiEvidenceRegistry } = await import("../lib/isabella/cognitive/bookpi-runtime.ts");
  assert.equal(await getBookpiEvidenceRegistry({ DATABASE_URL: "postgres://mismatch.invalid/database" }), null);
});
