import test from "node:test";
import assert from "node:assert/strict";

import { MDX4_CONTRACT, RDM_TOS_CONTRACT, validateModuleContract, contractSummary } from "../lib/architecture/mdx4-rdmtos-contracts.ts";

test("MD-X4 contract validates and has evidence for implemented caps", () => {
  const r = validateModuleContract(MDX4_CONTRACT);
  assert.deepEqual(r, { ok: true });
  const sum = contractSummary(MDX4_CONTRACT);
  assert.equal(sum.module, "MD-X4");
  assert.ok(sum.total >= 5);
  assert.ok(sum.implemented >= 3);
});

test("RDM-TOS contract validates and has evidence for implemented caps", () => {
  const r = validateModuleContract(RDM_TOS_CONTRACT);
  assert.deepEqual(r, { ok: true });
  const sum = contractSummary(RDM_TOS_CONTRACT);
  assert.equal(sum.module, "RDM-TOS");
  assert.ok(sum.implemented >= 3);
});

test("contract rejects missing evidence on implemented capability", () => {
  const bad = {
    ...MDX4_CONTRACT,
    capabilities: [{ id: "mdx4.x", module: "MD-X4", name: "x", status: "implemented", evidence: [] }],
  };
  const r = validateModuleContract(bad);
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes("MISSING_EVIDENCE")));
});
