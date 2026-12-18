import {
  escapeHtmlAttribute,
  resolveResendSender,
  type AuthMailEnvironment,
} from "./auth-mail.ts"

/**
 * Correo de notificación (foro/portal) vía Resend.
 *
 * Fail-closed: sin RESEND_API_KEY o sin remitente válido lanza
 * NotificationMailConfigurationError y NO se finge ningún envío. El
 * despachador (lib/notifications/dispatch.ts) deja la fila en cola y declara
 * el estado; este módulo solo envía cuando la configuración existe.
 */

export type NotificationMailEnvironment = AuthMailEnvironment

export class NotificationMailConfigurationError extends Error {
  override readonly name = "NotificationMailConfigurationError"
}

/** true solo si hay clave y remitente válido; no expone ningún valor. */
export function isNotificationMailConfigured(env: NotificationMailEnvironment): boolean {
  return Boolean(env.RESEND_API_KEY?.trim()) && resolveResendSender(env) !== null
}

export type NotificationMailInput = Readonly<{
  to: string
  title: string
  body: string
  /** Enlace absoluto https a la conversación; se omite si no es válido. */
  actionUrl?: string | null
  /** Id de la notificación: clave de idempotencia ante Resend. */
  idempotencyKey: string
}>

function safeActionUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || url.username || url.password) return null
    return url.toString()
  } catch {
    return null
  }
}

export async function sendNotificationMail(
  input: NotificationMailInput,
  env: NotificationMailEnvironment = process.env,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const apiKey = env.RESEND_API_KEY?.trim()
  const from = resolveResendSender(env)
  if (!apiKey || !from) {
    throw new NotificationMailConfigurationError(
      "Notification email delivery is not configured. Set RESEND_API_KEY and either AUTH_EMAIL_FROM or a verified RESEND_EMAIL_DOMAIN.",
    )
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.to)) {
    throw new TypeError("Recipient email address is invalid.")
  }
  const title = input.title.trim().slice(0, 180) || "Notificación de TAMV"
  const body = input.body.trim().slice(0, 500) || "Tienes una notificación nueva."
  const actionUrl = safeActionUrl(input.actionUrl)
  const safeTitle = escapeHtmlAttribute(title)
  const safeBody = escapeHtmlAttribute(body)
  const actionBlock = actionUrl
    ? `<p style="margin:20px 0"><a href="${escapeHtmlAttribute(actionUrl)}" style="display:inline-block;padding:10px 16px;background:#38B7A6;color:#0B0D11;text-decoration:none;border-radius:8px;font-weight:600">Abrir conversación</a></p>`
    : ""
  // Plantilla sobria 3S: obsidiana, turquesa soberano, sin adornos.
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#0B0D11;font-family:Arial,sans-serif;color:#F5F1E8;line-height:1.6"><main style="max-width:560px;margin:24px auto;padding:28px;border:1px solid #26303c;border-radius:16px;background:#10141b"><p style="margin:0 0 16px;color:#38B7A6;font-size:13px;letter-spacing:2px">METAVERSO TAMV</p><h1 style="font-size:20px;margin:0 0 12px">${safeTitle}</h1><p style="margin:0;color:#cfd6de">${safeBody}</p>${actionBlock}<hr style="border:none;border-top:1px solid #26303c;margin:24px 0 12px"><small style="color:#8b96a3">Recibes este correo porque activaste las notificaciones por correo en tu cuenta. Puedes desactivarlas en la bandeja de notificaciones del foro.</small></main></body></html>`
  const text = `${title}\n\n${body}${actionUrl ? `\n\n${actionUrl}` : ""}\n\nMETAVERSO TAMV · Puedes desactivar estos correos en la bandeja de notificaciones del foro.`

  const payload: Record<string, unknown> = {
    from,
    to: [input.to],
    subject: title,
    html,
    text,
  }
  const replyTo = env.AUTH_EMAIL_REPLY_TO?.trim()
  if (replyTo) payload.reply_to = replyTo

  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Reintentos del despachador no duplican el correo en Resend.
      "Idempotency-Key": `tamv-notification-${input.idempotencyKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  })

  if (!response.ok) {
    // No incluir el cuerpo del proveedor: puede contener PII o diagnóstico interno.
    throw new Error(`Notification email delivery failed with provider status ${response.status}.`)
  }
}
