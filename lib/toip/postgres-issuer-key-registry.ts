import { createHash, createPublicKey } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { verifyToipRecord, type ToipSignedRecord } from "./v0_3.ts";

const fingerprint = (derBase64: string) => createHash("sha256").update(Buffer.from(derBase64, "base64")).digest("hex");
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const issuerPattern = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,299}$/;
const fingerprintPattern = /^[a-f0-9]{64}$/;

export type ToipKeyOperation = "bind" | "rotate" | "revoke";
export type ToipF1Authorization = {
  authorization: string;
  operation: ToipKeyOperation;
  issuer: string;
  keyFingerprint: string;
  previousFingerprint?: string;
};

/**
 * Must be connected to the authoritative F1 authorization verifier. This registry
 * intentionally has no default/trusting verifier: without one every mutation fails closed.
 */
export type VerifyF1Authorization = (input: ToipF1Authorization) => Promise<boolean>;

export type ToipIssuerKey = {
  issuer: string;
  keyFingerprint: string;
  publicKeyDerBase64: string;
  status: "active" | "superseded" | "revoked";
  authorizationDigest: string;
  validFrom: string;
  validUntil: string | null;
  replacedBy: string | null;
  revokedAt: string | null;
};

function validatePublicKey(derBase64: string, expectedFingerprint: string) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(derBase64) || !fingerprintPattern.test(expectedFingerprint) || fingerprint(derBase64) !== expectedFingerprint) {
    throw new TypeError("TOIP key fingerprint mismatch");
  }
  const key = createPublicKey({ key: Buffer.from(derBase64, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "ed25519") throw new TypeError("TOIP issuer keys must be Ed25519");
}

async function authorized(verify: VerifyF1Authorization, input: ToipF1Authorization) {
  if (!input.authorization?.trim() || input.authorization.length > 16_384) return false;
  try { return await verify(input); } catch { return false; }
}

/**
 * Durable key lifecycle for TOIP issuers. Callers must supply a verifier backed by
 * F1's real trust/policy service. A callback that merely trusts user input defeats
 * the security model; this module deliberately does not invent F1 credentials.
 */
export class PostgresToipIssuerKeyRegistry {
  constructor(private readonly pool: Pool, private readonly verifyF1Authorization: VerifyF1Authorization) {
    if (typeof verifyF1Authorization !== "function") throw new TypeError("A trusted F1 authorization verifier is required");
  }

  async bindInitialKey(input: { issuer: string; publicKeyDerBase64: string; keyFingerprint: string; f1Authorization: string }): Promise<ToipIssuerKey> {
    const { issuer, publicKeyDerBase64, keyFingerprint, f1Authorization } = input;
    if (!issuerPattern.test(issuer)) throw new TypeError("Invalid TOIP issuer");
    validatePublicKey(publicKeyDerBase64, keyFingerprint);
    const auth: ToipF1Authorization = { authorization: f1Authorization, operation: "bind", issuer, keyFingerprint };
    if (!await authorized(this.verifyF1Authorization, auth)) throw new Error("F1_AUTHORIZATION_REJECTED");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query("SELECT key_fingerprint FROM public.toip_issuer_keys WHERE issuer=$1 AND status='active' FOR UPDATE", [issuer]);
      if (current.rowCount) throw new Error("ACTIVE_KEY_ALREADY_EXISTS");
      const inserted = await client.query(
        `INSERT INTO public.toip_issuer_keys (issuer,key_fingerprint,public_key_der_base64,status,authorization_digest)
         VALUES ($1,$2,$3,'active',$4) RETURNING issuer,key_fingerprint,public_key_der_base64,status,authorization_digest,valid_from,valid_until,replaced_by,revoked_at`,
        [issuer,keyFingerprint,publicKeyDerBase64,sha256(f1Authorization)],
      );
      await client.query("COMMIT");
      return this.mapRow(inserted.rows[0]);
    } catch (error) { await this.rollback(client); throw error; } finally { client.release(); }
  }

  async rotateKey(input: { issuer: string; previousFingerprint: string; publicKeyDerBase64: string; keyFingerprint: string; f1Authorization: string }): Promise<ToipIssuerKey> {
    const { issuer, previousFingerprint, publicKeyDerBase64, keyFingerprint, f1Authorization } = input;
    if (!issuerPattern.test(issuer) || !fingerprintPattern.test(previousFingerprint)) throw new TypeError("Invalid issuer or previous key fingerprint");
    validatePublicKey(publicKeyDerBase64, keyFingerprint);
    if (previousFingerprint === keyFingerprint) throw new TypeError("Rotation must introduce a different key");
    const auth: ToipF1Authorization = { authorization: f1Authorization, operation: "rotate", issuer, keyFingerprint, previousFingerprint };
    if (!await authorized(this.verifyF1Authorization, auth)) throw new Error("F1_AUTHORIZATION_REJECTED");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query(
        "SELECT key_fingerprint FROM public.toip_issuer_keys WHERE issuer=$1 AND status='active' FOR UPDATE",
        [issuer],
      );
      if (current.rows[0]?.key_fingerprint !== previousFingerprint) throw new Error("ACTIVE_KEY_MISMATCH");
      await client.query(
        "UPDATE public.toip_issuer_keys SET status='superseded', valid_until=now(), replaced_by=$2 WHERE issuer=$1 AND key_fingerprint=$3 AND status='active'",
        [issuer,keyFingerprint,previousFingerprint],
      );
      const inserted = await client.query(
        `INSERT INTO public.toip_issuer_keys (issuer,key_fingerprint,public_key_der_base64,status,authorization_digest)
         VALUES ($1,$2,$3,'active',$4) RETURNING issuer,key_fingerprint,public_key_der_base64,status,authorization_digest,valid_from,valid_until,replaced_by,revoked_at`,
        [issuer,keyFingerprint,publicKeyDerBase64,sha256(f1Authorization)],
      );
      await client.query("COMMIT");
      return this.mapRow(inserted.rows[0]);
    } catch (error) { await this.rollback(client); throw error; } finally { client.release(); }
  }

  async revokeKey(input: { issuer: string; keyFingerprint: string; f1Authorization: string }): Promise<void> {
    const { issuer, keyFingerprint, f1Authorization } = input;
    if (!issuerPattern.test(issuer) || !fingerprintPattern.test(keyFingerprint)) throw new TypeError("Invalid issuer or key fingerprint");
    const auth: ToipF1Authorization = { authorization: f1Authorization, operation: "revoke", issuer, keyFingerprint };
    if (!await authorized(this.verifyF1Authorization, auth)) throw new Error("F1_AUTHORIZATION_REJECTED");
    const result = await this.pool.query(
      `UPDATE public.toip_issuer_keys SET status='revoked', revoked_at=now(), valid_until=COALESCE(valid_until,now())
       WHERE issuer=$1 AND key_fingerprint=$2 AND status IN ('active','superseded')`,
      [issuer,keyFingerprint],
    );
    if (result.rowCount !== 1) throw new Error("KEY_NOT_FOUND_OR_ALREADY_REVOKED");
  }

  async verifyRecord(record: unknown, content: string | Uint8Array): Promise<
    | { valid: true; recordDigest: string; keyFingerprint: string }
    | { valid: false; code: "CRYPTOGRAPHIC_VERIFICATION_FAILED" | "ISSUER_KEY_NOT_TRUSTED" | "TRUST_REGISTRY_UNAVAILABLE" }
  > {
    const cryptographic = verifyToipRecord(record, content);
    if (!cryptographic.valid) return { valid: false, code: "CRYPTOGRAPHIC_VERIFICATION_FAILED" };
    const signed = record as ToipSignedRecord;
    try {
      const trusted = await this.pool.query(
        `SELECT 1 FROM public.toip_issuer_keys
          WHERE issuer=$1 AND key_fingerprint=$2
            AND status IN ('active','superseded')
            AND valid_from <= $3
            AND (valid_until IS NULL OR $3 <= valid_until)
          LIMIT 1`,
        [signed.payload.issuer, signed.keyFingerprint, signed.payload.createdAt],
      );
      if (trusted.rowCount !== 1) return { valid: false, code: "ISSUER_KEY_NOT_TRUSTED" };
      return { valid: true, recordDigest: cryptographic.recordDigest, keyFingerprint: cryptographic.keyFingerprint };
    } catch {
      return { valid: false, code: "TRUST_REGISTRY_UNAVAILABLE" };
    }
  }

  async resolveActiveKey(issuer: string): Promise<ToipIssuerKey | null> {
    if (!issuerPattern.test(issuer)) throw new TypeError("Invalid TOIP issuer");
    const result = await this.pool.query(
      `SELECT issuer,key_fingerprint,public_key_der_base64,status,authorization_digest,valid_from,valid_until,replaced_by,revoked_at
       FROM public.toip_issuer_keys WHERE issuer=$1 AND status='active' AND valid_from <= now() AND (valid_until IS NULL OR valid_until > now())`,
      [issuer],
    );
    return result.rows[0] ? this.mapRow(result.rows[0]) : null;
  }

  private mapRow(row: any): ToipIssuerKey {
    return {
      issuer: row.issuer, keyFingerprint: row.key_fingerprint, publicKeyDerBase64: row.public_key_der_base64,
      status: row.status, authorizationDigest: row.authorization_digest,
      validFrom: new Date(row.valid_from).toISOString(), validUntil: row.valid_until ? new Date(row.valid_until).toISOString() : null,
      replacedBy: row.replaced_by, revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
    };
  }

  private async rollback(client: PoolClient) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
  }
}
