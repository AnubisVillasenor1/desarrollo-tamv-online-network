import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const CITEMESH_TOKEN_ISSUER = "tamv-citemesh";
export const CITEMESH_TOKEN_AUDIENCE = "citemesh-sfu";
const ROOM_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const NODE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u;

function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

export function safeCompare(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createCitemeshInternalSignature(input) {
  const bodyText = String(input.rawBody);
  const message = [
    "CITEMESH:INTERNAL:V1",
    String(input.method).toUpperCase(),
    input.pathname,
    input.timestamp,
    input.nonce,
    input.nodeId,
    sha256(bodyText),
  ].join("\n");
  return createHmac("sha256", input.secret).update(message, "utf8").digest("hex");
}

export function verifyCitemeshInternalSignature(input) {
  if (
    typeof input.timestamp !== "string" || !/^\d{13}$/u.test(input.timestamp) ||
    typeof input.nonce !== "string" || !/^[0-9a-f-]{36}$/iu.test(input.nonce) ||
    typeof input.signature !== "string" || !/^[0-9a-f]{64}$/u.test(input.signature)
  ) {
    throw new Error("INTERNAL_AUTH_HEADERS_INVALID");
  }
  const nowMs = input.nowMs ?? Date.now();
  const skewMs = input.maxClockSkewMs ?? 60_000;
  if (Math.abs(nowMs - Number(input.timestamp)) > skewMs) throw new Error("INTERNAL_CLOCK_SKEW");
  const expected = createCitemeshInternalSignature(input);
  if (!safeCompare(expected, input.signature)) throw new Error("INTERNAL_SIGNATURE_INVALID");
  return true;
}

export function signCitemeshJoinToken(claims, secret) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("JOIN_TOKEN_SECRET_INVALID");
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const unsigned = header + "." + payload;
  const signature = createHmac("sha256", secret).update(unsigned).digest("base64url");
  return unsigned + "." + signature;
}

export function verifyCitemeshJoinToken(token, options = {}) {
  const secret = options.secret;
  if (typeof secret !== "string" || secret.length < 32) throw new Error("JOIN_TOKEN_SECRET_INVALID");
  if (typeof token !== "string" || token.length > 8192) throw new Error("JOIN_TOKEN_INVALID");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("JOIN_TOKEN_INVALID");
  const unsigned = parts[0] + "." + parts[1];
  const expected = createHmac("sha256", secret).update(unsigned).digest("base64url");
  if (!safeCompare(expected, parts[2])) throw new Error("JOIN_TOKEN_SIGNATURE_INVALID");

  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new Error("JOIN_TOKEN_INVALID");
  }

  if (header?.alg !== "HS256" || header?.typ !== "JWT") throw new Error("JOIN_TOKEN_ALGORITHM_INVALID");
  if (claims?.iss !== (options.issuer ?? CITEMESH_TOKEN_ISSUER) ||
      claims?.aud !== (options.audience ?? CITEMESH_TOKEN_AUDIENCE)) {
    throw new Error("JOIN_TOKEN_AUDIENCE_INVALID");
  }
  if (typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 256) {
    throw new Error("JOIN_TOKEN_SUBJECT_INVALID");
  }
  if (typeof claims.roomId !== "string" || !ROOM_ID_RE.test(claims.roomId)) {
    throw new Error("JOIN_TOKEN_ROOM_INVALID");
  }
  if (!["owner", "moderator", "participant"].includes(claims.role)) throw new Error("JOIN_TOKEN_ROLE_INVALID");

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = options.clockSkewSeconds ?? 30;
  if (
    !Number.isInteger(claims.iat) ||
    !Number.isInteger(claims.exp) ||
    claims.iat > now + skew ||
    claims.exp <= now - skew ||
    claims.exp - claims.iat > 3600
  ) {
    throw new Error("JOIN_TOKEN_EXPIRED_OR_INVALID");
  }
  if (claims.exp <= now) throw new Error("JOIN_TOKEN_EXPIRED");
  if (typeof claims.jti !== "string" || claims.jti.length < 16 || claims.jti.length > 128) {
    throw new Error("JOIN_TOKEN_JTI_INVALID");
  }
  return claims;
}
