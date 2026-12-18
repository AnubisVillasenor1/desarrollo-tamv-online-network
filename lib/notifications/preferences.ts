/**
 * Preferencias de notificación: lógica pura, sin acceso a base de datos.
 *
 * Reglas declaradas:
 * - In-app activado por defecto; correo es opt-in (desactivado por defecto).
 * - Los avisos de moderación y de reporte resuelto siempre se crean in-app:
 *   son decisiones sobre la cuenta/contenido de la persona y no deben poder
 *   silenciarse por accidente. El correo de esos tipos sí es configurable.
 * - El correo solo se encola para cuentas con correo verificado.
 */

export type NotificationType = "reply" | "report_resolved" | "moderation" | "accepted"

export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  "reply",
  "accepted",
  "moderation",
  "report_resolved",
]

export type NotificationPreferences = Readonly<{
  inAppEnabled: boolean
  emailEnabled: boolean
  emailReply: boolean
  emailAccepted: boolean
  emailModeration: boolean
  emailReportResolved: boolean
}>

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = Object.freeze({
  inAppEnabled: true,
  emailEnabled: false,
  emailReply: true,
  emailAccepted: true,
  emailModeration: true,
  emailReportResolved: true,
})

const PREFERENCE_KEYS = [
  "inAppEnabled",
  "emailEnabled",
  "emailReply",
  "emailAccepted",
  "emailModeration",
  "emailReportResolved",
] as const satisfies readonly (keyof NotificationPreferences)[]

export type NotificationPreferencePatch = {
  -readonly [K in keyof NotificationPreferences]?: NotificationPreferences[K]
}

export type PreferencePatchResult =
  | { ok: true; patch: NotificationPreferencePatch }
  | { ok: false; error: string }

/** Valida un PATCH de preferencias: solo claves conocidas y valores booleanos. */
export function parseNotificationPreferencePatch(input: unknown): PreferencePatchResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Solicitud no válida." }
  }
  const data = input as Record<string, unknown>
  const patch: NotificationPreferencePatch = {}
  for (const [key, value] of Object.entries(data)) {
    if (!(PREFERENCE_KEYS as readonly string[]).includes(key)) {
      return { ok: false, error: `Preferencia no reconocida: ${key}.` }
    }
    if (typeof value !== "boolean") {
      return { ok: false, error: `La preferencia ${key} debe ser true o false.` }
    }
    patch[key as keyof NotificationPreferences] = value
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Indica al menos una preferencia para actualizar." }
  }
  return { ok: true, patch }
}

export function mergeNotificationPreferences(
  current: NotificationPreferences,
  patch: NotificationPreferencePatch,
): NotificationPreferences {
  return { ...current, ...patch }
}

/** Moderación y reporte resuelto siempre llegan in-app (ver cabecera). */
export function shouldCreateInAppNotification(
  preferences: NotificationPreferences,
  type: NotificationType,
): boolean {
  if (type === "moderation" || type === "report_resolved") return true
  return preferences.inAppEnabled
}

function emailTypeEnabled(preferences: NotificationPreferences, type: NotificationType): boolean {
  switch (type) {
    case "reply":
      return preferences.emailReply
    case "accepted":
      return preferences.emailAccepted
    case "moderation":
      return preferences.emailModeration
    case "report_resolved":
      return preferences.emailReportResolved
  }
}

/** El correo exige opt-in general, opt-in del tipo y correo verificado. */
export function shouldQueueNotificationEmail(
  preferences: NotificationPreferences,
  type: NotificationType,
  emailVerified: boolean,
): boolean {
  return emailVerified && preferences.emailEnabled && emailTypeEnabled(preferences, type)
}

/** Fila tal como la devuelve la tabla notification_preferences (o null). */
export type NotificationPreferenceRow = Partial<{
  in_app_enabled: boolean | null
  email_enabled: boolean | null
  email_reply: boolean | null
  email_accepted: boolean | null
  email_moderation: boolean | null
  email_report_resolved: boolean | null
}> | null | undefined

export function preferencesFromRow(row: NotificationPreferenceRow): NotificationPreferences {
  if (!row) return DEFAULT_NOTIFICATION_PREFERENCES
  const pick = (value: boolean | null | undefined, fallback: boolean) =>
    typeof value === "boolean" ? value : fallback
  return {
    inAppEnabled: pick(row.in_app_enabled, DEFAULT_NOTIFICATION_PREFERENCES.inAppEnabled),
    emailEnabled: pick(row.email_enabled, DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled),
    emailReply: pick(row.email_reply, DEFAULT_NOTIFICATION_PREFERENCES.emailReply),
    emailAccepted: pick(row.email_accepted, DEFAULT_NOTIFICATION_PREFERENCES.emailAccepted),
    emailModeration: pick(row.email_moderation, DEFAULT_NOTIFICATION_PREFERENCES.emailModeration),
    emailReportResolved: pick(
      row.email_report_resolved,
      DEFAULT_NOTIFICATION_PREFERENCES.emailReportResolved,
    ),
  }
}
