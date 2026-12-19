import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import {
  AgentSessionError,
  type AgentSessionChannel,
  type AgentSessionEvent,
  type AgentSessionIntent,
  type AgentSessionRecord,
  type AgentSessionState,
  type AgentSessionStatus,
} from "./protocol.ts";

export const AGENT_SESSION_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Content-Type": "application/json; charset=utf-8",
};

export function agentSessionProblem(status: number, code: string, detail: string): Response {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    {
      status,
      headers: { ...AGENT_SESSION_HEADERS, "Content-Type": "application/problem+json" },
    },
  );
}

export function agentSessionErrorResponse(error: unknown, unavailableCode = "AGENT_SESSION_UNAVAILABLE"): Response {
  if (error instanceof AgentSessionError) {
    return agentSessionProblem(error.status, error.code, error.message);
  }
  const pgCode = typeof error === "object" && error !== null && "code" in error
    ? (error as { code?: unknown }).code
    : undefined;
  if (pgCode === "23505") {
    return agentSessionProblem(409, "AGENT_SESSION_CONFLICT", "La escritura compite con otra escritura ya confirmada.");
  }
  return agentSessionProblem(503, unavailableCode, "El almacén de sesiones del host no está disponible.");
}

export async function requireAgentSessionActor(
  request: Request,
): Promise<{ userId: string } | { response: Response }> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return { response: agentSessionProblem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión.") };
  }
  if (!session?.user) {
    return { response: agentSessionProblem(401, "AUTH_REQUIRED", "Inicia sesión para operar sesiones de agente.") };
  }
  return { userId: session.user.id };
}

export function rejectCrossOrigin(request: Request): Response | null {
  if (isSameOriginRequest(request)) return null;
  return agentSessionProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
}

export async function readAgentSessionBody(
  request: Request,
  maxBytes = 128 * 1024,
): Promise<{ body: unknown } | { response: Response }> {
  try {
    return { body: await readJsonBody(request, maxBytes) };
  } catch (error) {
    if (error instanceof RequestBodyError) {
      const status = error.code === "payload_too_large"
        ? 413
        : error.code === "unsupported_media_type"
          ? 415
          : 400;
      return { response: agentSessionProblem(status, error.code.toUpperCase(), error.message) };
    }
    return { response: agentSessionProblem(400, "INVALID_REQUEST_BODY", "La solicitud debe contener JSON válido.") };
  }
}

export interface AgentSessionRow {
  id: string;
  ownerId: string;
  status: AgentSessionStatus;
  intent: AgentSessionIntent;
  intentDigest: string;
  channels: string[];
  state: AgentSessionState;
  version: number;
  headDigest: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentSessionEventRow {
  id: string;
  sessionId: string;
  sequence: number;
  actionId: string;
  channel: AgentSessionChannel;
  channelUri: string;
  type: string;
  actorId: string;
  clientId: string;
  deviceId: string | null;
  payload: Record<string, unknown>;
  payloadDigest: string;
  previousEventDigest: string | null;
  eventDigest: string;
  createdAt: Date;
}

export function toAgentSessionRecord(row: AgentSessionRow): AgentSessionRecord {
  return {
    id: row.id,
    owner_id: row.ownerId,
    status: row.status,
    intent: row.intent,
    intent_digest: row.intentDigest,
    channels: row.channels,
    state: row.state,
    version: Number(row.version),
    head_digest: row.headDigest,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export function toAgentSessionEvent(row: AgentSessionEventRow): AgentSessionEvent {
  return {
    sequence: Number(row.sequence),
    action_id: row.actionId,
    channel: row.channel,
    channel_uri: row.channelUri,
    type: row.type,
    payload: row.payload,
    payload_digest: row.payloadDigest,
    actor_id: row.actorId,
    client_id: row.clientId,
    device_id: row.deviceId,
    previous_event_digest: row.previousEventDigest,
    event_digest: row.eventDigest,
    created_at: row.createdAt.toISOString(),
  };
}
