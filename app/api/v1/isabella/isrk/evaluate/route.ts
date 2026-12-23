import { z } from "zod";
import { apiError, apiJson, readJsonBody } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { appendIsrkAudit, evaluateLease, getIsrkStatus, type SovereignCapabilityLease } from "@/lib/isabella/isrk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const LeaseSchema = z.object({
  schema: z.literal("tamv.scl.v1"),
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
  signature: z.string().regex(/^[a-f0-9]{64}$/),
});

const BodySchema = z.object({
  lease: LeaseSchema,
  requestedCapability: z.string().min(1).max(120),
});

export async function POST(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-isabella-isrk-evaluate-post", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const body = await readJsonBody(request);
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) return apiError("INVALID_REQUEST", 422);
    const lease = parsed.data.lease as SovereignCapabilityLease;
    const result = evaluateLease(lease, parsed.data.requestedCapability);
    try {
      await appendIsrkAudit({
        runtimeId: getIsrkStatus().runtimeId,
        state: result.state,
        action: `capability:${parsed.data.requestedCapability}`,
        decision: result.decision,
        reason: result.reason,
      });
    } catch {
      return apiError("AUDIT_UNAVAILABLE", 503);
    }
    return apiJson({ ok: true, data: { ...result, leaseId: lease.leaseId, runtimeId: lease.runtimeId, requestedCapability: parsed.data.requestedCapability } }, 200);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "unsupported_media_type") return apiError("UNSUPPORTED_MEDIA_TYPE", 415);
    if (code === "invalid_json" || code === "invalid_utf8") return apiError("INVALID_JSON", 400);
    return apiError("INVALID_REQUEST", 400);
  }
}
