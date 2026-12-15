/**
 * MSR-F v2 PostgreSQL runtime.
 *
 * Implements the persistence boundary for signed validator votes, quorum
 * certificates, receipt edges and externally attestable HWM heads. Every write
 * is transactional; membership is loaded from a sealed epoch and signatures
 * are verified in-process before SQL is allowed to mutate state.
 *
 * This module does not implement a network gossip layer or an external
 * monotonic hardware anchor. Those remain explicit deployment requirements.
 */
import type { Pool, PoolClient } from "pg";

import { canonicalJson, sha256Hex } from "./canonical.ts";
import {
  quorumCertSignableBytes,
  verifyEd25519Hex,
  verifyQuorumCert,
  type Membership,
  type QuorumCert,
  type ReceiptBody,
  type SigEntry,
} from "./receipt.ts";
import {
  assessWatermark,
  verifyWatermarkAttestation,
  type WatermarkAssessment,
  type WatermarkAttestation,
  type WatermarkMembership,
} from "./watermark.ts";

export class FederationRuntimeError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 409) {
    super(message);
    this.name = "FederationRuntimeError";
    this.code = code;
    this.status = status;
  }
}

export interface FederatedVoteInput {
  body: ReceiptBody;
  signature: SigEntry;
}
export interface FederatedWriteResult {
  status: "inserted" | "duplicate";
  federation: number;
  epoch: number;
  validator?: string;
  certificateHash?: string;
  signers?: number;
  lane?: ReceiptBody["lane"];
}
export interface WatermarkWriteResult {
  status: "inserted" | "duplicate";
  federation: number;
  validator: string;
  epoch: number;
  height: number;
  headCertSha256: string;
}

const HEX_64 = /^[a-f0-9]{64}$/u;
const HEX_128 = /^[a-f0-9]{128}$/u;
const MAX_SLOT = 32_767;

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max;
}

function asText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new FederationRuntimeError("MSR_F_INVALID_ROW", `Invalid database field: ${field}`, 503);
  }
  return value;
}

function publicKeyHex(value: unknown): string {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    const hex = Buffer.from(value).toString("hex");
    if (hex.length === 64) return hex;
  }
  if (typeof value === "string") {
    const hex = value.startsWith("\\x") ? value.slice(2) : value;
    if (/^[a-f0-9]{64}$/u.test(hex)) return hex;
  }
  throw new FederationRuntimeError("MSR_F_INVALID_MEMBERSHIP_KEY", "Validator public key is not a 32-byte Ed25519 key.", 503);
}

function signatureBytes(value: string): Buffer {
  if (!HEX_128.test(value)) {
    throw new FederationRuntimeError("MSR_F_INVALID_SIGNATURE", "Signature must be a 64-byte hexadecimal Ed25519 value.", 422);
  }
  return Buffer.from(value, "hex");
}

function assertReceiptBody(body: ReceiptBody): void {
  if (!body || body.v !== 2 || !integer(body.federation, 1, 32_767) ||
      !integer(body.epoch) || !integer(body.slot, 0, MAX_SLOT) ||
      (body.parent !== "genesis" && (typeof body.parent !== "string" || !HEX_64.test(body.parent))) ||
      typeof body.child !== "string" || !HEX_64.test(body.child) ||
      !body.hlc || !integer(body.hlc.p) || !integer(body.hlc.l) ||
      typeof body.hlc.node !== "string" || body.hlc.node.length < 1 || body.hlc.node.length > 128 ||
      (body.lane !== "strong_k1" && body.lane !== "eventual_kn")) {
    throw new FederationRuntimeError("MSR_F_INVALID_BODY", "MSR-F receipt body is malformed.", 422);
  }
  try {
    quorumCertSignableBytes(body);
  } catch {
    throw new FederationRuntimeError("MSR_F_INVALID_BODY", "MSR-F receipt body is not canonically signable.", 422);
  }
}

async function inTransaction<T>(pool: Pool, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let began = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    began = true;
    await client.query("SET LOCAL lock_timeout = '5000ms'");
    await client.query("SET LOCAL statement_timeout = '15000ms'");
    const result = await work(client);
    await client.query("COMMIT");
    began = false;
    return result;
  } catch (error) {
    if (began) {
      try { await client.query("ROLLBACK"); } catch { /* preserve the original failure */ }
    }
    if (error instanceof FederationRuntimeError) throw error;
    const message = error instanceof Error ? error.message : "unknown database error";
    if (/serialization|deadlock detected|could not serialize/i.test(message)) {
      throw new FederationRuntimeError("MSR_F_RETRY_TRANSACTION", "Concurrent federation write; retry the exact request.", 409);
    }
    throw new FederationRuntimeError("MSR_F_PERSISTENCE_UNAVAILABLE", "Federation transaction failed and was rolled back.", 503);
  } finally {
    client.release();
  }
}

async function loadMembership(
  client: PoolClient,
  federation: number,
  epoch: number,
): Promise<{ membership: Membership; watermarkMembership: WatermarkMembership }> {
  const result = await client.query(
    `SELECT e.federation_id, e.epoch, e.quorum, e.allowed_algs, e.sealed,
            f.active, f.require_quorum,
            v.validator_id, v.alg, v.public_key
       FROM public.msr_v2_epochs e
       JOIN public.msr_v2_federations f ON f.federation_id = e.federation_id
       LEFT JOIN public.msr_v2_validators v
         ON v.federation_id = e.federation_id AND v.epoch = e.epoch
      WHERE e.federation_id = $1 AND e.epoch = $2
      ORDER BY v.validator_id ASC`,
    [federation, epoch],
  );
  if (result.rows.length === 0 || result.rows[0].sealed !== true) {
    throw new FederationRuntimeError("MSR_F_EPOCH_NOT_SEALED", "Federation epoch is absent or not sealed.", 409);
  }

  const first = result.rows[0];
  if (first.active !== true) {
    throw new FederationRuntimeError("MSR_F_FEDERATION_DISABLED", "Federation is inactive; no vote, certificate or HWM mutation is permitted.", 409);
  }
  // This runtime never creates unsigned or quorum-free state. A federation
  // configured not to require a quorum must stay disabled for this interface
  // until a separately reviewed consistency model is implemented.
  if (first.require_quorum !== true) {
    throw new FederationRuntimeError("MSR_F_QUORUM_REQUIRED", "This runtime requires a strict-majority quorum; quorum-free mode is not supported.", 409);
  }
  const validators: Membership["validators"] = Object.create(null) as Membership["validators"];
  for (const row of result.rows) {
    if (row.validator_id === null || row.validator_id === undefined) continue;
    const validatorId = asText(row.validator_id, "validator_id");
    const algorithm = asText(row.alg, "alg");
    if (algorithm !== "ed25519") {
      throw new FederationRuntimeError("MSR_F_UNSUPPORTED_ALGORITHM", "This runtime verifies Ed25519 only; the epoch must not advertise another algorithm as operational.", 422);
    }
    validators[validatorId] = { alg: "ed25519", pub: publicKeyHex(row.public_key) };
  }
  const allowedValues: unknown = first.allowed_algs;
  const allowed = Array.isArray(allowedValues)
    ? allowedValues.filter((value: unknown): value is string => typeof value === "string")
    : [];
  const membership: Membership = {
    federation: Number(first.federation_id),
    epoch: Number(first.epoch),
    quorum: Number(first.quorum),
    allowedAlgs: allowed as Membership["allowedAlgs"],
    validators,
  };
  const watermarkMembership: WatermarkMembership = {
    federation: membership.federation,
    epoch: membership.epoch,
    quorum: membership.quorum,
    validators,
  };
  if (!integer(membership.quorum, 1) || Object.keys(validators).length === 0 ||
      membership.quorum > Object.keys(validators).length || membership.quorum * 2 <= Object.keys(validators).length) {
    throw new FederationRuntimeError("MSR_F_INVALID_QUORUM", "Sealed epoch has no valid strict-majority validator quorum.", 503);
  }
  return { membership, watermarkMembership };
}

function verifyVote(body: ReceiptBody, signature: SigEntry, membership: Membership): void {
  if (body.federation !== membership.federation || body.epoch !== membership.epoch) {
    throw new FederationRuntimeError("MSR_F_EPOCH_MISMATCH", "Vote does not match the sealed federation epoch.", 409);
  }
  if (!signature || typeof signature.validator !== "string" || signature.validator.length < 1 ||
      signature.validator.length > 128 || signature.alg !== "ed25519") {
    throw new FederationRuntimeError("MSR_F_INVALID_SIGNATURE", "Vote signature metadata is invalid.", 422);
  }
  const validator = membership.validators[signature.validator];
  if (!validator || validator.alg !== signature.alg ||
      !(membership.allowedAlgs ?? []).includes(signature.alg)) {
    throw new FederationRuntimeError("MSR_F_VALIDATOR_NOT_ELIGIBLE", "Validator is not an eligible member of the sealed epoch.", 403);
  }
  if (!verifyEd25519Hex(validator.pub, quorumCertSignableBytes(body), signature.sig)) {
    throw new FederationRuntimeError("MSR_F_SIGNATURE_INVALID", "Validator signature does not authenticate the canonical MSR-F body.", 422);
  }
}


interface BookPiOutboxInput {
  eventId: string;
  eventType: "MSR_F_CERTIFIED" | "MSR_F_HWM_ADVANCED";
  federation: number;
  epoch: number;
  aggregateSha256: string;
  payload: Record<string, unknown>;
}

/** Persist BookPI evidence hand-off in the same transaction as the MSR-F event. */
async function enqueueBookPiOutbox(client: PoolClient, input: BookPiOutboxInput): Promise<void> {
  const canonicalPayload = canonicalJson(input.payload);
  const payloadSha256 = sha256Hex(canonicalPayload);
  const inserted = await client.query(
    `INSERT INTO public.msr_v2_bookpi_outbox
      (event_id, event_type, federation_id, epoch, aggregate_sha256, payload, payload_sha256)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING event_id`,
    [input.eventId, input.eventType, input.federation, input.epoch,
      input.aggregateSha256, canonicalPayload, payloadSha256],
  );
  if (inserted.rows.length > 0) return;

  const existing = await client.query(
    `SELECT payload_sha256, event_type, federation_id, epoch, aggregate_sha256
       FROM public.msr_v2_bookpi_outbox
      WHERE event_id=$1 FOR KEY SHARE`,
    [input.eventId],
  );
  const row = existing.rows[0];
  if (!row || row.payload_sha256 !== payloadSha256 || row.event_type !== input.eventType ||
      Number(row.federation_id) !== input.federation || Number(row.epoch) !== input.epoch ||
      row.aggregate_sha256 !== input.aggregateSha256) {
    throw new FederationRuntimeError(
      "MSR_F_BOOKPI_OUTBOX_CONFLICT",
      "An existing BookPI outbox event has a different immutable payload.",
      503,
    );
  }
}

export async function recordFederatedVote(pool: Pool, input: FederatedVoteInput): Promise<FederatedWriteResult> {
  assertReceiptBody(input.body);
  signatureBytes(input.signature.sig);
  return inTransaction(pool, async (client) => {
    const { membership } = await loadMembership(client, input.body.federation, input.body.epoch);
    // Vote writes and certificate finalization share a lane/parent/slot lock.
    // Once strong_k1 has a certified child, no later voter may endorse a rival.
    await client.query(
      "SELECT pg_advisory_xact_lock($1::integer, hashtext($2))",
      [input.body.federation, `${input.body.epoch}:${input.body.parent}:${input.body.slot}:${input.body.lane}`],
    );
    if (input.body.lane === "strong_k1") {
      const finalized = await client.query(
        `SELECT child_hash FROM public.msr_v2_quorum_certs
          WHERE federation_id=$1 AND epoch=$2 AND parent_hash=$3 AND slot=$4 AND lane='strong_k1'
          LIMIT 1 FOR KEY SHARE`,
        [input.body.federation, input.body.epoch, input.body.parent, input.body.slot],
      );
      if (finalized.rows[0] && finalized.rows[0].child_hash !== input.body.child) {
        throw new FederationRuntimeError("MSR_F_STRONG_LANE_CONFLICT", "A strong_k1 child is already certified for this parent and slot; the validator cannot vote for a competing child.", 409);
      }
    }
    verifyVote(input.body, input.signature, membership);
    const inserted = await client.query(
      `INSERT INTO public.msr_v2_votes
        (federation_id, epoch, parent_hash, slot, validator_id, lane, child_hash, alg, signature, hlc_p, hlc_l)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT DO NOTHING
       RETURNING validator_id`,
      [input.body.federation, input.body.epoch, input.body.parent, input.body.slot,
       input.signature.validator, input.body.lane, input.body.child, input.signature.alg,
       Buffer.from(input.signature.sig, "hex"), input.body.hlc.p, input.body.hlc.l],
    );
    if (inserted.rows.length === 0) {
      const existing = await client.query(
        `SELECT child_hash, lane, alg, signature FROM public.msr_v2_votes
          WHERE federation_id=$1 AND epoch=$2 AND parent_hash=$3 AND slot=$4
            AND validator_id=$5 AND lane=$6
          FOR KEY SHARE`,
        [input.body.federation, input.body.epoch, input.body.parent, input.body.slot,
         input.signature.validator, input.body.lane],
      );
      const signatureBytesExpected = Buffer.from(input.signature.sig, "hex");
      const same = existing.rows.some((row) =>
        row.child_hash === input.body.child &&
        row.lane === input.body.lane &&
        row.alg === input.signature.alg &&
        Buffer.from(row.signature as Uint8Array).equals(signatureBytesExpected),
      );
      if (!same) {
        throw new FederationRuntimeError(
          input.body.lane === "strong_k1" ? "MSR_F_EQUIVOCATION" : "MSR_F_VOTE_CONFLICT",
          input.body.lane === "strong_k1"
            ? "Validator already locked a different strong_k1 child for this parent and slot; N5 review is required."
            : "An eventual_kn vote with the same child key exists but its signature does not match the canonical body.",
          409,
        );
      }
    }
    return {
      status: inserted.rows.length === 0 ? "duplicate" : "inserted",
      federation: input.body.federation,
      epoch: input.body.epoch,
      validator: input.signature.validator,
      lane: input.body.lane,
    };
  });
}

function signatureEntryFromRow(row: Record<string, unknown>): SigEntry {
  const signature = row.signature;
  if (!Buffer.isBuffer(signature) && !(signature instanceof Uint8Array)) {
    throw new FederationRuntimeError("MSR_F_CORRUPT_VOTE", "Persisted validator signature is not binary.", 503);
  }
  return {
    validator: asText(row.validator_id, "validator_id"),
    alg: asText(row.alg, "alg") as SigEntry["alg"],
    sig: Buffer.from(signature).toString("hex"),
  };
}

function persistedCertificateSignatures(value: unknown): SigEntry[] {
  let parsed = value;
  if (typeof value === "string") {
    try { parsed = JSON.parse(value) as unknown; }
    catch { throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate signatures are not valid JSON.", 503); }
  }
  if (!Array.isArray(parsed) || parsed.length > 128) {
    throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate signature set is malformed.", 503);
  }
  const signatures: SigEntry[] = [];
  const seen = new Set<string>();
  for (const raw of parsed) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate contains a malformed signature entry.", 503);
    }
    const entry = raw as Record<string, unknown>;
    if (typeof entry.validator !== "string" || entry.validator.length < 1 || entry.validator.length > 128 ||
        entry.alg !== "ed25519" || typeof entry.sig !== "string" || !HEX_128.test(entry.sig) ||
        seen.has(entry.validator)) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate contains an invalid or duplicate validator signature.", 503);
    }
    seen.add(entry.validator);
    signatures.push({ validator: entry.validator, alg: "ed25519", sig: entry.sig });
  }
  return signatures;
}

function validatePersistedCertificate(
  row: Record<string, unknown>,
  body: ReceiptBody,
  membership: Membership,
): { certificateHash: string; signatures: SigEntry[]; signers: string[]; validSigners: number } {
  if (Number(row.federation_id) !== body.federation || Number(row.epoch) !== body.epoch ||
      row.parent_hash !== body.parent || Number(row.slot) !== body.slot ||
      row.child_hash !== body.child || row.lane !== body.lane) {
    throw new FederationRuntimeError("MSR_F_CERTIFICATE_CONFLICT", "The request does not identify the finalized certificate.", 409);
  }
  const certificateHash = asText(row.cert_sha256, "cert_sha256");
  if (!HEX_64.test(certificateHash) || !Array.isArray(row.signers) ||
      !row.signers.every((value) => typeof value === "string")) {
    throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate hash or signer list is malformed.", 503);
  }
  const signatures = persistedCertificateSignatures(row.signatures);
  const signers = signatures.map((entry) => entry.validator);
  const storedSigners = row.signers as string[];
  if (storedSigners.length !== signers.length || storedSigners.some((value, index) => value !== signers[index])) {
    throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted signer list does not match the immutable signature set.", 503);
  }

  const storedBodyValue = row.certificate_body;
  let signedBody = body;
  let verification;
  if (storedBodyValue !== null && storedBodyValue !== undefined) {
    let parsedBody: unknown = storedBodyValue;
    if (typeof storedBodyValue === "string") {
      try { parsedBody = JSON.parse(storedBodyValue) as unknown; }
      catch {
        throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate body is not valid JSON.", 503);
      }
    }
    if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate body is not a JSON object.", 503);
    }
    signedBody = parsedBody as ReceiptBody;
    try { assertReceiptBody(signedBody); }
    catch {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate body does not satisfy the signed receipt contract.", 503);
    }
    if (Number(row.federation_id) !== signedBody.federation || Number(row.epoch) !== signedBody.epoch ||
        row.parent_hash !== signedBody.parent || Number(row.slot) !== signedBody.slot ||
        row.child_hash !== signedBody.child || row.lane !== signedBody.lane) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate body disagrees with its relational identity.", 503);
    }

    // Validate the stored object before comparing it with the retry request, so
    // a tampered database record cannot masquerade as a harmless request clash.
    verification = verifyQuorumCert({ body: signedBody, sigs: signatures }, membership);
    if (!verification.ok) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate signatures no longer verify against the stored signed body.", 503);
    }
    if (sha256Hex(canonicalJson({ body: signedBody, sigs: signatures })) !== certificateHash) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "Persisted certificate digest does not match its stored signed body.", 503);
    }
    if (canonicalJson(signedBody) !== canonicalJson(body)) {
      throw new FederationRuntimeError("MSR_F_CERTIFICATE_CONFLICT", "The retry body differs from the immutable body finalized by this certificate.", 409);
    }
  } else {
    // Legacy rows predate certificate_body. An exact request can still be
    // authenticated by the stored digest and validator signatures. A different
    // HLC or other signed field is a client conflict, not an automatic 503.
    verification = verifyQuorumCert({ body, sigs: signatures }, membership);
    if (!verification.ok) {
      throw new FederationRuntimeError("MSR_F_CERTIFICATE_CONFLICT", "The retry body does not verify against the finalized certificate signatures.", 409);
    }
    if (sha256Hex(canonicalJson({ body, sigs: signatures })) !== certificateHash) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_CERTIFICATE", "The legacy certificate digest does not match its signed envelope.", 503);
    }
  }
  return { certificateHash, signatures, signers, validSigners: verification.validSigners };
}

async function ensureCertifiedEdge(client: PoolClient, body: ReceiptBody, certificateHash: string): Promise<void> {
  const inserted = await client.query(
    `INSERT INTO public.msr_v2_receipt_edges
      (federation_id, epoch, parent_hash, child_hash, slot, lane, cert_sha256)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (federation_id, child_hash) DO NOTHING
     RETURNING child_hash`,
    [body.federation, body.epoch, body.parent, body.child, body.slot, body.lane, certificateHash],
  );
  if (inserted.rows.length > 0) return;
  const existing = await client.query(
    `SELECT epoch, cert_sha256, parent_hash, slot, lane
       FROM public.msr_v2_receipt_edges
      WHERE federation_id=$1 AND child_hash=$2
      LIMIT 1 FOR KEY SHARE`,
    [body.federation, body.child],
  );
  const row = existing.rows[0];
  if (!row || Number(row.epoch) !== body.epoch || row.cert_sha256 !== certificateHash ||
      row.parent_hash !== body.parent || Number(row.slot) !== body.slot || row.lane !== body.lane) {
    throw new FederationRuntimeError("MSR_F_EDGE_CONFLICT", "Receipt child is already linked to a different certificate or parent.", 409);
  }
}

async function ensureCertificateOutbox(
  client: PoolClient,
  body: ReceiptBody,
  certificateHash: string,
  signers: string[],
  signatures: SigEntry[],
): Promise<void> {
  const eventId = `msr-f/certificate/${certificateHash}`;
  await enqueueBookPiOutbox(client, {
    eventId,
    eventType: "MSR_F_CERTIFIED",
    federation: body.federation,
    epoch: body.epoch,
    aggregateSha256: certificateHash,
    payload: {
      schema: "tamv.msr-f-certificate/v1",
      eventId,
      federation: body.federation,
      epoch: body.epoch,
      lane: body.lane,
      parent: body.parent,
      child: body.child,
      slot: body.slot,
      certificateHash,
      body,
      signers,
      signatures,
    },
  });
}

export async function certifyFederatedVotes(pool: Pool, body: ReceiptBody): Promise<FederatedWriteResult> {
  assertReceiptBody(body);
  return inTransaction(pool, async (client) => {
    const { membership } = await loadMembership(client, body.federation, body.epoch);
    // Serialize certificate attempts for this lane/parent/slot before checking
    // the existing head; unique indexes remain the final database safety net.
    await client.query(
      "SELECT pg_advisory_xact_lock($1::integer, hashtext($2))",
      [body.federation, `${body.epoch}:${body.parent}:${body.slot}:${body.lane}`],
    );

    if (body.lane === "strong_k1") {
      const strongHead = await client.query(
        `SELECT child_hash FROM public.msr_v2_quorum_certs
          WHERE federation_id=$1 AND epoch=$2 AND parent_hash=$3 AND slot=$4 AND lane='strong_k1'
          LIMIT 1 FOR KEY SHARE`,
        [body.federation, body.epoch, body.parent, body.slot],
      );
      if (strongHead.rows[0] && strongHead.rows[0].child_hash !== body.child) {
        throw new FederationRuntimeError("MSR_F_STRONG_LANE_CONFLICT", "A strong_k1 certificate already fixed a different child for this parent and slot.", 409);
      }
    }

    // An already committed certificate is the durable decision. Later votes
    // must not alter its hash or make a safe replay fail with a new signer set.
    const existingCertificate = await client.query(
      `SELECT cert_sha256, federation_id, epoch, parent_hash, slot, child_hash, lane, signers, signatures, certificate_body
         FROM public.msr_v2_quorum_certs
        WHERE federation_id=$1 AND epoch=$2 AND parent_hash=$3 AND slot=$4 AND lane=$5 AND child_hash=$6
        LIMIT 1 FOR KEY SHARE`,
      [body.federation, body.epoch, body.parent, body.slot, body.lane, body.child],
    );
    if (existingCertificate.rows[0]) {
      const verified = validatePersistedCertificate(existingCertificate.rows[0], body, membership);
      await ensureCertifiedEdge(client, body, verified.certificateHash);
      await ensureCertificateOutbox(client, body, verified.certificateHash, verified.signers, verified.signatures);
      return {
        status: "duplicate",
        federation: body.federation,
        epoch: body.epoch,
        certificateHash: verified.certificateHash,
        signers: verified.validSigners,
        lane: body.lane,
      };
    }

    const voteResult = await client.query(
      `SELECT validator_id, alg, signature FROM public.msr_v2_votes
        WHERE federation_id=$1 AND epoch=$2 AND parent_hash=$3 AND slot=$4
          AND child_hash=$5 AND lane=$6
        ORDER BY validator_id ASC
        FOR KEY SHARE`,
      [body.federation, body.epoch, body.parent, body.slot, body.child, body.lane],
    );
    const signatures = voteResult.rows.map(signatureEntryFromRow);
    const verification = verifyQuorumCert({ body, sigs: signatures }, membership);
    if (!verification.ok) {
      throw new FederationRuntimeError(
        verification.reason === "QUORUM_NOT_REACHED" ? "MSR_F_QUORUM_NOT_REACHED" : "MSR_F_CERTIFICATE_INVALID",
        verification.reason === "QUORUM_NOT_REACHED"
          ? "The persisted votes do not yet reach the sealed epoch quorum."
          : "Persisted votes do not form a valid certificate for this epoch.",
        409,
      );
    }
    const signers = signatures.map((entry) => entry.validator);
    const certificateHash = sha256Hex(canonicalJson({ body, sigs: signatures }));
    const inserted = await client.query(
      `INSERT INTO public.msr_v2_quorum_certs
        (federation_id, epoch, parent_hash, slot, child_hash, lane, signers, signatures, cert_sha256, certificate_body)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10::jsonb)
       ON CONFLICT DO NOTHING
       RETURNING cert_sha256`,
      [body.federation, body.epoch, body.parent, body.slot, body.child, body.lane,
       signers, JSON.stringify(signatures), certificateHash, JSON.stringify(body)],
    );
    if (inserted.rows.length === 0) {
      throw new FederationRuntimeError(
        body.lane === "strong_k1" ? "MSR_F_STRONG_LANE_CONFLICT" : "MSR_F_CERTIFICATE_CONFLICT",
        "The certificate conflicts with an existing lane decision or unique certificate constraint; retry to resolve the committed decision.",
        409,
      );
    }
    await ensureCertifiedEdge(client, body, certificateHash);
    await ensureCertificateOutbox(client, body, certificateHash, signers, signatures);
    return {
      status: "inserted",
      federation: body.federation,
      epoch: body.epoch,
      certificateHash,
      signers: verification.validSigners,
      lane: body.lane,
    };
  });
}

async function ensureWatermarkOutbox(
  client: PoolClient,
  attestation: WatermarkAttestation,
  stateHash: string,
): Promise<void> {
  const eventId = `msr-f/hwm/${attestation.federation}/${attestation.attester}/${attestation.epoch}/${attestation.height}`;
  await enqueueBookPiOutbox(client, {
    eventId,
    eventType: "MSR_F_HWM_ADVANCED",
    federation: attestation.federation,
    epoch: attestation.epoch,
    aggregateSha256: stateHash,
    payload: {
      schema: "tamv.msr-f-hwm/v1",
      eventId,
      attestation,
      stateHash,
      certificateHash: attestation.headCertSha256,
    },
  });
}

export async function recordWatermarkHead(
  pool: Pool,
  attestation: WatermarkAttestation,
): Promise<WatermarkWriteResult> {
  if (!attestation || attestation.v !== 2 || !integer(attestation.federation, 1, 32_767) ||
      typeof attestation.attester !== "string" || attestation.attester.length < 1 || attestation.attester.length > 128 ||
      !integer(attestation.epoch) || !integer(attestation.height) ||
      typeof attestation.headCertSha256 !== "string" || !HEX_64.test(attestation.headCertSha256)) {
    throw new FederationRuntimeError("MSR_F_INVALID_WATERMARK", "Watermark body is malformed.", 422);
  }
  signatureBytes(attestation.signature);
  // state_hash is derived from the attested fields; it is never caller supplied.
  const stateHash = sha256Hex(canonicalJson({
    domain: "TAMV-MSR-F2-HWM-STATE",
    v: attestation.v,
    federation: attestation.federation,
    attester: attestation.attester,
    epoch: attestation.epoch,
    height: attestation.height,
    headCertSha256: attestation.headCertSha256,
  }));
  return inTransaction(pool, async (client) => {
    const { watermarkMembership } = await loadMembership(client, attestation.federation, attestation.epoch);
    if (!verifyWatermarkAttestation(attestation, watermarkMembership)) {
      throw new FederationRuntimeError("MSR_F_WATERMARK_SIGNATURE_INVALID", "Watermark signature is invalid for the sealed epoch membership.", 422);
    }
    const certificate = await client.query(
      `SELECT 1 FROM public.msr_v2_quorum_certs
        WHERE federation_id=$1 AND epoch=$2 AND cert_sha256=$3 LIMIT 1`,
      [attestation.federation, attestation.epoch, attestation.headCertSha256],
    );
    if (certificate.rows.length === 0) {
      throw new FederationRuntimeError("MSR_F_WATERMARK_HEAD_UNKNOWN", "Watermark must point to an existing quorum certificate.", 422);
    }
    // Retain every authenticated peer statement, not only the latest head.
    const recordedAttestation = await client.query(
      `INSERT INTO public.msr_v2_hwm_attestations
        (federation_id, attester_id, epoch, height, head_cert_sha256, signature)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (federation_id, attester_id, epoch, height) DO NOTHING
       RETURNING attester_id`,
      [attestation.federation, attestation.attester, attestation.epoch, attestation.height,
       attestation.headCertSha256, Buffer.from(attestation.signature, "hex")],
    );
    if (recordedAttestation.rows.length === 0) {
      const existingAttestation = await client.query(
        `SELECT head_cert_sha256, signature
           FROM public.msr_v2_hwm_attestations
          WHERE federation_id=$1 AND attester_id=$2 AND epoch=$3 AND height=$4
          FOR KEY SHARE`,
        [attestation.federation, attestation.attester, attestation.epoch, attestation.height],
      );
      const priorAttestation = existingAttestation.rows[0];
      const sameAttestation = priorAttestation?.head_cert_sha256 === attestation.headCertSha256 &&
        Buffer.from(priorAttestation.signature as Uint8Array).equals(Buffer.from(attestation.signature, "hex"));
      if (!sameAttestation) {
        throw new FederationRuntimeError("MSR_F_N5_EQUIVOCATION", "An attester already persisted a different signed head at this epoch and height.", 409);
      }
    }

    const prior = await client.query(
      `SELECT epoch, height, head_cert_sha256, state_hash, signature
         FROM public.msr_v2_hwm_heads
        WHERE federation_id=$1 AND validator_id=$2
        FOR UPDATE`,
      [attestation.federation, attestation.attester],
    );
    const priorRow = prior.rows[0];
    if (priorRow) {
      const priorEpoch = Number(priorRow.epoch);
      const priorHeight = Number(priorRow.height);
      if (priorEpoch > attestation.epoch || (priorEpoch === attestation.epoch && priorHeight > attestation.height)) {
        throw new FederationRuntimeError("MSR_F_N5_ROLLBACK", "HWM rollback rejected; validator must enter N5 and resynchronize.", 409);
      }
      if (priorEpoch === attestation.epoch && priorHeight === attestation.height) {
        const same = priorRow.head_cert_sha256 === attestation.headCertSha256 &&
          priorRow.state_hash === stateHash &&
          Buffer.from(priorRow.signature as Uint8Array).equals(Buffer.from(attestation.signature, "hex"));
        if (same) {
          await ensureWatermarkOutbox(client, attestation, stateHash);
          return {
            status: "duplicate",
            federation: attestation.federation,
            validator: attestation.attester,
            epoch: attestation.epoch,
            height: attestation.height,
            headCertSha256: attestation.headCertSha256,
          };
        }
        throw new FederationRuntimeError("MSR_F_N5_EQUIVOCATION", "Different HWM state was submitted at the same epoch and height; N5 review is required.", 409);
      }
    }
    const upsert = await client.query(
      `INSERT INTO public.msr_v2_hwm_heads
        (federation_id, validator_id, epoch, height, head_cert_sha256, state_hash, signature)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (federation_id, validator_id) DO UPDATE
         SET epoch=EXCLUDED.epoch, height=EXCLUDED.height,
             head_cert_sha256=EXCLUDED.head_cert_sha256,
             state_hash=EXCLUDED.state_hash, signature=EXCLUDED.signature
       WHERE (public.msr_v2_hwm_heads.epoch, public.msr_v2_hwm_heads.height)
               < (EXCLUDED.epoch, EXCLUDED.height)
          OR ((public.msr_v2_hwm_heads.epoch, public.msr_v2_hwm_heads.height)
               = (EXCLUDED.epoch, EXCLUDED.height)
              AND public.msr_v2_hwm_heads.head_cert_sha256 = EXCLUDED.head_cert_sha256
              AND public.msr_v2_hwm_heads.state_hash = EXCLUDED.state_hash
              AND public.msr_v2_hwm_heads.signature = EXCLUDED.signature)
       RETURNING federation_id, (xmax = 0) AS inserted`,
      [attestation.federation, attestation.attester, attestation.epoch, attestation.height,
       attestation.headCertSha256, stateHash, Buffer.from(attestation.signature, "hex")],
    );
    if (upsert.rows.length === 0) {
      const current = await client.query(
        `SELECT epoch, height, head_cert_sha256, state_hash FROM public.msr_v2_hwm_heads
          WHERE federation_id=$1 AND validator_id=$2 FOR KEY SHARE`,
        [attestation.federation, attestation.attester],
      );
      const row = current.rows[0];
      if (row && (Number(row.epoch) > attestation.epoch ||
          (Number(row.epoch) === attestation.epoch && Number(row.height) > attestation.height))) {
        throw new FederationRuntimeError("MSR_F_N5_ROLLBACK", "HWM rollback rejected; validator must enter N5 and resynchronize.", 409);
      }
      throw new FederationRuntimeError("MSR_F_N5_EQUIVOCATION", "Different HWM state was submitted at the same epoch and height; N5 review is required.", 409);
    }
    await ensureWatermarkOutbox(client, attestation, stateHash);
    return {
      status: priorRow || upsert.rows[0]?.inserted === true ? "inserted" : "duplicate",
      federation: attestation.federation,
      validator: attestation.attester,
      epoch: attestation.epoch,
      height: attestation.height,
      headCertSha256: attestation.headCertSha256,
    };
  });
}


export interface FederationWatermarkAssessmentInput {
  federation: number;
  validatorId: string;
}

export interface FederationWatermarkAssessmentResult {
  assessment: ReturnType<typeof assessWatermark>;
  /** HWM prerequisite only; this is not signing authority or a policy grant. */
  watermarkClear: boolean;
  n5Required: boolean;
  membershipEpoch: number;
  localHead: { epoch: number; height: number; headCertSha256: string } | null;
  peerEvidence: {
    received: number;
    validSignatures: number;
    invalidAttesters: string[];
    requiredQuorum: number;
  };
}

/**
 * Compares the database-persisted local head with append-only peer attestations.
 * The client cannot provide or downgrade its own local epoch/height.
 */
export async function assessFederationWatermark(
  pool: Pool,
  input: FederationWatermarkAssessmentInput,
): Promise<FederationWatermarkAssessmentResult> {
  if (!integer(input.federation, 1, 32_767) ||
      typeof input.validatorId !== "string" || input.validatorId.length < 1 || input.validatorId.length > 128) {
    throw new FederationRuntimeError("MSR_F_INVALID_WATERMARK_ASSESSMENT", "Watermark assessment request is malformed.", 422);
  }

  const client = await pool.connect();
  let began = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    began = true;
    await client.query("SET LOCAL statement_timeout = '10000ms'");

    const epochResult = await client.query(
      `SELECT epoch FROM public.msr_v2_epochs
        WHERE federation_id=$1 AND sealed=true
        ORDER BY epoch DESC
        LIMIT 1`,
      [input.federation],
    );
    const latestEpoch = epochResult.rows[0] ? Number(epochResult.rows[0].epoch) : NaN;
    if (!integer(latestEpoch)) {
      throw new FederationRuntimeError("MSR_F_EPOCH_NOT_SEALED", "No sealed membership epoch is available for this federation.", 409);
    }
    const { membership, watermarkMembership } = await loadMembership(client, input.federation, latestEpoch);
    if (!membership.validators[input.validatorId]) {
      throw new FederationRuntimeError("MSR_F_VALIDATOR_NOT_ELIGIBLE", "The local validator is not a member of the selected sealed epoch.", 403);
    }

    const localResult = await client.query(
      `SELECT epoch, height, head_cert_sha256
         FROM public.msr_v2_hwm_heads
        WHERE federation_id=$1 AND validator_id=$2
        LIMIT 1`,
      [input.federation, input.validatorId],
    );
    const localRow = localResult.rows[0];
    const localHead = localRow ? {
      epoch: Number(localRow.epoch),
      height: Number(localRow.height),
      headCertSha256: asText(localRow.head_cert_sha256, "local head_cert_sha256"),
    } : null;
    if (localHead && (!integer(localHead.epoch) || !integer(localHead.height) ||
        !HEX_64.test(localHead.headCertSha256))) {
      throw new FederationRuntimeError("MSR_F_CORRUPT_LOCAL_HWM", "Persisted local HWM coordinates or head hash are invalid.", 503);
    }

    // Only the latest statement per attester contributes to the current
    // assessment. Without this reduction, one validator could fill the 2048-row
    // cap with historical heights and crowd other members out of the quorum set.
    const peerResult = await client.query(
      `SELECT attester_id, epoch, height, head_cert_sha256, signature
         FROM (
           SELECT attester_id, epoch, height, head_cert_sha256, signature,
                  row_number() OVER (PARTITION BY attester_id ORDER BY height DESC) AS latest_rank
             FROM public.msr_v2_hwm_attestations
            WHERE federation_id=$1 AND epoch=$2
         ) AS latest_attestations
        WHERE latest_rank=1
        ORDER BY height DESC, attester_id ASC
        LIMIT 2048`,
      [input.federation, latestEpoch],
    );
    const attestations: WatermarkAttestation[] = peerResult.rows.map((row) => {
      if (!Buffer.isBuffer(row.signature) && !(row.signature instanceof Uint8Array)) {
        throw new FederationRuntimeError("MSR_F_CORRUPT_WATERMARK", "Persisted peer watermark signature is not binary.", 503);
      }
      const epoch = Number(row.epoch);
      const height = Number(row.height);
      if (!integer(epoch) || !integer(height)) {
        throw new FederationRuntimeError("MSR_F_CORRUPT_WATERMARK", "Persisted peer watermark coordinates are invalid.", 503);
      }
      return {
        v: 2,
        federation: input.federation,
        attester: asText(row.attester_id, "attester_id"),
        epoch,
        height,
        headCertSha256: asText(row.head_cert_sha256, "head_cert_sha256"),
        signature: Buffer.from(row.signature).toString("hex"),
      };
    });

    const validAttesters = attestations
      .filter((attestation) => verifyWatermarkAttestation(attestation, watermarkMembership))
      .map((attestation) => attestation.attester);
    const validAttesterSet = new Set(validAttesters);
    const peerEvidence = {
      received: attestations.length,
      validSignatures: validAttesterSet.size,
      invalidAttesters: attestations
        .filter((attestation) => !validAttesterSet.has(attestation.attester))
        .map((attestation) => attestation.attester),
      requiredQuorum: watermarkMembership.quorum,
    };
    const baselineAssessment: WatermarkAssessment = localHead
      ? assessWatermark({ local: localHead, attestations, membership: watermarkMembership })
      : {
          status: "NO_QUORUM_EVIDENCE",
          watermark: null,
          attestations: 0,
          validAttestations: 0,
        };

    // A locally persisted head cannot be newer than the latest sealed epoch
    // loaded from the same canonical runtime snapshot. Treat that impossible
    // state as N5/integrity divergence rather than granting a false clearance
    // merely because the local coordinates compare "ahead" of peer evidence.
    const assessment: WatermarkAssessment =
      localHead !== null && localHead.epoch > latestEpoch
        ? { ...baselineAssessment, status: "LOCAL_HEAD_MISMATCH" }
        : baselineAssessment;

    await client.query("COMMIT");
    began = false;

    const watermarkClear = localHead !== null && assessment.status === "OK";
    return {
      assessment,
      watermarkClear,
      n5Required: !watermarkClear,
      membershipEpoch: latestEpoch,
      localHead,
      peerEvidence,
    };
  } catch (error) {
    if (began) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
    }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("MSR_F_WATERMARK_ASSESSMENT_UNAVAILABLE", "Peer watermark assessment could not be completed.", 503);
  } finally {
    client.release();
  }
}

export async function readFederationRuntimeStatus(pool: Pool): Promise<{
  schema: "msr-f-runtime-status/v1";
  federations: Array<{
    federation: number;
    name: string;
    active: boolean;
    latestSealedEpoch: number | null;
    validators: number;
    quorum: number | null;
    certificates: number;
    votes: number;
    watermarks: number;
  }>;
}> {
  const result = await pool.query(
    `SELECT f.federation_id, f.name, f.active,
            e.epoch, e.quorum,
            COALESCE(v.validator_count,0)::int AS validators,
            COALESCE(c.certificate_count,0)::int AS certificates,
            COALESCE(x.vote_count,0)::int AS votes,
            COALESCE(h.watermark_count,0)::int AS watermarks
       FROM public.msr_v2_federations f
       LEFT JOIN LATERAL (
         SELECT epoch, quorum FROM public.msr_v2_epochs
          WHERE federation_id=f.federation_id AND sealed=true
          ORDER BY epoch DESC LIMIT 1
       ) e ON true
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS validator_count FROM public.msr_v2_validators
          WHERE federation_id=f.federation_id AND epoch=e.epoch
       ) v ON true
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS certificate_count FROM public.msr_v2_quorum_certs
          WHERE federation_id=f.federation_id AND epoch=e.epoch
       ) c ON true
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS vote_count FROM public.msr_v2_votes
          WHERE federation_id=f.federation_id AND epoch=e.epoch
       ) x ON true
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS watermark_count FROM public.msr_v2_hwm_heads
          WHERE federation_id=f.federation_id AND epoch=e.epoch
       ) h ON true
      ORDER BY f.federation_id ASC`,
  );
  return {
    schema: "msr-f-runtime-status/v1",
    federations: result.rows.map((row) => ({
      federation: Number(row.federation_id),
      name: asText(row.name, "name"),
      active: row.active === true,
      latestSealedEpoch: row.epoch === null || row.epoch === undefined ? null : Number(row.epoch),
      validators: Number(row.validators),
      quorum: row.quorum === null || row.quorum === undefined ? null : Number(row.quorum),
      certificates: Number(row.certificates),
      votes: Number(row.votes),
      watermarks: Number(row.watermarks),
    })),
  };
}
