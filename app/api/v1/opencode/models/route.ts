import { getOpenCodeCatalog, OpenCodeCatalogUnavailable } from "../../../../../lib/opencode/catalog.ts";
import { readOpenCodeConfig } from "../../../../../lib/opencode/config.ts";
import { opencodeError, opencodeJson, requireOpenCodeSession } from "../../../../../lib/opencode/http.ts";
import { marketplaceCards } from "../../../../../lib/opencode/marketplace.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Catálogo oficial vivo (gratuito/pago) + fichas marketplace exportables. */
export async function GET(request: Request): Promise<Response> {
  const auth = await requireOpenCodeSession(request, "opencode-models", 60);
  if (auth instanceof Response) return auth;
  try {
    const catalog = await getOpenCodeCatalog();
    const config = readOpenCodeConfig();
    return opencodeJson({
      ok: true,
      source: catalog.source,
      fetchedAt: catalog.fetchedAt,
      stale: catalog.stale,
      digest: catalog.digest,
      free: catalog.models.filter((m) => m.free),
      paid: catalog.models.filter((m) => !m.free),
      marketplaceCards: marketplaceCards(catalog, config),
    });
  } catch (error) {
    if (error instanceof OpenCodeCatalogUnavailable) {
      return opencodeError(error.code, error.message, 503);
    }
    return opencodeError("opencode_catalog_error", "Catálogo OpenCode no disponible.", 503);
  }
}
