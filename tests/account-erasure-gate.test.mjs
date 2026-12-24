import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import { ACCOUNT_ERASURE_BLOCKED_CODE, accountErasureGate } from "../lib/account-erasure-gate.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("account erasure gate is fail-closed with exact blockers", () => {
  const gate = accountErasureGate();
  assert.equal(gate.enabled, false);
  assert.equal(gate.code, ACCOUNT_ERASURE_BLOCKED_CODE);
  assert.ok(gate.blockers.length >= 3);
  assert.match(gate.blockers.join(" "), /RESTRICT/);
  assert.match(gate.nextSteps.join(" "), /retención/);
});

test("DELETE /api/account/delete authenticates, deletes nothing and returns 409", () => {
  const route = read("app/api/account/delete/route.ts");
  assert.match(route, /export async function DELETE/);
  assert.match(route, /isSameOriginRequest/);
  assert.match(route, /auth\.api\.getSession/);
  assert.match(route, /deleted: false/);
  assert.match(route, /409/);
  assert.equal(/db\.delete|\.delete\(|deleteUser/.test(route), false, "must not delete while gated");
});

test("evolution engine defaults to the canonical repository owner", () => {
  for (const path of [
    "app/api/cron/evolution-engine/route.ts",
    "app/api/evolution-engine/cycle/route.ts",
    "app/api/evolution-engine/webhook/route.ts",
  ]) {
    assert.match(read(path), /GITHUB_OWNER \?\? "AnubisVillasenor1"/, path);
  }
  assert.match(read(".env.example"), /^GITHUB_OWNER=AnubisVillasenor1$/m);
});
