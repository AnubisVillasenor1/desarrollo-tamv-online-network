import "server-only";

import { buildFigshareClient } from "@/lib/integrations/figshare-core";

export {
  FigshareApiError,
  FIGSHARE_API_BASE_URL,
} from "@/lib/integrations/figshare-core";
export type {
  FigshareArticleSummary,
  FigshareDraftInput,
} from "@/lib/integrations/figshare-core";

export function isFigshareTokenConfigured(): boolean {
  return (process.env.FIGSHARE_API_TOKEN ?? "").trim().length >= 16;
}

export function createFigshareClient() {
  return buildFigshareClient({
    token: process.env.FIGSHARE_API_TOKEN ?? "",
    baseUrl: process.env.FIGSHARE_API_BASE_URL,
  });
}
