import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { FORUM_LIMITS, sanitizeForumText } from "@/lib/forum/policy";
import { notifyForumMember } from "@/lib/forum/notify";
import { getMemberStanding, writeDenial } from "@/lib/forum/standing";
import { insertPendingAttachments, listReplyAttachments, parsePendingAttachments } from "@/lib/forum/attachments";
import { UUID_PATTERN } from "@/lib/validation/uuid";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
function parseOffset(value: string | null): number {
  const offset = Number(value ?? 0);
  return Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 100_000) : 0;
}

function parseLimit(value: string | null): number {
  const limit = Number(value ?? 50);
  return Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-topics-id-replies-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return apiError("Conversación no encontrada.", 404);
  const url = new URL(request.url);
  const offset = parseOffset(url.searchParams.get("offset"));
  const limit = parseLimit(url.searchParams.get("limit"));
  try {
    const topic = await pool.query(
      "SELECT id FROM public.forum_topics WHERE id=$1 AND moderation_status='visible'",
      [id],
    );
    if (!topic.rowCount) return apiError("Conversación no encontrada.", 404);
    const session = await getRequestSession(request.headers);
    const result = await pool.query(
      `SELECT r.id, r.body, r.created_at AS "createdAt", u.name AS "authorName",
              r.version, r.edited_at AS "editedAt", r.parent_reply_id AS "parentReplyId",
              COALESCE(r.user_id = $4::text, false) AS "isOwn",
              (SELECT rp.id FROM public.researcher_profiles rp
                WHERE rp.user_id = r.user_id AND rp.is_public = true
                ORDER BY rp.updated_at DESC LIMIT 1) AS "authorProfileId",
              (SELECT count(*)::int FROM public.forum_reactions fr WHERE fr.reply_id = r.id) AS "likeCount",
              EXISTS (SELECT 1 FROM public.forum_reactions fr
                WHERE fr.reply_id = r.id AND fr.user_id = $4::text) AS "likedByViewer"
         FROM public.forum_replies r
         JOIN public."user" u ON u.id = r.user_id
        WHERE r.topic_id = $1 AND r.moderation_status = 'visible'
        ORDER BY r.created_at ASC, r.id ASC
        LIMIT $2 OFFSET $3`,
      [id, limit + 1, offset, session?.user?.id ?? null],
    );
    const hasMore = result.rows.length > limit;
    const page = result.rows.slice(0, limit);
    const attachments = await listReplyAttachments(page.map((reply) => reply.id as string));
    return apiJson({
      replies: page.map((reply) => ({ ...reply, attachments: attachments[reply.id as string] ?? [] })),
      nextOffset: hasMore ? offset + limit : null,
    });
  } catch (error) {
    console.error("Community forum replies list failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible cargar las respuestas.", 503);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-replies-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para responder en el foro.", 401);
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return apiError("Conversación no encontrada.", 404);

  let input: unknown;
  try {
    input = await readJsonBody(request, FORUM_LIMITS.postBodyMaxBytes);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input) || typeof (input as Record<string, unknown>).body !== "string") {
    return apiError("El texto de la respuesta es obligatorio.", 400);
  }
  const body = sanitizeForumText((input as { body: string }).body);
  if (body.length < FORUM_LIMITS.replyMin || body.length > FORUM_LIMITS.replyMax) {
    return apiError(`La respuesta debe tener entre ${FORUM_LIMITS.replyMin} y ${FORUM_LIMITS.replyMax} caracteres.`, 400);
  }
  const attachments = parsePendingAttachments((input as Record<string, unknown>).attachments);
  if (!attachments.ok) return apiError(attachments.error, 400);
  const parentReplyId = (input as Record<string, unknown>).parentReplyId ?? null;
  if (parentReplyId !== null && (typeof parentReplyId !== "string" || !UUID_PATTERN.test(parentReplyId))) {
    return apiError("La respuesta citada no existe.", 404);
  }
  const replyId = randomUUID();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [session.user.id]);
    const standing = await getMemberStanding(session.user.id, client);
    const denial = writeDenial(standing, body);
    if (denial) {
      await client.query("ROLLBACK");
      return apiError(denial, 403);
    }
    const recent = await client.query(
      "SELECT count(*)::int AS total FROM public.forum_replies WHERE user_id=$1 AND created_at >= now() - interval '1 hour'",
      [session.user.id],
    );
    if (Number(recent.rows[0]?.total ?? 0) >= standing.capabilities.repliesPerHour) {
      await client.query("ROLLBACK");
      return apiError(`Alcanzaste el límite de ${standing.capabilities.repliesPerHour} respuestas por hora.`, 429);
    }
    const topic = await client.query(
      `SELECT id, status, user_id AS "ownerId", title FROM public.forum_topics WHERE id=$1 AND moderation_status='visible' FOR UPDATE`,
      [id],
    );
    if (!topic.rowCount) {
      await client.query("ROLLBACK");
      return apiError("Conversación no encontrada.", 404);
    }
    if (topic.rows[0].status !== "open") {
      await client.query("ROLLBACK");
      return apiError("Esta conversación está cerrada para nuevas respuestas.", 409);
    }
    if (parentReplyId !== null) {
      const parent = await client.query(
        "SELECT 1 FROM public.forum_replies WHERE id=$1 AND topic_id=$2 AND moderation_status='visible'",
        [parentReplyId, id],
      );
      if (!parent.rowCount) {
        await client.query("ROLLBACK");
        return apiError("La respuesta citada no existe.", 404);
      }
    }
    const inserted = await client.query(
      `INSERT INTO public.forum_replies (id, topic_id, user_id, body, parent_reply_id)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, body, created_at AS "createdAt", parent_reply_id AS "parentReplyId", version`,
      [replyId, id, session.user.id, body, parentReplyId],
    );
    // Notify, inside the same transaction, the topic owner, the followers and the
    // author of the quoted reply. The inbox is private and never notifies the actor.
    const recipients = await client.query(
      `SELECT user_id AS "userId" FROM public.forum_follows WHERE topic_id=$1
       UNION SELECT user_id FROM public.forum_topics WHERE id=$1
       UNION SELECT user_id FROM public.forum_replies WHERE id=$2`,
      [id, parentReplyId],
    );
    const topicTitle = String(topic.rows[0].title ?? "tu conversación").slice(0, 155);
    for (const recipient of recipients.rows) {
      await notifyForumMember(client, {
        recipientId: recipient.userId,
        actorId: session.user.id,
        type: "reply",
        topicId: id,
        replyId,
        title: `Nueva respuesta: ${topicTitle}`,
        body: "Hay una respuesta nueva en una conversación que sigues.",
      });
    }
    await client.query("INSERT INTO public.forum_follows (user_id, topic_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [session.user.id, id]);
    await insertPendingAttachments(client, { topicId: id, replyId, userId: session.user.id }, attachments.files);
    await client.query("UPDATE public.forum_topics SET last_activity_at=now() WHERE id=$1", [id]);
    await client.query("COMMIT");
    const stored = attachments.files.map((file) => ({ filename: file.filename, mimeType: file.mimeType, byteSize: file.bytes.length }));
    return apiJson({ reply: { ...inserted.rows[0], authorName: session.user.name, isOwn: true, likeCount: 0, likedByViewer: false, attachments: stored } }, 201);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Community forum reply create failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar la respuesta. Inténtalo más tarde.", 503);
  } finally {
    client.release();
  }
}
