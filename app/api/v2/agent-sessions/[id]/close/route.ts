import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { agentSessions } from "@/lib/db/schema/agent-session";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { agentSessionView, isValidAgentSessionId } from "@/lib/agent-session/protocol.ts";
import {
  AGENT_SESSION_HEADERS,
  agentSessionErrorResponse,
  agentSessionProblem,
  rejectCrossOrigin,
  requireAgentSessionActor,
  toAgentSessionRecord,
} from "@/lib/agent-session/server";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Closes a session idempotently; subsequent actions are rejected with SESSION_NOT_ACTIVE. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "agent-session-close",
    limit: 60,
    windowMs: 10 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  const { id } = await context.params;
  if (!isValidAgentSessionId(id)) {
    return agentSessionProblem(400, "SESSION_ID_INVALID", "El identificador de sesión no es válido.");
  }

  try {
    const outcome = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(agentSessions)
        .where(and(eq(agentSessions.id, id), eq(agentSessions.ownerId, actor.userId)))
        .for("update")
        .limit(1);
      if (!row) return { kind: "not_found" as const };
      if (row.status === "closed") {
        return { kind: "closed" as const, record: toAgentSessionRecord(row), replayed: true };
      }
      const [updated] = await tx
        .update(agentSessions)
        .set({ status: "closed", updatedAt: new Date() })
        .where(and(eq(agentSessions.id, id), eq(agentSessions.ownerId, actor.userId)))
        .returning();
      return { kind: "closed" as const, record: toAgentSessionRecord(updated), replayed: false };
    });

    if (outcome.kind === "not_found") {
      return agentSessionProblem(404, "SESSION_NOT_FOUND", "No se encontró una sesión accesible para esta cuenta.");
    }
    return NextResponse.json(
      { session: agentSessionView(outcome.record), replayed: outcome.replayed },
      { headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}
