import "server-only"

import { pool } from "@/lib/db"
import { FORUM_CATEGORY_IDS } from "@/lib/forum/policy"
import { UUID_PATTERN } from "../validation/uuid.ts"

export const FORUM_CATEGORIES = FORUM_CATEGORY_IDS
export type ForumCategory = (typeof FORUM_CATEGORIES)[number]
export type ForumStatus = "open" | "locked"

export type ForumTopic = {
  id: string
  userId: string
  title: string
  body: string
  category: ForumCategory
  status: ForumStatus
  createdAt: string
  lastActivityAt: string
  authorName: string
  /** Public research profile id of the author, only when the author made it public. */
  authorProfileId: string | null
  replyCount: number
  likeCount: number
  likedByViewer: boolean
  kind: string
  tags: string[]
  license: string | null
  externalDoi: string | null
  version: number
  editedAt: string | null
  pinned: boolean
  acceptedReplyId: string | null
  eventStartsAt: string | null
  eventUrl: string | null
  attendeeCount: number
  attending: boolean
  bookmarked: boolean
  following: boolean
  poll: { id: string; label: string; votes: number; chosen: boolean }[]
}

export type PublicForumTopic = Omit<ForumTopic, "userId">

/** SQL fragment: the author's public research profile id, or NULL. Never the user id. */
export const PUBLIC_PROFILE_ID_SQL = `(SELECT rp.id FROM public.researcher_profiles rp
     WHERE rp.user_id = t.user_id AND rp.is_public = true
     ORDER BY rp.updated_at DESC LIMIT 1)`

function isoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "string") return value
  const parsed = new Date(String(value))
  return Number.isNaN(parsed.getTime()) ? new Date(0).toISOString() : parsed.toISOString()
}

export function isValidForumId(value: string): boolean {
  return UUID_PATTERN.test(value)
}

/** Read one public, visible forum conversation. Hidden and removed topics are never returned. */
export async function getVisibleTopic(id: string, viewerId: string | null = null): Promise<ForumTopic | null> {
  if (!isValidForumId(id)) return null
  const result = await pool.query(
    `SELECT t.id, t.user_id AS "userId", t.title, t.body, t.category, t.status,
            t.created_at AS "createdAt", t.last_activity_at AS "lastActivityAt",
            u.name AS "authorName", ${PUBLIC_PROFILE_ID_SQL} AS "authorProfileId",
            t.kind, t.tags, t.license, t.external_doi AS "externalDoi", t.version,
            t.edited_at AS "editedAt", (t.pinned_at IS NOT NULL) AS pinned,
            (SELECT a.id FROM public.forum_replies a
              WHERE a.id = t.accepted_reply_id AND a.moderation_status = 'visible') AS "acceptedReplyId",
            t.event_starts_at AS "eventStartsAt", t.event_url AS "eventUrl",
            (SELECT count(*)::int FROM public.forum_event_rsvps e WHERE e.topic_id = t.id) AS "attendeeCount",
            EXISTS (SELECT 1 FROM public.forum_event_rsvps e WHERE e.topic_id = t.id AND e.user_id = $2::text) AS attending,
            EXISTS (SELECT 1 FROM public.forum_bookmarks b WHERE b.topic_id = t.id AND b.user_id = $2::text) AS bookmarked,
            EXISTS (SELECT 1 FROM public.forum_follows f WHERE f.topic_id = t.id AND f.user_id = $2::text) AS following,
            COALESCE((SELECT json_agg(json_build_object(
                'id', o.id, 'label', o.label,
                'votes', (SELECT count(*)::int FROM public.forum_poll_votes v WHERE v.option_id = o.id),
                'chosen', EXISTS (SELECT 1 FROM public.forum_poll_votes v WHERE v.option_id = o.id AND v.user_id = $2::text)
              ) ORDER BY o.position)
              FROM public.forum_poll_options o WHERE o.topic_id = t.id), '[]'::json) AS poll,
            COUNT(DISTINCT r.id)::int AS "replyCount",
            (SELECT count(*)::int FROM public.forum_reactions fr
              WHERE fr.topic_id = t.id AND fr.reply_id IS NULL) AS "likeCount",
            EXISTS (SELECT 1 FROM public.forum_reactions fr
              WHERE fr.topic_id = t.id AND fr.reply_id IS NULL AND fr.user_id = $2::text) AS "likedByViewer"
       FROM public.forum_topics t
       JOIN public."user" u ON u.id = t.user_id
       LEFT JOIN public.forum_replies r
         ON r.topic_id = t.id AND r.moderation_status = 'visible'
      WHERE t.id = $1 AND t.moderation_status = 'visible'
      GROUP BY t.id, u.name
      LIMIT 1`,
    [id, viewerId],
  )
  const row = result.rows[0]
  if (!row) return null
  return {
    ...row,
    createdAt: isoString(row.createdAt),
    lastActivityAt: isoString(row.lastActivityAt),
    editedAt: row.editedAt ? isoString(row.editedAt) : null,
    eventStartsAt: row.eventStartsAt ? isoString(row.eventStartsAt) : null,
  } as ForumTopic
}

export function toPublicTopic(topic: ForumTopic): PublicForumTopic {
  return {
    id: topic.id,
    title: topic.title,
    body: topic.body,
    category: topic.category,
    status: topic.status,
    createdAt: topic.createdAt,
    lastActivityAt: topic.lastActivityAt,
    authorName: topic.authorName,
    authorProfileId: topic.authorProfileId,
    replyCount: topic.replyCount,
    likeCount: topic.likeCount,
    likedByViewer: topic.likedByViewer,
    kind: topic.kind,
    tags: topic.tags,
    license: topic.license,
    externalDoi: topic.externalDoi,
    version: topic.version,
    editedAt: topic.editedAt,
    pinned: topic.pinned,
    acceptedReplyId: topic.acceptedReplyId,
    eventStartsAt: topic.eventStartsAt,
    eventUrl: topic.eventUrl,
    attendeeCount: topic.attendeeCount,
    attending: topic.attending,
    bookmarked: topic.bookmarked,
    following: topic.following,
    poll: topic.poll,
  }
}

export type RecentForumTopic = Pick<
  PublicForumTopic,
  "id" | "title" | "category" | "createdAt" | "lastActivityAt" | "authorName" | "authorProfileId" | "replyCount"
>

/** Latest visible conversations for the community landing. Bodies are not selected. */
export async function listRecentVisibleTopics(limit = 5): Promise<RecentForumTopic[]> {
  const bounded = Math.min(Math.max(Math.trunc(limit), 1), 10)
  const result = await pool.query(
    `SELECT t.id, t.title, t.category,
            t.created_at AS "createdAt", t.last_activity_at AS "lastActivityAt",
            u.name AS "authorName", ${PUBLIC_PROFILE_ID_SQL} AS "authorProfileId",
            COUNT(r.id)::int AS "replyCount"
       FROM public.forum_topics t
       JOIN public."user" u ON u.id = t.user_id
       LEFT JOIN public.forum_replies r
         ON r.topic_id = t.id AND r.moderation_status = 'visible'
      WHERE t.moderation_status = 'visible'
      GROUP BY t.id, u.name
      ORDER BY t.last_activity_at DESC, t.id DESC
      LIMIT $1`,
    [bounded],
  )
  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    createdAt: isoString(row.createdAt),
    lastActivityAt: isoString(row.lastActivityAt),
    authorName: row.authorName,
    authorProfileId: row.authorProfileId ?? null,
    replyCount: row.replyCount,
  }))
}
