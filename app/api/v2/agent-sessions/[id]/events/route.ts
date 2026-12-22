import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  agentSessionEvents,
  agentSessions,
} from "@/lib/db/schema/agent-session";
import {
  AGENT_SESSION_CHANNELS,
  MAX_AGENT_SESSION_RESUME_EVENTS,
  type AgentSessionChannel,
  agentSessionChannelNames,
  isValidAgentSessionId,
} from "@/lib/agent-session/protocol.ts";
import {
  AGENT_SESSION_HEADERS,
  agentSessionErrorResponse,
  agentSessionProblem,
  requireAgentSessionActor,
  toAgentSessionEvent,
} from "@/lib/agent-session/server";
import { and, asc, eq, gt } from "drizzle-orm";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Reconnection cursor: returns ordered events after `after`, optionally
 * filtered by one enabled channel. Each event carries `previous_event_digest`
 * and `event_digest` so the client can verify linkage against the host head.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v2-agent-sessions-id-events-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const { id } = await context.params;
  if (!isValidAgentSessionId(id)) {
    return agentSessionProblem(400, "SESSION_ID_INVALID", "El identificador de sesión no es válido.");
  }

  const url = new URL(request.url);
  const afterRaw = url.searchParams.get("after");
  const after = afterRaw === null ? 0 : Number(afterRaw);
  if (!Number.isInteger(after) || after < 0) {
    return agentSessionProblem(400, "CURSOR_INVALID", "after debe ser un entero no negativo.");
  }
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw === null ? 100 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_AGENT_SESSION_RESUME_EVENTS) {
    return agentSessionProblem(
      400,
      "LIMIT_INVALID",
      `limit debe ser un entero entre 1 y ${MAX_AGENT_SESSION_RESUME_EVENTS}.`,
    );
  }
  const channelRaw = url.searchParams.get("channel");
  let channel: AgentSessionChannel | undefined;
  if (channelRaw !== null) {
    if (!(AGENT_SESSION_CHANNELS as readonly string[]).includes(channelRaw)) {
      return agentSessionProblem(400, "CHANNEL_INVALID", "channel no es un canal admitido.");
    }
    channel = channelRaw as AgentSessionChannel;
  }

  try {
    const [row] = await db
      .select()
      .from(agentSessions)
      .where(and(eq(agentSessions.id, id), eq(agentSessions.ownerId, actor.userId)))
      .limit(1);
    if (!row) {
      return agentSessionProblem(404, "SESSION_NOT_FOUND", "No se encontró una sesión accesible para esta cuenta.");
    }

    if (channel !== undefined) {
      const enabled = agentSessionChannelNames(row.channels);
      if (!enabled.includes(channel)) {
        return agentSessionProblem(400, "CHANNEL_NOT_AVAILABLE", `El canal ${channel} no está habilitado en esta sesión.`);
      }
    }

    const rows = await db
      .select()
      .from(agentSessionEvents)
      .where(and(
        eq(agentSessionEvents.sessionId, id),
        gt(agentSessionEvents.sequence, after),
        channel === undefined ? undefined : eq(agentSessionEvents.channel, channel),
      ))
      .orderBy(asc(agentSessionEvents.sequence))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).map(toAgentSessionEvent);
    return NextResponse.json(
      {
        session: {
          session_id: row.id,
          status: row.status,
          intent: row.intent,
          intent_digest: row.intentDigest,
          channels: row.channels,
          version: Number(row.version),
          head_digest: row.headDigest,
          updated_at: row.updatedAt.toISOString(),
        },
        events: page,
        next_after: page.length === 0 ? after : page[page.length - 1].sequence,
        has_more: hasMore,
      },
      { headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}
