import { apiError, apiJson } from "@/lib/http";
import { authorizeFigshareAdmin } from "@/lib/integrations/figshare-auth";
import { createFigshareClient, FigshareApiError } from "@/lib/integrations/figshare-private";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "integrations-figshare-articles-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const denied = await authorizeFigshareAdmin(request);
  if (denied) return denied;
  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) return apiError("Identificador de artículo no válido.", 400);
  try {
    const article = await createFigshareClient().getMyArticle(id);
    return apiJson({ success: true, article });
  } catch (error) {
    if (error instanceof FigshareApiError) return apiError(error.code, error.status === 404 ? 404 : 502);
    if (error instanceof Error && error.message === "FIGSHARE_TOKEN_NOT_CONFIGURED") return apiError("Figshare no está configurado.", 503);
    return apiError("No se pudo consultar el artículo de Figshare.", 502);
  }
}
