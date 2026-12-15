import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDualLoss,
  computeMeanCosineSimilarity,
  evaluateSVP,
  HybridLogicalClock,
  validateSignatureTransport,
} from "../lib/tamv/unified-core.ts";
import { readFile } from "node:fs/promises";

test("SVP is fail-closed and trace hash is deterministic", () => {
  const base = {
    identityValid: true, authorityLevel: 3, requiredAuthority: 2,
    policyApproved: true, evidenceValid: true, safetyAuditPassed: true,
    haig: { decisionAuthority: 0.2, processAutonomy: 0.4, accountabilityTier: "STRICT_HUMAN" },
  };
  assert.equal(evaluateSVP(base).allowed, true);
  assert.equal(evaluateSVP(base).traceHash, evaluateSVP(base).traceHash);
  assert.equal(evaluateSVP({ ...base, haig: { ...base.haig, decisionAuthority: 0.8 } }).allowed, false);
  assert.equal(evaluateSVP({ ...base, evidenceValid: false }).allowed, false);
});

test("HLC remains monotonic when wall clock moves backwards", () => {
  const clock = new HybridLogicalClock();
  assert.deepEqual(clock.tick(100), { physicalTime: 100, logicalTime: 0 });
  assert.deepEqual(clock.tick(90), { physicalTime: 100, logicalTime: 1 });
  assert.deepEqual(clock.observe({ physicalTime: 110, logicalTime: 7 }, 95), { physicalTime: 110, logicalTime: 8 });
});

test("dual loss uses explicit deterministic JEPA mask", () => {
  assert.deepEqual(calculateDualLoss(2, 3, 0.5, true), { totalLoss: 3.5, jepaSkipped: false });
  assert.deepEqual(calculateDualLoss(2, 3, 0.5, false), { totalLoss: 2, jepaSkipped: true });
  assert.throws(() => calculateDualLoss(-1, 2, 1, true), RangeError);
});

test("embedding score validates dimensions and computes cosine similarity", () => {
  assert.equal(computeMeanCosineSimilarity([[1, 0], [0, 1]], [[1, 0], [0, 1]]), 1);
  assert.throws(() => computeMeanCosineSimilarity([[1, 0]], [[1]]), RangeError);
});

test("signature transport does not pretend oversized signatures fit edge frames", () => {
  assert.equal(validateSignatureTransport("Ed25519", 64).accepted, true);
  assert.equal(validateSignatureTransport("ML-DSA-44", 2420).accepted, false);
  assert.equal(validateSignatureTransport("ML-DSA-44", 2420, 64, true).signingLayer, "FEDERATION");
});

test("lane migration restricts strong k=1 only and preserves historical migrations", async () => {
  const sql = await readFile(new URL("../migrations/0036_msr_v2_lane_semantics.sql", import.meta.url), "utf8");
  assert.match(sql, /WHERE lane='strong_k1'/);
  assert.match(sql, /PRIMARY KEY \(cert_sha256\)/);
  const old29 = await readFile(new URL("../migrations/0029_pat_map_corpus_binding.sql", import.meta.url), "utf8");
  const old30 = await readFile(new URL("../migrations/0030_community_membership.sql", import.meta.url), "utf8");
  assert.match(old29, /PAT|pat|map|corpus/i);
  assert.match(old30, /community|membership/i);
});
