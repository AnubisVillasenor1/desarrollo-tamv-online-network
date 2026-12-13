import { getTier, tierAmountUsdCents, type BillingInterval } from "./catalog.ts"

export const MEMBERSHIP_PLANS = {
  individual: {
    id: "individual",
    amountMxn: 229,
    currency: "mxn",
    interval: "month",
    name: "Membresía individual TAMV",
    description: "Participación guiada en proyectos, curso de perfil de desarrollo y preparación de proyectos para inversión.",
  },
  business: {
    id: "business",
    amountMxn: 699,
    currency: "mxn",
    interval: "month",
    name: "Membresía empresarial TAMV",
    description: "Participación empresarial, acompañamiento de presentación y herramientas de preparación de proyectos.",
  },
} as const

export type MembershipPlanId = keyof typeof MEMBERSHIP_PLANS

export function isMembershipPlanId(value: unknown): value is MembershipPlanId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MEMBERSHIP_PLANS, value)
}

export function getMembershipPlan(value: unknown) {
  return isMembershipPlanId(value) ? MEMBERSHIP_PLANS[value] : null
}

/**
 * Business billing is intentionally closed until organization seats, invitations,
 * role enforcement and shared-workspace entitlements are implemented and tested.
 * Existing subscriptions remain manageable; this only gates new checkout.
 */
export function isMembershipCheckoutAvailable(value: unknown): value is MembershipPlanId {
  return isMembershipPlanId(value) && value === "individual"
}

/** Todos los planes que pueden tener una suscripción registrada. */
export const ALL_SUBSCRIPTION_PLAN_IDS = [
  "individual", "business", "plus", "creator", "creator_pro", "enterprise", "enterprise_plus",
] as const
export type SubscriptionPlanId = (typeof ALL_SUBSCRIPTION_PLAN_IDS)[number]

export type CheckoutPlan = {
  id: SubscriptionPlanId
  name: string
  description: string
  currency: "mxn" | "usd"
  /** Unidad menor de la moneda (centavos). */
  amountMinor: number
  interval: BillingInterval
  /** Solo los planes heredados en pesos llenan la columna amount_mxn. */
  legacyAmountMxn: number | null
}

/**
 * Resuelve el importe SIEMPRE en el servidor. El cliente solo elige plan e intervalo.
 * Los planes heredados (pesos) solo existen mensuales.
 */
export function resolveCheckoutPlan(planId: unknown, interval: BillingInterval = "month"): CheckoutPlan | null {
  const legacy = getMembershipPlan(planId)
  if (legacy) {
    if (interval !== "month") return null
    return {
      id: legacy.id, name: legacy.name, description: legacy.description, currency: "mxn",
      amountMinor: legacy.amountMxn * 100, interval: "month", legacyAmountMxn: legacy.amountMxn,
    }
  }
  const tier = getTier(planId)
  if (!tier) return null
  const amountMinor = tierAmountUsdCents(tier.id, interval)
  if (amountMinor === null || tier.id === "custom") return null
  return {
    id: tier.id as SubscriptionPlanId, name: tier.name,
    description: tier.capabilities.filter((c) => c.status === "available").map((c) => c.es).join("; ")
      || tier.audience.es,
    currency: "usd", amountMinor, interval, legacyAmountMxn: null,
  }
}

export function isSubscriptionPlanId(value: unknown): value is SubscriptionPlanId {
  return typeof value === "string" && (ALL_SUBSCRIPTION_PLAN_IDS as readonly string[]).includes(value)
}

export const LIVE_MEMBERSHIP_STATUSES = [
  "pending",
  "active",
  "trialing",
  "past_due",
  "unpaid",
  "incomplete",
  "paused",
] as const

export const COURSE_SLUG = "perfil-y-pitch"
export const COURSE_MODULE_IDS = [
  "perfil-profesional",
  "portafolio-y-evidencia",
  "startup-y-validacion",
  "modelo-de-negocio",
  "pitch-para-inversion",
] as const

export type CourseModuleId = (typeof COURSE_MODULE_IDS)[number]

export function isCourseModuleId(value: unknown): value is CourseModuleId {
  return typeof value === "string" && (COURSE_MODULE_IDS as readonly string[]).includes(value)
}

export const MEMBERSHIP_TERMS_VERSION = "TAMV-MEMBERSHIP-TERMS-2026-11-23-v1" as const
