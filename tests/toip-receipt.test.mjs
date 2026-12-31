import test from "node:test";
import assert from "node:assert/strict";

import { buildActionReceipt, canonicalize, inclusionPath, leafHash, merkleRoot, verifyInclusion, verifyReceiptChain } from "../lib/governance/toip-receipt.ts";

test("canonicalize sorts keys and is deterministic", () => {
  assert.equal(canonicalize({ b: 1, a: 2 }), '{"a":2,"b":1}');
  assert.equal(canonicalize([true, null, "x"]), '[true,null,"x"]');
});

test("merkle inclusion proof verifies", () => {
  const leaves = [leafHash(Buffer.from("a")), leafHash(Buffer.from("b")), leafHash(Buffer.from("c"))];
  const root = merkleRoot(leaves);
  const path = inclusionPath(1, leaves);
  assert.equal(verifyInclusion(leaves[1], 1, leaves.length, path, root), true);
  assert.equal(verifyInclusion(leaves[1], 0, leaves.length, path, root), false);
});

test("receipt chain verifies and rejects tampering/PNSAO violation", () => {
  const r1 = buildActionReceipt({ receipt_id:"r1", action_id:"a1", classification:"PRIMARY", decision:"ALLOW", effect_state:"decision_made", payload:{x:1}, created_at:"2026-12-30T00:00:00Z" });
  const r2 = buildActionReceipt({ receipt_id:"r2", action_id:"a1", classification:"DERIVED", decision:"EFFECT", effect_state:"effect_confirmed", payload:{x:1}, previous_digest:r1.receipt_digest, created_at:"2026-12-30T00:00:01Z" });
  assert.equal(verifyReceiptChain([r1, r2]), true);
  const bad = { ...r2, previous_digest: "0".repeat(64) };
  assert.equal(verifyReceiptChain([r1, bad]), false);
  const pnsa = { ...r2, authority: "SOURCE_OF_ORIGIN" };
  assert.equal(verifyReceiptChain([r1, pnsa]), false);
});
