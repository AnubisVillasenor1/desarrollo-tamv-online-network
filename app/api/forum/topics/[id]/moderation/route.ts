import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { UUID_PATTERN } from "@/lib/validation/uuid";
import { sanitizeForumText } from "@/lib/forum/policy";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MODERATOR_ROLES = new Set(["admin", "editor", "reviewer"]);


export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-topics-id-moderation-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para consultar el registro de moderación.", 401);
  const role = await getAppRole(session.user.id);
  if (!MODERATOR_ROLES.has(role)) return apiError("No tienes permisos para consultar el registro de moderación.", 403);

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return apiError("Conversación no encontrada.", 404);

  try {
    const result = await pool.query(
      `SELECT e.id, e.previous_status AS "previousStatus",
              e.new_status AS "newStatus", e.reason,
              e.created_at AS "createdAt", u.name AS "moderatorName"
         FROM public.forum_moderation_events e
         JOIN public."user" u ON u.id = e.actor_user_id
        WHERE e.topic_id = $1
        ORDER BY e.created_at DESC, e.id DESC
        LIMIT 100`,
      [id],
    );
    return apiJson({ events: result.rows });
  } catch (error) {
    console.error("Forum moderation audit read failed", error instanceof Error ? error.message : "unknown error");
    return apiError("El registro de moderación no está disponible temporalmente.", 503);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-moderation-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para moderar el foro.", 401);

  const role = await getAppRole(session.user.id);
  if (!MODERATOR_ROLES.has(role)) return apiError("No tienes permisos para moderar el foro.", 403);

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) return apiError("Conversación no encontrada.", 404);

  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return apiError("Contenido no válido.", 400);
  }
  const data = input as Record<string, unknown>;
  const status = data.status;
  const reason = typeof data.reason === "string" ? sanitizeForumText(data.reason) : "";
  if ((status !== "open" && status !== "locked") || reason.length < 10 || reason.length > 1000) {
    return apiError("Indica el estado permitido y una justificación de 10 a 1000 caracteres.", 400);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query(
      "SELECT status FROM public.forum_topics WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (!selected.rowCount) {
      await client.query("ROLLBACK");
      return apiError("Conversación no encontrada.", 404);
    }

    const previousStatus = selected.rows[0].status as "open" | "locked";
    if (previousStatus === status) {
      await client.query("ROLLBACK");
      return apiError("La conversación ya tiene ese estado.", 409);
    }

    const updated = await client.query(
      `UPDATE public.forum_topics SET status = $1, last_activity_at = now() WHERE id = $2 RETURNING id, status, last_activity_at AS "lastActivityAt"`,
      [status, id],
    );
    // The table was first created by the generalized moderation migration.
    // Populate its canonical superset columns so both moderation APIs share one
    // append-only event schema; the status-specific columns remain queryable.
    const action = status === "locked" ? "locked" : "unlocked";
    const previousState = { lockStatus: previousStatus };
    const newState = { lockStatus: status };
    await client.query(
      `INSERT INTO public.forum_moderation_events
        (id, actor_user_id, entity_type, entity_id, topic_id, action,
         previous_state, new_state, reason, previous_status, new_status)
       VALUES ($1, $2, 'topic', $3, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)`,
      [
        randomUUID(),
        session.user.id,
        id,
        action,
        JSON.stringify(previousState),
        JSON.stringify(newState),
        reason,
        previousStatus,
        status,
      ],
    );
    await client.query("COMMIT");

    return apiJson({ topic: updated.rows[0], moderation: { previousStatus, newStatus: status } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Forum moderation change failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible registrar la decisión de moderación.", 503);
  } finally {
    client.release();
  }
}
