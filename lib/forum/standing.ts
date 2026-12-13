import "server-only"

import { pool } from "@/lib/db"
import { countLinks } from "@/lib/forum/content"
import { computeForumLevel, forumCapabilities, type ForumCapabilities, type ForumLevel, type MemberActivity } from "@/lib/forum/trust"

type Queryable = { query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }

export type MemberStanding = {
  level: ForumLevel
  role: string
  capabilities: ForumCapabilities
  activity: MemberActivity
}

/** Lee la actividad real de la cuenta y deriva nivel y permisos. */
export async function getMemberStanding(userId: string, client: Queryable = pool): Promise<MemberStanding> {
  const result = await client.query(
    `SELECT u.role,
            extract(epoch FROM (now() - u."createdAt")) / 86400 AS "accountAgeDays",
            (SELECT count(*)::int FROM public.forum_topics t WHERE t.user_id = u.id AND t.moderation_status = 'visible')
              + (SELECT count(*)::int FROM public.forum_replies r WHERE r.user_id = u.id AND r.moderation_status = 'visible') AS "visiblePosts",
            (SELECT count(*)::int FROM public.forum_reactions fr
               LEFT JOIN public.forum_replies r ON r.id = fr.reply_id
               JOIN public.forum_topics t ON t.id = fr.topic_id
              WHERE fr.user_id <> u.id AND CASE WHEN fr.reply_id IS NULL THEN t.user_id ELSE r.user_id END = u.id) AS "likesReceived",
            (SELECT count(*)::int FROM public.forum_topics t
              WHERE t.user_id = u.id AND t.moderation_status <> 'visible' AND t.moderated_by IS DISTINCT FROM u.id
                AND t.moderated_at >= now() - interval '30 days')
              + (SELECT count(*)::int FROM public.forum_replies r
              WHERE r.user_id = u.id AND r.moderation_status <> 'visible' AND r.moderated_by IS DISTINCT FROM u.id
                AND r.moderated_at >= now() - interval '30 days') AS "recentModerationActions",
            (SELECT max(s.expires_at) FROM public.forum_sanctions s
              WHERE s.user_id = u.id AND s.lifted_at IS NULL AND s.expires_at > now()) AS "silencedUntil"
       FROM public."user" u WHERE u.id = $1`,
    [userId],
  )
  const row = result.rows[0]
  const role = String(row?.role ?? "member")
  const activity: MemberActivity = {
    role,
    accountAgeDays: Number(row?.accountAgeDays ?? 0),
    visiblePosts: Number(row?.visiblePosts ?? 0),
    likesReceived: Number(row?.likesReceived ?? 0),
    recentModerationActions: Number(row?.recentModerationActions ?? 0),
    silencedUntil: row?.silencedUntil ? new Date(row.silencedUntil as string).toISOString() : null,
  }
  const level = computeForumLevel(activity)
  return { level, role, activity, capabilities: forumCapabilities(level, role) }
}

/** Mensaje de rechazo si la cuenta no puede escribir ese texto; null si puede. */
export function writeDenial(standing: MemberStanding, text: string): string | null {
  if (!standing.capabilities.write) {
    return `Tu cuenta está silenciada en el foro hasta ${standing.activity.silencedUntil}. Puedes seguir leyendo.`
  }
  if (countLinks(text) > standing.capabilities.linksPerPost) {
    return `Tu nivel permite hasta ${standing.capabilities.linksPerPost} enlaces por mensaje.`
  }
  return null
}
