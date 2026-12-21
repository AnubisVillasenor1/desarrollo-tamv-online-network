import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { ingestSignedFederationHeartbeat } from "@/lib/isabella/federation-heartbeat-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function trustedKeysFromEnvironment(): Readonly<Record<string, string>> | null {
  const raw = process.env.ISABELLA_HEPTA_TRUSTED_PUBLIC_KEYS_JSON;
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0 || entries.length > 7) return null;
    const keys: Record<string, string> = {};
    const configuredFederations = new Set<string>();
    for (const [identity, key] of entries) {
      if (!/^[F][1-7]:[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(identity)) return null;
      const federation = identity.slice(0, 2);
      // The durable sequence table is one row per federation; enforce one active node per F1-F7.
      if (configuredFederations.has(federation)) return null;
      if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) return null;
      configuredFederations.add(federation);
      keys[identity] = key;
    }
    return keys;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-federation-heartbeat",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const body = await readMLJson(request, 16_384);
  if (!body.ok) return mlJson(body.status, { success: false, error: body.code });

  const trustedKeys = trustedKeysFromEnvironment();
  if (!trustedKeys) return mlJson(503, { success: false, error: "HEARTBEAT_TRUST_STORE_NOT_CONFIGURED" });

  const result = await ingestSignedFederationHeartbeat(body.value, trustedKeys);
  if (!result.ok) return mlJson(result.status, { success: false, error: result.code });
  return mlJson(200, { success: true, data: result });
}
