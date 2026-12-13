/**
 * Niveles de confianza y permisos del foro. Módulo puro: sin base de datos ni
 * Next.js, para que la API, la interfaz, las reglas y las pruebas compartan la
 * misma matriz. Los niveles solo amplían permisos con actividad real; los límites
 * base (5 conversaciones y 20 respuestas por hora) son los ya publicados.
 */
import { FORUM_LIMITS } from "./policy.ts";
import { isForumModeratorRole } from "./permissions.ts";

export type ForumLevel = "silenced" | "new" | "member" | "trusted" | "staff";

export const TRUST_THRESHOLDS = {
  member: { accountAgeDays: 1, visiblePosts: 3 },
  trusted: { accountAgeDays: 14, visiblePosts: 15, likesReceived: 10 },
} as const;

export type MemberActivity = {
  role: string;
  silencedUntil: string | null;
  accountAgeDays: number;
  visiblePosts: number;
  likesReceived: number;
  /** Retiradas u ocultamientos hechos por moderación en los últimos 30 días. */
  recentModerationActions: number;
};

export function computeForumLevel(activity: MemberActivity, now: number = Date.now()): ForumLevel {
  if (isForumModeratorRole(activity.role)) return "staff";
  if (activity.silencedUntil && Date.parse(activity.silencedUntil) > now) return "silenced";
  const { member, trusted } = TRUST_THRESHOLDS;
  if (
    activity.recentModerationActions === 0 &&
    activity.accountAgeDays >= trusted.accountAgeDays &&
    activity.visiblePosts >= trusted.visiblePosts &&
    activity.likesReceived >= trusted.likesReceived
  ) return "trusted";
  if (activity.accountAgeDays >= member.accountAgeDays && activity.visiblePosts >= member.visiblePosts) return "member";
  return "new";
}

export type ForumCapabilities = {
  write: boolean;
  publishPublication: boolean;
  publishEvent: boolean;
  publishAnnouncement: boolean;
  moderate: boolean;
  sanction: boolean;
  topicsPerHour: number;
  repliesPerHour: number;
  linksPerPost: number;
};

export function forumCapabilities(level: ForumLevel, role: string = "member"): ForumCapabilities {
  const staff = level === "staff";
  const established = staff || level === "member" || level === "trusted";
  const multiplier = staff ? 6 : level === "trusted" ? 2 : 1;
  return {
    write: level !== "silenced",
    publishPublication: established,
    publishEvent: established,
    publishAnnouncement: staff,
    moderate: staff,
    sanction: role === "admin" || role === "editor",
    topicsPerHour: FORUM_LIMITS.topicsPerHour * multiplier,
    repliesPerHour: FORUM_LIMITS.repliesPerHour * multiplier,
    linksPerPost: staff ? 100 : level === "trusted" ? 50 : level === "member" ? 20 : 5,
  };
}

export const FORUM_LEVELS: readonly { id: ForumLevel | "visitor"; title: string; how: string; can: string }[] = [
  { id: "visitor", title: "Visitante", how: "Sin cuenta.", can: "Leer, buscar, descargar adjuntos, ver el historial de versiones y exportar citas." },
  { id: "new", title: "Cuenta nueva", how: "Cuenta registrada.", can: "Abrir conversaciones, preguntas y proyectos; responder, reaccionar, votar, seguir, guardar, reportar y editar lo propio. Hasta 5 enlaces por mensaje." },
  { id: "member", title: "Miembro", how: "Al menos 1 día de antigüedad y 3 publicaciones visibles.", can: "Además: publicaciones citables y eventos, y hasta 20 enlaces por mensaje." },
  { id: "trusted", title: "Confianza", how: "14 días, 15 publicaciones visibles, 10 reacciones recibidas y sin acciones de moderación en 30 días.", can: "Además: el doble de ritmo de publicación y hasta 50 enlaces." },
  { id: "staff", title: "Moderación", how: "Rol admin, editor o reviewer.", can: "Anuncios, fijar, cerrar, ocultar, restaurar y resolver reportes. Silenciar requiere rol admin o editor." },
  { id: "silenced", title: "Silenciado", how: "Decisión motivada de moderación, con fecha de fin.", can: "Leer, guardar, seguir, exportar sus datos y eliminar su propio contenido." },
];
