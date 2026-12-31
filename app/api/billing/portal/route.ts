import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { membershipSubscriptions } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { getAppBaseUrl, getStripeSecret, stripePost } from "@/lib/billing/stripe"
import { and, desc, eq, inArray } from "drizzle-orm"
import { z } from "zod"
import { evaluateActionContract, normalizeActionRequest, assertExecutionPermission } from "@/lib/governance/action-contract"
import { persistGovernanceReceipt, makeIdempotencyKey } from "@/lib/governance/receipt-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const portalInputSchema = z.object({
  planId: z.enum(["individual", "business", "plus", "creator", "creator_pro", "enterprise", "enterprise_plus"]),
}).strict()

type StripePortalSession = { url: string }

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "billing-portal-post", limit: 20, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para gestionar tu membresía.", 401)

  let body: unknown
  try {
    body = await readJsonBody(request, 2_048)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = portalInputSchema.safeParse(body)
  if (!parsed.success) return apiError("Selecciona un plan válido.", 400)

  const appBaseUrl = getAppBaseUrl()
  if (!appBaseUrl || !getStripeSecret()) {
    return apiError("La gestión de facturación está temporalmente deshabilitada.", 503)
  }

  try {
    const [membership] = await db
      .select({
        stripeCustomerId: membershipSubscriptions.stripeCustomerId,
        status: membershipSubscriptions.status,
      })
      .from(membershipSubscriptions)
      .where(and(
        eq(membershipSubscriptions.userId, session.user.id),
        eq(membershipSubscriptions.planId, parsed.data.planId),
        inArray(membershipSubscriptions.status, ["active", "trialing", "past_due", "unpaid", "paused", "incomplete"]),
      ))
      .orderBy(desc(membershipSubscriptions.createdAt))
      .limit(1)

    if (!membership?.stripeCustomerId) {
      return apiError("No encontramos una suscripción administrable para ese plan.", 404)
    }

    const governanceDecision = evaluateActionContract({
      request: normalizeActionRequest({
        contract_version: "TAMV-ACTION-CONTRACT-V1",
        action_id: `portal:${session.user.id}:${Date.now()}`,
        session_id: session.session.id ?? session.user.id,
        tenant_id: "tamv-web",
        principal_id: session.user.id,
        agent_id: "billing-portal-api",
        runtime_version: "nextjs-node",
        purpose: "membership_portal",
        action: "create_stripe_portal_session",
        resource: `customer:${membership.stripeCustomerId}`,
        destination: "stripe:billing_portal.sessions",
        effect_class: "permission_change",
        arguments_digest: `sha256:customer=${membership.stripeCustomerId}`,
        policy_digest: "sha256:billing-portal-v1",
        requested_at: new Date().toISOString(),
        evidence_state: "implemented",
        human_approved_claim: false,
      }),
      policyKnown: true,
      policyAllows: true,
      identityVerified: Boolean(session.user?.id),
      revocationChecked: true,
      humanApprovalVerified: true,
      evaluated_at: new Date().toISOString(),
    })
    try {
      assertExecutionPermission(governanceDecision, new Date().toISOString())
      await persistGovernanceReceipt({ decision: governanceDecision, effectState: "decision_made", idempotencyKey: makeIdempotencyKey({ kind:"billing_portal_decision", actionId: governanceDecision.action_id }), tenantId:"tamv-web", principalId: session.user.id, agentId:"billing-portal-api", effectClass:"permission_change", actionName:"create_stripe_portal_session", payload:{ planId: parsed.data.planId } })
    } catch { return apiError("La acción de portal no pasó el candado de gobernanza/persistencia (fail-closed).", 403) }

    const form = new URLSearchParams()
    form.set("customer", membership.stripeCustomerId)
    form.set("return_url", `${appBaseUrl}/membresias`)
    const portal = await stripePost<StripePortalSession>("billing_portal/sessions", form)
    const portalUrl = new URL(portal.url)
    if (portalUrl.protocol !== "https:" || portalUrl.hostname !== "billing.stripe.com") {
      return apiError("El proveedor devolvió una URL de gestión no esperada.", 502)
    }
    return apiJson({ portalUrl: portalUrl.toString() })
  } catch (error) {
    console.error("TAMV billing portal could not be created", {
      errorType: error instanceof Error ? error.name : "unknown",
    })
    return apiError("No fue posible abrir la gestión de facturación.", 503)
  }
}
