/**
 * Notificaciones push (Web Push / VAPID) — compuerta fail-closed.
 *
 * Sin claves VAPID de Edwin no hay suscripción ni envío: este módulo
 * valida claves y suscripciones con lógica real (longitudes RFC 8292 /
 * RFC 8291) y construye el payload, pero el estado permanece gated
 * hasta que existan `TAMV_VAPID_PUBLIC_KEY`, `TAMV_VAPID_PRIVATE_KEY`
 * y `TAMV_VAPID_SUBJECT` documentadas en `.env.example` (coordinación
 * con el lote que posee ese archivo) y configuradas por Edwin.
 */
export const VAPID_REQUIRED_CONFIG = [
  "TAMV_VAPID_PUBLIC_KEY", "TAMV_VAPID_PRIVATE_KEY", "TAMV_VAPID_SUBJECT",
] as const;

export interface VapidConfig { publicKey?: string; privateKey?: string; subject?: string }

function base64UrlBytes(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try { return new Uint8Array(Buffer.from(value, "base64url")); } catch { return null; }
}

export function validateVapidConfig(config: VapidConfig): { ready: boolean; blockedBy: string[] } {
  const blockedBy: string[] = [];
  const pub = config.publicKey ? base64UrlBytes(config.publicKey.trim()) : null;
  if (!pub || pub.length !== 65 || pub[0] !== 0x04) blockedBy.push("TAMV_VAPID_PUBLIC_KEY: punto P-256 sin comprimir de 65 bytes en base64url");
  const priv = config.privateKey ? base64UrlBytes(config.privateKey.trim()) : null;
  if (!priv || priv.length !== 32) blockedBy.push("TAMV_VAPID_PRIVATE_KEY: escalar P-256 de 32 bytes en base64url");
  const subject = config.subject?.trim() ?? "";
  if (!subject.startsWith("mailto:") && !subject.startsWith("https://")) blockedBy.push("TAMV_VAPID_SUBJECT: mailto: o URL https del operador");
  return { ready: blockedBy.length === 0, blockedBy };
}

export interface PushSubscriptionInput { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }

export function validatePushSubscription(input: PushSubscriptionInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  let endpointOk = false;
  if (typeof input.endpoint === "string") {
    try { const url = new URL(input.endpoint); endpointOk = url.protocol === "https:" && !url.username && !url.password; } catch { endpointOk = false; }
  }
  if (!endpointOk) errors.push("endpoint debe ser URL https sin credenciales");
  const p256dh = typeof input.keys?.p256dh === "string" ? base64UrlBytes(input.keys.p256dh) : null;
  if (!p256dh || p256dh.length !== 65 || p256dh[0] !== 0x04) errors.push("keys.p256dh debe ser punto P-256 de 65 bytes");
  const auth = typeof input.keys?.auth === "string" ? base64UrlBytes(input.keys.auth) : null;
  if (!auth || auth.length < 16) errors.push("keys.auth debe tener al menos 16 bytes");
  return { valid: errors.length === 0, errors };
}

export function buildPushPayload(input: { title: string; body: string; url?: string }): string {
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 500);
  if (!title || !body) throw new Error("push payload requiere título y cuerpo");
  const url = input.url && input.url.startsWith("/") ? input.url : "/";
  return JSON.stringify({ title, body, url, source: "METAVERSO TAMV" });
}

export function pushGateStatus(config: VapidConfig = {}) {
  const gate = validateVapidConfig(config);
  return {
    feature: "web-push", ready: gate.ready, failClosed: !gate.ready,
    requiredConfig: [...VAPID_REQUIRED_CONFIG], blockedBy: gate.blockedBy,
    note: "Sin VAPID válido no se aceptan suscripciones ni se envía push; nada se marca entregado.",
  };
}
