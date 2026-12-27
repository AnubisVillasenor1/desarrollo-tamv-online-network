import { createCipheriv, createECDH, hkdfSync, randomBytes } from "node:crypto";
import { importJWK, SignJWT } from "jose";
import { validatePushSubscription, validateVapidConfig, type VapidConfig } from "./vapid-gate.ts";

/**
 * Envío Web Push real: JWT VAPID ES256 (RFC 8292) + cifrado aes128gcm
 * (RFC 8188 / RFC 8291) con WebCrypto-nativo de Node.
 *
 * Sin claves VAPID válidas no se cifra ni se envía nada: la compuerta de
 * `validateVapidConfig` se evalúa antes de tocar la red.
 */

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushSendResult {
  ok: boolean;
  status: number | null;
  gone: boolean;
  retryable: boolean;
  error: string | null;
}

export const WEB_PUSH_TTL_SECONDS = 86_400;
const VAPID_JWT_LIFETIME_SECONDS = 12 * 3600;
const RECORD_SIZE = 4096;
const HEADER_ID_LENGTH = 65;
const GCM_TAG_BYTES = 16;
const DELIMITER_LAST_RECORD = 0x02;

export function vapidConfigFromEnv(env: Record<string, string | undefined> = process.env): VapidConfig {
  return {
    publicKey: env.TAMV_VAPID_PUBLIC_KEY?.trim(),
    privateKey: env.TAMV_VAPID_PRIVATE_KEY?.trim(),
    subject: env.TAMV_VAPID_SUBJECT?.trim(),
  };
}

function base64UrlBytes(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

export async function createVapidJwt(options: {
  endpoint: string;
  config: VapidConfig;
  now?: Date;
}): Promise<string> {
  const gate = validateVapidConfig(options.config);
  if (!gate.ready) throw new Error(`VAPID_CONFIG_INVALID: ${gate.blockedBy.join("; ")}`);
  const publicKey = base64UrlBytes(options.config.publicKey!.trim());
  const privateScalar = base64UrlBytes(options.config.privateKey!.trim());
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: publicKey.subarray(1, 33).toString("base64url"),
    y: publicKey.subarray(33, 65).toString("base64url"),
    d: privateScalar.toString("base64url"),
  };
  const key = await importJWK(jwk, "ES256");
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);
  const audience = new URL(options.endpoint).origin;
  return new SignJWT({})
    .setProtectedHeader({ typ: "JWT", alg: "ES256" })
    .setAudience(audience)
    .setSubject(options.config.subject!.trim())
    .setIssuedAt(nowSeconds)
    .setExpirationTime(nowSeconds + VAPID_JWT_LIFETIME_SECONDS)
    .sign(key);
}

export function vapidAuthorizationHeader(jwt: string, publicKey: string): string {
  return `vapid t=${jwt}, k=${publicKey.trim()}`;
}

function hkdf(ikm: Buffer, salt: Buffer, info: Buffer, length: number): Buffer {
  return Buffer.from(hkdfSync("sha256", ikm, salt, info, length));
}

/**
 * Cifra un payload en un único registro aes128gcm (RFC 8291 §3.4).
 * Devuelve el cuerpo HTTP completo: cabecera (salt, rs, idlen, clave efímera)
 * seguida del texto cifrado con su etiqueta GCM.
 */
export function encryptPushPayload(params: {
  payload: string | Uint8Array;
  p256dh: string;
  auth: string;
}): { body: Buffer; salt: Buffer; serverPublicKey: Buffer } {
  const uaPublic = base64UrlBytes(params.p256dh);
  const authSecret = base64UrlBytes(params.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) throw new Error("p256dh inválido: se espera punto P-256 sin comprimir");
  if (authSecret.length < 16) throw new Error("auth inválido: se esperan al menos 16 bytes");

  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0", "utf8"), uaPublic, asPublic]);
  const ikm = hkdf(ecdhSecret, authSecret, keyInfo, 32);
  const salt = randomBytes(16);
  const cek = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12);

  const plaintext = typeof params.payload === "string" ? Buffer.from(params.payload, "utf8") : Buffer.from(params.payload);
  const record = Buffer.concat([plaintext, Buffer.from([DELIMITER_LAST_RECORD])]);

  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(record), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(16 + 4 + 1 + HEADER_ID_LENGTH);
  salt.copy(header, 0);
  header.writeUInt32BE(RECORD_SIZE, 16);
  header.writeUInt8(HEADER_ID_LENGTH, 20);
  asPublic.copy(header, 21);

  return { body: Buffer.concat([header, ciphertext]), salt, serverPublicKey: Buffer.from(asPublic) };
}

export async function sendWebPushNotification(
  subscription: PushSubscriptionRecord,
  payload: string,
  options: {
    config: VapidConfig;
    fetchImpl?: typeof fetch;
    ttlSeconds?: number;
    now?: Date;
  },
): Promise<WebPushSendResult> {
  const gate = validateVapidConfig(options.config);
  if (!gate.ready) {
    return { ok: false, status: null, gone: false, retryable: false, error: `VAPID_CONFIG_INVALID: ${gate.blockedBy.join("; ")}` };
  }
  const validated = validatePushSubscription({
    endpoint: subscription.endpoint,
    keys: { p256dh: subscription.p256dh, auth: subscription.auth },
  });
  if (!validated.valid) {
    return { ok: false, status: null, gone: true, retryable: false, error: validated.errors.join("; ") };
  }
  const { body } = encryptPushPayload({
    payload,
    p256dh: subscription.p256dh,
    auth: subscription.auth,
  });
  const jwt = await createVapidJwt({ endpoint: subscription.endpoint, config: options.config, now: options.now });
  const fetchImpl = options.fetchImpl ?? fetch;
  const ttl = Math.floor(options.ttlSeconds ?? WEB_PUSH_TTL_SECONDS);

  let response: Response;
  try {
    response = await fetchImpl(subscription.endpoint, {
      method: "POST",
      headers: {
        authorization: vapidAuthorizationHeader(jwt, options.config.publicKey!.trim()),
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: String(ttl),
        urgency: "normal",
      },
      body: new Uint8Array(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    return {
      ok: false,
      status: null,
      gone: false,
      retryable: true,
      error: error instanceof Error ? error.message : "fallo de red",
    };
  }

  if (response.status >= 200 && response.status < 300) {
    return { ok: true, status: response.status, gone: false, retryable: false, error: null };
  }
  if (response.status === 404 || response.status === 410) {
    return { ok: false, status: response.status, gone: true, retryable: false, error: `suscripción expirada (HTTP ${response.status})` };
  }
  if (response.status === 429 || response.status >= 500) {
    return { ok: false, status: response.status, gone: false, retryable: true, error: `HTTP ${response.status}` };
  }
  return { ok: false, status: response.status, gone: false, retryable: false, error: `HTTP ${response.status}` };
}

export const WEB_PUSH_CLIENT_LIMITS = {
  maxPayloadBytes: 3_500,
  maxSubscriptionsPerUser: 10,
} as const;

export function assertPushPayloadFitsEncryption(payload: string): void {
  const size = Buffer.byteLength(payload, "utf8");
  if (size + 1 + GCM_TAG_BYTES > WEB_PUSH_CLIENT_LIMITS.maxPayloadBytes) {
    throw new Error("payload push excede el límite práctico de 3500 bytes");
  }
}
