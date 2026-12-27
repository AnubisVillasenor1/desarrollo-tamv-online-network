/**
 * Política de grupos y chats comunitarios — lógica pura.
 *
 * Sin base de datos ni Next.js, para que API, interfaz, pruebas y el sector
 * Comunidad del HCU compartan los mismos límites y reglas de acceso.
 * Un grupo privado no es visible para quien no es miembro activo; una
 * membresía pendiente no concede lectura ni escritura.
 */

export const GROUP_CATEGORIES = ["general", "research", "projects", "community"] as const;
export type GroupCategory = (typeof GROUP_CATEGORIES)[number];

export const GROUP_VISIBILITIES = ["public", "private"] as const;
export type GroupVisibility = (typeof GROUP_VISIBILITIES)[number];

export const GROUP_JOIN_POLICIES = ["open", "request"] as const;
export type GroupJoinPolicy = (typeof GROUP_JOIN_POLICIES)[number];

export const GROUP_MEMBER_ROLES = ["owner", "moderator", "member"] as const;
export type GroupMemberRole = (typeof GROUP_MEMBER_ROLES)[number];

export const GROUP_MEMBER_STATUSES = ["active", "pending"] as const;
export type GroupMemberStatus = (typeof GROUP_MEMBER_STATUSES)[number];

export const GROUP_MEMBERSHIP_ACTIONS = ["join", "leave", "approve", "reject"] as const;
export type GroupMembershipAction = (typeof GROUP_MEMBERSHIP_ACTIONS)[number];

export const CHAT_LIMITS = {
  groupNameMin: 3,
  groupNameMax: 80,
  groupDescriptionMax: 2000,
  groupSlugMin: 3,
  groupSlugMax: 48,
  channelSlugMin: 2,
  channelSlugMax: 48,
  channelNameMax: 80,
  channelDescriptionMax: 500,
  messageMin: 1,
  messageMax: 2000,
  messagesPerHour: 60,
  pageSize: 50,
  pageSizeMax: 100,
} as const;

export const PLAZA_CHANNEL_SLUG = "plaza";

export interface GroupView {
  category: string;
  visibility: GroupVisibility;
  joinPolicy: GroupJoinPolicy;
  archivedAt: string | null;
}

export interface MembershipView {
  role: GroupMemberRole;
  status: GroupMemberStatus;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CHAT_LIMITS.groupSlugMax)
    .replace(/-+$/g, "");
}

export function isValidSlug(value: string, min: number, max: number): boolean {
  if (value.length < min || value.length > max) return false;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)) return false;
  return !value.includes("--");
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

export interface GroupInput {
  name: string;
  slug: string;
  description: string;
  category: GroupCategory;
  visibility: GroupVisibility;
  joinPolicy: GroupJoinPolicy;
}

export function validateGroupInput(raw: unknown): ValidationResult<GroupInput> {
  const data = asRecord(raw);
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < CHAT_LIMITS.groupNameMin || name.length > CHAT_LIMITS.groupNameMax) {
    return { ok: false, error: `El nombre del grupo debe tener entre ${CHAT_LIMITS.groupNameMin} y ${CHAT_LIMITS.groupNameMax} caracteres.` };
  }
  const providedSlug = typeof data.slug === "string" ? data.slug.trim().toLowerCase() : "";
  const slug = providedSlug.length > 0 ? providedSlug : slugify(name);
  if (!isValidSlug(slug, CHAT_LIMITS.groupSlugMin, CHAT_LIMITS.groupSlugMax)) {
    return { ok: false, error: "El identificador del grupo solo admite minúsculas, números y guiones (3 a 48 caracteres)." };
  }
  const description = typeof data.description === "string" ? data.description.trim() : "";
  if (description.length > CHAT_LIMITS.groupDescriptionMax) {
    return { ok: false, error: `La descripción no puede exceder ${CHAT_LIMITS.groupDescriptionMax} caracteres.` };
  }
  const category = typeof data.category === "string" && (GROUP_CATEGORIES as readonly string[]).includes(data.category)
    ? (data.category as GroupCategory)
    : "general";
  const visibility = typeof data.visibility === "string" && (GROUP_VISIBILITIES as readonly string[]).includes(data.visibility)
    ? (data.visibility as GroupVisibility)
    : "public";
  const joinPolicy = typeof data.joinPolicy === "string" && (GROUP_JOIN_POLICIES as readonly string[]).includes(data.joinPolicy)
    ? (data.joinPolicy as GroupJoinPolicy)
    : visibility === "private" ? "request" : "open";
  return { ok: true, value: { name, slug, description, category, visibility, joinPolicy } };
}

export interface ChannelInput {
  slug: string;
  name: string;
  description: string;
}

export function validateChannelInput(raw: unknown): ValidationResult<ChannelInput> {
  const data = asRecord(raw);
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 1 || name.length > CHAT_LIMITS.channelNameMax) {
    return { ok: false, error: `El nombre del canal debe tener entre 1 y ${CHAT_LIMITS.channelNameMax} caracteres.` };
  }
  const providedSlug = typeof data.slug === "string" ? data.slug.trim().toLowerCase() : "";
  const slug = providedSlug.length > 0 ? providedSlug : slugify(name);
  if (!isValidSlug(slug, CHAT_LIMITS.channelSlugMin, CHAT_LIMITS.channelSlugMax)) {
    return { ok: false, error: "El identificador del canal solo admite minúsculas, números y guiones (2 a 48 caracteres)." };
  }
  const description = typeof data.description === "string" ? data.description.trim() : "";
  if (description.length > CHAT_LIMITS.channelDescriptionMax) {
    return { ok: false, error: `La descripción del canal no puede exceder ${CHAT_LIMITS.channelDescriptionMax} caracteres.` };
  }
  return { ok: true, value: { slug, name, description } };
}

export interface ChatMessageInput {
  body: string;
  replyToId: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/**
 * Valida el cuerpo de un mensaje ya normalizado por `sanitizeForumText`.
 * No confía en el cliente para el autor ni para la marca de tiempo.
 */
export function validateChatMessage(raw: unknown): ValidationResult<ChatMessageInput> {
  const data = asRecord(raw);
  const body = typeof data.body === "string" ? data.body.trim() : "";
  if (body.length < CHAT_LIMITS.messageMin || body.length > CHAT_LIMITS.messageMax) {
    return { ok: false, error: `El mensaje debe tener entre ${CHAT_LIMITS.messageMin} y ${CHAT_LIMITS.messageMax} caracteres.` };
  }
  const replyToRaw = data.replyToId;
  if (replyToRaw !== undefined && replyToRaw !== null && replyToRaw !== "") {
    if (!isUuid(replyToRaw)) return { ok: false, error: "El mensaje citado no es válido." };
    return { ok: true, value: { body, replyToId: replyToRaw.toLowerCase() } };
  }
  return { ok: true, value: { body, replyToId: null } };
}

export function parseMembershipAction(raw: unknown): GroupMembershipAction | null {
  const action = asRecord(raw).action;
  return typeof action === "string" && (GROUP_MEMBERSHIP_ACTIONS as readonly string[]).includes(action)
    ? (action as GroupMembershipAction)
    : null;
}

export function isActiveMember(membership: MembershipView | null): boolean {
  return Boolean(membership && membership.status === "active");
}

/** Lectura de un grupo: público para todos; privado solo para miembros activos. */
export function canViewGroup(group: GroupView, membership: MembershipView | null): boolean {
  if (group.visibility === "public") return true;
  return isActiveMember(membership);
}

/** Alta directa si el grupo es abierto; solicitud pendiente si requiere aprobación. */
export function membershipStatusForJoin(group: GroupView): GroupMemberStatus {
  if (group.joinPolicy === "request") return "pending";
  return "active";
}

/** Escritura en el chat: requiere membresía activa en el grupo (o canal plaza sin grupo). */
export function canPostToChannel(
  channel: { group: GroupView | null },
  membership: MembershipView | null,
  signedIn: boolean,
): boolean {
  if (!signedIn) return false;
  if (!channel.group) return true;
  if (channel.group.archivedAt) return false;
  if (isActiveMember(membership)) return true;
  return false;
}

export function canViewChannel(
  channel: { group: GroupView | null },
  membership: MembershipView | null,
): boolean {
  if (!channel.group) return true;
  return canViewGroup(channel.group, membership);
}

export function canModerateGroup(membership: MembershipView | null): boolean {
  return isActiveMember(membership) && (membership?.role === "owner" || membership?.role === "moderator");
}

export function canRemoveChatMessage(
  actor: { userId: string; role: string },
  message: { authorId: string },
  membership: MembershipView | null,
): boolean {
  if (actor.userId === message.authorId) return true;
  if (["admin", "editor", "reviewer"].includes(actor.role)) return true;
  return canModerateGroup(membership);
}
