import { z } from "zod";
import { apiError, apiJson, readJsonBody, RequestBodyError } from "@/lib/http";
import { authorizeFigshareAdmin } from "@/lib/integrations/figshare-auth";
import { createFigshareClient, FigshareApiError } from "@/lib/integrations/figshare-private";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const draftSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(100_000),
  defined_type: z.number().int().min(1).max(100).optional(),
  tags: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  references: z.array(z.string().trim().min(1).max(2_000)).max(100).optional(),
}).strict();

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "integrations-figshare-drafts-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const denied = await authorizeFigshareAdmin(request, true);
  if (denied) return denied;
  let body: unknown;
  try {
    body = await readJsonBody(request, 16_384);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Cuerpo no válido.", 400);
  }
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) return apiError("Metadatos de borrador no válidos.", 422);
  try {
    const article = await createFigshareClient().createDraft(parsed.data);
    return apiJson({ success: true, published: false, filesUploaded: false, article }, 201);
  } catch (error) {
    if (error instanceof FigshareApiError) return apiError(error.code, error.status === 429 ? 429 : 502);
    if (error instanceof Error && error.message === "FIGSHARE_TOKEN_NOT_CONFIGURED") return apiError("Figshare no está configurado.", 503);
    if (error instanceof Error && error.message.startsWith("FIGSHARE_") && error.message.endsWith("_INVALID")) return apiError(error.message, 400);
    return apiError("No se pudo crear el borrador de Figshare.", 502);
  }
}
