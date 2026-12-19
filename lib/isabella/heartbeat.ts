// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { sign as edSign, verify as edVerify, type KeyObject } from "node:crypto";
import { sql } from "drizzle-orm";
import { canonicalize } from "./aibom-generator.ts";
import { rowsOf, type Db, type SqlRunner } from "./db-util.ts";
import type { FederationId } from "./failure-flow-map.ts";
import { CLOCK_SKEW_MS, HEARTBEAT_MAX_AGE_MS } from "./policy-evaluator.ts";

export const FEDERATION_IDS: readonly FederationId[] = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"];

export interface SignedHeartbeat {
  readonly federation: FederationId;
  readonly nodeId: string;
  readonly seq: number;
  readonly timestamp: string;
  readonly nonce: string;
  readonly signature: string;
}

function payloadOf(h: Omit<SignedHeartbeat, "signature">): Buffer {
  return Buffer.from(
    canonicalize({
      federation: h.federation,
      nodeId: h.nodeId,
      nonce: h.nonce,
      seq: h.seq,
      timestamp: h.timestamp,
    }),
    "utf8",
  );
}

export function signHeartbeat(fields: Omit<SignedHeartbeat, "signature">, privateKey: KeyObject): SignedHeartbeat {
  return { ...fields, signature: edSign(null, payloadOf(fields), privateKey).toString("base64") };
}

export function verifyHeartbeatEnvelope(
  hb: SignedHeartbeat,
  keys: ReadonlyMap<FederationId, KeyObject>,
  now: Date,
): string[] {
  const r: string[] = [];
  if (typeof hb !== "object" || hb === null) return ["HEARTBEAT_MALFORMED"];
  const key = keys.get(hb.federation);
  if (!key) r.push("HEARTBEAT_FEDERATION_UNKNOWN");
  if (typeof hb.nodeId !== "string" || hb.nodeId.trim().length === 0 || hb.nodeId.length > 128) {
    r.push("HEARTBEAT_NODE_INVALID");
  }
  if (typeof hb.nonce !== "string" || hb.nonce.length < 16 || hb.nonce.length > 128) {
    r.push("HEARTBEAT_NONCE_WEAK");
  }
  const seqValid = typeof hb.seq === "number" && Number.isInteger(hb.seq) && hb.seq >= 0 && Number.isSafeInteger(hb.seq);
  if (!seqValid) r.push("HEARTBEAT_SEQ_INVALID");
  const ts = typeof hb.timestamp === "string" ? Date.parse(hb.timestamp) : Number.NaN;
  if (Number.isNaN(ts) || typeof now !== "object" || now === null || Number.isNaN(now.getTime())) {
    r.push("HEARTBEAT_TIMESTAMP_INVALID");
  } else if (Math.abs(now.getTime() - ts) > CLOCK_SKEW_MS) {
    r.push("HEARTBEAT_TIMESTAMP_OUT_OF_WINDOW");
  }
  if (typeof hb.signature !== "string") {
    r.push("HEARTBEAT_SIGNATURE_MALFORMED");
  } else {
    const sig = Buffer.from(hb.signature, "base64");
    const signable =
      typeof hb.federation === "string" &&
      typeof hb.nodeId === "string" &&
      typeof hb.nonce === "string" &&
      typeof hb.timestamp === "string" &&
      seqValid;
    if (sig.length !== 64) r.push("HEARTBEAT_SIGNATURE_MALFORMED");
    else if (key && signable && !edVerify(null, payloadOf(hb), key, sig)) r.push("HEARTBEAT_SIGNATURE_INVALID");
  }
  return r;
}

export async function ingestHeartbeat(
  db: Db,
  hb: SignedHeartbeat,
  keys: ReadonlyMap<FederationId, KeyObject>,
  now: Date,
): Promise<{ accepted: boolean; reasons: string[] }> {
  const reasons = verifyHeartbeatEnvelope(hb, keys, now);
  if (reasons.length > 0) return { accepted: false, reasons };
  return db.transaction(async (tx) => {
    const fresh = rowsOf<{ nonce: string }>(await tx.execute(sql`
      INSERT INTO isabella_replay_nonces (scope, nonce) VALUES (${`HB:${hb.federation}`}, ${hb.nonce})
      ON CONFLICT DO NOTHING RETURNING nonce`));
    if (fresh.length !== 1) return { accepted: false, reasons: ["HEARTBEAT_REPLAY"] };
    const up = rowsOf<{ federation: string }>(await tx.execute(sql`
      INSERT INTO isabella_federation_state (federation, last_verified_at, last_seq, operational, updated_at)
      VALUES (${hb.federation}, ${now.toISOString()}::timestamptz, ${hb.seq}, TRUE, now())
      ON CONFLICT (federation) DO UPDATE
        SET last_verified_at = EXCLUDED.last_verified_at, last_seq = EXCLUDED.last_seq, operational = TRUE, updated_at = now()
        WHERE isabella_federation_state.last_seq < EXCLUDED.last_seq
      RETURNING federation`));
    return up.length === 1
      ? { accepted: true, reasons: [] }
      : { accepted: false, reasons: ["HEARTBEAT_SEQ_NOT_MONOTONIC"] };
  });
}

export interface MeshStatus {
  readonly operational: boolean;
  readonly stale: readonly FederationId[];
  readonly oldestVerifiedAt: string | null;
}

export async function getMeshStatus(
  db: SqlRunner,
  now: Date,
  required: readonly FederationId[] = FEDERATION_IDS,
): Promise<MeshStatus> {
  const rows = rowsOf<{ federation: FederationId; last_verified_at: Date | string; operational: boolean }>(
    await db.execute(sql`SELECT federation, last_verified_at, operational FROM isabella_federation_state`));
  const byFed = new Map(rows.map((r) => [r.federation, r] as const));
  const stale: FederationId[] = [];
  let oldest: number | null = null;
  for (const f of required) {
    const row = byFed.get(f);
    const ts = row ? new Date(row.last_verified_at).getTime() : Number.NaN;
    const age = now.getTime() - ts;
    if (
      !row ||
      Number.isNaN(ts) ||
      !row.operational ||
      age > HEARTBEAT_MAX_AGE_MS ||
      age < -CLOCK_SKEW_MS
    ) {
      stale.push(f);
    }
    if (!Number.isNaN(ts)) oldest = oldest === null ? ts : Math.min(oldest, ts);
  }
  const anyMissing = required.some((f) => !byFed.has(f));
  const operational = stale.length === 0;
  return {
    operational,
    stale,
    oldestVerifiedAt: operational || !anyMissing ? (oldest === null ? null : new Date(oldest).toISOString()) : null,
  };
}

export async function sweepStaleFederations(db: SqlRunner, now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - HEARTBEAT_MAX_AGE_MS).toISOString();
  const futureLimit = new Date(now.getTime() + CLOCK_SKEW_MS).toISOString();
  const r = rowsOf<{ federation: string }>(await db.execute(sql`
    UPDATE isabella_federation_state SET operational = FALSE, updated_at = now()
    WHERE operational = TRUE
      AND (last_verified_at < ${cutoff}::timestamptz OR last_verified_at > ${futureLimit}::timestamptz)
    RETURNING federation`));
  return r.length;
}
