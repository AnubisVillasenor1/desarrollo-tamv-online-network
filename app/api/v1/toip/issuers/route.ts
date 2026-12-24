import { handleToipRouteError, isRecordObject, readToipBody, ToipHttpError, toipJson } from "@/lib/toip/http.ts";
import { requireToipOperator } from "@/lib/toip/operator-auth.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request): Promise<Response> {
  const operator = await requireToipOperator(request);
  if (!operator.ok) return operator.response;

  const limited = await enforcePublicRateLimit(request, {
    scope: "v1-toip-issuers-post",
    limit: 20,
    windowMs: 10 * 60_000,
  });
  if (limited) return limited;

  try {
    const body = await readToipBody(request, 16 * 1024);
    if (!isRecordObject(body) || typeof body.issuer_id !== "string" || typeof body.public_key !== "string") {
      throw new ToipHttpError(400, "TOIP_ISSUER_INVALID", "Se requieren issuer_id y public_key (Ed25519 cruda en base64).");
    }
    if (body.issuer_id.trim().length === 0 || body.issuer_id.length > 200) {
      throw new ToipHttpError(400, "TOIP_ISSUER_INVALID", "issuer_id debe tener entre 1 y 200 caracteres.");
    }
    const runtime = await getToipRuntime();
    const keyId = await runtime.service.registerIssuer(body.issuer_id, body.public_key);
    return toipJson({ key_id: keyId }, 201);
  } catch (error) {
    return handleToipRouteError(error);
  }
}
