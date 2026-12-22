import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { FORUM_CATEGORY_IDS, FORUM_KIND_IDS, FORUM_LIMITS, FORUM_SORTS, isForumCategory, sanitizeForumText, type ForumKindId } from "@/lib/forum/policy";
import { contentSha256, normalizeTag, parseTopicMetadata } from "@/lib/forum/content";
import { getMemberStanding, writeDenial } from "@/lib/forum/standing";
import { insertPendingAttachments, listTopicAttachmentsByTopic, parsePendingAttachments } from "@/lib/forum/attachments";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const categories = FORUM_CATEGORY_IDS;

function parseOffset(value: string | null): number {
  const offset = Number(value ?? 0);
  return Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 100_000) : 0;
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-topics-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const url = new URL(request.url);
    const offset = parseOffset(url.searchParams.get("offset"));
    const categoryParam = url.searchParams.get("category");
    const category = typeof categoryParam === "string" && categories.includes(categoryParam as (typeof categories)[number])
      ? categoryParam
      : null;
    const query = (url.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
    const kindParam = url.searchParams.get("kind");
    const kind = FORUM_KIND_IDS.includes(kindParam as ForumKindId) ? kindParam : null;
    const tag = normalizeTag(url.searchParams.get("tag") ?? "").slice(0, FORUM_LIMITS.tagMaxLength);
    const sortParam = url.searchParams.get("sort");
    const sort = FORUM_SORTS.find((item) => item.id === sortParam)?.id ?? "activity";
    const mine = url.searchParams.get("mine");
    const session = await getRequestSession(request.headers);
    if ((mine === "bookmarks" || mine === "following") && !session?.user) {
      return apiError("Inicia sesión para ver tus conversaciones guardadas o seguidas.", 401);
    }
    // $1 is the viewer id (or null). Only the boolean "isOwn" leaves the server, never user ids.
    const values: unknown[] = [session?.user?.id ?? null];
    let sql = `SELECT t.id, t.title, t.body, t.category, t.status, t.kind, t.tags,
              t.created_at AS "createdAt", t.last_activity_at AS "lastActivityAt",
              u.name AS "authorName", COUNT(r.id)::int AS "replyCount",
              (t.pinned_at IS NOT NULL) AS pinned, (t.accepted_reply_id IS NOT NULL) AS solved,
              (SELECT count(*)::int FROM public.forum_reactions fr
                WHERE fr.topic_id = t.id AND fr.reply_id IS NULL) AS "likeCount",
              COALESCE(t.user_id = $1::text, false) AS "isOwn"
         FROM public.forum_topics t
         JOIN public."user" u ON u.id = t.user_id
         LEFT JOIN public.forum_replies r
           ON r.topic_id = t.id AND r.moderation_status = 'visible'
        WHERE t.moderation_status = 'visible'`;
    if (category) {
      values.push(category);
      sql += ` AND t.category = $${values.length}`;
    }
    if (kind) {
      values.push(kind);
      sql += ` AND t.kind = $${values.length}`;
    }
    if (tag) {
      values.push(tag);
      sql += ` AND t.tags @> ARRAY[$${values.length}]::text[]`;
    }
    if (mine === "bookmarks") sql += ` AND EXISTS (SELECT 1 FROM public.forum_bookmarks b WHERE b.topic_id = t.id AND b.user_id = $1::text)`;
    if (mine === "following") sql += ` AND EXISTS (SELECT 1 FROM public.forum_follows f WHERE f.topic_id = t.id AND f.user_id = $1::text)`;
    if (query.length >= 2) {
      // % y _ del usuario son texto literal, no comodines.
      values.push(`%${query.replace(/[\\%_]/g, "\\$&")}%`);
      sql += ` AND (t.title ILIKE $${values.length} OR t.body ILIKE $${values.length})`;
    }
    values.push(offset);
    const order = {
      activity: "(t.pinned_at IS NOT NULL) DESC, t.last_activity_at DESC",
      newest: "t.created_at DESC",
      top: `"likeCount" DESC, "replyCount" DESC, t.last_activity_at DESC`,
      unanswered: "t.created_at DESC",
    }[sort];
    sql += ` GROUP BY t.id, u.name
        ${sort === "unanswered" ? "HAVING COUNT(r.id) = 0" : ""}
        ORDER BY ${order}, t.id DESC
        LIMIT 51 OFFSET $${values.length}`;
    const result = await pool.query(sql, values);
    const hasMore = result.rows.length > 50;
    const page = result.rows.slice(0, 50);
    const attachmentsByTopic = await listTopicAttachmentsByTopic(page.map((topic) => String(topic.id)));
    return apiJson({
      topics: page.map((topic) => ({ ...topic, attachments: attachmentsByTopic[String(topic.id)] ?? [] })),
      nextOffset: hasMore ? offset + 50 : null,
      filters: { category, q: query, kind, tag: tag || null, sort },
    });
  } catch (error) {
    console.error("Community forum list failed", error instanceof Error ? error.message : "unknown error");
    return apiError("El foro no está disponible temporalmente.", 503);
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para abrir una conversación.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, FORUM_LIMITS.postBodyMaxBytes);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return apiError("Contenido no válido.", 400);
  const data = input as Record<string, unknown>;
  const title = typeof data.title === "string" ? sanitizeForumText(data.title) : "";
  const body = typeof data.body === "string" ? sanitizeForumText(data.body) : "";
  const category = data.category;
  if (
    title.length < FORUM_LIMITS.topicTitleMin || title.length > FORUM_LIMITS.topicTitleMax ||
    body.length < FORUM_LIMITS.topicBodyMin || body.length > FORUM_LIMITS.topicBodyMax ||
    !isForumCategory(category)
  ) {
    return apiError(
      `Completa un título (${FORUM_LIMITS.topicTitleMin}–${FORUM_LIMITS.topicTitleMax}), un mensaje (${FORUM_LIMITS.topicBodyMin}–${FORUM_LIMITS.topicBodyMax}) y una categoría válida.`,
      400,
    );
  }
  const attachments = parsePendingAttachments(data.attachments);
  if (!attachments.ok) return apiError(attachments.error, 400);
  const metadata = parseTopicMetadata(data);
  if (!metadata.ok) return apiError(metadata.error, 400);
  const meta = metadata.value;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [session.user.id]);
    const standing = await getMemberStanding(session.user.id, client);
    const { capabilities } = standing;
    const allowedKind = {
      discussion: true, question: true, project: true,
      publication: capabilities.publishPublication,
      event: capabilities.publishEvent,
      announcement: capabilities.publishAnnouncement,
    }[meta.kind];
    const denial = writeDenial(standing, `${title}\n${body}`) ??
      (allowedKind ? null : "Tu nivel todavía no permite este tipo de publicación. Consulta las reglas del foro.");
    if (denial) {
      await client.query("ROLLBACK");
      return apiError(denial, 403);
    }
    const recent = await client.query(
      "SELECT count(*)::int AS total FROM public.forum_topics WHERE user_id=$1 AND created_at >= now() - interval '1 hour'",
      [session.user.id],
    );
    if (Number(recent.rows[0]?.total ?? 0) >= capabilities.topicsPerHour) {
      await client.query("ROLLBACK");
      return apiError(`Alcanzaste el límite de ${capabilities.topicsPerHour} conversaciones nuevas por hora.`, 429);
    }
    const id = randomUUID();
    const inserted = await client.query(
      `INSERT INTO public.forum_topics
         (id, user_id, title, body, category, kind, tags, license, external_doi, event_starts_at, event_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, title, body, category, status, kind, tags, created_at AS "createdAt", last_activity_at AS "lastActivityAt"`,
      [id, session.user.id, title, body, category, meta.kind, meta.tags, meta.license, meta.externalDoi, meta.eventStartsAt, meta.eventUrl],
    );
    for (const [position, label] of meta.pollOptions.entries()) {
      await client.query(
        "INSERT INTO public.forum_poll_options (id, topic_id, position, label) VALUES ($1,$2,$3,$4)",
        [randomUUID(), id, position, label],
      );
    }
    await client.query("INSERT INTO public.forum_follows (user_id, topic_id) VALUES ($1,$2)", [session.user.id, id]);
    await insertPendingAttachments(client, { topicId: id, replyId: null, userId: session.user.id }, attachments.files);
    await client.query("COMMIT");
    const stored = attachments.files.map((file) => ({ filename: file.filename, mimeType: file.mimeType, byteSize: file.bytes.length }));
    return apiJson({ topic: { ...inserted.rows[0], authorName: session.user.name, replyCount: 0, likeCount: 0, isOwn: true, contentSha256: contentSha256(title, body), attachments: stored } }, 201);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Community forum topic create failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar la conversación. Inténtalo más tarde.", 503);
  } finally {
    client.release();
  }
}
