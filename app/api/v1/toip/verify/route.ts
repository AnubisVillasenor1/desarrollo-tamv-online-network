import { handleToipRouteError, parseVerifyPayload, readToipBody, toipJson } from "@/lib/toip/http.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-toip-verify-post",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;
  try {
    const body = await readToipBody(request);
    const { content, claimedClassification } = parseVerifyPayload(body);
    const runtime = await getToipRuntime();
    const result = await runtime.service.verifyContent(content, claimedClassification);
    return toipJson(result);
  } catch (error) {
    return handleToipRouteError(error);
  }
}
