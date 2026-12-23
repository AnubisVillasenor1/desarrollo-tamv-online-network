import { z } from "zod";
import { apiError, apiJson, readJsonBody } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { signLease, type SovereignCapabilityLeaseUnsigned } from "@/lib/isabella/isrk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const Body = z.object({
  leaseId: z.string().min(1).max(120),
  runtimeId: z.string().min(1).max(120),
  federation: z.enum(["F1","F2","F3","F4","F5","F6","F7"]),
  capabilities: z.array(z.string().min(1).max(120)).min(1).max(100),
  prohibitions: z.array(z.string().min(1).max(120)).max(100).optional(),
  policyVersion: z.string().min(1).max(120),
  resourceLimits: z.object({ maxCpuMs: z.number().int().positive().optional(), maxMemoryMb: z.number().int().positive().optional() }).optional(),
  dataScope: z.array(z.string().min(1).max(200)).max(100).optional(),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  offlineAllowed: z.boolean(),
});

export async function POST(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-isabella-isrk-issue-post", limit: 10, windowMs: 60_000 });
  if (limited) return limited;
  if (process.env.ISRK_ALLOW_DEV_ISSUE !== "true") return apiError("NOT_ENABLED", 404);
  const secret = process.env.ISRK_SCL_SECRET || process.env.HAAL_POLICY_KEY || "";
  if (!secret) return apiError("SERVER_MISCONFIGURED", 503);
  try {
    const body = await readJsonBody(request);
    const parsed = Body.safeParse(body);
    if (!parsed.success) return apiError("INVALID_REQUEST", 422);
    const leaseBase: SovereignCapabilityLeaseUnsigned = { schema: "tamv.scl.v1", ...parsed.data };
    const signature = signLease(leaseBase);
    return apiJson({ ok: true, data: { ...leaseBase, signature } }, 200);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "unsupported_media_type") return apiError("UNSUPPORTED_MEDIA_TYPE", 415);
    if (code === "invalid_json" || code === "invalid_utf8") return apiError("INVALID_JSON", 400);
    return apiError("INVALID_REQUEST", 400);
  }
}
