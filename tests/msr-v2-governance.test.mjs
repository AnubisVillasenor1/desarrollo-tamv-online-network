import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  IdempotencyRegistry,
  MSR_CANONICALIZATION,
  MsrProblem,
  assertIdempotent,
  createOperation,
  evaluatePolicy,
  sealPolicy,
  transitionOperation,
  verifyOperationEvents,
} from "../lib/msr/v2/index.ts";

const NOW = new Date("2026-11-30T12:00:00.000Z");
const REQUEST_DIGEST = `sha256:${"d".repeat(64)}`;

function keypair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    public: publicKey.export({ type: "spki", format: "pem" }).toString(),
    private: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

const policySigner = keypair();
const outsider = keypair();
const keys = {
  keys: [
    { key_id: "policy-1", algorithm: "Ed25519", public_key: policySigner.public, status: "active" },
  ],
};

function draft(overrides = {}) {
  return {
    policy_id: "MSR-POLICY-OPERATIONS",
    version: "2.0.0",
    status: "ACTIVE",
    effective_at: "2026-01-01T00:00:00.000Z",
    expires_at: null,
    decision_class: "D0",
    scope: { tenants: ["*"], operation_types: ["*"] },
    requires: {},
    default_action: "ALLOW",
    rules: [],
    canonicalization: MSR_CANONICALIZATION,
    ...overrides,
  };
}

function sealed(overrides = {}, signer = policySigner) {
  return sealPolicy(draft(overrides), { key_id: "policy-1", private_key: signer.private });
}

const baseContext = {
  tenant_id: "t1",
  operation_type: "REGISTER_RECORD",
  risk_score: 10,
  proposed_by: "alice",
  approved_by: ["bob", "carol"],
};

function evaluate(policy, context = baseContext) {
  return evaluatePolicy(policy, context, { now: NOW, keys });
}

test("una política D0 sin coincidencias aplica default_action", () => {
  const result = evaluate(sealed());
  assert.equal(result.applicable, true);
  assert.equal(result.action, "ALLOW");
  assert.equal(result.requires_human_approval, false);
});

test("una regla de riesgo exige aprobación humana", () => {
  const policy = sealed({
    rules: [
      {
        rule_id: "R001",
        priority: 1,
        condition: { field: "operation.risk_score", op: "gte", value: 70 },
        action: "REQUIRE_HUMAN_APPROVAL",
        reason: "Riesgo alto.",
      },
    ],
  });
  assert.equal(evaluate(policy).action, "ALLOW");
  const risky = evaluate(policy, { ...baseContext, risk_score: 80 });
  assert.equal(risky.action, "REQUIRE_HUMAN_APPROVAL");
  assert.deepEqual(risky.matched_rules, ["R001"]);
  assert.ok(risky.reasons.some((reason) => reason.includes("Riesgo alto")));
});

test("la precedencia elige la acción más restrictiva", () => {
  const policy = sealed({
    rules: [
      { rule_id: "A", priority: 1, condition: { field: "operation.risk_score", op: "gte", value: 0 }, action: "ALLOW" },
      { rule_id: "B", priority: 2, condition: { field: "operation.risk_score", op: "gte", value: 5 }, action: "REQUIRE_MANUAL_REVIEW" },
      { rule_id: "C", priority: 3, condition: { field: "operation.risk_score", op: "gte", value: 50 }, action: "DENY" },
    ],
  });
  assert.equal(evaluate(policy, { ...baseContext, risk_score: 60 }).action, "DENY");
  assert.equal(evaluate(policy, { ...baseContext, risk_score: 10 }).action, "REQUIRE_MANUAL_REVIEW");
});

test("D2/D3 no pueden quedar en ALLOW", () => {
  const result = evaluate(sealed({ decision_class: "D2" }));
  assert.equal(result.action, "REQUIRE_HUMAN_APPROVAL");
  assert.equal(result.requires_human_approval, true);
});

test("el proponente no puede autoaprobar", () => {
  const result = evaluate(sealed({ decision_class: "D2" }), {
    ...baseContext,
    approved_by: ["alice", "bob"],
  });
  assert.equal(result.action, "DENY");
  assert.ok(result.failures.includes("SELF_APPROVAL"));
});

test("separate_approver exige un segundo aprobador", () => {
  const policy = sealed({ requires: { separate_approver: true } });
  const result = evaluate(policy, { ...baseContext, approved_by: ["bob"] });
  assert.equal(result.action, "REQUIRE_ADDITIONAL_SIGNATURE");
});

test("una política sustituida, caducada o sin firma se rechaza", () => {
  assert.equal(evaluate(sealed({ status: "SUPERSEDED" })).failures[0], "POLICY_SUPERSEDED");
  assert.equal(
    evaluate(sealed({ effective_at: "2026-01-01T00:00:00.000Z", expires_at: "2026-06-01T00:00:00.000Z" })).failures[0],
    "POLICY_EXPIRED",
  );
  const unsigned = { ...sealed(), signature_set: [] };
  assert.equal(evaluate(unsigned).action, "DENY");
  assert.ok(evaluate(unsigned).failures.includes("POLICY_UNSIGNED"));
});

test("un digest o una firma incorrectos invalidan la política", () => {
  const tampered = sealed({
    rules: [{ rule_id: "R", condition: { field: "operation.risk_score", op: "gte", value: 0 }, action: "DENY" }],
  });
  tampered.rules = [];
  const result = evaluate(tampered);
  assert.equal(result.action, "DENY");
  assert.ok(result.failures.includes("POLICY_INVALID"));

  const forged = sealPolicy(draft(), { key_id: "policy-1", private_key: outsider.private });
  const forgedResult = evaluate(forged);
  assert.equal(forgedResult.action, "DENY");
  assert.ok(forgedResult.failures.includes("POLICY_SIGNATURE_INVALID"));
});

test("una emergencia exige expiración y doble control", () => {
  const policy = sealed({
    decision_class: "D3",
    requires: { emergency_expiry_hours: 24 },
  });
  const noExpiry = evaluate(policy, { ...baseContext, emergency: true });
  assert.equal(noExpiry.action, "DENY");
  assert.ok(noExpiry.failures.includes("EMERGENCY_WITHOUT_EXPIRY"));

  const validEmergency = evaluate(policy, {
    ...baseContext,
    emergency: true,
    emergency_expires_at: new Date(NOW.getTime() + 3_600_000).toISOString(),
  });
  assert.equal(validEmergency.action, "REQUIRE_HUMAN_APPROVAL");

  const expiredEmergency = evaluate(policy, {
    ...baseContext,
    emergency: true,
    emergency_expires_at: new Date(NOW.getTime() - 1_000).toISOString(),
  });
  assert.equal(expiredEmergency.action, "DENY");
  assert.ok(expiredEmergency.failures.includes("EMERGENCY_EXPIRED"));
});

test("una política fuera de alcance no autoriza por omisión", () => {
  const result = evaluate(sealed({ scope: { tenants: ["otro-tenant"] } }));
  assert.equal(result.applicable, false);
  assert.equal(result.action, "ESCALATE_GOVERNANCE");
  assert.ok(result.failures.includes("POLICY_NOT_APPLICABLE"));
});

test("la máquina de estados exige evidencia en cada salto crítico", () => {
  let record = createOperation({
    tenant_id: "t1",
    principal_id: "alice",
    idempotency_key: "idem-0001",
    request_digest: REQUEST_DIGEST,
    operation_type: "REGISTER_RECORD",
    policy_version: "2.0.0",
    now: NOW,
  });
  const move = (to, evidence = []) => {
    record = transitionOperation(record, to, {
      actor: "msr-worker",
      reason: `move:${to}`,
      evidence,
      now: NOW,
    });
  };
  move("VALIDATING");
  move("AUTHORIZED");
  move("PERSISTED");
  move("SUBMITTED");
  move("PROVIDER_PENDING");
  move("COMMITTED");
  move("FINALIZED", ["provider:ref-1"]);
  move("WITNESSED", ["witness:w1"]);
  move("ANCHORED", ["anchor:a1"]);
  assert.equal(record.state, "ANCHORED");
  assert.equal(record.finality_level, "ANCHORED");
  assert.equal(verifyOperationEvents(record).ok, true);

  const tampered = {
    ...record,
    events: record.events.map((event, index) => index === 3 ? { ...event, reason: "alterado" } : event),
  };
  assert.equal(verifyOperationEvents(tampered).ok, false);
});

test("las transiciones ilegales y la falta de evidencia lanzan MsrProblem", () => {
  let record = createOperation({
    tenant_id: "t1",
    principal_id: "alice",
    idempotency_key: "idem-0002",
    request_digest: REQUEST_DIGEST,
    operation_type: "REGISTER_RECORD",
    policy_version: "2.0.0",
    now: NOW,
  });
  assert.throws(
    () => transitionOperation(record, "ANCHORED", { actor: "x", reason: "salto", now: NOW }),
    (error) => error instanceof MsrProblem && error.code === "INVALID_REQUEST",
  );
  for (const state of ["VALIDATING", "AUTHORIZED", "PERSISTED", "SUBMITTED", "PROVIDER_PENDING", "COMMITTED"]) {
    record = transitionOperation(record, state, { actor: "x", reason: "ok", now: NOW });
  }
  assert.throws(
    () => transitionOperation(record, "FINALIZED", { actor: "x", reason: "sin evidencia", now: NOW }),
    /exige al menos una referencia de evidencia/u,
  );
});

test("idempotencia: replay devuelve el original y conflicto no sobrescribe", () => {
  const registry = new IdempotencyRegistry();
  const input = {
    tenant_id: "t1",
    principal_id: "alice",
    scope: "operations",
    key: "idem-0003",
    request_digest: REQUEST_DIGEST,
    now: NOW,
  };
  const first = registry.execute(input, () => ({ id: "op-1" }));
  assert.equal(first.kind, "created");
  const replay = registry.execute(input, () => ({ id: "op-2" }));
  assert.equal(replay.kind, "replay");
  assert.equal(replay.entry.value.id, "op-1");

  const conflict = registry.execute(
    { ...input, request_digest: `sha256:${"e".repeat(64)}` },
    () => ({ id: "op-3" }),
  );
  assert.equal(conflict.kind, "conflict");
  assert.equal(conflict.existing.value.id, "op-1");
  assert.throws(
    () => assertIdempotent(conflict),
    (error) => error instanceof MsrProblem && error.code === "IDEMPOTENCY_CONFLICT",
  );
});

test("idempotencia devuelve snapshots y no expone el valor almacenado mutable", () => {
  const registry = new IdempotencyRegistry();
  const input = {
    tenant_id: "t1",
    principal_id: "alice",
    scope: "operations",
    key: "idem-0004",
    request_digest: REQUEST_DIGEST,
    now: NOW,
  };
  registry.execute(input, () => ({ id: "op-original", metadata: { state: "stored" } }));

  const read = registry.get(input);
  assert.ok(read);
  read.value.metadata.state = "mutated through get";

  const replay = registry.execute(input, () => ({ id: "must-not-run" }));
  assert.equal(replay.kind, "replay");
  assert.equal(replay.entry.value.id, "op-original");
  assert.equal(replay.entry.value.metadata.state, "stored");
  replay.entry.value.metadata.state = "mutated through replay";

  const nextReplay = registry.execute(input, () => ({ id: "must-not-run" }));
  assert.equal(nextReplay.kind, "replay");
  assert.equal(nextReplay.entry.value.metadata.state, "stored");
});

test("idempotencia rechaza claves demasiado cortas", () => {
  const registry = new IdempotencyRegistry();
  assert.throws(
    () => registry.execute(
      {
        tenant_id: "t1",
        principal_id: "alice",
        scope: "operations",
        key: "corta",
        request_digest: REQUEST_DIGEST,
      },
      () => 1,
    ),
    MsrProblem,
  );
});
