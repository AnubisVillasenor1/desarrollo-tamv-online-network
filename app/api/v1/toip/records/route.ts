import { handleToipRouteError, parseRecordPayload, readToipBody, toipJson } from "@/lib/toip/http.ts";
import { requireToipOperator } from "@/lib/toip/operator-auth.ts";
import { getToipRuntime } from "@/lib/toip/runtime.ts";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request): Promise<Response> {
  const operator = await requireToipOperator(request);
  if (!operator.ok) return operator.response;

  const limited = await enforcePublicRateLimit(request, {
    scope: "v1-toip-records-post",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  try {
    const body = await readToipBody(request);
    const { record, content } = parseRecordPayload(body);
    const runtime = await getToipRuntime();
    const receipt = await runtime.service.submit(record, content);
    return toipJson(receipt, 201);
  } catch (error) {
    return handleToipRouteError(error);
  }
}
