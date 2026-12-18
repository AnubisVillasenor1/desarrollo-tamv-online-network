import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { agentSessions } from "@/lib/db/schema/agent-session";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import {
  agentSessionDigest,
  agentSessionIntentDigest,
  agentSessionView,
  createAgentSessionChannels,
  emptyAgentSessionState,
  isValidAgentSessionId,
  validateAgentSessionIntent,
} from "@/lib/agent-session/protocol.ts";
import {
  AGENT_SESSION_HEADERS,
  agentSessionErrorResponse,
  agentSessionProblem,
  readAgentSessionBody,
  rejectCrossOrigin,
  requireAgentSessionActor,
  toAgentSessionRecord,
} from "@/lib/agent-session/server";
import { and, desc, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const createSchema = z.object({
  session_id: z.string().trim().min(1).max(128).optional(),
  intent: z.record(z.string(), z.unknown()),
  channels: z.array(z.string().trim().min(1).max(256)).max(10).optional(),
}).strict();

/**
 * Lists the authenticated owner's agent sessions. Session intent and cursor
 * metadata are returned; full channel state is only returned by the detail
 * endpoint.
 */
export async function GET(request: Request): Promise<Response> {
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  if (status !== null && status !== "active" && status !== "closed") {
    return agentSessionProblem(400, "STATUS_INVALID", "status debe ser active o closed.");
  }
  const rawLimit = url.searchParams.get("limit");
  const limit = rawLimit === null ? 50 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return agentSessionProblem(400, "LIMIT_INVALID", "limit debe ser un entero entre 1 y 100.");
  }

  try {
    const where = status === null
      ? eq(agentSessions.ownerId, actor.userId)
      : and(eq(agentSessions.ownerId, actor.userId), eq(agentSessions.status, status));
    const rows = await db
      .select()
      .from(agentSessions)
      .where(where)
      .orderBy(desc(agentSessions.updatedAt), desc(agentSessions.id))
      .limit(limit);
    return NextResponse.json(
      {
        sessions: rows.map((row) => {
          const record = toAgentSessionRecord(row);
          return {
            session_id: record.id,
            status: record.status,
            intent: record.intent,
            intent_digest: record.intent_digest,
            channels: record.channels,
            version: record.version,
            head_digest: record.head_digest,
            session_digest: agentSessionDigest(record),
            created_at: record.created_at,
            updated_at: record.updated_at,
          };
        }),
      },
      { headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}

/**
 * Creates a host-authoritative session whose intent and acceptance criteria
 * are immutable. Supplying `session_id` makes creation idempotent: a retry
 * with the same intent and channels returns the existing session.
 */
export async function POST(request: Request): Promise<Response> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;
  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "agent-session-create",
    limit: 30,
    windowMs: 10 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  const parsedBody = await readAgentSessionBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = createSchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return agentSessionProblem(
      400,
      "VALIDATION_FAILED",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
    );
  }

  let intent;
  let channels: string[];
  const sessionId = parsed.data.session_id ?? `ses-${randomUUID()}`;
  try {
    if (!isValidAgentSessionId(sessionId)) {
      return agentSessionProblem(400, "SESSION_ID_INVALID", "session_id no es un identificador válido.");
    }
    intent = validateAgentSessionIntent(parsed.data.intent);
    channels = createAgentSessionChannels(sessionId, parsed.data.channels);
  } catch (error) {
    return agentSessionErrorResponse(error);
  }

  const intentDigest = agentSessionIntentDigest(intent);
  const now = new Date();
  const state = emptyAgentSessionState(intent, intentDigest);

  try {
    const inserted = await db
      .insert(agentSessions)
      .values({
        id: sessionId,
        ownerId: actor.userId,
        status: "active",
        intent,
        intentDigest,
        channels,
        state,
        version: 0,
        headDigest: null,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) {
      return NextResponse.json(
        { session: agentSessionView(toAgentSessionRecord(inserted[0])), replayed: false },
        { status: 201, headers: AGENT_SESSION_HEADERS },
      );
    }

    const [existing] = await db
      .select()
      .from(agentSessions)
      .where(and(eq(agentSessions.id, sessionId), eq(agentSessions.ownerId, actor.userId)))
      .limit(1);
    if (!existing) {
      return agentSessionProblem(409, "SESSION_ID_TAKEN", "El session_id ya está en uso por otra cuenta.");
    }
    const existingRecord = toAgentSessionRecord(existing);
    if (existingRecord.intent_digest !== intentDigest) {
      return agentSessionProblem(409, "SESSION_ID_CONFLICT", "El session_id ya existe con otra intención.");
    }
    if (JSON.stringify(existingRecord.channels) !== JSON.stringify(channels)) {
      return agentSessionProblem(409, "SESSION_ID_CONFLICT", "El session_id ya existe con otros canales.");
    }
    return NextResponse.json(
      { session: agentSessionView(existingRecord), replayed: true },
      { headers: AGENT_SESSION_HEADERS },
    );
  } catch (error) {
    return agentSessionErrorResponse(error);
  }
}
