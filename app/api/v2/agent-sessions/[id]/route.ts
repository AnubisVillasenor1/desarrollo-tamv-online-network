import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { agentSessions } from "@/lib/db/schema/agent-session";
import { agentSessionView, isValidAgentSessionId } from "@/lib/agent-session/protocol.ts";
import {
  AGENT_SESSION_HEADERS,
  agentSessionErrorResponse,
  agentSessionProblem,
  requireAgentSessionActor,
  toAgentSessionRecord,
} from "@/lib/agent-session/server";
import { and, eq } from "drizzle-orm";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v2-agent-sessions-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const { id } = await context.params;
  if (!isValidAgentSessionId(id)) {
    return agentSessionProblem(400, "SESSION_ID_INVALID", "El identificador de sesión no es válido.");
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
    return NextResponse.json(
      { session: agentSessionView(toAgentSessionRecord(row)), access_model: "owner_only" },
      { headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}
