import { NextResponse } from "next/server";
import { z } from "zod";
import { DomainEvaluationError, knowledgeMemoryLookup, timingSafeTokenEqual } from "@/lib/federation/domains";
import { FEDERATION_NO_STORE, federationProblem } from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  query: z.string().trim().min(2).max(200),
  limit: z.number().int().min(1).max(10).optional(),
  pathPrefix: z.string().max(160).optional(),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "federation-knowledge-lookup", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const expected = process.env.TAMV_KNOWLEDGE_EXECUTOR_TOKEN;
  if (!expected || expected.length < 32) {
    return federationProblem(503, "KNOWLEDGE_EXECUTOR_NOT_CONFIGURED", "El ejecutor de conocimiento no está configurado.");
  }
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return federationProblem(401, "KNOWLEDGE_EXECUTOR_AUTH_REQUIRED", "Se requiere token de servicio Bearer.");
  }
  if (!timingSafeTokenEqual(expected, header.slice(7))) {
    return federationProblem(403, "KNOWLEDGE_EXECUTOR_FORBIDDEN", "Token de servicio inválido.");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return federationProblem(400, "INVALID_JSON", "Se requiere JSON válido.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "KNOWLEDGE_LOOKUP_SCHEMA_INVALID", "La consulta no cumple el contrato.");
  try {
    const result = knowledgeMemoryLookup(parsed.data);
    return NextResponse.json({ success: true, data: result }, { headers: FEDERATION_NO_STORE });
  } catch (error) {
    if (error instanceof DomainEvaluationError) {
      return federationProblem(error.status, error.code, error.message);
    }
    return federationProblem(503, "KNOWLEDGE_EXECUTOR_UNAVAILABLE", "No se pudo consultar el corpus local.");
  }
}
