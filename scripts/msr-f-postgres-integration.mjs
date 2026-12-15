import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import pg from "pg";
import { canonicalJson, sha256Hex } from "../lib/msr/v2/canonical.ts";

import {
  assessFederationWatermark,
  certifyFederatedVotes,
  quorumCertSignableBytes,
  recordFederatedVote,
  recordWatermarkHead,
  watermarkSignableBytes,
  dispatchBookPiOutboxBatch,
} from "../lib/msr/v2/index.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (process.env.TAMV_MSR_F_INTEGRATION !== "1" || !databaseUrl) {
  throw new Error("Refusing MSR-F integration outside the explicitly enabled PostgreSQL test environment.");
}

const parsedDatabaseUrl = new URL(databaseUrl);
if (!/test/i.test(parsedDatabaseUrl.pathname)) {
  throw new Error("Refusing MSR-F integration because DATABASE_URL database name does not include 'test'.");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 4,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 5_000,
  application_name: "tamv-msr-f-postgres-integration",
});

const federation = 7;
const epoch = Date.now();
const integritySecret = "tamv-msr-f-ci-bookpi-integrity-secret-2026";
const workerId = `msr-f-ci-${randomUUID()}`;
const members = Array.from({ length: 3 }, (_, index) => {
  const pair = generateKeyPairSync("ed25519");
  const der = pair.publicKey.export({ type: "spki", format: "der" });
  const publicKey = Buffer.from(der).subarray(-32);
  return {
    id: `ci-${randomUUID()}-${index + 1}`,
    privateKey: pair.privateKey,
    publicKey,
  };
});

function bodyFor(lane, child, slot, parent = "genesis") {
  return {
    v: 2,
    federation,
    epoch,
    lane,
    slot,
    parent,
    child,
    hlc: {
      p: Date.now(),
      l: 1,
      node: "tamv-msr-f-ci",
    },
  };
}

function signedVote(member, body) {
  return {
    body,
    signature: {
      validator: member.id,
      alg: "ed25519",
      sig: sign(null, quorumCertSignableBytes(body), member.privateKey).toString("hex"),
    },
  };
}

function signedWatermark(member, height, headCertSha256) {
  const body = {
    v: 2,
    federation,
    attester: member.id,
    epoch,
    height,
    headCertSha256,
  };
  return {
    ...body,
    signature: sign(null, watermarkSignableBytes(body), member.privateKey).toString("hex"),
  };
}

async function main() {
  const identity = await pool.query("SELECT current_database() AS name");
  const databaseName = String(identity.rows[0]?.name ?? "");
  assert.match(databaseName, /test/i);

  const federationRow = await pool.query(
    "SELECT federation_id FROM public.msr_v2_federations WHERE federation_id=$1 AND active=true",
    [federation],
  );
  assert.equal(federationRow.rows.length, 1, "F7 must exist and be active after migration bootstrap");

  await pool.query(
    `INSERT INTO public.msr_v2_epochs
      (federation_id, epoch, quorum, allowed_algs, sealed)
     VALUES ($1,$2,$3,$4,false)`,
    [federation, epoch, 2, ["ed25519"]],
  );

  for (const member of members) {
    await pool.query(
      `INSERT INTO public.msr_v2_validators
        (federation_id, epoch, validator_id, alg, public_key)
       VALUES ($1,$2,$3,'ed25519',$4)`,
      [federation, epoch, member.id, member.publicKey],
    );
  }

  await pool.query(
    `UPDATE public.msr_v2_epochs SET sealed=true
      WHERE federation_id=$1 AND epoch=$2`,
    [federation, epoch],
  );

  const strongChild = "a".repeat(64);
  const otherStrongChild = "b".repeat(64);
  const strongBody = bodyFor("strong_k1", strongChild, 4);

  const firstStrongVote = await recordFederatedVote(pool, signedVote(members[0], strongBody));
  assert.equal(firstStrongVote.status, "inserted");

  await assert.rejects(
    recordFederatedVote(pool, signedVote(members[0], bodyFor("strong_k1", otherStrongChild, 4))),
    (error) => error.code === "MSR_F_EQUIVOCATION",
    "strong_k1 must reject a conflicting second child from the same validator/parent/slot",
  );

  const strongSecondVote = await recordFederatedVote(pool, signedVote(members[1], strongBody));
  assert.equal(strongSecondVote.status, "inserted");

  const strongCertificate = await certifyFederatedVotes(pool, strongBody);
  assert.equal(strongCertificate.status, "inserted");
  assert.equal(strongCertificate.signers, 2);
  assert.match(strongCertificate.certificateHash, /^[a-f0-9]{64}$/u);

  // A later valid vote for the same child must not rewrite the already-issued
  // certificate hash; replay returns that same immutable decision.
  const additionalStrongVote = await recordFederatedVote(pool, signedVote(members[2], strongBody));
  assert.equal(additionalStrongVote.status, "inserted");
  const replayedStrongCertificate = await certifyFederatedVotes(pool, strongBody);
  assert.equal(replayedStrongCertificate.status, "duplicate");
  assert.equal(replayedStrongCertificate.certificateHash, strongCertificate.certificateHash);
  assert.equal(replayedStrongCertificate.signers, 2);
  const mismatchedReplayBody = {
    ...strongBody,
    hlc: { ...strongBody.hlc, l: strongBody.hlc.l + 1 },
  };
  await assert.rejects(
    certifyFederatedVotes(pool, mismatchedReplayBody),
    (error) => error.code === "MSR_F_CERTIFICATE_CONFLICT",
    "a retry with a different signed HLC must conflict with the immutable certificate body",
  );
  await assert.rejects(
    recordFederatedVote(pool, signedVote(members[2], bodyFor("strong_k1", otherStrongChild, 4))),
    (error) => error.code === "MSR_F_STRONG_LANE_CONFLICT",
    "a validator cannot vote for a competing strong child after certificate finality",
  );

  const eventualChildA = "c".repeat(64);
  const eventualChildB = "d".repeat(64);
  const eventualA = bodyFor("eventual_kn", eventualChildA, 4);
  const eventualB = bodyFor("eventual_kn", eventualChildB, 4);

  assert.equal((await recordFederatedVote(pool, signedVote(members[0], eventualA))).status, "inserted");
  assert.equal((await recordFederatedVote(pool, signedVote(members[0], eventualB))).status, "inserted");
  assert.equal((await recordFederatedVote(pool, signedVote(members[1], eventualA))).status, "inserted");

  const eventualCertificate = await certifyFederatedVotes(pool, eventualA);
  assert.equal(eventualCertificate.status, "inserted");
  assert.equal(eventualCertificate.signers, 2);

  const watermarkHeight = 10;
  for (const member of members) {
    const attestation = signedWatermark(member, watermarkHeight, strongCertificate.certificateHash);
    const written = await recordWatermarkHead(pool, attestation);
    assert.equal(written.status, "inserted");
  }

  const assessment = await assessFederationWatermark(pool, {
    federation,
    validatorId: members[2].id,
  });
  assert.equal(assessment.membershipEpoch, epoch);
  assert.deepEqual(assessment.localHead, {
    epoch,
    height: watermarkHeight,
    headCertSha256: strongCertificate.certificateHash,
  });
  assert.equal(assessment.assessment.status, "OK");
  assert.equal(assessment.peerEvidence.validSignatures, 3);
  assert.equal(assessment.watermarkClear, true);
  assert.equal(assessment.n5Required, false);

  const rollback = signedWatermark(members[2], watermarkHeight - 1, strongCertificate.certificateHash);
  await assert.rejects(
    recordWatermarkHead(pool, rollback),
    (error) => error.code === "MSR_F_N5_ROLLBACK",
    "HWM must reject a lower height for the same validator/epoch",
  );

  const expectedOutboxIds = [
    `msr-f/certificate/${strongCertificate.certificateHash}`,
    `msr-f/certificate/${eventualCertificate.certificateHash}`,
    ...members.map((member) => `msr-f/hwm/${federation}/${member.id}/${epoch}/${watermarkHeight}`),
  ];

  const dispatch = await dispatchBookPiOutboxBatch(pool, {
    workerId,
    batchSize: 100,
    leaseSeconds: 120,
    retryDelaySeconds: 5,
  }, integritySecret);
  assert.equal(dispatch.failed, 0, JSON.stringify(dispatch.items));
  assert.equal(dispatch.dispatched + dispatch.duplicates, dispatch.leased);

  const outbox = await pool.query(
    `SELECT event_id, status FROM public.msr_v2_bookpi_outbox
      WHERE event_id = ANY($1::text[])`,
    [expectedOutboxIds],
  );
  assert.equal(outbox.rows.length, expectedOutboxIds.length);
  assert.ok(outbox.rows.every((row) => row.status === "dispatched"));

  const bookPi = await pool.query(
    `SELECT id, type, sequence, prev_hash, hash, integrity, canonical, meta
       FROM public.bookpi_events
      WHERE actor_id='system:msr-f-federation'
        AND meta->>'source_event_id' = ANY($1::text[])
      ORDER BY sequence ASC`,
    [expectedOutboxIds],
  );
  assert.equal(bookPi.rows.length, expectedOutboxIds.length);
  assert.ok(bookPi.rows.every((row) =>
    typeof row.canonical === "string" &&
    typeof row.hash === "string" &&
    typeof row.integrity === "string" &&
    typeof row.prev_hash === "string",
  ));

  // A privileged PostgreSQL role bypasses RLS. Prove the chain verifier still
  // isolates the requested actor explicitly rather than relying on RLS alone.
  const otherActor = `ci:unrelated-bookpi-actor-${randomUUID()}`;
  const otherCore = {
    type: "CI_ISOLATION_PROBE",
    id: randomUUID(),
    sequence: 1,
    prevHash: "0".repeat(64),
    timestamp: new Date().toISOString(),
    actorId: otherActor,
    header: {
      type: "CI_ISOLATION_PROBE",
      source: "TAMV_CI",
      protocol: "bookpi-actor-isolation-test/v1",
      hehepcontext: { hexagon: "F7", domain: "CI" },
    },
    payload: { purpose: "prove actor-scoped chain validation" },
    schemaVersion: "tamv.ci-bookpi-isolation/v1",
    meta: { fixture: "actor-isolation" },
  };
  const otherCanonical = canonicalJson(otherCore);
  const otherHash = sha256Hex(otherCanonical);
  const otherIntegrity = createHash("sha3-512")
    .update(`${integritySecret}:${otherHash}`, "utf8")
    .digest("hex");
  const probeClient = await pool.connect();
  try {
    await probeClient.query("BEGIN");
    await probeClient.query("SELECT set_config('app.actor_id', $1, true)", [otherActor]);
    await probeClient.query(
      `INSERT INTO public.bookpi_events
        (id,type,sequence,prev_hash,timestamp,actor_id,payload,schema_version,meta,header,hash,integrity,canonical)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10::jsonb,$11,$12,$13)`,
      [otherCore.id, otherCore.type, otherCore.sequence, otherCore.prevHash, otherCore.timestamp,
       otherCore.actorId, JSON.stringify(otherCore.payload), otherCore.schemaVersion,
       JSON.stringify(otherCore.meta), JSON.stringify(otherCore.header), otherHash, otherIntegrity, otherCanonical],
    );
    await probeClient.query("COMMIT");
  } catch (error) {
    try { await probeClient.query("ROLLBACK"); } catch { /* preserve original error */ }
    throw error;
  } finally {
    probeClient.release();
  }

  const verifierClient = await pool.connect();
  let fullChain;
  try {
    await verifierClient.query("BEGIN");
    await verifierClient.query(
      "SELECT set_config('app.actor_id', $1, true)",
      ["system:msr-f-federation"],
    );
    fullChain = await verifierClient.query(
      "SELECT valid, checked_events FROM public.bookpi_validate_actor_chain($1, $2)",
      ["system:msr-f-federation", integritySecret],
    );
    await verifierClient.query("COMMIT");
  } catch (error) {
    try { await verifierClient.query("ROLLBACK"); } catch { /* preserve original error */ }
    throw error;
  } finally {
    verifierClient.release();
  }
  assert.equal(fullChain.rows[0]?.valid, true);
  assert.ok(Number(fullChain.rows[0]?.checked_events) >= expectedOutboxIds.length);

  // Integrity must validate both chain continuity and the row-to-canonical
  // binding, not only whether a stored canonical string hashes to its hash.
  function makeIntegrityProbe(actualActorId, sequence, canonicalActorId = actualActorId) {
    const id = randomUUID();
    const type = "CI_BOOKPI_INTEGRITY_PROBE";
    const timestamp = new Date().toISOString();
    const prevHash = "0".repeat(64);
    const header = {
      type,
      source: "TAMV_CI",
      protocol: "tamv-federation-v1",
      hehepcontext: { hexagon: "F7", domain: "MSR-F" },
    };
    const payload = { purpose: "validate BookPI sequence and canonical column binding" };
    const schemaVersion = "tamv.ci-bookpi-integrity-probe/v1";
    const meta = { fixture: "integrity-probe" };
    const core = {
      type, id, sequence, prevHash, timestamp, actorId: canonicalActorId,
      header, payload, schemaVersion, meta,
    };
    const canonical = canonicalJson(core);
    const hash = sha256Hex(canonical);
    const integrity = createHash("sha3-512")
      .update(`${integritySecret}:${hash}`, "utf8")
      .digest("hex");
    return {
      id, type, sequence, prevHash, timestamp, canonicalActorId, actualActorId,
      payload, schemaVersion, meta, header, hash, integrity, canonical,
    };
  }

  async function insertIntegrityProbe(probe) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.actor_id', $1, true)", [probe.actualActorId]);
      await client.query(
        `INSERT INTO public.bookpi_events
          (id,type,sequence,prev_hash,timestamp,actor_id,payload,schema_version,meta,header,hash,integrity,canonical)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10::jsonb,$11,$12,$13)`,
        [probe.id, probe.type, probe.sequence, probe.prevHash, probe.timestamp, probe.actualActorId,
         JSON.stringify(probe.payload), probe.schemaVersion, JSON.stringify(probe.meta),
         JSON.stringify(probe.header), probe.hash, probe.integrity, probe.canonical],
      );
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
      throw error;
    } finally {
      client.release();
    }
  }

  async function validateIntegrityProbe(actorId) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.actor_id', $1, true)", [actorId]);
      const result = await client.query(
        "SELECT valid, checked_events FROM public.bookpi_validate_actor_chain($1, $2)",
        [actorId, integritySecret],
      );
      await client.query("COMMIT");
      return result.rows[0];
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
      throw error;
    } finally {
      client.release();
    }
  }

  const gapActor = `ci:bookpi-sequence-gap-${randomUUID()}`;
  await insertIntegrityProbe(makeIntegrityProbe(gapActor, 2));
  const gapAssessment = await validateIntegrityProbe(gapActor);
  assert.equal(gapAssessment?.valid, false, "an actor chain beginning at sequence 2 must fail integrity validation");

  const mismatchActor = `ci:bookpi-canonical-mismatch-${randomUUID()}`;
  await insertIntegrityProbe(makeIntegrityProbe(mismatchActor, 1, "ci:forged-canonical-actor"));
  const mismatchAssessment = await validateIntegrityProbe(mismatchActor);
  assert.equal(mismatchAssessment?.valid, false, "canonical actorId must match the persisted actor_id column");

  // Simulate a worker that died after its twelfth lease and never called
  // the failure endpoint. Lease recovery must move it to dead_letter.
  const crashedEventId = `msr-f/ci/crashed-worker/${randomUUID()}`;
  const crashedPayload = {
    schema: "tamv.msr-f-crash-probe/v1",
    eventId: crashedEventId,
    reason: "integration test: worker process terminated after lease",
  };
  await pool.query(
    `INSERT INTO public.msr_v2_bookpi_outbox
      (event_id,event_type,federation_id,epoch,aggregate_sha256,payload,payload_sha256,
       status,attempts,available_at,lease_owner,lease_expires_at)
     VALUES ($1,'MSR_F_HWM_ADVANCED',$2,$3,$4,$5::jsonb,$6,
       'processing',12,clock_timestamp(),$7,clock_timestamp() - interval '1 second')`,
    [crashedEventId, federation, epoch, "e".repeat(64),
      JSON.stringify(crashedPayload), sha256Hex(canonicalJson(crashedPayload)), `${workerId}-crashed`],
  );
  const leaseAfterCrash = await pool.query(
    "SELECT event_id FROM public.msr_v2_bookpi_outbox_lease($1, $2, $3)",
    [`${workerId}-recovery`, 10, 60],
  );
  assert.equal(leaseAfterCrash.rows.some((row) => row.event_id === crashedEventId), false);
  const recoveredCrash = await pool.query(
    `SELECT status, attempts, lease_owner, lease_expires_at, last_error
       FROM public.msr_v2_bookpi_outbox WHERE event_id=$1`,
    [crashedEventId],
  );
  assert.equal(recoveredCrash.rows[0]?.status, "dead_letter");
  assert.equal(Number(recoveredCrash.rows[0]?.attempts), 12);
  assert.equal(recoveredCrash.rows[0]?.lease_owner, null);
  assert.equal(recoveredCrash.rows[0]?.lease_expires_at, null);
  assert.match(String(recoveredCrash.rows[0]?.last_error), /maximum delivery attempts/u);

  const storedVotes = await pool.query(
    `SELECT lane, count(*)::int AS count
       FROM public.msr_v2_votes
      WHERE federation_id=$1 AND epoch=$2
      GROUP BY lane`,
    [federation, epoch],
  );
  const counts = Object.fromEntries(storedVotes.rows.map((row) => [row.lane, Number(row.count)]));
  assert.equal(counts.strong_k1, 3);
  assert.equal(counts.eventual_kn, 3);

  process.stdout.write(JSON.stringify({
    database: databaseName,
    federation,
    epoch,
    strongCertificate: strongCertificate.certificateHash,
    strongCertificateReplayStable: replayedStrongCertificate.certificateHash === strongCertificate.certificateHash,
    eventualCertificate: eventualCertificate.certificateHash,
    voteCounts: counts,
    hwmStatus: assessment.assessment.status,
    bookPiEvents: bookPi.rows.length,
    outboxDispatched: outbox.rows.length,
    bookPiChainValid: fullChain.rows[0]?.valid === true,
    crashedLeaseDeadLettered: recoveredCrash.rows[0]?.status === "dead_letter",
    bookPiSequenceGapRejected: gapAssessment?.valid === false,
    bookPiCanonicalMismatchRejected: mismatchAssessment?.valid === false,
  }, null, 2) + "\n");
}

try {
  await main();
} finally {
  await pool.end();
}
