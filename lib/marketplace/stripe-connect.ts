import "server-only"
import { createHmac } from "node:crypto"

const STRIPE_API = "https://api.stripe.com/v1"

export type StripeConnectedAccount = {
  id: string
  charges_enabled: boolean
  payouts_enabled: boolean
  details_submitted: boolean
  requirements?: { disabled_reason?: string | null }
}

function stripeSecret() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) throw new Error("stripe_not_configured")
  return key
}

export function connectIdempotencyKey(userId: string) {
  const salt = process.env.TAMV_RATE_LIMIT_SALT?.trim()
  if (!salt || salt.length < 32) throw new Error("connect_idempotency_not_configured")
  return `tamv-connect-${createHmac("sha256", salt).update(`creator-account:${userId}`).digest("hex")}`
}

export async function stripeConnectRequest<T>(path: string, options: { method?: "GET" | "POST"; form?: URLSearchParams; idempotencyKey?: string } = {}): Promise<T> {
  const headers = new Headers({ Authorization: `Bearer ${stripeSecret()}` })
  if (options.form) headers.set("Content-Type", "application/x-www-form-urlencoded")
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey)

  const response = await fetch(`${STRIPE_API}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.form,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  })
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string } } | null
    const code = payload?.error?.code
    throw new Error(code === "idempotency_key_in_use" ? "stripe_request_conflict" : "stripe_request_failed")
  }
  return response.json() as Promise<T>
}

export function marketplaceOrigin() {
  const configured = process.env.APP_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    process.env.VERCEL_URL?.trim() ||
    process.env.V0_RUNTIME_URL?.trim()
  if (!configured) throw new Error("marketplace_origin_not_configured")
  const value = configured.includes("://") ? configured : `https://${configured}`
  const url = new URL(value)
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("marketplace_origin_not_configured")
  }
  return url.origin
}

export function connectAccountStatus(account: StripeConnectedAccount) {
  if (account.charges_enabled && account.payouts_enabled && account.details_submitted) return "enabled" as const
  if (account.requirements?.disabled_reason) return "restricted" as const
  return "pending" as const
}
