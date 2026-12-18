export type AuthMailKind = "verify-email" | "reset-password";

export type AuthMailInput = Readonly<{
  kind: AuthMailKind;
  to: string;
  actionUrl: string;
}>;

export type AuthMailEnvironment = Readonly<{
  RESEND_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
  AUTH_EMAIL_REPLY_TO?: string;
  RESEND_EMAIL_DOMAIN?: string;
  V0_RUNTIME_URL?: string;
  BETTER_AUTH_URL?: string;
  APP_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
  NODE_ENV?: string;
}>;

export class AuthMailConfigurationError extends Error {
  override readonly name = "AuthMailConfigurationError";
}

/** Escapa texto para interpolarlo en HTML de correo (atributos y contenido). */
export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveConfiguredOrigin(env: AuthMailEnvironment): URL | null {
  const candidates = [
    env.APP_URL,
    env.BETTER_AUTH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
    env.VERCEL_URL ? `https://${env.VERCEL_URL}` : undefined,
    env.V0_RUNTIME_URL,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== "string" || candidate.trim().length === 0) continue;
    const normalized = candidate.trim();
    try {
      const base = new URL(normalized.includes("://") ? normalized : `https://${normalized}`);
      const isLocalDevelopmentOrigin =
        env.NODE_ENV === "development" &&
        base.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(base.hostname);
      if (base.protocol !== "https:" && !isLocalDevelopmentOrigin) continue;
      if (base.username || base.password) continue;
      return base;
    } catch {
      // Match resolveAuthBaseURL: skip invalid candidates and try the next source.
    }
  }

  return null;
}

function assertActionUrl(value: string, env: AuthMailEnvironment): URL {
  const url = new URL(value);
  const isLocalDevelopment =
    env.NODE_ENV === "development" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !isLocalDevelopment) {
    throw new Error("Auth action URL must use HTTPS outside local development.");
  }

  const base = resolveConfiguredOrigin(env);
  if (!base) {
    if (isLocalDevelopment) return url;
    throw new AuthMailConfigurationError("A canonical authentication origin is required before sending action links.");
  }

  if (url.origin !== base.origin) {
    throw new Error("Auth action URL origin does not match the configured authentication origin.");
  }
  return url;
}

/**
 * Remitente Resend válido según el entorno, o null si no hay remitente
 * configurado o no coincide con el dominio verificado. Compartido por el
 * correo de autenticación y el de notificaciones para no divergir.
 */
export function resolveResendSender(env: AuthMailEnvironment): string | null {
  const domain = env.RESEND_EMAIL_DOMAIN?.trim().toLowerCase()
  const configuredSender = env.AUTH_EMAIL_FROM?.trim()
  if (configuredSender) {
    if (domain) {
      if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) return null
      const match = configuredSender.match(/<([^<>\s]+@([^<>\s]+))>$/) ?? configuredSender.match(/^([^<>\s]+@([^<>\s]+))$/)
      const senderDomain = match?.[2]?.toLowerCase()
      if (!senderDomain || senderDomain !== domain) return null
    }
    return configuredSender
  }

  if (!domain || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) return null
  return "TAMV Online Network <no-reply@" + domain + ">"
}

export async function sendAuthMail(
  input: AuthMailInput,
  env: AuthMailEnvironment = process.env,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = resolveResendSender(env);
  if (!apiKey || !from) {
    throw new AuthMailConfigurationError(
      "Email delivery is not configured. Set RESEND_API_KEY and either AUTH_EMAIL_FROM or a verified RESEND_EMAIL_DOMAIN.",
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.to)) {
    throw new TypeError("Recipient email address is invalid.");
  }

  const actionUrl = assertActionUrl(input.actionUrl, env);
  const safeActionUrl = escapeHtmlAttribute(actionUrl.toString());
  const verification = input.kind === "verify-email";
  const subject = verification ? "Verifica tu correo de TAMV" : "Restablece tu contraseña de TAMV";
  const heading = verification ? "Verifica tu dirección de correo" : "Restablece tu contraseña";
  const action = verification ? "Verificar correo" : "Crear nueva contraseña";
  const text = verification
    ? "Confirma que esta dirección de correo te pertenece para activar las funciones protegidas de tu cuenta."
    : "Solicitaste restablecer la contraseña de tu cuenta TAMV. Si no realizaste esta solicitud, ignora este mensaje.";
  const html = `<!doctype html><html lang="es"><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.6"><main style="max-width:560px;margin:24px auto;padding:28px;border:1px solid #d9e1eb;border-radius:16px"><h1>${heading}</h1><p>${text}</p><p><a href="${safeActionUrl}" style="display:inline-block;padding:12px 18px;background:#174ea6;color:#fff;text-decoration:none;border-radius:8px">${action}</a></p><p>Si el botón no funciona, abre este enlace:</p><p><a href="${safeActionUrl}">${safeActionUrl}</a></p><hr><small>TAMV Online Network · Si no reconoces esta solicitud, puedes ignorar este correo.</small></main></body></html>`;

  const payload: Record<string, unknown> = {
    from,
    to: [input.to],
    subject,
    html,
    text: `${heading}\n\n${text}\n\n${actionUrl.toString()}\n\nTAMV Online Network`,
  };
  const replyTo = env.AUTH_EMAIL_REPLY_TO?.trim();
  if (replyTo) payload.reply_to = replyTo;

  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });

  if (!response.ok) {
    // Do not include provider response bodies, which may contain PII or internal diagnostics.
    throw new Error(`Auth email delivery failed with provider status ${response.status}.`);
  }
}
