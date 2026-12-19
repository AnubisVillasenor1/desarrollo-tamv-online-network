import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { buildHeptaVote } from "../scripts/isabella-hepta-vote.mjs";
import { verifyHeptaQuorum } from "../lib/isabella/mlops-crypto.ts";

function pair() {
  const keys = generateKeyPairSync("ed25519");
  const der = keys.publicKey.export({ format: "der", type: "spki" });
  return { privateKeyPem: keys.privateKey.export({ format: "pem", type: "pkcs8" }), publicKeyHex: der.subarray(der.length - 32).toString("hex") };
}

test("each federation node can sign only a subject-bound promotion vote", () => {
  const subject = { modelId: "f30d0c5b-8cc9-4b2f-ae42-49bde61a1f11", weightsSha256: "a".repeat(64), manifestId: "b30d0c5b-8cc9-4b2f-ae42-49bde61a1f11", targetStatus: "PRODUCTION" };
  const now = Date.parse("2026-12-18T20:00:00.000Z");
  const nodes = [];
  const votes = [];
  for (let i = 1; i <= 7; i += 1) {
    const key = pair();
    const federationCode = "F" + i;
    const nodeId = "tamv-" + federationCode.toLowerCase() + "-test";
    nodes.push({ federationCode, nodeId, publicKeyHex: key.publicKeyHex });
    votes.push(buildHeptaVote({ ...subject, federationCode, nodeId }, key.privateKeyPem, new Date(now - 1000).toISOString()));
  }
  assert.equal(verifyHeptaQuorum(votes, nodes, subject, now).ok, true);
  assert.throws(() => buildHeptaVote({ ...subject, federationCode: "F8", nodeId: "tamv-f8-test" }, pair().privateKeyPem), /HEPTA_VOTE_INPUT_INVALID/);
  assert.equal(verifyHeptaQuorum(votes, nodes, { ...subject, weightsSha256: "c".repeat(64) }, now).ok, false);
});
