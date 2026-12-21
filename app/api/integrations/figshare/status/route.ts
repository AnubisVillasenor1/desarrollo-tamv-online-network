import { apiJson } from "@/lib/http";
import { authorizeFigshareAdmin } from "@/lib/integrations/figshare-auth";
import { isFigshareTokenConfigured } from "@/lib/integrations/figshare-private";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "integrations-figshare-status-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const denied = await authorizeFigshareAdmin(request);
  if (denied) return denied;
  const configured = isFigshareTokenConfigured();
  return apiJson({
    success: true,
    provider: "Figshare REST API v2",
    configured,
    capabilities: { listPrivateArticles: configured, readPrivateArticle: configured, createPrivateDraft: configured, uploadFiles: false, publish: false },
    disclosure: "Presence of a token is configuration evidence, not proof of upstream authorization or publication.",
  });
}
