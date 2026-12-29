import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Isabella Cero auth helper (local, fail-closed when configured).
 * Adapted from TAMV AAA MVP HMAC-key pattern (concept): no plaintext key logging,
 * constant-time comparison, explicit deny.
 *
 * Status: UNVERIFIED. Not a complete IAM system.
 */

export interface CeroAuthResult {
  ok: boolean;
  mode: "disabled" | "bearer-hmac" | "bearer-static";
  reason: "AUTH_OK" | "AUTH_NOT_CONFIGURED" | "AUTH_REQUIRED" | "INVALID_CREDENTIAL";
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export function verifyCeroBearer(request: Request): CeroAuthResult {
  const masterB64 = process.env.ISABELLA_CERO_MASTER_KEY_B64?.trim();
  const staticToken = process.env.ISABELLA_CERO_API_TOKEN?.trim();
  if (!masterB64 && !staticToken) {
    return { ok: true, mode: "disabled", reason: "AUTH_NOT_CONFIGURED" };
  }

  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return { ok: false, mode: masterB64 ? "bearer-hmac" : "bearer-static", reason: "AUTH_REQUIRED" };
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) return { ok: false, mode: masterB64 ? "bearer-hmac" : "bearer-static", reason: "INVALID_CREDENTIAL" };

  if (staticToken) {
    return safeEqual(token, staticToken)
      ? { ok: true, mode: "bearer-static", reason: "AUTH_OK" }
      : { ok: false, mode: "bearer-static", reason: "INVALID_CREDENTIAL" };
  }

  try {
    const key = Buffer.from(masterB64 as string, "base64");
    if (key.length < 32) return { ok: false, mode: "bearer-hmac", reason: "INVALID_CREDENTIAL" };
    // Token format: tamv_<keyId>_<secret>; verifier = HMAC(master, token) encoded as hex in env map? 
    // For minimal cableado we accept HMAC-derived token: tamv1.<sig> where sig=hmac(master,"isabella-cero").
    const expected = "tamv1." + createHmac("sha256", key).update("isabella-cero").digest("hex");
    return safeEqual(token, expected)
      ? { ok: true, mode: "bearer-hmac", reason: "AUTH_OK" }
      : { ok: false, mode: "bearer-hmac", reason: "INVALID_CREDENTIAL" };
  } catch {
    return { ok: false, mode: "bearer-hmac", reason: "INVALID_CREDENTIAL" };
  }
}
