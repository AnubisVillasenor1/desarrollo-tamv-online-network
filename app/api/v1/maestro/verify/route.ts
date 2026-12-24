import { NextResponse } from "next/server";
import { z } from "zod";
import { MaestroCatalogError } from "@/lib/maestro/catalog";
import { loadMaestroCatalog } from "@/lib/maestro/catalog-loader";
import { createMaestroRuntimeState, evaluateMaestroControl } from "@/lib/maestro/runtime";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  readFederationJson,
  requireFederationAdmin,
} from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  input: z.record(z.string(), z.unknown()).refine((value) => Object.keys(value).length <= 32, "Too many input fields"),
}).strict();

/**
 * Evaluates one Manual Maestro improvement through the governed runtime.
 * No GET: this endpoint is an authenticated administrative evaluation surface.
 * Human approval and signature trust anchors are never accepted from the body.
 */
export async function POST(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "maestro-control-evaluate", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readFederationJson(request, 64 * 1024);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "MAESTRO_REQUEST_INVALID", "La solicitud no cumple el contrato.");
  const candidate = parsed.data.input;
  if (Object.hasOwn(candidate, "humanApproval")) {
    return federationProblem(422, "MAESTRO_APPROVAL_UNTRUSTED", "La aprobación humana no puede venir del cuerpo de la solicitud.");
  }
  if (candidate.actor !== operator.userId) {
    return federationProblem(403, "MAESTRO_ACTOR_MISMATCH", "El actor debe coincidir con la sesión autenticada.");
  }
  try {
    const catalog = loadMaestroCatalog();
    const result = evaluateMaestroControl(catalog, candidate, {
      now: new Date().toISOString(),
      state: createMaestroRuntimeState(),
      trust: { signedActor: operator.userId },
    });
    const status = result.status === "unavailable" ? 503 : result.status === "denied" ? 403 : 200;
    return NextResponse.json(
      { success: result.status === "evaluated" || result.status === "escalated", data: result },
      { status, headers: FEDERATION_NO_STORE },
    );
  } catch (error) {
    if (error instanceof MaestroCatalogError) {
      return federationProblem(error.code === "MAESTRO_ITEM_UNKNOWN" ? 404 : 422, error.code, "La entrada no cumple el catálogo canónico.");
    }
    return federationProblem(503, "MAESTRO_RUNTIME_UNAVAILABLE", "El runtime gobernado no pudo completar la evaluación.");
  }
}
