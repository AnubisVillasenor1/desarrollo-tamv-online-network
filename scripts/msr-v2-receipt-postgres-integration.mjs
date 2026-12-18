import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (process.env.TAMV_MSR_V2_INTEGRATION !== "1" || !databaseUrl) {
  throw new Error("Refusing MSR v2 receipt integration outside the explicitly enabled PostgreSQL test environment.");
}

const parsedUrl = new URL(databaseUrl);
if (!/(?:^|[_-])test(?:$|[_-])/iu.test(parsedUrl.pathname.split("/").at(-1) ?? "")) {
  throw new Error("Refusing MSR v2 receipt integration: DATABASE_URL database name must contain a test marker.");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 4,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 5_000,
  application_name: "tamv-msr-v2-receipt-integration",
});

const runId = randomUUID();
const tenantId = "default";
const scope = `integration-${runId}`;
const responseFor = (receiptId) => ({ success: true, receipt: { receipt_id: receiptId } });

async function begin(client) {
  await client.query("BEGIN");
  await client.query("SET LOCAL statement_timeout = '10s'");
  await client.query("SET LOCAL lock_timeout = '10s'");
}

async function writeReceiptTransaction(client, { principalId, key, requestHash, receiptId, failOutbox = false }) {
  const claim = await client.query(
    `INSERT INTO public.msr_idempotency_keys
      (tenant_id, principal_id, idempotency_scope, idempotency_key, request_hash, status)
     VALUES ($1,$2,$3,$4,$5,'processing')
     ON CONFLICT (tenant_id, principal_id, idempotency_scope, idempotency_key) DO NOTHING
     RETURNING id`,
    [tenantId, principalId, scope, key, requestHash],
  );

  if (claim.rowCount === 0) {
    const existing = await client.query(
      `SELECT request_hash, status, response_status_code, response_body
         FROM public.msr_idempotency_keys
        WHERE tenant_id=$1 AND principal_id=$2 AND idempotency_scope=$3 AND idempotency_key=$4`,
      [tenantId, principalId, scope, key],
    );
    assert.equal(existing.rowCount, 1, "conflicting key must resolve to a stored row");
    const row = existing.rows[0];
    if (row.request_hash !== requestHash) return { kind: "conflict" };
    assert.equal(row.status, "completed", "an in-flight row is not a replayable success");
    assert.ok(row.response_body, "completed replay must include the cached body");
    return { kind: "replay", statusCode: Number(row.response_status_code), body: row.response_body };
  }

  await client.query(
    `INSERT INTO public.msr_receipts
      (id, tenant_id, principal_id, operation, policy_id, policy_version,
       canonical_payload_hash, evidence_state, signature_algorithm, signature_value,
       public_key_fingerprint, payload_metadata, receipt)
     VALUES ($1,$2,$3,'INTEGRATION_PROBE','test-policy','1', $4,
       'MANUAL_REVIEW','Ed25519','test-signature',$5,'{}'::jsonb,$6::jsonb)`,
    [receiptId, tenantId, principalId, requestHash, "f".repeat(64), JSON.stringify({ receipt_id: receiptId })],
  );

  await client.query(
    `INSERT INTO public.msr_outbox (receipt_id, event_type, payload)
     VALUES ($1,$2,$3::jsonb)`,
    [receiptId, failOutbox ? "INVALID_TEST_EVENT" : "MSR_RECEIPT_ISSUED", JSON.stringify({ receiptId })],
  );

  const body = responseFor(receiptId);
  await client.query(
    `UPDATE public.msr_idempotency_keys
        SET status='completed', response_status_code='201', response_body=$5::jsonb, updated_at=now()
      WHERE tenant_id=$1 AND principal_id=$2 AND idempotency_scope=$3 AND idempotency_key=$4`,
    [tenantId, principalId, scope, key, JSON.stringify(body)],
  );
  return { kind: "created", statusCode: 201, body };
}

async function run() {
  const identity = await pool.query("SELECT current_database() AS name");
  const databaseName = String(identity.rows[0]?.name ?? "");
  assert.match(databaseName, /(?:^|[_-])test(?:$|[_-])/iu, "connected database must be clearly test-scoped");

  const firstClient = await pool.connect();
  const concurrentClient = await pool.connect();
  const createdReceiptIds = [];
  const keys = ["replay", "conflict", "rollback", "race"].map((name) => `${runId}-${name}`);
  const hashA = "a".repeat(64);
  const hashB = "b".repeat(64);

  try {
    const receiptA = `MSR-IT-${runId}-a`;
    createdReceiptIds.push(receiptA);
    await begin(firstClient);
    assert.equal((await writeReceiptTransaction(firstClient, {
      principalId: `principal-${runId}`, key: keys[0], requestHash: hashA, receiptId: receiptA,
    })).kind, "created");
    await firstClient.query("COMMIT");

    await begin(firstClient);
    const replay = await writeReceiptTransaction(firstClient, {
      principalId: `principal-${runId}`, key: keys[0], requestHash: hashA, receiptId: `unused-${runId}`,
    });
    assert.equal(replay.kind, "replay");
    assert.equal(replay.body.receipt.receipt_id, receiptA);
    await firstClient.query("COMMIT");

    await begin(firstClient);
    assert.equal((await writeReceiptTransaction(firstClient, {
      principalId: `principal-${runId}`, key: keys[0], requestHash: hashB, receiptId: `unused-conflict-${runId}`,
    })).kind, "conflict");
    await firstClient.query("COMMIT");

    await begin(firstClient);
    const isolated = await writeReceiptTransaction(firstClient, {
      principalId: `other-principal-${runId}`, key: keys[0], requestHash: hashB, receiptId: `MSR-IT-${runId}-isolated`,
    });
    assert.equal(isolated.kind, "created", "the same key must be isolated by principal");
    createdReceiptIds.push(isolated.body.receipt.receipt_id);
    await firstClient.query("COMMIT");

    await begin(firstClient);
    await assert.rejects(writeReceiptTransaction(firstClient, {
      principalId: `principal-${runId}`, key: keys[2], requestHash: hashA,
      receiptId: `MSR-IT-${runId}-rollback`, failOutbox: true,
    }), (error) => error.code === "23514");
    await firstClient.query("ROLLBACK");
    const rollbackRows = await pool.query(
      `SELECT
         (SELECT count(*) FROM public.msr_idempotency_keys WHERE tenant_id=$1 AND principal_id=$2 AND idempotency_scope=$3 AND idempotency_key=$4) AS keys,
         (SELECT count(*) FROM public.msr_receipts WHERE id=$5) AS receipts`,
      [tenantId, `principal-${runId}`, scope, keys[2], `MSR-IT-${runId}-rollback`],
    );
    assert.equal(Number(rollbackRows.rows[0].keys), 0);
    assert.equal(Number(rollbackRows.rows[0].receipts), 0);

    const raceReceipt = `MSR-IT-${runId}-race`;
    createdReceiptIds.push(raceReceipt);
    await begin(firstClient);
    const firstClaim = await writeReceiptTransaction(firstClient, {
      principalId: `race-principal-${runId}`, key: keys[3], requestHash: hashA, receiptId: raceReceipt,
    });
    assert.equal(firstClaim.kind, "created");
    await begin(concurrentClient);
    const blockedReplay = writeReceiptTransaction(concurrentClient, {
      principalId: `race-principal-${runId}`, key: keys[3], requestHash: hashA, receiptId: `unused-race-${runId}`,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await firstClient.query("COMMIT");
    const concurrentResult = await blockedReplay;
    assert.equal(concurrentResult.kind, "replay", "a concurrent same-key request must observe the committed response");
    assert.equal(concurrentResult.body.receipt.receipt_id, raceReceipt);
    await concurrentClient.query("COMMIT");

    const ownership = await pool.query(
      `SELECT count(*)::int AS count FROM public.msr_receipts
        WHERE id=$1 AND principal_id=$2`,
      [receiptA, `other-principal-${runId}`],
    );
    assert.equal(ownership.rows[0].count, 0, "receipt owner must remain bound to the issuing principal");

    process.stdout.write(JSON.stringify({ database: databaseName, checks: [
      "same-key replay returns cached response", "changed payload conflicts", "principal scoping isolates keys",
      "receipt and idempotency rollback with failed outbox", "concurrent same-key requests converge to one response",
      "persisted receipt ownership remains principal-scoped",
    ] }, null, 2) + "\n");
  } finally {
    try { await firstClient.query("ROLLBACK"); } catch {}
    try { await concurrentClient.query("ROLLBACK"); } catch {}
    if (createdReceiptIds.length) {
      await pool.query("DELETE FROM public.msr_outbox WHERE receipt_id = ANY($1::varchar[])", [createdReceiptIds]);
      await pool.query("DELETE FROM public.msr_receipts WHERE id = ANY($1::varchar[])", [createdReceiptIds]);
    }
    await pool.query(
      "DELETE FROM public.msr_idempotency_keys WHERE idempotency_scope=$1 AND idempotency_key = ANY($2::varchar[])",
      [scope, keys],
    );
    firstClient.release();
    concurrentClient.release();
  }
}

try {
  await run();
} finally {
  await pool.end();
}
