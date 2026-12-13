import "server-only"

import { randomUUID } from "node:crypto"

type Queryable = { query: (sql: string, values?: unknown[]) => Promise<unknown> }

export type ForumNotificationType = "reply" | "report_resolved" | "moderation" | "accepted"

/** Inserta un aviso privado dentro de la transacción del llamador. Nunca avisa a quien actúa. */
export async function notifyForumMember(
  client: Queryable,
  input: {
    recipientId: string
    actorId: string
    type: ForumNotificationType
    topicId: string
    replyId?: string | null
    title: string
    body: string
  },
): Promise<void> {
  if (input.recipientId === input.actorId) return
  await client.query(
    `INSERT INTO public.forum_notifications
       (id, recipient_user_id, actor_user_id, notification_type, topic_id, reply_id, title, body)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT DO NOTHING`,
    [
      randomUUID(),
      input.recipientId,
      input.actorId,
      input.type,
      input.topicId,
      input.replyId ?? null,
      input.title.slice(0, 180),
      input.body.slice(0, 500),
    ],
  )
}
