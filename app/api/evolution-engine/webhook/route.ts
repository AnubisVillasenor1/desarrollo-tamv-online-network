import { pgQuery } from "@/lib/evolution-engine/pg";
import { verifyGitHubSignature } from "@/lib/evolution-engine/auth";
import { enqueueWebhookScan } from "@/lib/evolution-engine/store";
import { apiError, readRawBody, RequestBodyError } from "@/lib/http";
import { validatePushScan, type GitHubPushPayload } from "@/lib/evolution-engine/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 1_048_576;

/**
 * Recibe pushes de GitHub firmados (HMAC SHA-256) y encola un escaneo del repo.
 * Fail-closed: sin secreto configurado responde 503, la carga está acotada y
 * un cuerpo no JSON o una base no disponible no se convierten en 500 crudos.
 */
export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return apiError("El webhook no está configurado correctamente.", 503);
  }

  let rawBody: Uint8Array;
  try {
    rawBody = await readRawBody(request, MAX_WEBHOOK_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyError && error.code === "payload_too_large") {
      return apiError("La carga del webhook excede el límite permitido.", 413);
    }
    return apiError("No se pudo leer la carga del webhook.", 400);
  }

  let rawText: string;
  try {
    rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBody);
  } catch {
    return apiError("La carga del webhook no es UTF-8 válido.", 400);
  }

  if (!verifyGitHubSignature(rawText, request.headers.get("x-hub-signature-256"), secret)) {
    return apiError("Firma del webhook no válida.", 401);
  }

  const event = request.headers.get("x-github-event");
  if (event === "ping") return Response.json({ ok: true });
  if (event !== "push") return Response.json({ ignored: event }, { status: 202 });

  let payload: GitHubPushPayload;
  try {
    payload = JSON.parse(rawText) as GitHubPushPayload;
  } catch {
    return apiError("La carga del webhook no es JSON válido.", 400);
  }

  const master = process.env.EVOLUTION_MASTER_REPO ?? "desarrollo-tamv-online-network";
  const validation = validatePushScan(payload, process.env.GITHUB_OWNER ?? "AnubisVillasenor1", master);
  if (validation.kind === "invalid") {
    return apiError("La carga del webhook no contiene un push válido.", 400);
  }
  if (validation.kind === "ignored") {
    return Response.json({ ignored: validation.reason }, { status: 202 });
  }

  try {
    await enqueueWebhookScan(pgQuery, validation.repo, validation.sha);
  } catch {
    return apiError("El motor de evolución no está disponible.", 503);
  }
  return Response.json({ queued: true }, { status: 202 });
}
