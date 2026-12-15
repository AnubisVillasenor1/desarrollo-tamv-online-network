import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  hlcCompare,
  hlcReceive,
  hlcSend,
  assessFederationWatermark,
  quorumCertSignableBytes,
  recordFederatedVote,
  verifyValidatorVote,
  watermarkSignableBytes,
  verifyFederatedMerkleProof,
  verifyQuorumCert,
} from "../lib/msr/v2/index.ts";

const vectorsUrl = new URL("./msr/v2/conformance/vectors/cert-vectors.json", import.meta.url);
const vectors = JSON.parse(await readFile(vectorsUrl, "utf8"));


function publicKeyHex(keyPair) {
  return Buffer.from(keyPair.publicKey.export({ type: "spki", format: "der" })).subarray(-32).toString("hex");
}

function fakeFederationPool({ members, localHead = null, peerAttestations = [] }) {
  const votes = [];
  return {
    votes,
    async connect() {
      return {
        async query(statement, values = []) {
          if (/^BEGIN|^SET LOCAL|^COMMIT|^ROLLBACK/u.test(statement)) return { rows: [] };
          if (statement.includes("pg_advisory_xact_lock")) return { rows: [] };
          if (statement.includes("SELECT child_hash FROM public.msr_v2_quorum_certs")) return { rows: [] };
          if (statement.includes("SELECT epoch FROM public.msr_v2_epochs")) {
            return { rows: [{ epoch: 7 }] };
          }
          if (statement.includes("SELECT e.federation_id")) {
            return {
              rows: members.map((member) => ({
                federation_id: 1,
                epoch: 7,
                quorum: 2,
                allowed_algs: ["ed25519"],
                sealed: true,
                active: true,
                require_quorum: true,
                validator_id: member.id,
                alg: "ed25519",
                public_key: Buffer.from(member.publicKey, "hex"),
              })),
            };
          }
          if (statement.includes("FROM public.msr_v2_hwm_heads")) {
            return { rows: localHead ? [localHead] : [] };
          }
          if (statement.includes("FROM public.msr_v2_hwm_attestations")) {
            return { rows: peerAttestations };
          }
          if (statement.includes("INSERT INTO public.msr_v2_votes")) {
            const [federation, epoch, parent, slot, validator, lane, child, alg, signature] = values;
            const sameIdentity = (vote) => vote.federation === federation && vote.epoch === epoch &&
              vote.parent === parent && vote.slot === slot && vote.validator === validator;
            const exactDuplicate = votes.some((vote) => sameIdentity(vote) &&
              vote.lane === lane && vote.child === child);
            const strongConflict = lane === "strong_k1" && votes.some((vote) =>
              sameIdentity(vote) && vote.lane === "strong_k1");
            if (exactDuplicate || strongConflict) return { rows: [] };
            votes.push({ federation, epoch, parent, slot, validator, lane, child, alg, signature: Buffer.from(signature) });
            return { rows: [{ validator_id: validator }] };
          }
          if (statement.includes("SELECT child_hash, lane, alg, signature FROM public.msr_v2_votes")) {
            const [federation, epoch, parent, slot, validator, lane] = values;
            return {
              rows: votes.filter((vote) => vote.federation === federation && vote.epoch === epoch &&
                vote.parent === parent && vote.slot === slot && vote.validator === validator && vote.lane === lane)
                .map((vote) => ({
                  child_hash: vote.child,
                  lane: vote.lane,
                  alg: vote.alg,
                  signature: vote.signature,
                })),
            };
          }
          throw new Error("Unexpected fake SQL in MSR-F test: " + statement);
        },
        release() {},
      };
    },
  };
}

function signedWatermark(attester, keyPair, height, headHash = "a".repeat(64)) {
  const body = {
    v: 2,
    federation: 1,
    attester,
    epoch: 7,
    height,
    headCertSha256: headHash,
  };
  return {
    ...body,
    signature: sign(null, watermarkSignableBytes(body), keyPair.privateKey).toString("hex"),
  };
}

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
  assert.match(migration, /PRIMARY KEY \(federation_id, epoch, parent_hash, slot, validator_id, child_hash, lane\)/u);
  assert.match(migration, /idx_msr_v2_strong_validator_single_vote/u);
  assert.match(migration, /vote.lane = NEW.lane/u);

  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(runtime, /validator_id, lane, child_hash, alg, signature/u);
  assert.match(runtime, /AND lane=\$6/u);
  assert.match(runtime, /MSR_F_EQUIVOCATION/u);
  assert.match(runtime, /MSR_F_VOTE_CONFLICT/u);
  assert.match(runtime, /pg_advisory_xact_lock/u);
});

test("HWM assessment reads local and peer evidence from the database and resolves latest sealed epoch", async () => {
  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(runtime, /FROM public\.msr_v2_hwm_attestations/u);
  assert.match(runtime, /INSERT INTO public\.msr_v2_hwm_attestations/u);
  assert.match(runtime, /FROM public\.msr_v2_hwm_heads/u);
  assert.match(runtime, /ORDER BY epoch DESC/u);
  assert.match(runtime, /watermarkClear/u);
  assert.match(runtime, /row_number\(\) OVER \(PARTITION BY attester_id ORDER BY height DESC\)/u);
  assert.match(runtime, /WHERE latest_rank=1/u);
  const requestType = runtime.slice(
    runtime.indexOf("export interface FederationWatermarkAssessmentInput"),
    runtime.indexOf("export interface FederationWatermarkAssessmentResult"),
  );
  assert.match(requestType, /federation:\s*number/u);
  assert.match(requestType, /validatorId:\s*string/u);
  assert.doesNotMatch(requestType, /local:|attestations:|membershipEpoch:/u);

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
  assert.match(runtime, /validatePersistedCertificate/u);
  assert.match(runtime, /existingCertificate/u);
  assert.match(runtime, /post-finality|already certified/u);
  assert.match(runtime, /MSR_F_N5_ROLLBACK/u);
  assert.match(runtime, /async function ensureWatermarkOutbox/u);
  assert.match(runtime, /if \(same\) \{\s*await ensureWatermarkOutbox/u);

  const integration = await readFile(new URL("../scripts/msr-f-postgres-integration.mjs", import.meta.url), "utf8");
  assert.match(integration, /replayedStrongCertificate/u);
  assert.match(integration, /strongCertificateReplayStable/u);
  assert.match(integration, /mismatchedReplayBody/u);
  assert.match(integration, /MSR_F_CERTIFICATE_CONFLICT/u);

  const bodyMigration = await readFile(new URL("../migrations/0044_msr_v2_persist_certificate_body.sql", import.meta.url), "utf8");
  assert.match(bodyMigration, /certificate_body jsonb/u);
  assert.match(bodyMigration, /msr_v2_certificate_body_required/u);
});


test("N5 runtime failures are machine-readable and watermark ingestion does not claim clearance", async () => {
  const http = await readFile(new URL("../lib/msr/v2/federation-http.ts", import.meta.url), "utf8");
  const watermarkRoute = await readFile(new URL("../app/api/v2/msr/federation/watermarks/route.ts", import.meta.url), "utf8");
  const assessmentRoute = await readFile(new URL("../app/api/v2/msr/federation/watermarks/assess/route.ts", import.meta.url), "utf8");
  assert.match(http, /n5Required: true/u);
  assert.match(http, /signingMustRemainBlocked: true/u);
  assert.match(http, /operatorReviewRequired: true/u);
  assert.match(watermarkRoute, /watermarks\/assess/u);
  assert.doesNotMatch(watermarkRoute, /n5:\s*false/u);
  assert.match(assessmentRoute, /n5Required: result\.n5Required/u);
  assert.match(assessmentRoute, /watermarkClear: result\.watermarkClear/u);
  assert.match(assessmentRoute, /signingMustRemainBlocked: result\.n5Required/u);
  assert.match(assessmentRoute, /operatorReviewRequired: result\.n5Required/u);
});


test("eventual_kn persists multiple child votes while strong_k1 locks one child per validator", async () => {
  const keyPair = generateKeyPairSync("ed25519");
  const members = [
    { id: "validator-a", publicKey: publicKeyHex(keyPair) },
    { id: "validator-b", publicKey: publicKeyHex(generateKeyPairSync("ed25519")) },
    { id: "validator-c", publicKey: publicKeyHex(generateKeyPairSync("ed25519")) },
  ];
  const pool = fakeFederationPool({ members });
  const makeVote = (lane, child) => {
    const body = {
      v: 2, federation: 1, epoch: 7, lane, slot: 4,
      parent: "genesis", child,
      hlc: { p: 1_800_000_000_000, l: 1, node: "validator-a" },
    };
    const signature = sign(null, quorumCertSignableBytes(body), keyPair.privateKey).toString("hex");
    return { body, signature: { validator: "validator-a", alg: "ed25519", sig: signature } };
  };

  assert.equal((await recordFederatedVote(pool, makeVote("strong_k1", "1".repeat(64)))).status, "inserted");
  await assert.rejects(
    recordFederatedVote(pool, makeVote("strong_k1", "2".repeat(64))),
    (error) => error.code === "MSR_F_EQUIVOCATION",
  );

  assert.equal((await recordFederatedVote(pool, makeVote("eventual_kn", "3".repeat(64)))).status, "inserted");
  assert.equal((await recordFederatedVote(pool, makeVote("eventual_kn", "4".repeat(64)))).status, "inserted");
  assert.equal((await recordFederatedVote(pool, makeVote("eventual_kn", "3".repeat(64)))).status, "duplicate");
  assert.equal(pool.votes.filter((vote) => vote.lane === "eventual_kn").length, 2);
});

test("N5 assessment uses the database head and peer-signed attestations, not caller-supplied height", async () => {
  const local = generateKeyPairSync("ed25519");
  const peerA = generateKeyPairSync("ed25519");
  const peerB = generateKeyPairSync("ed25519");
  const members = [
    { id: "validator-local", publicKey: publicKeyHex(local) },
    { id: "validator-a", publicKey: publicKeyHex(peerA) },
    { id: "validator-b", publicKey: publicKeyHex(peerB) },
  ];
  const peerAStatement = signedWatermark("validator-a", peerA, 9);
  const peerBStatement = signedWatermark("validator-b", peerB, 9);
  const pool = fakeFederationPool({
    members,
    localHead: { epoch: 7, height: 8, head_cert_sha256: "b".repeat(64) },
    peerAttestations: [
      { attester_id: peerAStatement.attester, epoch: 7, height: 9, head_cert_sha256: peerAStatement.headCertSha256, signature: Buffer.from(peerAStatement.signature, "hex") },
      { attester_id: peerBStatement.attester, epoch: 7, height: 9, head_cert_sha256: peerBStatement.headCertSha256, signature: Buffer.from(peerBStatement.signature, "hex") },
    ],
  });

  const result = await assessFederationWatermark(pool, {
    federation: 1,
    validatorId: "validator-local",
    // Extra attacker-controlled field must be ignored by the runtime.
    local: { epoch: 99, height: 99 },
  });
  assert.equal(result.localHead.epoch, 7);
  assert.equal(result.localHead.height, 8);
  assert.equal(result.localHead.headCertSha256, "b".repeat(64));
  assert.equal(result.assessment.status, "ROLLBACK_DETECTED");
  assert.equal(result.watermarkClear, false);
  assert.equal(result.n5Required, true);
  assert.equal(result.membershipEpoch, 7);
});

