import test from "node:test";
import assert from "node:assert/strict";

import { validateCreatorRecord, canTransition, assertTransition } from "../lib/governance/creator/contract.ts";

test("creator governance: valid review record passes", () => {
  const r = validateCreatorRecord({
    id: "cg-001", phase: "review", actor: "owner", decision: "allow", reason: "human approved", at: "2026-12-21T00:00:00.000Z"
  });
  assert.deepEqual(r, { ok: true, errors: [] });
});

test("creator governance: execution requires allow", () => {
  const r = validateCreatorRecord({
    id: "cg-002", phase: "execution", actor: "system", decision: "deny", reason: "x", at: "2026-12-21T00:00:00.000Z"
  });
  assert.equal(r.ok, false);
  assert.ok(r.errors.includes("EXECUTION_REQUIRES_ALLOW"));
});

test("creator governance: transitions enforce human gate order", () => {
  assert.equal(canTransition("proposal", "review"), true);
  assert.equal(canTransition("review", "evaluation"), true);
  assert.equal(canTransition("evaluation", "execution"), true);
  assert.equal(canTransition("execution", "evidence"), true);
  assert.equal(canTransition("proposal", "execution"), false);
  assert.throws(() => assertTransition("proposal", "execution"));
});
