/**
 * Límite para consultas públicas de sólo lectura que no usan datos ni generan
 * costo externo. Usa el contador compartido y, si no está disponible, sigue
 * respondiendo con un límite por instancia. El limitador de server.ts permanece
 * cerrado ante fallos: no usar éste en rutas que escriben, autentican o llaman
 * a proveedores.
 */
import { decideRateLimit, requestIdentityFromHeaders, windowBounds, type RateLimitStore } from "./distributed.ts";
import { enforcePublicRateLimit, type PublicRateLimitPolicy } from "./server.ts";

class MemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, { windowStart: number; hits: number }>();

  async consume({ key, windowMs, now }: { key: string; windowMs: number; now: number }) {
    const { windowStart, resetAt } = windowBounds(now, windowMs);
    const current = this.buckets.get(key);
    const hits = current?.windowStart === windowStart ? current.hits + 1 : 1;
    // Cota de memoria: ante una avalancha de identidades se reinicia el conteo.
    if (this.buckets.size >= 10_000 && !current) this.buckets.clear();
    this.buckets.set(key, { windowStart, hits });
    return { hits, resetAt };
  }
}

export function createReadOnlyRateLimitEnforcer(shared: typeof enforcePublicRateLimit) {
  const memory = new MemoryRateLimitStore();
  return async function enforceReadOnly(
    request: Request | undefined,
    policy: PublicRateLimitPolicy,
  ): Promise<Response | null> {
    const response = await shared(request, policy);
    if (response === null || response.status !== 503) return response;

    const decision = await decideRateLimit(
      memory,
      `${policy.scope}:${requestIdentityFromHeaders(request?.headers)}`,
      { limit: policy.limit, windowMs: policy.windowMs },
    );
    if (decision.allowed) return null;
    return Response.json(
      { error: "rate_limit_exceeded", scope: policy.scope, retryAfterSeconds: decision.retryAfterSeconds },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(decision.retryAfterSeconds) } },
    );
  };
}

export const enforceReadOnlyRateLimit = createReadOnlyRateLimitEnforcer(enforcePublicRateLimit);
