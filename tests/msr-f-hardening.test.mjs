import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import {
  calculateDualLoss,
  computeMeanCosineSimilarity,
  evaluateSVP,
  HybridLogicalClock,
  validateSignatureTransport,
} from "../lib/tamv/unified-core.ts";
import { readFile } from "node:fs/promises";
import {
  assessFederationWatermark,
  certifyFederatedVotes,
  recordFederatedVote,
  recordWatermarkHead,
} from "../lib/msr/v2/federation-runtime.ts";
import { quorumCertSignableBytes } from "../lib/msr/v2/receipt.ts";
import { assessWatermark, verifyWatermarkAttestation, watermarkSignableBytes } from "../lib/msr/v2/watermark.ts";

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


function makeValidatorKeys(count = 3) {
  return Array.from({ length: count }, (_, index) => {
    const pair = generateKeyPairSync("ed25519");
    const der = pair.publicKey.export({ type: "spki", format: "der" });
    return {
      id: `validator-${index + 1}`,
      publicKey: Buffer.from(der).subarray(-32),
      publicHex: Buffer.from(der).subarray(-32).toString("hex"),
      privateKey: pair.privateKey,
    };
  });
}

function fakeFederationPool({
  keys, quorum = 2, votes = [], priorHead = null, certExists = true,
  active = true, requireQuorum = true, localHead = priorHead, peerAttestations = [],
} = {}) {
  const calls = [];
  const hwmAttestations = [];
  let peerRowsReturned = 0;
  return {
    calls,
    get peerRowsReturned() { return peerRowsReturned; },
    async connect() {
      return {
        async query(sql, values = []) {
          calls.push({ sql, values });
          if (sql.includes("SELECT epoch FROM public.msr_v2_epochs")) {
            return { rows: [{ epoch: 3 }] };
          }
          if (sql.includes("SELECT e.federation_id")) {
            return {
              rows: keys.map((key) => ({
                federation_id: 1,
                epoch: 3,
                quorum,
                allowed_algs: ["ed25519"],
                sealed: true,
                active,
                require_quorum: requireQuorum,
                validator_id: key.id,
                alg: "ed25519",
                public_key: key.publicKey,
              })),
            };
          }
          if (sql.includes("SELECT validator_id, alg, signature FROM public.msr_v2_votes")) {
            return { rows: votes };
          }
          if (sql.includes("SELECT 1 FROM public.msr_v2_quorum_certs")) {
            return { rows: certExists ? [{ present: 1 }] : [] };
          }
          if (sql.includes("SELECT epoch, height, head_cert_sha256, state_hash, signature")) {
            return { rows: priorHead ? [priorHead] : [] };
          }
          if (sql.includes("SELECT epoch, height") && sql.includes("FROM public.msr_v2_hwm_heads")) {
            return { rows: localHead ? [localHead] : [] };
          }
          if (sql.includes("SELECT attester_id, epoch, height, head_cert_sha256, signature") &&
              sql.includes("FROM public.msr_v2_hwm_attestations")) {
            peerRowsReturned = peerAttestations.length;
            return { rows: peerAttestations };
          }
          if (sql.includes("INSERT INTO public.msr_v2_hwm_attestations")) {
            const [federation, attester, epoch, height, headHash, signature] = values;
            const existing = hwmAttestations.some((item) => item.federation === federation &&
              item.attester === attester && item.epoch === epoch && item.height === height);
            if (existing) return { rows: [] };
            hwmAttestations.push({ federation, attester, epoch, height, headHash, signature: Buffer.from(signature) });
            return { rows: [{ attester_id: attester }] };
          }
          if (sql.includes("SELECT head_cert_sha256, signature") && sql.includes("msr_v2_hwm_attestations")) {
            const [federation, attester, epoch, height] = values;
            return {
              rows: hwmAttestations.filter((item) => item.federation === federation &&
                item.attester === attester && item.epoch === epoch && item.height === height)
                .map((item) => ({ head_cert_sha256: item.headHash, signature: item.signature })),
            };
          }
          if (sql.includes("INSERT INTO public.msr_v2_votes")) {
            return { rows: [{ validator_id: values[4] }] };
          }
          if (sql.includes("SELECT cert_sha256, federation_id, epoch, parent_hash, slot, child_hash, lane, signers, signatures, certificate_body") &&
              sql.includes("FROM public.msr_v2_quorum_certs")) {
            return { rows: [] };
          }
          if (sql.includes("INSERT INTO public.msr_v2_quorum_certs")) {
            return { rows: [{ cert_sha256: values[8] }] };
          }
          if (sql.includes("INSERT INTO public.msr_v2_receipt_edges")) {
            return { rows: [{ child_hash: values[3] }] };
          }
          if (sql.includes("INSERT INTO public.msr_v2_hwm_heads")) {
            return { rows: [{ federation_id: values[0], inserted: true }] };
          }
          if (sql.includes("INSERT INTO public.msr_v2_bookpi_outbox")) {
            return { rows: [{ event_id: values[0] }] };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };
}

const signedReceiptBody = () => ({
  v: 2,
  federation: 1,
  epoch: 3,
  lane: "strong_k1",
  slot: 9,
  parent: "genesis",
  child: "a".repeat(64),
  hlc: { p: 1_800_000_000_000, l: 1, node: "edge-node-1" },
});

function signedVote(body, key) {
  return {
    validator: key.id,
    alg: "ed25519",
    sig: sign(null, quorumCertSignableBytes(body), key.privateKey).toString("hex"),
  };
}

function signedWatermark(key, overrides = {}) {
  const body = {
    v: 2,
    federation: 1,
    attester: key.id,
    epoch: 2,
    height: 9,
    headCertSha256: "b".repeat(64),
    ...overrides,
  };
  return {
    ...body,
    signature: sign(null, watermarkSignableBytes(body), key.privateKey).toString("hex"),
  };
}

test("PostgreSQL federation runtime records only a vote signed by a sealed member", async () => {
  const keys = makeValidatorKeys();
  const pool = fakeFederationPool({ keys });
  const body = signedReceiptBody();
  const signature = signedVote(body, keys[0]);
  const result = await recordFederatedVote(pool, { body, signature });
  assert.equal(result.status, "inserted");
  assert.equal(result.validator, keys[0].id);
  assert.ok(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_votes")));
  assert.ok(pool.calls.some((call) => call.sql === "COMMIT"));
});

test("inactive federations and quorum-free mode fail closed before a vote is persisted", async () => {
  const keys = makeValidatorKeys();
  const body = signedReceiptBody();
  const signature = signedVote(body, keys[0]);

  const inactive = fakeFederationPool({ keys, active: false });
  await assert.rejects(
    recordFederatedVote(inactive, { body, signature }),
    (error) => error.code === "MSR_F_FEDERATION_DISABLED",
  );
  assert.equal(inactive.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_votes")), false);

  const quorumFree = fakeFederationPool({ keys, requireQuorum: false });
  await assert.rejects(
    recordFederatedVote(quorumFree, { body, signature }),
    (error) => error.code === "MSR_F_QUORUM_REQUIRED",
  );
  assert.equal(quorumFree.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_votes")), false);
});

test("PostgreSQL federation runtime rejects an invalid validator signature before INSERT", async () => {
  const keys = makeValidatorKeys();
  const pool = fakeFederationPool({ keys });
  const body = signedReceiptBody();
  await assert.rejects(
    recordFederatedVote(pool, {
      body,
      signature: { validator: keys[0].id, alg: "ed25519", sig: "0".repeat(128) },
    }),
    (error) => error.code === "MSR_F_SIGNATURE_INVALID",
  );
  assert.equal(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_votes")), false);
  assert.ok(pool.calls.some((call) => call.sql === "ROLLBACK"));
});

test("PostgreSQL federation runtime certifies persisted votes and writes the edge atomically", async () => {
  const keys = makeValidatorKeys();
  const body = signedReceiptBody();
  const votes = keys.map((key) => {
    const signed = signedVote(body, key);
    return {
      validator_id: signed.validator,
      alg: signed.alg,
      signature: Buffer.from(signed.sig, "hex"),
    };
  });
  const pool = fakeFederationPool({ keys, quorum: 2, votes });
  const result = await certifyFederatedVotes(pool, body);
  assert.equal(result.status, "inserted");
  assert.equal(result.signers, 3);
  assert.ok(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_quorum_certs")));
  assert.ok(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_receipt_edges")));
  assert.ok(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_bookpi_outbox")));
  assert.ok(pool.calls.some((call) => call.sql === "COMMIT"));
});

test("HWM persistence rejects a signed head lower than the monotonic database head", async () => {
  const keys = makeValidatorKeys();
  const pool = fakeFederationPool({
    keys,
    priorHead: {
      epoch: 2,
      height: 12,
      head_cert_sha256: "b".repeat(64),
      state_hash: "c".repeat(64),
      signature: Buffer.alloc(64),
    },
  });
  const attestation = signedWatermark(keys[0], { height: 9 });
  await assert.rejects(
    recordWatermarkHead(pool, attestation),
    (error) => error.code === "MSR_F_N5_ROLLBACK",
  );
  assert.equal(pool.calls.some((call) => call.sql.includes("INSERT INTO public.msr_v2_hwm_heads")), false);
});

test("peer watermark quorum assessment uses latest sealed epoch and persisted local head", async () => {
  const keys = makeValidatorKeys();
  const attestations = keys.slice(1, 3).map((key) => signedWatermark(key, { epoch: 3, height: 9 }));
  const directMembership = {
    federation: 1,
    epoch: 3,
    quorum: 2,
    validators: Object.fromEntries(keys.map((key) => [key.id, { alg: "ed25519", pub: key.publicHex }])),
  };
  assert.equal(attestations.filter((attestation) => verifyWatermarkAttestation(attestation, directMembership)).length, 2);
  const directAssessment = assessWatermark({
    local: { epoch: 2, height: 8, headCertSha256: "a".repeat(64) },
    attestations,
    membership: directMembership,
  });
  assert.equal(directAssessment.validAttestations, 2);
  assert.equal(directAssessment.status, "ROLLBACK_DETECTED");

  const localFork = assessWatermark({
    local: { epoch: 3, height: 9, headCertSha256: "c".repeat(64) },
    attestations,
    membership: directMembership,
  });
  assert.equal(localFork.validAttestations, 2);
  assert.equal(localFork.status, "LOCAL_HEAD_MISMATCH");
  const peerRows = attestations.map((attestation) => ({
    attester_id: attestation.attester,
    epoch: attestation.epoch,
    height: attestation.height,
    head_cert_sha256: attestation.headCertSha256,
    signature: Buffer.from(attestation.signature, "hex"),
  }));
  const behindPool = fakeFederationPool({
    keys, quorum: 2,
    localHead: { epoch: 2, height: 8, head_cert_sha256: "a".repeat(64) },
    peerAttestations: peerRows,
  });
  const behind = await assessFederationWatermark(behindPool, {
    federation: 1,
    validatorId: keys[0].id,
  });
  assert.equal(behindPool.peerRowsReturned, 2);
  assert.equal(behind.peerEvidence.received, 2);
  assert.equal(behind.peerEvidence.validSignatures, 2);
  assert.deepEqual(behind.peerEvidence.invalidAttesters, []);
  assert.equal(behind.assessment.validAttestations, 2);
  assert.equal(behind.assessment.status, "ROLLBACK_DETECTED");
  assert.equal(behind.n5Required, true);
  assert.equal(behind.watermarkClear, false);
  assert.deepEqual(behind.localHead, { epoch: 2, height: 8, headCertSha256: "a".repeat(64) });

  const currentPool = fakeFederationPool({
    keys, quorum: 2,
    localHead: { epoch: 3, height: 9, head_cert_sha256: attestations[0].headCertSha256 },
    peerAttestations: peerRows,
  });
  const current = await assessFederationWatermark(currentPool, {
    federation: 1,
    validatorId: keys[0].id,
    // This field is deliberately untrusted and ignored by the implementation.
    local: { epoch: 99, height: 99 },
  });
  assert.equal(current.assessment.status, "OK");
  assert.equal(current.n5Required, false);
  assert.equal(current.watermarkClear, true);

  const futureEpochPool = fakeFederationPool({
    keys, quorum: 2,
    // A persisted head beyond the latest sealed epoch is not a valid "ahead"
    // state: it indicates restore/schema divergence and must require N5.
    localHead: { epoch: 4, height: 1, head_cert_sha256: attestations[0].headCertSha256 },
    peerAttestations: peerRows,
  });
  const futureEpoch = await assessFederationWatermark(futureEpochPool, {
    federation: 1,
    validatorId: keys[0].id,
  });
  assert.equal(futureEpoch.membershipEpoch, 3);
  assert.equal(futureEpoch.localHead?.epoch, 4);
  assert.equal(futureEpoch.assessment.status, "LOCAL_HEAD_MISMATCH");
  assert.equal(futureEpoch.n5Required, true);
  assert.equal(futureEpoch.watermarkClear, false);
});

test("certificate persistence keeps the exact signed body for canonical replay", async () => {
  const migration = await readFile(new URL("../migrations/0044_msr_v2_persist_certificate_body.sql", import.meta.url), "utf8");
  const runtime = await readFile(new URL("../lib/msr/v2/federation-runtime.ts", import.meta.url), "utf8");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS certificate_body jsonb/u);
  assert.match(migration, /NEW\.certificate_body IS NULL/u);
  assert.match(runtime, /certificate_body\)/u);
  assert.match(runtime, /canonicalJson\(signedBody\) !== canonicalJson\(body\)/u);
  assert.match(runtime, /MSR_F_CERTIFICATE_CONFLICT/u);
});

test("MSR-F runtime route inventory includes the peer N5 assessment endpoint", async () => {
  const route = await readFile(new URL("../app/api/v2/msr/federation/watermarks/assess/route.ts", import.meta.url), "utf8");
  assert.match(route, /assessFederationWatermark/u);
  assert.match(route, /readFederationWriteBody/u);
  assert.match(route, /FEDERATION_NO_STORE/u);
});


test("BookPI outbox migration protects immutable event payload and supports leasing", async () => {
  const migration = await readFile(new URL("../migrations/0039_msr_f_bookpi_outbox.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.msr_v2_bookpi_outbox/u);
  assert.match(migration, /payload_sha256/u);
  assert.match(migration, /FOR UPDATE/u.test ? /FOR UPDATE/u : /SKIP LOCKED/u);
  assert.match(migration, /immutable event payload cannot be changed/u);
  assert.match(migration, /deletion is forbidden/u);
});
