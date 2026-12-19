/**
 * Catálogo de sonidos de notificación de la plataforma.
 *
 * Cinco categorías semánticas, un archivo por categoría. Cualquier módulo
 * (foro, mensajería, economía, seguridad) pide el sonido por categoría en
 * lugar de repetir rutas .mp3.
 */

export type NotificationSoundCategory =
  | "social"
  | "mensajeria"
  | "sistema"
  | "economia"
  | "seguridad"

export type NotificationSoundDefinition = Readonly<{
  id: NotificationSoundCategory
  label: string
  description: string
  src: string
  volume: number
}>

export const NOTIFICATION_SOUND_CATEGORIES: readonly NotificationSoundCategory[] = [
  "social",
  "mensajeria",
  "sistema",
  "economia",
  "seguridad",
]

export const NOTIFICATION_SOUNDS: Readonly<Record<NotificationSoundCategory, NotificationSoundDefinition>> = Object.freeze({
  social: {
    id: "social",
    label: "Social",
    description: "Likes, comentarios, menciones y respuestas aceptadas.",
    src: "/sounds/notifications/social.mp3",
    volume: 0.55,
  },
  mensajeria: {
    id: "mensajeria",
    label: "Mensajería",
    description: "Mensajes privados, respuestas en el foro e invitaciones a salas.",
    src: "/sounds/notifications/mensajeria.mp3",
    volume: 0.6,
  },
  sistema: {
    id: "sistema",
    label: "Sistema",
    description: "Publicaciones confirmadas, cambios guardados y reportes atendidos.",
    src: "/sounds/notifications/sistema.mp3",
    volume: 0.6,
  },
  economia: {
    id: "economia",
    label: "Economía",
    description: "Suscripciones, propinas, splits e hitos de monetización.",
    src: "/sounds/notifications/economia.mp3",
    volume: 0.6,
  },
  seguridad: {
    id: "seguridad",
    label: "Seguridad",
    description: "Alertas críticas, inicios de sesión sospechosos y moderación.",
    src: "/sounds/notifications/seguridad.mp3",
    volume: 0.7,
  },
})

/** Ventana mínima entre dos reproducciones de la misma categoría. */
export const NOTIFICATION_SOUND_THROTTLE_MS = 500

const SOUND_BY_NOTIFICATION_TYPE: Readonly<Record<string, NotificationSoundCategory>> = {
  reply: "mensajeria",
  accepted: "social",
  moderation: "seguridad",
  report_resolved: "sistema",
}

/** Traduce el tipo de notificación a su categoría sonora; desconocidos caen en sistema. */
export function soundCategoryForNotificationType(type: string): NotificationSoundCategory {
  return SOUND_BY_NOTIFICATION_TYPE[type] ?? "sistema"
}

export function isNotificationSoundCategory(value: unknown): value is NotificationSoundCategory {
  return typeof value === "string" && (NOTIFICATION_SOUND_CATEGORIES as readonly string[]).includes(value)
}
