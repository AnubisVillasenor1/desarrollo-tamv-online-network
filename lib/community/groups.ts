/**
 * Grupos comunitarios sobre PostgreSQL.
 *
 * Crear un grupo abre su canal `general` y registra a quien lo crea como owner
 * activo. Los grupos privados solo existen para sus miembros activos: la API
 * devuelve 404 (no 403) cuando el grupo no es visible, para no revelar su
 * existencia. Todas las consultas son parametrizadas.
 */
import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import {
  canModerateGroup,
  canViewGroup,
  isActiveMember,
  isUuid,
  membershipStatusForJoin,
  validateGroupInput,
  type GroupJoinPolicy,
  type GroupMemberRole,
  type GroupMemberStatus,
  type GroupMembershipAction,
  type GroupVisibility,
} from "./groups-policy";

export type CommunityErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 503;
export type CommunityResult<T extends object = object> = ({ ok: true } & T) | { ok: false; status: CommunityErrorStatus; error: string };

const fail = (status: CommunityErrorStatus, error: string): { ok: false; status: CommunityErrorStatus; error: string } => ({
  ok: false,
  status,
  error,
});

interface Queryable {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}

async function transaction<T extends object>(
  label: string,
  work: (client: PoolClient) => Promise<CommunityResult<T>>,
): Promise<CommunityResult<T>> {
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const result = await work(client);
    await client.query(result.ok ? "COMMIT" : "ROLLBACK");
    return result;
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined);
    console.error(`Community groups ${label} failed`, error instanceof Error ? error.message : "unknown error");
    return fail(503, "La operación de grupos no pudo completarse. Inténtalo más tarde.");
  } finally {
    client?.release();
  }
}

export interface CommunityGroupRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  visibility: GroupVisibility;
  joinPolicy: GroupJoinPolicy;
  createdAt: string;
  memberCount: number;
  channelCount: number;
  messageCount: number;
  viewerStatus: GroupMemberStatus | null;
  viewerRole: GroupMemberRole | null;
}

function iso(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function toGroupRow(row: Record<string, unknown>): CommunityGroupRow {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description ?? ""),
    category: String(row.category ?? "general"),
    visibility: row.visibility === "private" ? "private" : "public",
    joinPolicy: row.joinPolicy === "request" ? "request" : "open",
    createdAt: iso(row.createdAt),
    memberCount: Number(row.memberCount ?? 0),
    channelCount: Number(row.channelCount ?? 0),
    messageCount: Number(row.messageCount ?? 0),
    viewerStatus: row.viewerStatus === "active" || row.viewerStatus === "pending" ? row.viewerStatus : null,
    viewerRole: row.viewerRole === "owner" || row.viewerRole === "moderator" || row.viewerRole === "member" ? row.viewerRole : null,
  };
}

const GROUP_SELECT = `
  SELECT g.id, g.slug, g.name, g.description, g.category, g.visibility,
         g.join_policy AS "joinPolicy", g.created_at AS "createdAt",
         (SELECT count(*)::int FROM public.community_group_members m
           WHERE m.group_id = g.id AND m.status = 'active') AS "memberCount",
         (SELECT count(*)::int FROM public.community_chat_channels c
           WHERE c.group_id = g.id AND c.archived_at IS NULL) AS "channelCount",
         (SELECT count(*)::int FROM public.community_chat_messages cm
            JOIN public.community_chat_channels c ON c.id = cm.channel_id
           WHERE c.group_id = g.id AND cm.moderation_status = 'visible') AS "messageCount",
         vm.status AS "viewerStatus", vm.role AS "viewerRole"
    FROM public.community_groups g
    LEFT JOIN public.community_group_members vm ON vm.group_id = g.id AND vm.user_id = $1::text`;

export async function listCommunityGroups(viewerId: string | null = null, client: Queryable = pool): Promise<CommunityGroupRow[]> {
  const result = await client.query(
    `${GROUP_SELECT}
      WHERE g.archived_at IS NULL AND (g.visibility = 'public' OR vm.status = 'active')
      ORDER BY g.created_at DESC, g.id DESC
      LIMIT 60`,
    [viewerId],
  );
  return result.rows.map(toGroupRow);
}

export async function getCommunityGroup(idOrSlug: string, viewerId: string | null = null, client: Queryable = pool): Promise<CommunityGroupRow | null> {
  if (!isUuid(idOrSlug) && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(idOrSlug)) return null;
  const byId = isUuid(idOrSlug);
  const result = await client.query(
    `${GROUP_SELECT}
      WHERE g.archived_at IS NULL AND ${byId ? "g.id = $2::uuid" : "g.slug = $2::text"}
        AND (g.visibility = 'public' OR vm.status = 'active')
      LIMIT 1`,
    [viewerId, idOrSlug],
  );
  return result.rows[0] ? toGroupRow(result.rows[0]) : null;
}

export function createCommunityGroup(
  actorId: string,
  input: unknown,
): Promise<CommunityResult<{ group: CommunityGroupRow }>> {
  const parsed = validateGroupInput(input);
  if (!parsed.ok) return Promise.resolve(fail(400, parsed.error));
  const { name, slug, description, category, visibility, joinPolicy } = parsed.value;

  return transaction("create", async (client) => {
    const existing = await client.query("SELECT id FROM public.community_groups WHERE slug=$1", [slug]);
    if (existing.rowCount) return fail(409, "Ya existe un grupo con ese identificador.");

    const groupId = randomUUID();
    await client.query(
      `INSERT INTO public.community_groups (id, slug, name, description, category, visibility, join_policy, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [groupId, slug, name, description, category, visibility, joinPolicy, actorId],
    );
    await client.query(
      `INSERT INTO public.community_group_members (group_id, user_id, role, status)
       VALUES ($1,$2,'owner','active')`,
      [groupId, actorId],
    );
    await client.query(
      `INSERT INTO public.community_chat_channels (id, group_id, slug, name, description, created_by)
       VALUES ($1,$2,'general','General',$3,$4)`,
      [randomUUID(), groupId, `Canal principal del grupo ${name}.`, actorId],
    );
    const group = await getCommunityGroup(groupId, actorId, client);
    if (!group) return fail(503, "El grupo se creó pero no pudo leerse.");
    return { ok: true, group };
  });
}

export interface GroupMembershipRow {
  userId: string;
  name: string;
  role: GroupMemberRole;
  status: GroupMemberStatus;
  joinedAt: string;
}

export async function listGroupMembers(groupId: string, viewerId: string | null = null, client: Queryable = pool): Promise<GroupMembershipRow[]> {
  if (!isUuid(groupId)) return [];
  const group = await getCommunityGroup(groupId, viewerId, client);
  if (!group) return [];
  const viewerIsMember = isActiveMember(
    group.viewerStatus && group.viewerRole ? { role: group.viewerRole, status: group.viewerStatus } : null,
  );
  const result = await client.query(
    `SELECT m.user_id AS "userId", u.name, m.role, m.status, m.joined_at AS "joinedAt"
       FROM public.community_group_members m
       JOIN public."user" u ON u.id = m.user_id
      WHERE m.group_id = $1::uuid AND (m.status = 'active' OR $2::boolean)
      ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END, m.joined_at ASC
      LIMIT 200`,
    [groupId, viewerIsMember],
  );
  return result.rows.map((row) => ({
    userId: String(row.userId),
    name: String(row.name ?? "Miembro"),
    role: (row.role === "owner" || row.role === "moderator" ? row.role : "member") as GroupMemberRole,
    status: row.status === "pending" ? "pending" : "active",
    joinedAt: iso(row.joinedAt),
  }));
}

export interface GroupMembershipChange {
  action: GroupMembershipAction;
  memberId?: string | null;
}

/**
 * Alta, baja, aprobación o rechazo de membresía.
 * `join` y `leave` operan sobre quien llama; `approve` y `reject` exigen owner
 * o moderator activo y el `memberId` de una solicitud pendiente.
 */
export function changeGroupMembership(
  actor: { id: string; role: string },
  groupId: string,
  input: unknown,
): Promise<CommunityResult<{ status: GroupMemberStatus | null; role: GroupMemberRole | null }>> {
  if (!isUuid(groupId)) return Promise.resolve(fail(404, "Grupo no encontrado."));
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const action = data.action;
  if (action !== "join" && action !== "leave" && action !== "approve" && action !== "reject") {
    return Promise.resolve(fail(400, "Acción de membresía no reconocida."));
  }
  const memberId = typeof data.memberId === "string" ? data.memberId : null;
  if ((action === "approve" || action === "reject") && !memberId) {
    return Promise.resolve(fail(400, "Indica memberId para aprobar o rechazar una solicitud."));
  }

  return transaction("membership", async (client) => {
    const groupResult = await client.query(
      `SELECT id, visibility, join_policy AS "joinPolicy", archived_at AS "archivedAt"
         FROM public.community_groups WHERE id = $1::uuid FOR UPDATE`,
      [groupId],
    );
    const groupRow = groupResult.rows[0];
    if (!groupRow || groupRow.archivedAt) return fail(404, "Grupo no encontrado.");
    const group = {
      category: "general",
      visibility: (groupRow.visibility === "private" ? "private" : "public") as GroupVisibility,
      joinPolicy: (groupRow.joinPolicy === "request" ? "request" : "open") as GroupJoinPolicy,
      archivedAt: groupRow.archivedAt ? iso(groupRow.archivedAt) : null,
    };

    const actorMembershipResult = await client.query(
      "SELECT role, status FROM public.community_group_members WHERE group_id=$1::uuid AND user_id=$2",
      [groupId, actor.id],
    );
    const actorRow = actorMembershipResult.rows[0];
    const actorMembership = actorRow
      ? { role: actorRow.role as GroupMemberRole, status: actorRow.status as GroupMemberStatus }
      : null;

    if (action === "join") {
      if (actorMembership?.status === "active") return fail(409, "Ya perteneces a este grupo.");
      if (actorMembership?.status === "pending") return fail(409, "Tu solicitud ya está pendiente de revisión.");
      const status = membershipStatusForJoin(group);
      await client.query(
        `INSERT INTO public.community_group_members (group_id, user_id, role, status)
         VALUES ($1::uuid,$2,'member',$3)
         ON CONFLICT (group_id, user_id) DO UPDATE SET role='member', status=EXCLUDED.status, joined_at=now()`,
        [groupId, actor.id, status],
      );
      return { ok: true, status, role: "member" as GroupMemberRole };
    }

    if (action === "leave") {
      if (!isActiveMember(actorMembership)) return fail(404, "No perteneces a este grupo.");
      if (actorMembership?.role === "owner") return fail(409, "El owner no puede abandonar el grupo sin transferirlo.");
      await client.query("DELETE FROM public.community_group_members WHERE group_id=$1::uuid AND user_id=$2", [groupId, actor.id]);
      return { ok: true, status: null, role: null };
    }

    if (!canModerateGroup(actorMembership)) return fail(403, "Solo owner o moderación del grupo pueden revisar solicitudes.");
    if (!memberId || memberId === actor.id) return fail(400, "memberId no válido.");
    const target = await client.query(
      "SELECT status FROM public.community_group_members WHERE group_id=$1::uuid AND user_id=$2 FOR UPDATE",
      [groupId, memberId],
    );
    if (!target.rowCount) return fail(404, "Solicitud no encontrada.");
    if (target.rows[0].status !== "pending") return fail(409, "La membresía no está pendiente.");
    if (action === "approve") {
      await client.query(
        "UPDATE public.community_group_members SET status='active', joined_at=now() WHERE group_id=$1::uuid AND user_id=$2",
        [groupId, memberId],
      );
      return { ok: true, status: "active" as GroupMemberStatus, role: "member" as GroupMemberRole };
    }
    await client.query("DELETE FROM public.community_group_members WHERE group_id=$1::uuid AND user_id=$2", [groupId, memberId]);
    return { ok: true, status: null, role: null };
  });
}

export async function viewerCanSeeGroup(group: CommunityGroupRow): Promise<boolean> {
  return canViewGroup(
    {
      category: group.category,
      visibility: group.visibility,
      joinPolicy: group.joinPolicy,
      archivedAt: null,
    },
    group.viewerStatus && group.viewerRole ? { role: group.viewerRole, status: group.viewerStatus } : null,
  );
}
