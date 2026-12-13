import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  hlcCompare,
  hlcReceive,
  hlcSend,
  verifyFederatedMerkleProof,
  verifyQuorumCert,
} from "../lib/msr/v2/index.ts";

const vectorsUrl = new URL("./msr/v2/conformance/vectors/cert-vectors.json", import.meta.url);
const vectors = JSON.parse(await readFile(vectorsUrl, "utf8"));

test("MSR-F v2 quorum certificates conform to independent Python vectors", () => {
  for (const vector of vectors.cases) {
    const actual = verifyQuorumCert(vector.cert, vectors.membership);
    assert.equal(actual.ok, vector.expected.ok, vector.name);
    if (vector.expected.ok) {
      assert.equal(actual.validSigners, vector.expected.valid_signers, vector.name);
    } else {
      assert.equal(actual.reason, vector.expected.reason, vector.name);
    }
  }
});

test("MSR-F v2 requires a strict majority bounded by membership", () => {
  const cert = vectors.cases[0].cert;
  assert.deepEqual(verifyQuorumCert(cert, { ...vectors.membership, quorum: 2 }), {
    ok: false,
    reason: "BAD_QUORUM_PARAM",
  });
  assert.deepEqual(verifyQuorumCert(cert, { ...vectors.membership, quorum: 6 }), {
    ok: false,
    reason: "BAD_QUORUM_PARAM",
  });
});

test("MSR-F v2 rejects malformed body, non-zero strong slot, and disallowed algorithm", () => {
  const valid = vectors.cases[0].cert;
  assert.deepEqual(verifyQuorumCert({ ...valid, body: { ...valid.body, slot: 1 } }, vectors.membership), {
    ok: false,
    reason: "BAD_BODY",
  });
  assert.deepEqual(verifyQuorumCert({ ...valid, body: { ...valid.body, extra: true } }, vectors.membership), {
    ok: false,
    reason: "BAD_BODY",
  });
  assert.deepEqual(verifyQuorumCert(valid, { ...vectors.membership, allowedAlgs: ["p256"] }), {
    ok: false,
    reason: "QUORUM_NOT_REACHED",
  });
});

test("MSR-F v2 verifies domain-separated Merkle inclusion vectors", () => {
  const { leaf, wrong_leaf: wrongLeaf, proof, root } = vectors.merkle;
  assert.equal(verifyFederatedMerkleProof(leaf, proof, root), true);
  assert.equal(verifyFederatedMerkleProof(wrongLeaf, proof, root), false);
  assert.equal(verifyFederatedMerkleProof("bad-hash", proof, root), false);
  assert.equal(verifyFederatedMerkleProof(leaf, [{ hash: "bad-hash", right: true }], root), false);
});

test("HLC send remains monotonic when physical time moves backwards", () => {
  const first = hlcSend({ p: 1000, l: 0, node: "validator-a" }, 900);
  const second = hlcSend(first, 900);
  assert.ok(hlcCompare(second, first) > 0);
});

test("HLC receive preserves causality and rejects excessive remote clock skew", () => {
  const local = { p: 1000, l: 3, node: "validator-a" };
  const received = hlcReceive(local, { p: 1000, l: 9, node: "validator-b" }, 1000);
  assert.equal(received.l, 10);
  assert.throws(() => hlcReceive(local, { p: 10_000_000, l: 0, node: "validator-b" }, 1000), RangeError);
});

test("federated quorum migration is additive and enforces vote locking and epoch sealing", async () => {
  const migration = await readFile(new URL("../migrations/0032_msr_federated_quorum.sql", import.meta.url), "utf8");
  assert.match(migration, /PRIMARY KEY \(federation_id, epoch, parent_hash, slot, validator_id\)/u);
  assert.match(migration, /msr_v2_epochs_seal/u);
  assert.match(migration, /msr_v2_votes_sealed_epoch/u);
  assert.match(migration, /msr_v2_certs_validate_votes/u);
  assert.match(migration, /quorum \* 2 <= validator_count/u);
  assert.match(migration, /msr_v2_strong_single_child/u);
  assert.doesNotMatch(migration, /ALTER TABLE public\.msr_v2_(oracle_tokens|receipt_edges)/u);
});
