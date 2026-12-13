import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { FORUM_LIMITS, sanitizeForumText } from "@/lib/forum/policy";
import { insertPendingAttachments, listReplyAttachments, parsePendingAttachments } from "@/lib/forum/attachments";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseOffset(value: string | null): number {
  const offset = Number(value ?? 0);
  return Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 100_000) : 0;
}

function parseLimit(value: string | null): number {
  const limit = Number(value ?? 50);
  return Number.isSafeInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 50;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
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
  const replyId = randomUUID();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [session.user.id]);
    const recent = await client.query(
      "SELECT count(*)::int AS total FROM public.forum_replies WHERE user_id=$1 AND created_at >= now() - interval '1 hour'",
      [session.user.id],
    );
    if (Number(recent.rows[0]?.total ?? 0) >= FORUM_LIMITS.repliesPerHour) {
      await client.query("ROLLBACK");
      return apiError("Alcanzaste el límite de veinte respuestas por hora.", 429);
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
    const inserted = await client.query(
      `INSERT INTO public.forum_replies (id, topic_id, user_id, body)
       VALUES ($1,$2,$3,$4)
       RETURNING id, body, created_at AS "createdAt"`,
      [replyId, id, session.user.id, body],
    );
    // Notify the topic owner inside the same transaction; never notify the actor
    // about their own reply. The inbox is private and scoped to recipient_user_id.
    const topicOwnerId = topic.rows[0].ownerId as string;
    if (topicOwnerId !== session.user.id) {
      const topicTitle = String(topic.rows[0].title ?? "tu conversación").slice(0, 155);
      await client.query(
        `INSERT INTO public.forum_notifications
          (id, recipient_user_id, actor_user_id, notification_type, topic_id, reply_id, title, body)
         VALUES ($1,$2,$3,'reply',$4,$5,$6,$7)
         ON CONFLICT DO NOTHING`,
        [randomUUID(), topicOwnerId, session.user.id, id, replyId, `Nueva respuesta: ${topicTitle}`, "Alguien respondió a una conversación que iniciaste."],
      );
    }
    await insertPendingAttachments(client, { topicId: id, replyId, userId: session.user.id }, attachments.files);
    await client.query("UPDATE public.forum_topics SET last_activity_at=now() WHERE id=$1", [id]);
    await client.query("COMMIT");
    const stored = attachments.files.map((file) => ({ filename: file.filename, mimeType: file.mimeType, byteSize: file.bytes.length }));
    return apiJson({ reply: { ...inserted.rows[0], authorName: session.user.name, attachments: stored } }, 201);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Community forum reply create failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar la respuesta. Inténtalo más tarde.", 503);
  } finally {
    client.release();
  }
}
