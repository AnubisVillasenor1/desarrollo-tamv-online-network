import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { authenticateFederationNode, FEDERATION_TASKS } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError } from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  agentVersion: z.string().trim().min(1).max(64),
  supportedTasks: z.array(z.enum(FEDERATION_TASKS)).min(2).max(FEDERATION_TASKS.length)
    .refine((tasks) => tasks.includes("runtime.health") && tasks.includes("federation.echo"), "The node must retain the base health and echo tasks."),
  capabilities: z.object({
    platform: z.string().trim().max(64).optional(),
    architecture: z.string().trim().max(64).optional(),
    nodeVersion: z.string().trim().max(64).optional(),
  }).strict().optional(),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "federation-node-heartbeat", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const authenticated = await authenticateFederationNode(request);
    const parsed = schema.safeParse(authenticated.body);
    if (!parsed.success) return federationProblem(422, "NODE_HEARTBEAT_SCHEMA_INVALID", "El heartbeat no coincide con el contrato.");
    if (!parsed.data.supportedTasks.every((task) => authenticated.node.allowedTasks.includes(task))) {
      return federationProblem(403, "NODE_TASK_CAPABILITY_ESCALATION", "El nodo anunció capacidades no autorizadas por su registro administrativo.");
    }
    const updated = await pool.query(
      `UPDATE public.tamv_federation_nodes
          SET agent_version = $3,
              capabilities = $4::jsonb,
              last_seen_at = clock_timestamp()
        WHERE profile_id = $1 AND node_id = $2 AND status = 'active'`,
      [
        "tamv-hepta-operational-v2",
        authenticated.node.nodeId,
        parsed.data.agentVersion,
        JSON.stringify({
          tasks: parsed.data.supportedTasks,
          ...(parsed.data.capabilities ?? {}),
        }),
      ],
    );
    if (updated.rowCount !== 1) {
      return federationProblem(401, "NODE_REVOKED_DURING_HEARTBEAT", "El nodo dejó de estar activo durante el heartbeat.");
    }
    return NextResponse.json({
      success: true,
      data: {
        nodeId: authenticated.node.nodeId,
        federationCode: authenticated.node.federationCode,
        lastSeenAt: new Date().toISOString(),
        supportedTasks: parsed.data.supportedTasks,
      },
    }, { headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
