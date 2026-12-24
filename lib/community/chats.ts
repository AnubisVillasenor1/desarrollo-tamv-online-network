/**
 * Chats comunitarios sobre PostgreSQL.
 *
 * Canales de grupo (visibles solo con membresía activa si el grupo es privado)
 * y canales abiertos sin grupo (la plaza comunitaria). Publicar exige sesión,
 * same-origin en la ruta, textos saneados, standing del foro sin silencio y un
 * límite de mensajes por hora. La moderación marca `removed`; el cuerpo retirado
 * nunca se devuelve por la API.
 */
import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { sanitizeForumText } from "@/lib/forum/policy";
import { getMemberStanding, writeDenial } from "@/lib/forum/standing";
import {
  CHAT_LIMITS,
  PLAZA_CHANNEL_SLUG,
  canPostToChannel,
  canRemoveChatMessage,
  canViewChannel,
  canModerateGroup,
  isUuid,
  validateChannelInput,
  validateChatMessage,
  type GroupJoinPolicy,
  type GroupMemberRole,
  type GroupMemberStatus,
  type GroupVisibility,
} from "./groups-policy";

export type ChatErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 503;
export type ChatResult<T extends object = object> = ({ ok: true } & T) | { ok: false; status: ChatErrorStatus; error: string };

const fail = (status: ChatErrorStatus, error: string): { ok: false; status: ChatErrorStatus; error: string } => ({
  ok: false,
  status,
  error,
});

interface Queryable {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}

async function transaction<T extends object>(
  label: string,
  work: (client: PoolClient) => Promise<ChatResult<T>>,
): Promise<ChatResult<T>> {
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const result = await work(client);
    await client.query(result.ok ? "COMMIT" : "ROLLBACK");
    return result;
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined);
    console.error(`Community chats ${label} failed`, error instanceof Error ? error.message : "unknown error");
    return fail(503, "La operación del chat no pudo completarse. Inténtalo más tarde.");
  } finally {
    client?.release();
  }
}

function iso(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

export interface ChatChannelRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  createdAt: string;
  groupId: string | null;
  groupSlug: string | null;
  groupName: string | null;
  visibility: GroupVisibility | null;
  joinPolicy: GroupJoinPolicy | null;
  memberCount: number;
  messageCount: number;
  lastMessageAt: string | null;
  viewerStatus: GroupMemberStatus | null;
  viewerRole: GroupMemberRole | null;
}

/** Crea la plaza abierta una sola vez si todavía no existe. */
export async function ensurePlazaChannel(actorId: string, client: Queryable = pool): Promise<void> {
  await client.query(
    `INSERT INTO public.community_chat_channels (id, group_id, slug, name, description, created_by)
     SELECT $1, NULL, $2, 'Plaza comunitaria', 'Sala abierta para la comunidad TAMV.', $3
      WHERE NOT EXISTS (
        SELECT 1 FROM public.community_chat_channels WHERE group_id IS NULL AND slug = $2
      )
     ON CONFLICT DO NOTHING`,
    [randomUUID(), PLAZA_CHANNEL_SLUG, actorId],
  );
}

export async function listChatChannels(viewerId: string | null = null, client: Queryable = pool): Promise<ChatChannelRow[]> {
  const result = await client.query(
    `SELECT c.id, c.slug, c.name, c.description, c.created_at AS "createdAt",
            g.id AS "groupId", g.slug AS "groupSlug", g.name AS "groupName",
            g.visibility, g.join_policy AS "joinPolicy",
            (SELECT count(*)::int FROM public.community_group_members m
              WHERE m.group_id = c.group_id AND m.status = 'active') AS "memberCount",
            (SELECT count(*)::int FROM public.community_chat_messages cm
              WHERE cm.channel_id = c.id AND cm.moderation_status = 'visible') AS "messageCount",
            (SELECT max(cm.created_at) FROM public.community_chat_messages cm
              WHERE cm.channel_id = c.id AND cm.moderation_status = 'visible') AS "lastMessageAt",
            vm.status AS "viewerStatus", vm.role AS "viewerRole"
       FROM public.community_chat_channels c
       LEFT JOIN public.community_groups g ON g.id = c.group_id
       LEFT JOIN public.community_group_members vm
         ON vm.group_id = c.group_id AND vm.user_id = $1::text
      WHERE c.archived_at IS NULL
        AND (g.id IS NULL OR g.archived_at IS NULL)
        AND (g.id IS NULL OR g.visibility = 'public' OR vm.status = 'active')
      ORDER BY (c.group_id IS NULL) DESC, c.created_at ASC, c.id ASC
      LIMIT 100`,
    [viewerId],
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ""),
    createdAt: iso(row.createdAt),
    groupId: row.groupId ? String(row.groupId) : null,
    groupSlug: row.groupSlug ? String(row.groupSlug) : null,
    groupName: row.groupName ? String(row.groupName) : null,
    visibility: row.visibility === "private" ? "private" : row.visibility === "public" ? "public" : null,
    joinPolicy: row.joinPolicy === "request" ? "request" : row.joinPolicy === "open" ? "open" : null,
    memberCount: Number(row.memberCount ?? 0),
    messageCount: Number(row.messageCount ?? 0),
    lastMessageAt: row.lastMessageAt ? iso(row.lastMessageAt) : null,
    viewerStatus: row.viewerStatus === "active" || row.viewerStatus === "pending" ? row.viewerStatus : null,
    viewerRole: row.viewerRole === "owner" || row.viewerRole === "moderator" || row.viewerRole === "member" ? row.viewerRole : null,
  }));
}

export async function createChatChannel(
  actor: { id: string; role: string },
  input: unknown,
): Promise<ChatResult<{ channel: ChatChannelRow }>> {
  const parsed = validateChannelInput(input);
  if (!parsed.ok) return fail(400, parsed.error);
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const groupRef = typeof data.groupId === "string" ? data.groupId : typeof data.groupSlug === "string" ? data.groupSlug : null;

  return transaction("channel-create", async (client) => {
    let groupId: string | null = null;
    if (groupRef) {
      const byId = isUuid(groupRef);
      const groupResult = await client.query(
        `SELECT g.id, g.archived_at AS "archivedAt", m.role, m.status
           FROM public.community_groups g
           LEFT JOIN public.community_group_members m ON m.group_id = g.id AND m.user_id = $2
          WHERE ${byId ? "g.id = $1::uuid" : "g.slug = $1::text"}
          LIMIT 1`,
        [groupRef, actor.id],
      );
      const groupRow = groupResult.rows[0];
      if (!groupRow || groupRow.archivedAt) return fail(404, "Grupo no encontrado.");
      const membership = groupRow.role && groupRow.status
        ? { role: groupRow.role as GroupMemberRole, status: groupRow.status as GroupMemberStatus }
        : null;
      if (!canModerateGroup(membership)) return fail(403, "Solo owner o moderación del grupo pueden crear canales.");
      groupId = String(groupRow.id);
    } else if (!["admin", "editor", "reviewer"].includes(actor.role)) {
      return fail(403, "Los canales abiertos solo pueden crearlos moderación o un grupo.");
    }

    const duplicate = await client.query(
      groupId
        ? "SELECT 1 FROM public.community_chat_channels WHERE group_id=$1::uuid AND slug=$2 AND archived_at IS NULL"
        : "SELECT 1 FROM public.community_chat_channels WHERE group_id IS NULL AND slug=$1 AND archived_at IS NULL",
      groupId ? [groupId, parsed.value.slug] : [parsed.value.slug],
    );
    if (duplicate.rowCount) return fail(409, "Ya existe un canal con ese identificador.");

    const channelId = randomUUID();
    await client.query(
      `INSERT INTO public.community_chat_channels (id, group_id, slug, name, description, created_by)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [channelId, groupId, parsed.value.slug, parsed.value.name, parsed.value.description, actor.id],
    );
    const channels = await listChatChannels(actor.id, client);
    const channel = channels.find((item) => item.id === channelId);
    if (!channel) return fail(503, "El canal se creó pero no pudo leerse.");
    return { ok: true, channel };
  });
}

interface ChannelAccess {
  id: string;
  slug: string;
  name: string;
  description: string;
  group: { category: string; visibility: GroupVisibility; joinPolicy: GroupJoinPolicy; archivedAt: string | null } | null;
  membership: { role: GroupMemberRole; status: GroupMemberStatus } | null;
}

async function loadChannelAccess(client: Queryable, channelId: string, viewerId: string | null, lock = false): Promise<ChannelAccess | null> {
  if (!isUuid(channelId)) return null;
  const result = await client.query(
    `SELECT c.id, c.slug, c.name, c.description,
            g.id AS "groupId", g.category, g.visibility, g.join_policy AS "joinPolicy", g.archived_at AS "groupArchivedAt",
            vm.role, vm.status
       FROM public.community_chat_channels c
       LEFT JOIN public.community_groups g ON g.id = c.group_id
       LEFT JOIN public.community_group_members vm
         ON vm.group_id = c.group_id AND vm.user_id = $2
      WHERE c.id = $1::uuid AND c.archived_at IS NULL
      ${lock ? "FOR SHARE OF c" : ""}`,
    [channelId, viewerId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ""),
    group: row.groupId
      ? {
          category: String(row.category ?? "general"),
          visibility: row.visibility === "private" ? "private" : "public",
          joinPolicy: row.joinPolicy === "request" ? "request" : "open",
          archivedAt: row.groupArchivedAt ? iso(row.groupArchivedAt) : null,
        }
      : null,
    membership: row.role && row.status
      ? { role: row.role as GroupMemberRole, status: row.status as GroupMemberStatus }
      : null,
  };
}

export interface ChatMessageRow {
  id: string;
  channelId: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  replyToId: string | null;
  authorName: string;
  isOwn: boolean;
  removed: boolean;
}

export async function listChatMessages(
  channelId: string,
  viewerId: string | null,
  options: { limit?: number; before?: string | null } = {},
): Promise<{ channel: { id: string; slug: string; name: string }; messages: ChatMessageRow[] } | null> {
  const client = pool;
  const access = await loadChannelAccess(client, channelId, viewerId);
  if (!access) return null;
  if (!canViewChannel({ group: access.group }, access.membership)) return null;

  const limit = Math.min(Math.max(Math.trunc(options.limit ?? CHAT_LIMITS.pageSize), 1), CHAT_LIMITS.pageSizeMax);
  const before = options.before && !Number.isNaN(Date.parse(options.before)) ? new Date(options.before).toISOString() : null;
  const result = await pool.query(
    `SELECT m.id, m.channel_id AS "channelId",
            CASE WHEN m.moderation_status = 'visible' THEN m.body ELSE '[mensaje retirado]' END AS body,
            m.created_at AS "createdAt", m.edited_at AS "editedAt", m.reply_to_id AS "replyToId",
            m.moderation_status AS "moderationStatus",
            u.name AS "authorName",
            COALESCE(m.author_id = $2::text, false) AS "isOwn"
       FROM public.community_chat_messages m
       JOIN public."user" u ON u.id = m.author_id
      WHERE m.channel_id = $1::uuid
        AND ($3::timestamptz IS NULL OR m.created_at < $3::timestamptz)
        AND m.moderation_status <> 'hidden'
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT $4`,
    [channelId, viewerId, before, limit + 1],
  );
  const rows = result.rows.slice(0, limit).reverse();
  return {
    channel: { id: access.id, slug: access.slug, name: access.name },
    messages: rows.map((row) => ({
      id: String(row.id),
      channelId: String(row.channelId),
      body: String(row.body),
      createdAt: iso(row.createdAt),
      editedAt: row.editedAt ? iso(row.editedAt) : null,
      replyToId: row.replyToId ? String(row.replyToId) : null,
      authorName: String(row.authorName ?? "Miembro"),
      isOwn: row.isOwn === true,
      removed: row.moderationStatus !== "visible",
    })),
  };
}

export function postChatMessage(
  actorId: string,
  channelId: string,
  raw: unknown,
): Promise<ChatResult<{ message: ChatMessageRow; pending: boolean }>> {
  if (!isUuid(channelId)) return Promise.resolve(fail(404, "Canal no encontrado."));
  const rawRecord = raw && typeof raw === "object" && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {};
  // Sanea el cuerpo antes de validar longitud: los caracteres de control no
  // deben contar como contenido válido.
  rawRecord.body = typeof rawRecord.body === "string" ? sanitizeForumText(rawRecord.body) : rawRecord.body;
  const parsed = validateChatMessage(rawRecord);
  if (!parsed.ok) return Promise.resolve(fail(400, parsed.error));
  const { body, replyToId } = parsed.value;

  return transaction("message-post", async (client) => {
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [actorId]);
    const standing = await getMemberStanding(actorId, client);
    const denial = writeDenial(standing, body);
    if (denial) return fail(403, denial);

    const access = await loadChannelAccess(client, channelId, actorId, true);
    if (!access) return fail(404, "Canal no encontrado.");
    if (!canPostToChannel({ group: access.group }, access.membership, true)) {
      return fail(403, "Necesitas membresía activa del grupo para escribir en este canal.");
    }

    if (replyToId) {
      const parent = await client.query(
        "SELECT id FROM public.community_chat_messages WHERE id=$1::uuid AND channel_id=$2::uuid AND moderation_status='visible'",
        [replyToId, channelId],
      );
      if (!parent.rowCount) return fail(404, "El mensaje citado no existe en este canal.");
    }

    const recent = await client.query(
      `SELECT count(*)::int AS total FROM public.community_chat_messages
        WHERE author_id=$1 AND created_at >= now() - interval '1 hour'`,
      [actorId],
    );
    if (Number(recent.rows[0]?.total ?? 0) >= CHAT_LIMITS.messagesPerHour) {
      return fail(429, "Alcanzaste el límite de mensajes por hora.");
    }

    const messageId = randomUUID();
    const inserted = await client.query(
      `INSERT INTO public.community_chat_messages (id, channel_id, author_id, body, reply_to_id)
       VALUES ($1,$2::uuid,$3,$4,$5::uuid)
       RETURNING id, channel_id AS "channelId", body, created_at AS "createdAt", edited_at AS "editedAt", reply_to_id AS "replyToId"`,
      [messageId, channelId, actorId, body, replyToId],
    );
    const author = await client.query('SELECT name FROM public."user" WHERE id=$1', [actorId]);
    const row = inserted.rows[0];
    return {
      ok: true,
      pending: access.membership?.status === "pending",
      message: {
        id: String(row.id),
        channelId: String(row.channelId),
        body: String(row.body),
        createdAt: iso(row.createdAt),
        editedAt: row.editedAt ? iso(row.editedAt) : null,
        replyToId: row.replyToId ? String(row.replyToId) : null,
        authorName: String(author.rows[0]?.name ?? "Miembro"),
        isOwn: true,
        removed: false,
      },
    };
  });
}

export function removeChatMessage(actor: { id: string; role: string }, messageId: string): Promise<ChatResult<{ removed: boolean }>> {
  if (!isUuid(messageId)) return Promise.resolve(fail(404, "Mensaje no encontrado."));
  return transaction("message-remove", async (client) => {
    const result = await client.query(
      `SELECT m.id, m.author_id AS "authorId", m.channel_id AS "channelId", m.moderation_status AS "moderationStatus",
              c.group_id AS "groupId"
         FROM public.community_chat_messages m
         JOIN public.community_chat_channels c ON c.id = m.channel_id
        WHERE m.id = $1::uuid FOR UPDATE OF m`,
      [messageId],
    );
    const row = result.rows[0];
    if (!row || row.moderationStatus === "hidden") return fail(404, "Mensaje no encontrado.");
    let membership: { role: GroupMemberRole; status: GroupMemberStatus } | null = null;
    if (row.groupId) {
      const member = await client.query(
        "SELECT role, status FROM public.community_group_members WHERE group_id=$1::uuid AND user_id=$2",
        [String(row.groupId), actor.id],
      );
      if (member.rows[0]) {
        membership = { role: member.rows[0].role as GroupMemberRole, status: member.rows[0].status as GroupMemberStatus };
      }
    }
    if (!canRemoveChatMessage({ userId: actor.id, role: actor.role }, { authorId: String(row.authorId) }, membership)) {
      return fail(403, "Solo quien escribió el mensaje o moderación pueden retirarlo.");
    }
    if (row.moderationStatus !== "removed") {
      await client.query("UPDATE public.community_chat_messages SET moderation_status='removed' WHERE id=$1::uuid", [messageId]);
    }
    return { ok: true, removed: true };
  });
}
