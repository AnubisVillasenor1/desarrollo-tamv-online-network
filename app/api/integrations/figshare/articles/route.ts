import { apiError, apiJson } from "@/lib/http";
import { authorizeFigshareAdmin } from "@/lib/integrations/figshare-auth";
import { createFigshareClient, FigshareApiError } from "@/lib/integrations/figshare-private";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "integrations-figshare-articles-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const denied = await authorizeFigshareAdmin(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const page = url.searchParams.has("page") ? Number(url.searchParams.get("page")) : 1;
  const pageSize = url.searchParams.has("pageSize") ? Number(url.searchParams.get("pageSize")) : 20;
  if (!Number.isInteger(page) || page < 1 || page > 10_000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return apiError("Parámetros de paginación no válidos.", 400);
  }
  try {
    const articles = await createFigshareClient().listMyArticles(page, pageSize);
    return apiJson({ success: true, page, pageSize, count: articles.length, articles });
  } catch (error) {
    if (error instanceof FigshareApiError) return apiError(error.code, error.status === 429 ? 429 : 502);
    if (error instanceof Error && error.message === "FIGSHARE_TOKEN_NOT_CONFIGURED") return apiError("Figshare no está configurado.", 503);
    return apiError("No se pudo consultar Figshare.", 502);
  }
}
