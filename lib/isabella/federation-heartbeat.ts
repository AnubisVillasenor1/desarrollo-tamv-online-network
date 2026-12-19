import { createHash } from "node:crypto";
import { canonicalJson, verifyEd25519Signature, type HeptaCode } from "./mlops-crypto.ts";

export interface SignedFederationHeartbeat {
  federation: HeptaCode;
  nodeId: string;
  sequence: number;
  issuedAt: string;
  nonce: string;
  signatureBase64: string;
}

export interface VerifiedFederationHeartbeat {
  federation: HeptaCode;
  nodeId: string;
  sequence: number;
  issuedAt: string;
  nonce: string;
  payloadSha256: string;
}

export type HeartbeatVerification =
  | { ok: true; heartbeat: VerifiedFederationHeartbeat }
  | { ok: false; code: "INVALID_HEARTBEAT" | "UNTRUSTED_NODE" | "STALE_HEARTBEAT" | "INVALID_SIGNATURE" };

const FEDERATIONS = new Set<HeptaCode>(["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
const MAX_CLOCK_SKEW_MS = 120_000;

export function verifySignedFederationHeartbeat(
  input: unknown,
  trustedPublicKeys: Readonly<Record<string, string>>,
  nowMs = Date.now(),
): HeartbeatVerification {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, code: "INVALID_HEARTBEAT" };
  const row = input as Record<string, unknown>;
  if (
    typeof row.federation !== "string" || !FEDERATIONS.has(row.federation as HeptaCode) ||
    typeof row.nodeId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(row.nodeId) ||
    !Number.isSafeInteger(row.sequence) || (row.sequence as number) < 1 ||
    typeof row.issuedAt !== "string" || !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/.test(row.issuedAt) || !Number.isFinite(Date.parse(row.issuedAt)) || new Date(row.issuedAt).toISOString() !== row.issuedAt ||
    typeof row.nonce !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(row.nonce) ||
    typeof row.signatureBase64 !== "string"
  ) return { ok: false, code: "INVALID_HEARTBEAT" };

  const issuedAtMs = Date.parse(row.issuedAt);
  if (Math.abs(nowMs - issuedAtMs) > MAX_CLOCK_SKEW_MS) return { ok: false, code: "STALE_HEARTBEAT" };

  const federation = row.federation as HeptaCode;
  const nodeId = row.nodeId;
  const publicKeyHex = trustedPublicKeys[`${federation}:${nodeId}`];
  if (typeof publicKeyHex !== "string" || !/^[a-f0-9]{64}$/.test(publicKeyHex)) {
    return { ok: false, code: "UNTRUSTED_NODE" };
  }

  const payload = {
    schema: "tamv.isabella.federation-heartbeat.v1",
    federation,
    nodeId,
    sequence: row.sequence as number,
    issuedAt: row.issuedAt,
    nonce: row.nonce,
  };
  const canonical = canonicalJson(payload);
  if (!verifyEd25519Signature(canonical, row.signatureBase64, publicKeyHex)) {
    return { ok: false, code: "INVALID_SIGNATURE" };
  }

  return {
    ok: true,
    heartbeat: {
      ...payload,
      payloadSha256: createHashSha256(canonical),
    },
  };
}

function createHashSha256(value: string): string {
  // Use the same canonical payload encoding as the signature verifier.
  return createHash("sha256").update(value, "utf8").digest("hex");
}
