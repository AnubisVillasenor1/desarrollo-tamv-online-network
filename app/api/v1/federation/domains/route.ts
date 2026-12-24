import { NextResponse } from "next/server";
import { z } from "zod";
import {
  evaluateFederationDomain,
  FEDERATION_DOMAIN_METADATA,
  DomainEvaluationError,
} from "@/lib/federation/domains";
import { CANONICAL_FEDERATION_CODES, CANONICAL_FEDERATION_PROFILE_ID } from "@/lib/federation/canonical-registry";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  readFederationJson,
  requireFederationAdmin,
  requireFederationSession,
} from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  federationCode: z.enum(CANONICAL_FEDERATION_CODES),
  input: z.record(z.string(), z.unknown()).refine((value) => Object.keys(value).length <= 64, "Too many input fields"),
}).strict();

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-federation-domains-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireFederationSession(request);
  if (actor instanceof Response) return actor;
  return NextResponse.json({
    success: true,
    data: {
      profileId: CANONICAL_FEDERATION_PROFILE_ID,
      domains: FEDERATION_DOMAIN_METADATA,
      note: "Módulos locales implementados y probados; sin evidencia de nodos vivos, migraciones aplicadas ni despliegue.",
    },
  }, { headers: FEDERATION_NO_STORE });
}

export async function POST(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "federation-domain-evaluate", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readFederationJson(request, 48 * 1024);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "FEDERATION_DOMAIN_SCHEMA_INVALID", "La evaluación no cumple el contrato.");
  try {
    const evaluation = evaluateFederationDomain(parsed.data.federationCode, parsed.data.input);
    const status = evaluation.status === "evaluated" ? 200 : evaluation.status === "unavailable" ? 503 : 422;
    return NextResponse.json({ success: evaluation.status === "evaluated", data: evaluation }, { status, headers: FEDERATION_NO_STORE });
  } catch (error) {
    if (error instanceof DomainEvaluationError) {
      return federationProblem(error.status, error.code, error.message);
    }
    return federationProblem(503, "FEDERATION_DOMAIN_UNAVAILABLE", "El dominio no pudo completar la evaluación.");
  }
}
