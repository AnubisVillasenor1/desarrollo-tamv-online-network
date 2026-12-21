import { buildConsentPreview } from "@/lib/governance/consent-simulator";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Produces a human-readable consent preview. This endpoint never authorizes or
 * executes the described action and deliberately does not persist the payload.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  let body: unknown;
  try {
    body = await readJsonBody(request, 12_288);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  try {
    const preview = buildConsentPreview(body);
    return apiJson(preview, preview.ready ? 200 : 422);
  } catch (error) {
    return apiError(error instanceof TypeError ? error.message : "No fue posible construir la vista previa.", 400);
  }
}
