import "server-only"

import { getStripeSecret, getAppBaseUrl } from "./stripe"
import { MEMBERSHIP_TERMS_VERSION } from "./plans"

function hasBillingBaseConfig() {
  const secret = getStripeSecret()
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || ""
  const appBaseUrl = getAppBaseUrl()
  const taxConfigurationValid = process.env.STRIPE_AUTOMATIC_TAX_ENABLED !== "true"
    || process.env.STRIPE_TAX_BEHAVIOR === "inclusive"
    || process.env.STRIPE_TAX_BEHAVIOR === "exclusive"
  return { secret, webhookSecret, appBaseUrl, taxConfigurationValid }
}

/**
 * UI gate for TEST checkout. The checkout API is the real security boundary and
 * repeats validation. Test mode must never be exposed on production deployments.
 */
export function isTestMembershipCheckoutReady(): boolean {
  const billingMode = process.env.TAMV_BILLING_MODE?.trim() || "disabled"
  const { secret, webhookSecret, appBaseUrl, taxConfigurationValid } = hasBillingBaseConfig()
  const isProductionDeployment = process.env.VERCEL_ENV === "production" || (!process.env.VERCEL_ENV && process.env.NODE_ENV === "production")
  return billingMode === "test"
    && !isProductionDeployment
    && Boolean(secret?.startsWith("sk_test_"))
    && Boolean(webhookSecret)
    && Boolean(appBaseUrl)
    && taxConfigurationValid
}

/**
 * Single server-side source of truth for whether the UI may expose the live
 * checkout control. The checkout API independently repeats the critical
 * authorization/configuration checks; this helper is a UX gate, not the
 * security boundary for Stripe operations.
 */
export function isLiveMembershipCheckoutReady(): boolean {
  const billingMode = process.env.TAMV_BILLING_MODE?.trim() || "disabled"
  const { secret, webhookSecret, appBaseUrl, taxConfigurationValid } = hasBillingBaseConfig()

  const approvalsPresent = [
    process.env.TAMV_MEMBERSHIP_TERMS_VERSION === MEMBERSHIP_TERMS_VERSION,
    process.env.TAMV_MEMBERSHIP_PRIVACY_APPROVED === "true",
    process.env.TAMV_MEMBERSHIP_LEGAL_APPROVED === "true",
    process.env.TAMV_MEMBERSHIP_TAX_APPROVED === "true",
    process.env.TAMV_MEMBERSHIP_REFUNDS_APPROVED === "true",
  ].every(Boolean)

  return billingMode === "live"
    && process.env.VERCEL_ENV === "production"
    && Boolean(secret?.startsWith("sk_live_"))
    && Boolean(webhookSecret)
    && Boolean(appBaseUrl?.startsWith("https://"))
    && approvalsPresent
    && taxConfigurationValid
}

/** UI gate: enables checkout when either test or live configuration is ready. */
export function isMembershipCheckoutReady(): boolean {
  return isTestMembershipCheckoutReady() || isLiveMembershipCheckoutReady()
}
