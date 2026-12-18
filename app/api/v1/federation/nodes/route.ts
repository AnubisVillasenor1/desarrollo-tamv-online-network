import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { FEDERATION_CODES, FEDERATION_TASKS, registerFederationNode } from "@/lib/federation/heptafederation-runtime";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  federationRuntimeError,
  readFederationJson,
  requireFederationAdmin,
} from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  nodeId: z.string().min(3).max(128).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]+$/u),
  federationCode: z.enum(FEDERATION_CODES),
  publicKey: z.string().min(43).max(43).regex(/^[A-Za-z0-9_-]+$/u),
  allowedTasks: z.array(z.enum(FEDERATION_TASKS)).min(2).max(FEDERATION_TASKS.length).default(["runtime.health", "federation.echo"]),
}).strict();

export async function GET(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  try {
    const result = await pool.query(
      `SELECT n.node_id, n.federation_code, n.key_thumbprint, n.status,
              n.allowed_tasks, n.capabilities, n.agent_version, n.created_at, n.last_seen_at, n.revoked_at,
              d.display_name
         FROM public.tamv_federation_nodes n
         JOIN public.tamv_federation_domains d
           ON d.profile_id = n.profile_id AND d.federation_code = n.federation_code
        WHERE n.profile_id = $1
        ORDER BY n.federation_code, n.node_id`,
      ["tamv-hepta-operational-v2"],
    );
    return NextResponse.json({ success: true, data: result.rows }, { headers: FEDERATION_NO_STORE });
  } catch {
    return federationProblem(503, "FEDERATION_NODE_LIST_UNAVAILABLE", "No se pudo consultar el registro de nodos.");
  }
}

export async function POST(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "federation-node-register", limit: 10, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readFederationJson(request, 8 * 1024);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "NODE_REGISTRATION_SCHEMA_INVALID", "Se requieren nodeId, federationCode y una clave pública Ed25519 base64url.");
  const publicKey = Buffer.from(parsed.data.publicKey, "base64url");
  if (publicKey.byteLength !== 32 || publicKey.toString("base64url") !== parsed.data.publicKey) {
    return federationProblem(422, "NODE_PUBLIC_KEY_INVALID", "La clave pública no es una representación base64url canónica de 32 bytes.");
  }
  try {
    const node = await registerFederationNode({
      nodeId: parsed.data.nodeId,
      federationCode: parsed.data.federationCode,
      publicKey,
      allowedTasks: parsed.data.allowedTasks,
      registeredBy: operator.userId,
    });
    return NextResponse.json({ success: true, data: node }, { status: 201, headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
