import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const consentSchema = z.object({
  accepted: z.literal(true),
  policyVersion: z.string().trim().min(1).max(120),
  license: z.enum(["CC-BY-4.0", "Apache-2.0", "AGPL-3.0", "TAMV-PRIVATE", "HYBRID"]),
}).strict();

function response(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

/** Records explicit, version-bound acceptance; it does not grant action authority. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return response({ success: false, error: "ORIGIN_NOT_ALLOWED" }, 403);
  const limited = await enforcePublicRateLimit(request, {
    scope: "governance-muo-consent",
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return response({ success: false, error: "SESSION_VERIFICATION_UNAVAILABLE" }, 503);
  }
  if (!session?.user) return response({ success: false, error: "AUTHENTICATION_REQUIRED" }, 401);

  let body: unknown;
  try {
    body = await readJsonBody(request, 8_192);
  } catch (error) {
    return response({
      success: false,
      error: error instanceof RequestBodyError ? error.message : "REQUEST_BODY_INVALID",
    }, 400);
  }
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) return response({ success: false, error: "MUO_CONSENT_INVALID" }, 422);

  const currentVersion = process.env.MUO_POLICY_VERSION?.trim() ?? "";
  if (!currentVersion || parsed.data.policyVersion !== currentVersion) {
    return response({ success: false, error: "MUO_POLICY_VERSION_STALE", currentPolicyVersion: currentVersion || null }, 409);
  }
  const acceptedLicenses = new Set(
    (process.env.MUO_ACCEPTED_LICENSES ?? "").split(",").map((item) => item.trim()).filter(Boolean),
  );
  if (!acceptedLicenses.has(parsed.data.license)) {
    return response({ success: false, error: "MUO_LICENSE_NOT_ACCEPTED_BY_OPERATOR" }, 403);
  }

  try {
    const result = await pool.query(
      `INSERT INTO public.account_policy_consents
        (id, user_id, policy_key, policy_version, policy_path, source, accepted_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,now(),now())
       ON CONFLICT (user_id, policy_key, policy_version) DO NOTHING`,
      [
        randomUUID(),
        session.user.id,
        `tamv-governance:${parsed.data.license}`,
        currentVersion,
        "/gobernanza",
        "muo-tamv-explicit-consent",
      ],
    );
    return response({
      success: true,
      consentRecorded: (result.rowCount ?? 0) > 0,
      policyVersion: currentVersion,
      license: parsed.data.license,
      grantsActionAuthority: false,
    }, (result.rowCount ?? 0) > 0 ? 201 : 200);
  } catch (error) {
    console.error("[MUO-TAMV] consent persistence failed", error instanceof Error ? error.name : "UnknownError");
    return response({ success: false, error: "MUO_CONSENT_PERSISTENCE_FAILED" }, 503);
  }
}
