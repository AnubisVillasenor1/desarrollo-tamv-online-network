/**
 * Escalera de niveles TAMV en USD. Fuente única de precios, límites y capacidades.
 *
 * Regla de honestidad: un nivel solo se puede vender cuando TODAS sus capacidades
 * "headline" están marcadas `available` en este archivo. Marcar una capacidad como
 * `available` es un cambio de código revisable y probado; no se hace por variable de
 * entorno. Además, el operador debe activar el nivel con TAMV_TIER_<ID>_ENABLED=true.
 */
export type BillingInterval = "month" | "year"
export type CapabilityStatus = "available" | "planned"

export type Capability = {
  key: string
  es: string
  en: string
  status: CapabilityStatus
  /** Capacidad que justifica el precio: si no existe, el nivel no se vende. */
  headline: boolean
}

export type TierId = "plus" | "creator" | "creator_pro" | "enterprise" | "enterprise_plus" | "custom"

export type Tier = {
  id: TierId
  name: string
  audience: { es: string; en: string }
  /** Centavos de USD. `null` = solo por cotización. */
  monthlyUsdCents: number | null
  yearlyUsdCents: number | null
  quoteRangeUsdCents?: readonly [number, number]
  capabilities: readonly Capability[]
}

const cap = (key: string, es: string, en: string, status: CapabilityStatus, headline = false): Capability =>
  ({ key, es, en, status, headline })

// Un año = 10 mensualidades (2 meses gratis).
const yearly = (monthlyCents: number) => monthlyCents * 10

export const TIERS: readonly Tier[] = [
  {
    id: "plus", name: "TAMV Plus",
    audience: { es: "Usuarios avanzados y miembros activos", en: "Advanced users and active members" },
    monthlyUsdCents: 1499, yearlyUsdCents: yearly(1499),
    capabilities: [
      cap("course", "Curso práctico de perfil, portafolio y pitch (5 módulos)", "Practical profile, portfolio and pitch course (5 modules)", "available", true),
      cap("collab_route", "Ruta para postular a colaboración en proyectos TAMV, sujeta a revisión", "Route to apply for TAMV project collaboration, subject to review", "available", true),
      cap("encyclopedia_private", "Capítulos privados de la Enciclopedia", "Private Encyclopedia chapters", "available"),
      cap("identity_verification", "Verificación de identidad", "Identity verification", "planned"),
      cap("storage", "Mayor almacenamiento en la nube", "Larger cloud storage", "planned"),
      cap("private_rooms", "Acceso a salas privadas", "Private rooms", "planned"),
      cap("priority_support", "Prioridad en soporte", "Priority support", "planned"),
    ],
  },
  {
    id: "creator", name: "TAMV Creator",
    audience: { es: "Creadores emergentes y artistas", en: "Emerging creators and artists" },
    monthlyUsdCents: 1999, yearlyUsdCents: yearly(1999),
    capabilities: [
      cap("direct_monetization", "Venta directa de obras originales con reparto 75 % creador sobre el neto", "Direct sale of original works with a 75% creator share of net", "planned", true),
      cap("tips", "Propinas", "Tips", "planned"),
      cap("basic_analytics", "Analítica básica", "Basic analytics", "planned"),
      cap("hd_upload", "Subida de audio y video en HD", "HD audio and video upload", "planned"),
    ],
  },
  {
    id: "creator_pro", name: "TAMV Creator Pro",
    audience: { es: "Creadores profesionales y educadores", en: "Professional creators and educators" },
    monthlyUsdCents: 3999, yearlyUsdCents: yearly(3999),
    capabilities: [
      cap("direct_monetization", "Todo Creator", "Everything in Creator", "planned", true),
      cap("creator_ai", "Herramientas de IA para creadores", "AI tools for creators", "planned", true),
      cap("streaming_4k", "Streaming 4K", "4K streaming", "planned"),
      cap("fan_tiers", "Suscripciones escalonadas para fans", "Tiered fan subscriptions", "planned"),
      cap("predictive_analytics", "Analítica predictiva", "Predictive analytics", "planned"),
    ],
  },
  {
    id: "enterprise", name: "TAMV Enterprise",
    audience: { es: "PyMEs, estudios y marcas", en: "SMBs, studios and brands" },
    monthlyUsdCents: 6999, yearlyUsdCents: yearly(6999),
    capabilities: [
      cap("subaccounts_5", "Hasta 5 subcuentas con roles", "Up to 5 sub-accounts with roles", "planned", true),
      cap("storefront", "Escaparates comerciales integrados", "Integrated storefronts", "planned"),
      cap("audience_metrics", "Métricas de audiencia", "Audience metrics", "planned"),
      cap("api_basic", "Acceso básico a API", "Basic API access", "planned"),
    ],
  },
  {
    id: "enterprise_plus", name: "TAMV Enterprise Plus",
    audience: { es: "Organizaciones y comunidades grandes", en: "Large organizations and communities" },
    monthlyUsdCents: 8999, yearlyUsdCents: yearly(8999),
    capabilities: [
      cap("subaccounts_15", "Hasta 15 subcuentas con roles", "Up to 15 sub-accounts with roles", "planned", true),
      cap("automation", "Automatización de flujos", "Workflow automation", "planned"),
      cap("subnode_governance", "Gobernanza de subnodos y comunidades", "Sub-node and community governance", "planned"),
      cap("webhooks", "Webhooks dedicados", "Dedicated webhooks", "planned"),
      cap("sla", "SLA prioritario", "Priority SLA", "planned"),
    ],
  },
  {
    id: "custom", name: "TAMV Custom / Federación",
    audience: { es: "Operadores de nodos, instituciones y corporativos", en: "Node operators, institutions and corporates" },
    monthlyUsdCents: null, yearlyUsdCents: null, quoteRangeUsdCents: [12999, 49999],
    capabilities: [
      cap("dedicated_federation", "Infraestructura federada dedicada", "Dedicated federated infrastructure", "planned", true),
      cap("api_extended", "Límites de API ampliados", "Extended API limits", "planned"),
      cap("admin_panels", "Paneles administrativos a medida", "Custom admin panels", "planned"),
      cap("compliance_audit", "Auditoría de cumplimiento", "Compliance audit", "planned"),
    ],
  },
]

export const TIER_IDS = TIERS.map((tier) => tier.id) as TierId[]
/** Niveles con checkout autoservicio (custom es solo cotización). */
export const SELF_SERVE_TIER_IDS = TIERS.filter((tier) => tier.monthlyUsdCents !== null).map((tier) => tier.id) as Exclude<TierId, "custom">[]

export function getTier(value: unknown): Tier | null {
  return TIERS.find((tier) => tier.id === value) ?? null
}

export function tierEnvFlagName(id: TierId): string {
  return `TAMV_TIER_${id.toUpperCase()}_ENABLED`
}

/** Lectura explícita (sin nombres dinámicos) de los interruptores del operador. */
export function operatorEnabledTiers(): Record<Exclude<TierId, "custom">, boolean> {
  return {
    plus: process.env.TAMV_TIER_PLUS_ENABLED === "true",
    creator: process.env.TAMV_TIER_CREATOR_ENABLED === "true",
    creator_pro: process.env.TAMV_TIER_CREATOR_PRO_ENABLED === "true",
    enterprise: process.env.TAMV_TIER_ENTERPRISE_ENABLED === "true",
    enterprise_plus: process.env.TAMV_TIER_ENTERPRISE_PLUS_ENABLED === "true",
  }
}

export function isTierOperatorEnabled(id: TierId): boolean {
  return id === "custom" ? false : operatorEnabledTiers()[id]
}

/** Capacidades que el cliente realmente recibe hoy. */
export function deliveredCapabilities(id: unknown): readonly Capability[] {
  return getTier(id)?.capabilities.filter((c) => c.status === "available") ?? []
}

/** ¿Todas las capacidades que justifican el precio existen? */
export function tierDeliversHeadline(tier: Tier): boolean {
  const headline = tier.capabilities.filter((c) => c.headline)
  return headline.length > 0 && headline.every((c) => c.status === "available")
}

/** Un nivel es vendible si hay precio fijo, entrega real y el operador lo activó. */
export function isTierSellable(id: unknown, operatorEnabled: boolean): boolean {
  const tier = getTier(id)
  return Boolean(tier && tier.monthlyUsdCents !== null && operatorEnabled && tierDeliversHeadline(tier))
}

export function tierAmountUsdCents(id: unknown, interval: BillingInterval): number | null {
  const tier = getTier(id)
  if (!tier) return null
  return interval === "year" ? tier.yearlyUsdCents : tier.monthlyUsdCents
}

export function formatUsd(cents: number, locale: "es" | "en" = "es"): string {
  return `$${(cents / 100).toLocaleString(locale === "en" ? "en-US" : "es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
