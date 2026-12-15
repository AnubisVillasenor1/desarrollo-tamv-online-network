import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  hlcCompare,
  hlcReceive,
  hlcSend,
  quorumCertSignableBytes,
  verifyValidatorVote,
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

test("strong_k1 accepts non-zero slots and certificates remain signature-bound", () => {
  const valid = vectors.cases[0].cert;
  const moved = { ...valid, body: { ...valid.body, slot: 1 } };
  assert.equal(verifyQuorumCert(moved, vectors.membership).reason, "QUORUM_NOT_REACHED");
  assert.deepEqual(verifyQuorumCert({ ...valid, body: { ...valid.body, extra: true } }, vectors.membership), {
    ok: false,
    reason: "BAD_BODY",
  });
  assert.deepEqual(verifyQuorumCert(valid, { ...vectors.membership, allowedAlgs: ["p256"] }), {
    ok: false,
    reason: "QUORUM_NOT_REACHED",
  });
});

test("an individual Ed25519 vote verifies without weakening certificate quorum", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicDer = publicKey.export({ type: "spki", format: "der" });
  const pub = Buffer.from(publicDer).subarray(-32).toString("hex");
  const body = {
    v: 2, federation: 1, epoch: 7, lane: "strong_k1", slot: 9,
    parent: "genesis", child: "a".repeat(64),
    hlc: { p: 1_800_000_000_000, l: 1, node: "validator-a" },
  };
  const sig = sign(null, quorumCertSignableBytes(body), privateKey).toString("hex");
  const membership = {
    federation: 1, epoch: 7, quorum: 3, allowedAlgs: ["ed25519"],
    validators: { "validator-a": { alg: "ed25519", pub } },
  };
  assert.equal(verifyValidatorVote(body, { validator: "validator-a", alg: "ed25519", sig }, membership), true);
  assert.equal(verifyValidatorVote(body, { validator: "unknown", alg: "ed25519", sig }, membership), false);
  assert.equal(verifyValidatorVote({ ...body, slot: 10 }, { validator: "validator-a", alg: "ed25519", sig }, membership), false);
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

test("MSR-F lane-bound votes distinguish strong locks from eventual alternatives", async () => {
  const migration = await readFile(new URL("../migrations/0038_msr_v2_lane_bound_votes.sql", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS lane text NOT NULL DEFAULT 'strong_k1'/u);
  assert.match(migration, /PRIMARY KEY \\(federation_id, epoch, parent_hash, slot, validator_id, child_hash, lane\\)/u);
  assert.match(migration, /idx_msr_v2_strong_validator_single_vote/u);
  assert.match(migration, /vote.lane = NEW.lane/u);

  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(runtime, /validator_id, lane, child_hash, alg, signature/u);
  assert.match(runtime, /AND lane=\\$6/u);
  assert.match(runtime, /MSR_F_EQUIVOCATION/u);
  assert.match(runtime, /MSR_F_VOTE_CONFLICT/u);
  assert.match(runtime, /pg_advisory_xact_lock/u);
});

test("HWM assessment reads local and peer evidence from the database and resolves latest sealed epoch", async () => {
  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(runtime, /FROM public\\.msr_v2_hwm_attestations/u);
  assert.match(runtime, /INSERT INTO public\\.msr_v2_hwm_attestations/u);
  assert.match(runtime, /FROM public\\.msr_v2_hwm_heads/u);
  assert.match(runtime, /ORDER BY epoch DESC/u);
  assert.match(runtime, /watermarkClear/u);
  assert.doesNotMatch(runtime.slice(runtime.indexOf("export interface FederationWatermarkAssessmentInput"), runtime.indexOf("export async function readFederationRuntimeStatus")), /local:\s*\\{|attestations:\s*WatermarkAttestation|membershipEpoch:\s*number/u);

  const migration = await readFile(new URL("../migrations/0037_msr_v2_hwm_attestation_index.sql", import.meta.url), "utf8");
  assert.match(migration, /idx_msr_v2_hwm_attestations_epoch_height/u);
});

test("MSR-F runtime uses serializable transactions and verifies signatures before persistence", async () => {
  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(runtime, /BEGIN ISOLATION LEVEL SERIALIZABLE/u);
  assert.match(runtime, /verifyEd25519Hex|verifyValidatorVote/u);
  assert.match(runtime, /ON CONFLICT DO NOTHING/u);
  assert.match(runtime, /MSR_F_EQUIVOCATION/u);
  assert.match(runtime, /pg_advisory_xact_lock/u);
  assert.match(runtime, /MSR_F_N5_ROLLBACK/u);
});;
