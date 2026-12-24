/**
 * Lectura de PostgreSQL para el sector Comunidad del HCU.
 *
 * Solo lectura y parametrizada. Si no hay URL de base configurada o las tablas
 * del foro no responden, devuelve `null` y el llamador publica el informe
 * «sin datos» en lugar de inventar métricas. Las tablas de grupos/chats
 * (migración 0067) son opcionales: si aún no existen, el resto del informe se
 * calcula y los grupos aparecen en cero.
 */
import "server-only";

import { pool } from "@/lib/db";
import { resolveDatabaseUrl } from "@/lib/db/database-url";
import {
  buildCommunitySectorReport,
  unavailableCommunitySectorReport,
  type CommunitySectorReport,
  type CommunitySectorSnapshot,
  type SectorChannel,
  type SectorGroup,
  type SectorMember,
  type SectorMessage,
  type SectorReply,
  type SectorTopic,
} from "./community-sector";

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function optional(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return iso(value);
}

async function safeQuery<T>(label: string, work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code !== "42P01") {
      console.warn(`[hcu] community sector ${label} unavailable`, error instanceof Error ? error.message : "unknown error");
    }
    return fallback;
  }
}

export async function getCommunitySectorSnapshot(now: Date = new Date()): Promise<CommunitySectorSnapshot | null> {
  if (!resolveDatabaseUrl(process.env)) return null;

  const [membersResult, topicsResult, repliesResult] = await Promise.all([
    pool.query(
      `SELECT u.id, u.name, u.role,
              extract(epoch FROM (now() - u."createdAt")) / 86400 AS "accountAgeDays",
              COALESCE(p.posts, 0)::int AS "visiblePosts",
              COALESCE(l.likes, 0)::int AS "likesReceived",
              COALESCE(m.actions, 0)::int AS "recentModerationActions",
              s.until AS "silencedUntil"
         FROM public."user" u
         LEFT JOIN (
           SELECT user_id, count(*)::int AS posts FROM (
             SELECT user_id FROM public.forum_topics WHERE moderation_status = 'visible'
             UNION ALL
             SELECT user_id FROM public.forum_replies WHERE moderation_status = 'visible'
           ) visible_posts GROUP BY user_id
         ) p ON p.user_id = u.id
         LEFT JOIN (
           SELECT owner_id, count(*)::int AS likes FROM (
             SELECT t.user_id AS owner_id
               FROM public.forum_reactions fr
               JOIN public.forum_topics t ON t.id = fr.topic_id
              WHERE fr.reply_id IS NULL AND fr.user_id <> t.user_id
             UNION ALL
             SELECT r.user_id AS owner_id
               FROM public.forum_reactions fr
               JOIN public.forum_replies r ON r.id = fr.reply_id
              WHERE fr.reply_id IS NOT NULL AND fr.user_id <> r.user_id
           ) received GROUP BY owner_id
         ) l ON l.owner_id = u.id
         LEFT JOIN (
           SELECT owner_id, count(*)::int AS actions FROM (
             SELECT user_id AS owner_id FROM public.forum_topics
              WHERE moderation_status <> 'visible' AND moderated_by IS DISTINCT FROM user_id AND moderated_at >= now() - interval '30 days'
             UNION ALL
             SELECT user_id AS owner_id FROM public.forum_replies
              WHERE moderation_status <> 'visible' AND moderated_by IS DISTINCT FROM user_id AND moderated_at >= now() - interval '30 days'
           ) moderated GROUP BY owner_id
         ) m ON m.owner_id = u.id
         LEFT JOIN LATERAL (
           SELECT max(s.expires_at) AS until FROM public.forum_sanctions s
            WHERE s.user_id = u.id AND s.lifted_at IS NULL AND s.expires_at > now()
         ) s ON true
        ORDER BY u."createdAt" DESC
        LIMIT 2000`,
    ),
    pool.query(
      `SELECT t.id, t.title, t.category, t.kind, t.status,
              t.created_at AS "createdAt", t.last_activity_at AS "lastActivityAt",
              t.user_id AS "authorId",
              COUNT(r.id)::int AS "replyCount",
              (SELECT count(*)::int FROM public.forum_reactions fr WHERE fr.topic_id = t.id) AS "reactionCount",
              (t.accepted_reply_id IS NOT NULL) AS "acceptedReply",
              (t.pinned_at IS NOT NULL) AS pinned,
              t.tags,
              (SELECT count(*)::int FROM public.forum_poll_votes pv WHERE pv.topic_id = t.id) AS "pollVotes",
              (SELECT count(*)::int FROM public.forum_event_rsvps er WHERE er.topic_id = t.id) AS "eventRsvps"
         FROM public.forum_topics t
         LEFT JOIN public.forum_replies r ON r.topic_id = t.id AND r.moderation_status = 'visible'
        WHERE t.moderation_status = 'visible'
        GROUP BY t.id
        ORDER BY t.created_at DESC
        LIMIT 3000`,
    ),
    pool.query(
      `SELECT r.id, r.topic_id AS "topicId", r.user_id AS "authorId",
              r.created_at AS "createdAt",
              (r.id = t.accepted_reply_id) AS accepted,
              (SELECT count(*)::int FROM public.forum_reactions fr WHERE fr.reply_id = r.id) AS "reactionCount"
         FROM public.forum_replies r
         JOIN public.forum_topics t ON t.id = r.topic_id
        WHERE r.moderation_status = 'visible' AND t.moderation_status = 'visible'
        ORDER BY r.created_at DESC
        LIMIT 8000`,
    ),
  ]);

  const members: SectorMember[] = membersResult.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? "Persona"),
    role: String(row.role ?? "member"),
    accountAgeDays: Number(row.accountAgeDays ?? 0),
    visiblePosts: Number(row.visiblePosts ?? 0),
    likesReceived: Number(row.likesReceived ?? 0),
    recentModerationActions: Number(row.recentModerationActions ?? 0),
    silencedUntil: optional(row.silencedUntil),
  }));

  const topics: SectorTopic[] = topicsResult.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ""),
    category: String(row.category ?? "general"),
    kind: String(row.kind ?? "discussion"),
    status: String(row.status ?? "open"),
    createdAt: iso(row.createdAt),
    lastActivityAt: iso(row.lastActivityAt),
    authorId: String(row.authorId),
    replyCount: Number(row.replyCount ?? 0),
    reactionCount: Number(row.reactionCount ?? 0),
    acceptedReply: row.acceptedReply === true,
    pinned: row.pinned === true,
    tags: Array.isArray(row.tags) ? (row.tags as unknown[]).map(String) : [],
    pollVotes: Number(row.pollVotes ?? 0),
    eventRsvps: Number(row.eventRsvps ?? 0),
  }));

  const replies: SectorReply[] = repliesResult.rows.map((row) => ({
    id: String(row.id),
    topicId: String(row.topicId),
    authorId: String(row.authorId),
    createdAt: iso(row.createdAt),
    accepted: row.accepted === true,
    reactionCount: Number(row.reactionCount ?? 0),
  }));

  const emptyGroups: SectorGroup[] = [];
  const emptyChannels: SectorChannel[] = [];
  const emptyMessages: SectorMessage[] = [];

  const [groups, channels, messages] = await Promise.all([
    safeQuery(
      "groups",
      async () => {
        const result = await pool.query(
          `SELECT g.id, g.visibility,
                  (SELECT count(*)::int FROM public.community_group_members m
                    WHERE m.group_id = g.id AND m.status = 'active') AS "memberCount",
                  (SELECT count(*)::int FROM public.community_chat_messages cm
                     JOIN public.community_chat_channels c ON c.id = cm.channel_id
                    WHERE c.group_id = g.id AND cm.moderation_status = 'visible') AS "messageCount"
             FROM public.community_groups g
            WHERE g.archived_at IS NULL
            LIMIT 500`,
        );
        return result.rows.map((row): SectorGroup => ({
          id: String(row.id),
          visibility: row.visibility === "private" ? "private" : "public",
          memberCount: Number(row.memberCount ?? 0),
          messageCount: Number(row.messageCount ?? 0),
        }));
      },
      emptyGroups,
    ),
    safeQuery(
      "channels",
      async () => {
        const result = await pool.query(
          `SELECT c.id, c.group_id AS "groupId", g.visibility,
                  COALESCE((SELECT count(*)::int FROM public.community_group_members m
                    WHERE m.group_id = c.group_id AND m.status = 'active'), 0) AS "memberCount",
                  (SELECT count(*)::int FROM public.community_chat_messages cm
                    WHERE cm.channel_id = c.id AND cm.moderation_status = 'visible') AS "messageCount"
             FROM public.community_chat_channels c
             LEFT JOIN public.community_groups g ON g.id = c.group_id
            WHERE c.archived_at IS NULL AND (g.id IS NULL OR g.archived_at IS NULL)
            LIMIT 500`,
        );
        return result.rows.map((row): SectorChannel => ({
          id: String(row.id),
          groupId: row.groupId ? String(row.groupId) : null,
          visibility: row.visibility === "private" ? "private" : row.visibility === "public" ? "public" : null,
          memberCount: Number(row.memberCount ?? 0),
          messageCount: Number(row.messageCount ?? 0),
        }));
      },
      emptyChannels,
    ),
    safeQuery(
      "messages",
      async () => {
        const result = await pool.query(
          `SELECT cm.id, cm.channel_id AS "channelId", c.group_id AS "groupId",
                  cm.author_id AS "authorId", cm.created_at AS "createdAt"
             FROM public.community_chat_messages cm
             JOIN public.community_chat_channels c ON c.id = cm.channel_id
            WHERE cm.moderation_status = 'visible' AND cm.created_at >= now() - interval '90 days'
            ORDER BY cm.created_at DESC
            LIMIT 8000`,
        );
        return result.rows.map((row): SectorMessage => ({
          id: String(row.id),
          channelId: String(row.channelId),
          groupId: row.groupId ? String(row.groupId) : null,
          authorId: String(row.authorId),
          createdAt: iso(row.createdAt),
        }));
      },
      emptyMessages,
    ),
  ]);

  return { generatedAt: now.toISOString(), topics, replies, members, groups, channels, messages };
}

export async function getCommunitySectorReport(now: Date = new Date()): Promise<CommunitySectorReport> {
  try {
    const snapshot = await getCommunitySectorSnapshot(now);
    if (!snapshot) return unavailableCommunitySectorReport(now.toISOString());
    return buildCommunitySectorReport(snapshot);
  } catch (error) {
    console.error("[hcu] community sector report unavailable", error instanceof Error ? error.message : "unknown error");
    return unavailableCommunitySectorReport(now.toISOString());
  }
}
