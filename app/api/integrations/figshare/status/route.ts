import { apiJson } from "@/lib/http";
import { authorizeFigshareAdmin } from "@/lib/integrations/figshare-auth";
import { createFigshareClient } from "@/lib/integrations/figshare-private";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await authorizeFigshareAdmin(request);
  if (denied) return denied;
  const client = createFigshareClient();
  return apiJson({
    success: true,
    provider: "Figshare REST API v2",
    configured: client.isConfigured(),
    capabilities: { listPrivateArticles: client.isConfigured(), readPrivateArticle: client.isConfigured(), createPrivateDraft: client.isConfigured(), uploadFiles: false, publish: false },
    disclosure: "Presence of a token is configuration evidence, not proof of upstream authorization or publication.",
  });
}
