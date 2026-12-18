import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  agentSessionEvents,
  agentSessions,
} from "@/lib/db/schema/agent-session";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import {
  AgentSessionError,
  agentSessionView,
  applyAgentSessionAction,
  isValidAgentSessionId,
  validateAgentSessionAction,
} from "@/lib/agent-session/protocol.ts";
import {
  AGENT_SESSION_HEADERS,
  agentSessionErrorResponse,
  agentSessionProblem,
  readAgentSessionBody,
  rejectCrossOrigin,
  requireAgentSessionActor,
  toAgentSessionEvent,
  toAgentSessionRecord,
} from "@/lib/agent-session/server";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Host-authoritative ordered action append.
 *
 * The session row is locked `FOR UPDATE`, so sequence/version assignment and
 * the event insert occur in one serialized transaction. An `action_id` already
 * confirmed for the same session and identical request returns the stored
 * event with `replayed: true` without advancing the version; reusing an
 * `action_id` with different content is rejected with `ACTION_ID_REUSED`.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "agent-session-action",
    limit: 600,
    windowMs: 10 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  const { id } = await context.params;
  if (!isValidAgentSessionId(id)) {
    return agentSessionProblem(400, "SESSION_ID_INVALID", "El identificador de sesión no es válido.");
  }
  const parsedBody = await readAgentSessionBody(request);
  if ("response" in parsedBody) return parsedBody.response;

  try {
    const outcome = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(agentSessions)
        .where(and(eq(agentSessions.id, id), eq(agentSessions.ownerId, actor.userId)))
        .for("update")
        .limit(1);
      if (!row) return { kind: "not_found" as const };

      const record = toAgentSessionRecord(row);
      const action = validateAgentSessionAction(parsedBody.body, record);

      const [existing] = await tx
        .select()
        .from(agentSessionEvents)
        .where(and(
          eq(agentSessionEvents.sessionId, id),
          eq(agentSessionEvents.actionId, action.action_id),
        ))
        .limit(1);
      if (existing) {
        const sameRequest =
          existing.channel === action.channel &&
          existing.type === action.type &&
          existing.payloadDigest === action.payload_digest &&
          existing.clientId === action.client_id &&
          existing.actorId === actor.userId &&
          (existing.deviceId ?? null) === (action.device_id ?? null);
        if (!sameRequest) return { kind: "reused" as const };
        return { kind: "replayed" as const, record, event: toAgentSessionEvent(existing) };
      }

      const now = new Date();
      const applied = applyAgentSessionAction(record, action, actor.userId, now);
      const updated = await tx
        .update(agentSessions)
        .set({
          state: applied.session.state,
          version: applied.session.version,
          headDigest: applied.session.head_digest,
          updatedAt: now,
        })
        .where(and(
          eq(agentSessions.id, id),
          eq(agentSessions.ownerId, actor.userId),
          eq(agentSessions.version, record.version),
        ))
        .returning();
      if (updated.length === 0) {
        throw new AgentSessionError(
          "VERSION_CONFLICT",
          "La sesión cambió durante la escritura; reintenta con la versión actual.",
          409,
        );
      }

      const event = applied.event;
      const inserted = await tx
        .insert(agentSessionEvents)
        .values({
          id: randomUUID(),
          sessionId: id,
          sequence: event.sequence,
          actionId: event.action_id,
          channel: event.channel,
          channelUri: event.channel_uri,
          type: event.type,
          actorId: event.actor_id,
          clientId: event.client_id,
          deviceId: event.device_id,
          payload: event.payload,
          payloadDigest: event.payload_digest,
          previousEventDigest: event.previous_event_digest,
          eventDigest: event.event_digest,
          createdAt: new Date(event.created_at),
        })
        .returning();

      return {
        kind: "created" as const,
        record: toAgentSessionRecord(updated[0]),
        event: toAgentSessionEvent(inserted[0]),
      };
    });

    if (outcome.kind === "not_found") {
      return agentSessionProblem(404, "SESSION_NOT_FOUND", "No se encontró una sesión accesible para esta cuenta.");
    }
    if (outcome.kind === "reused") {
      return agentSessionProblem(
        409,
        "ACTION_ID_REUSED",
        "action_id ya fue confirmado en esta sesión con un contenido distinto.",
      );
    }
    const replayed = outcome.kind === "replayed";
    return NextResponse.json(
      { session: agentSessionView(outcome.record), event: outcome.event, replayed },
      { status: replayed ? 200 : 201, headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}
