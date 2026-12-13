/**
 * Community forum reactions ("me gusta"). Pure validation plus a toggle that runs
 * on a caller-owned transaction client, so the route controls locking and limits.
 * No server-only import here, so the rules can be tested directly.
 */

import { UUID_PATTERN } from "../validation/uuid.ts";

export type ReactionInputResult =
  | { ok: true; replyId: string | null }
  | { ok: false; error: string; status: 400 | 404 };

/** Accepts `{}` (topic reaction) or `{ "replyId": "<uuid>" }` (reply reaction). */
export function parseReactionInput(input: unknown): ReactionInputResult {
  if (input === undefined || input === null) return { ok: true, replyId: null };
  if (typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Solicitud no válida.", status: 400 };
  }
  const replyId = (input as { replyId?: unknown }).replyId;
  if (replyId === undefined || replyId === null) return { ok: true, replyId: null };
  if (typeof replyId !== "string" || !UUID_PATTERN.test(replyId)) {
    return { ok: false, error: "Respuesta no encontrada.", status: 404 };
  }
  return { ok: true, replyId };
}

export type ReactionToggleResult = { liked: boolean; likeCount: number };

type QueryClient = {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
};

/**
 * Likes or unlikes a visible topic or reply for one user and returns the new count.
 * The caller must already have verified that the target is visible and that the
 * user passed the hourly limit. Runs inside the caller's transaction.
 */
export async function toggleForumReaction(
  client: QueryClient,
  input: { userId: string; topicId: string; replyId: string | null; reactionId: string },
): Promise<ReactionToggleResult> {
  const { userId, topicId, replyId, reactionId } = input;
  const existing = replyId === null
    ? await client.query(
        "SELECT id FROM public.forum_reactions WHERE user_id=$1 AND topic_id=$2 AND reply_id IS NULL",
        [userId, topicId],
      )
    : await client.query(
        "SELECT id FROM public.forum_reactions WHERE user_id=$1 AND reply_id=$2",
        [userId, replyId],
      );

  let liked: boolean;
  if (existing.rowCount && existing.rowCount > 0) {
    await client.query("DELETE FROM public.forum_reactions WHERE id=$1", [existing.rows[0].id]);
    liked = false;
  } else {
    await client.query(
      "INSERT INTO public.forum_reactions (id, user_id, topic_id, reply_id) VALUES ($1,$2,$3,$4)",
      [reactionId, userId, topicId, replyId],
    );
    liked = true;
  }

  const count = replyId === null
    ? await client.query("SELECT count(*)::int AS total FROM public.forum_reactions WHERE topic_id=$1 AND reply_id IS NULL", [topicId])
    : await client.query("SELECT count(*)::int AS total FROM public.forum_reactions WHERE reply_id=$1", [replyId]);
  return { liked, likeCount: Number(count.rows[0]?.total ?? 0) };
}
