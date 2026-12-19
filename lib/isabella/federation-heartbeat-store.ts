import { pool } from "@/lib/db";
import { verifySignedFederationHeartbeat } from "./federation-heartbeat";

export type HeartbeatIngestResult =
  | { ok: true; federation: string; nodeId: string; sequence: number; payloadSha256: string }
  | { ok: false; status: 400 | 401 | 409 | 503; code: string };

export async function ingestSignedFederationHeartbeat(
  input: unknown,
  trustedPublicKeys: Readonly<Record<string, string>>,
  nowMs = Date.now(),
): Promise<HeartbeatIngestResult> {
  const verified = verifySignedFederationHeartbeat(input, trustedPublicKeys, nowMs);
  if (!verified.ok) {
    const status = verified.code === "UNTRUSTED_NODE" || verified.code === "INVALID_SIGNATURE" ? 401
      : verified.code === "STALE_HEARTBEAT" ? 409 : 400;
    return { ok: false, status, code: verified.code };
  }

  const heartbeat = verified.heartbeat;
  const client = await pool.connect().catch(() => null);
  if (!client) return { ok: false, status: 503, code: "HEARTBEAT_PERSISTENCE_UNAVAILABLE" };
  try {
    await client.query("BEGIN");
    const nonce = await client.query(
      `INSERT INTO public.isabella_replay_nonces (scope, nonce)
       VALUES ($1, $2)
       ON CONFLICT (scope, nonce) DO NOTHING
       RETURNING nonce`,
      [`heartbeat:${heartbeat.federation}`, heartbeat.nonce],
    );
    if (nonce.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { ok: false, status: 409, code: "HEARTBEAT_REPLAY" };
    }

    const state = await client.query(
      `INSERT INTO public.isabella_federation_state
         (federation, last_verified_at, last_seq, operational, updated_at)
       VALUES ($1, $2::timestamptz, $3, TRUE, CURRENT_TIMESTAMP)
       ON CONFLICT (federation) DO UPDATE
         SET last_verified_at = EXCLUDED.last_verified_at,
             last_seq = EXCLUDED.last_seq,
             operational = TRUE,
             updated_at = CURRENT_TIMESTAMP
       WHERE public.isabella_federation_state.last_seq < EXCLUDED.last_seq
         AND public.isabella_federation_state.last_verified_at <= EXCLUDED.last_verified_at
       RETURNING federation`,
      [heartbeat.federation, heartbeat.issuedAt, heartbeat.sequence],
    );
    if (state.rowCount !== 1) {
      await client.query("ROLLBACK");
      return { ok: false, status: 409, code: "HEARTBEAT_SEQUENCE_NOT_MONOTONIC" };
    }
    if (heartbeat.sequence % 100 === 0) {
      await client.query(
        "DELETE FROM public.isabella_replay_nonces WHERE seen_at < CURRENT_TIMESTAMP - INTERVAL '1 day'",
      );
    }
    await client.query("COMMIT");
    return {
      ok: true,
      federation: heartbeat.federation,
      nodeId: heartbeat.nodeId,
      sequence: heartbeat.sequence,
      payloadSha256: heartbeat.payloadSha256,
    };
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* preserve fail-closed result */ }
    return { ok: false, status: 503, code: "HEARTBEAT_PERSISTENCE_UNAVAILABLE" };
  } finally {
    client.release();
  }
}

export async function readFederationLiveness(nowMs = Date.now()) {
  const result = await pool.query(
    `SELECT federation, last_verified_at, last_seq, operational
       FROM public.isabella_federation_state
      ORDER BY federation ASC`,
  );
  return result.rows.map((row: { federation: string; last_verified_at: Date | string; last_seq: string | number; operational: boolean }) => {
    const lastVerifiedMs = new Date(row.last_verified_at).getTime();
    const ageMs = Math.max(0, nowMs - lastVerifiedMs);
    const fresh = Number.isFinite(lastVerifiedMs) && ageMs <= 120_000 && row.operational === true;
    return {
      federation: row.federation,
      lastVerifiedAt: new Date(lastVerifiedMs).toISOString(),
      sequence: Number(row.last_seq),
      ageMs,
      operational: fresh,
      reason: fresh ? null : "HEARTBEAT_STALE_OR_DEGRADED",
    };
  });
}
