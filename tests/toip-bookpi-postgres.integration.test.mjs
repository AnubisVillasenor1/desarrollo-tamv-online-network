import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const enabled = process.env.TAMV_TOIP_BOOKPI_INTEGRATION === "1" && !!process.env.DATABASE_URL;

test("TOIP verified record persists through PostgreSQL BookPI; invalid writes and ID replacement are rejected", { skip: !enabled }, async (t) => {
  const { pool } = await import("../lib/db/pool.ts");
  t.after(() => pool.end());
  const { BookpiEvidenceRegistry } = await import("../lib/isabella/cognitive/bookpi-evidence-registry.ts");
  const { PostgresBookpiEvidenceStore } = await import("../lib/isabella/cognitive/bookpi-postgres-store.ts");
  const { createToipRecord, generateToipEd25519KeyPair } = await import("../lib/toip/v0_3.ts");
  const { registerVerifiedToipRecordInBookpi } = await import("../lib/toip/bookpi-bridge.ts");

  const keys = generateToipEd25519KeyPair();
  const nonce = randomUUID();
  const body = `TOIP PostgreSQL integration fixture ${nonce}`;
  const record = createToipRecord({
    recordId: `integration:${nonce}`,
    kind: "primary",
    issuer: "integration-test-unbound-key",
    content: body,
    createdAt: new Date().toISOString(),
    policyVersion: "TOIP-0.3-integration",
    maturity: "IMPLEMENTED",
    federationId: "F7",
    privateKeyPem: keys.privateKeyPem,
    publicKeyPem: keys.publicKeyPem,
  });
  const registry = new BookpiEvidenceRegistry(new PostgresBookpiEvidenceStore(pool));
  const evidenceId = `toip:${record.recordDigest}`;

  const rejected = await registerVerifiedToipRecordInBookpi(registry, { ...record, signature: "AAAA" }, body, "invalid signature");
  assert.deepEqual(rejected, { ok: false, code: "TOIP_VERIFICATION_FAILED", detail: "SIGNATURE_INVALID" });
  const beforeValidWrite = await pool.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM public.bookpi_evidence_records WHERE id = $1",
    [evidenceId],
  );
  assert.equal(beforeValidWrite.rows[0]?.count, "0", "invalid TOIP record must not persist");

  const registered = await registerVerifiedToipRecordInBookpi(registry, record, body, "TOIP PostgreSQL integration");
  assert.equal(registered.ok, true);
  if (!registered.ok) return;

  const resolved = await registry.resolve(registered.record.id);
  assert.equal(resolved.ok, true);
  if (resolved.ok) {
    assert.equal(resolved.value.metadata.recordDigest, record.recordDigest);
    assert.equal(resolved.value.contentSha256, record.payload.contentDigest.value);
  }

  const conflict = await registerVerifiedToipRecordInBookpi(registry, record, body, "attempted replacement");
  assert.deepEqual(conflict, { ok: false, code: "BOOKPI_REGISTRATION_FAILED", detail: "EVIDENCE_ID_CONFLICT" });
  const afterConflict = await pool.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM public.bookpi_evidence_records WHERE id = $1",
    [evidenceId],
  );
  assert.equal(afterConflict.rows[0]?.count, "1", "conflicting registration must not replace the stored record");
});
