import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";

import {
  assessWatermark,
  verifyWatermarkAttestation,
  watermarkSignableBytes,
} from "../lib/msr/v2/index.ts";

const FEDERATION = 3;
const HEAD_A = "aa".repeat(32);
const HEAD_B = "bb".repeat(32);

function validator() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    privateKey,
    pub: publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex"),
  };
}

function membership(validators, quorum = 3) {
  return {
    federation: FEDERATION,
    epoch: 5,
    quorum,
    validators: Object.fromEntries(
      Object.entries(validators).map(([id, value]) => [id, { alg: "ed25519", pub: value.pub }]),
    ),
  };
}

function attest(validatorKey, overrides = {}) {
  const body = {
    v: 2,
    federation: FEDERATION,
    attester: "validator-1",
    epoch: 5,
    height: 9,
    headCertSha256: HEAD_A,
    ...overrides,
  };
  return {
    ...body,
    signature: sign(null, watermarkSignableBytes(body), validatorKey.privateKey).toString("hex"),
  };
}

function setup() {
  const keys = {
    "validator-1": validator(),
    "validator-2": validator(),
    "validator-3": validator(),
    "validator-4": validator(),
  };
  return { keys, membership: membership(keys) };
}

test("acepta una marca de agua con quórum y detecta rollback local", () => {
  const { keys, membership: member } = setup();
  const attestations = ["validator-1", "validator-2", "validator-3"].map((id) =>
    attest(keys[id], { attester: id }),
  );

  const behind = assessWatermark({
    local: { epoch: 5, height: 8 },
    attestations,
    membership: member,
  });
  assert.equal(behind.status, "ROLLBACK_DETECTED");
  assert.deepEqual(behind.watermark, { epoch: 5, height: 9, headCertSha256: HEAD_A });
  assert.equal(behind.attestations, 3);

  const current = assessWatermark({
    local: { epoch: 5, height: 9 },
    attestations,
    membership: member,
  });
  assert.equal(current.status, "OK");

  const ahead = assessWatermark({
    local: { epoch: 6, height: 0 },
    attestations,
    membership: member,
  });
  assert.equal(ahead.status, "OK");
});

test("sin quórum de atestadores distintos no hay evidencia suficiente", () => {
  const { keys, membership: member } = setup();
  const two = ["validator-1", "validator-2"].map((id) =>
    attest(keys[id], { attester: id }),
  );
  const duplicated = [
    ...two,
    attest(keys["validator-1"], { attester: "validator-1" }),
  ];

  for (const attestations of [two, duplicated]) {
    const result = assessWatermark({
      local: { epoch: 5, height: 1 },
      attestations,
      membership: member,
    });
    assert.equal(result.status, "NO_QUORUM_EVIDENCE");
    assert.equal(result.watermark, null);
    assert.equal(result.validAttestations, attestations.length);
  }
});

test("una firma alterada o de otra federación no cuenta", () => {
  const { keys, membership: member } = setup();
  const original = attest(keys["validator-1"], { attester: "validator-1" });
  const tampered = { ...original, height: 10 };
  const foreign = attest(keys["validator-2"], {
    attester: "validator-2",
    federation: FEDERATION + 1,
  });
  const third = attest(keys["validator-3"], { attester: "validator-3" });

  assert.equal(verifyWatermarkAttestation(tampered, member), false);
  assert.equal(verifyWatermarkAttestation(foreign, member), false);
  assert.equal(verifyWatermarkAttestation(third, member), true);

  const result = assessWatermark({
    local: { epoch: 5, height: 1 },
    attestations: [tampered, foreign, third],
    membership: member,
  });
  assert.equal(result.status, "NO_QUORUM_EVIDENCE");
  assert.equal(result.validAttestations, 1);
});

test("dos cabezas con quórum en la misma época y altura implican equivocación", () => {
  const { keys, membership: member } = setup();
  const headA = ["validator-1", "validator-2", "validator-3"].map((id) =>
    attest(keys[id], { attester: id }),
  );
  const headB = ["validator-2", "validator-3", "validator-4"].map((id) =>
    attest(keys[id], { attester: id, headCertSha256: HEAD_B }),
  );

  const result = assessWatermark({
    local: { epoch: 5, height: 9 },
    attestations: [...headA, ...headB],
    membership: member,
  });
  assert.equal(result.status, "EQUIVOCATION_DETECTED");
});

test("una atestación de una época futura no se verifica con la membresía actual", () => {
  const { keys, membership: member } = setup();
  const future = ["validator-1", "validator-2", "validator-3"].map((id) =>
    attest(keys[id], { attester: id, epoch: member.epoch + 1, height: 99 }),
  );
  assert.equal(verifyWatermarkAttestation(future[0], member), false);

  const result = assessWatermark({
    local: { epoch: member.epoch, height: 9 },
    attestations: future,
    membership: member,
  });
  assert.equal(result.status, "NO_QUORUM_EVIDENCE");
  assert.equal(result.validAttestations, 0);
});

test("el umbral y la membresía se validan antes de comparar", () => {
  const { keys, membership: member } = setup();
  const attestations = ["validator-1", "validator-2", "validator-3"].map((id) =>
    attest(keys[id], { attester: id }),
  );

  for (const threshold of [0, 5]) {
    const result = assessWatermark({
      local: { epoch: 5, height: 9 },
      attestations,
      membership: member,
      threshold,
    });
    assert.equal(result.status, "INVALID_MEMBERSHIP");
  }

  const unknown = assessWatermark({
    local: { epoch: 5, height: 9 },
    attestations: attestations.slice(1),
    membership: { ...member, validators: { "validator-1": member.validators["validator-1"] } },
    threshold: 1,
  });
  assert.equal(unknown.status, "NO_QUORUM_EVIDENCE");
});
