import { createHash, randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readOptionalJsonBody, RequestBodyError } from "@/lib/http";
import { FORUM_LIMITS } from "@/lib/forum/policy";
import { parseReactionInput, toggleForumReaction } from "@/lib/forum/reactions";
import { getMemberStanding, writeDenial } from "@/lib/forum/standing";
import { UUID_PATTERN } from "@/lib/validation/uuid";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Toggles the signed-in user's "me gusta" on a visible topic, or on one of its
 * visible replies when `replyId` is given. Returns the new state and count only.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-reactions-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para reaccionar en el foro.", 401);

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return apiError("Conversación no encontrada.", 404);

  let raw: unknown;
  try {
    raw = await readOptionalJsonBody(request);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = parseReactionInput(raw);
  if (!parsed.ok) return apiError(parsed.error, parsed.status);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [session.user.id]);
    const denial = writeDenial(await getMemberStanding(session.user.id, client), "");
    if (denial) {
      await client.query("ROLLBACK");
      return apiError(denial, 403);
    }
    // Se cuenta cada pulsación (poner y quitar), no solo las filas que sobreviven.
    const bucket = createHash("sha256").update(`forum-reaction:${session.user.id}`).digest("hex");
    const recent = await client.query(
      `INSERT INTO public.tamv_rate_limit_counters (bucket, window_start_ms, hits)
       VALUES ($1, (floor(extract(epoch FROM now()) / 3600) * 3600000)::bigint, 1)
       ON CONFLICT (bucket, window_start_ms)
       DO UPDATE SET hits = public.tamv_rate_limit_counters.hits + 1, updated_at = now()
       RETURNING hits`,
      [bucket],
    );
    if (Number(recent.rows[0]?.hits ?? 0) > FORUM_LIMITS.reactionsPerHour) {
      await client.query("ROLLBACK");
      return apiError("Alcanzaste el límite de reacciones por hora.", 429);
    }
    const topic = await client.query(
      "SELECT id FROM public.forum_topics WHERE id=$1 AND moderation_status='visible' FOR SHARE",
      [id],
    );
    if (!topic.rowCount) {
      await client.query("ROLLBACK");
      return apiError("Conversación no encontrada.", 404);
    }
    if (parsed.replyId !== null) {
      const reply = await client.query(
        "SELECT id FROM public.forum_replies WHERE id=$1 AND topic_id=$2 AND moderation_status='visible' FOR SHARE",
        [parsed.replyId, id],
      );
      if (!reply.rowCount) {
        await client.query("ROLLBACK");
        return apiError("Respuesta no encontrada.", 404);
      }
    }
    const result = await toggleForumReaction(client, {
      userId: session.user.id,
      topicId: id,
      replyId: parsed.replyId,
      reactionId: randomUUID(),
    });
    await client.query("COMMIT");
    return apiJson({ ...result, target: parsed.replyId ? "reply" : "topic" });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Community forum reaction failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible registrar tu reacción. Inténtalo más tarde.", 503);
  } finally {
    client.release();
  }
}
