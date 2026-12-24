/**
 * Signed-policy gate for Isabella's effectful integrations.
 *
 * Policy installation is outside the hot path and requires an Ed25519 quorum
 * against a server-managed MSR key manifest. Decisions use the bounded,
 * in-memory LATAMV adapter. No client/model field can select its own identity.
 */
import { sha256Hex } from "../msr/v2/canonical.ts";
import { MAX_SNAPSHOT_AGE_MS } from "./fast-policy-kernel.ts";
import {
  verifySignatureSet,
  type MsrKeyManifest,
  type MsrSignature,
} from "../msr/v2/crypto.ts";
import {
  HEPTAFEDERATED_POLICY_SCHEMA,
  HeptafederatedPolicyAdapter,
  type CapabilityRequest,
  type HeptafederatedPolicy,
} from "./heptafederated-policy-adapter.ts";

export const LATAMV_POLICY_PURPOSE = "LATAMV_POLICY_INSTALL";
export const LATAMV_SIGNED_POLICY_SCHEMA = "LATAMV-SIGNED-HEPTAFEDERATED-POLICY-V1";
const LATAMV_FEDERATIONS = new Set(["cognition", "identity", "vault", "governance", "persistence", "territory", "education-culture"]);
const MAX_SIGNED_POLICY_LIFETIME_MS = 24 * 60 * 60 * 1_000;

type Env = Readonly<Record<string, string | undefined>>;
export interface IsabellaGovernanceContext {
  principalId: string;
  tenantId: string;
  mfaVerified: boolean;
}
type SignedPolicyEnvelope = {
  schema: typeof LATAMV_SIGNED_POLICY_SCHEMA;
  policy: HeptafederatedPolicy;
  signatures: MsrSignature[];
};

export type IsabellaGovernanceResult =
  | { ok: true; allowed: true; revision: number; matchedRuleIds: string[] }
  | { ok: false; status: 403 | 503; code: string; reason?: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseJson(value: string | undefined): unknown | null {
  if (!value || value.length > 512_000) return null;
  try { return JSON.parse(value) as unknown; } catch { return null; }
}

function readMinimumRevision(env: Env): number | null {
  const raw = env.LATAMV_GOVERNANCE_MIN_REVISION;
  if (raw === undefined || raw.trim() === "") return 0;
  if (!/^(0|[1-9][0-9]*)$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function isPolicyEnvelope(value: unknown): value is SignedPolicyEnvelope {
  if (!isRecord(value) || value.schema !== LATAMV_SIGNED_POLICY_SCHEMA) return false;
  if (!isRecord(value.policy) || value.policy.schema !== HEPTAFEDERATED_POLICY_SCHEMA) return false;
  return Array.isArray(value.signatures)
    && value.signatures.length >= 2
    && value.signatures.length <= 16
    && value.signatures.every((signature) =>
      isRecord(signature)
      && signature.scheme === "Ed25519"
      && typeof signature.key_id === "string"
      && typeof signature.context === "string"
      && typeof signature.signature === "string");
}

function isKeyManifest(value: unknown): value is MsrKeyManifest {
  if (!isRecord(value) || !Array.isArray(value.keys) || value.keys.length < 2 || value.keys.length > 64) return false;
  const ids = new Set<string>();
  for (const key of value.keys) {
    if (!isRecord(key)
      || typeof key.key_id !== "string"
      || !key.key_id.trim()
      || typeof key.algorithm !== "string"
      || typeof key.public_key !== "string"
      || typeof key.federation !== "string"
      || !LATAMV_FEDERATIONS.has(key.federation)
      || key.status !== "active" && key.status !== "revoked" && key.status !== "expired" && key.status !== "pending") return false;
    if (ids.has(key.key_id)) return false;
    ids.add(key.key_id);
  }
  return true;
}

function isSignedPolicyCurrent(policy: HeptafederatedPolicy, now: Date): boolean {
  const issuedAt = Date.parse(policy.issuedAt);
  const expiresAt = Date.parse(policy.expiresAt);
  return Number.isFinite(issuedAt)
    && Number.isFinite(expiresAt)
    && issuedAt <= now.getTime() + 30_000
    && now.getTime() - issuedAt <= MAX_SIGNED_POLICY_LIFETIME_MS
    && expiresAt > now.getTime()
    && expiresAt > issuedAt
    && expiresAt - issuedAt <= MAX_SIGNED_POLICY_LIFETIME_MS;
}

function createRuntimeLease(policy: HeptafederatedPolicy, now: Date): HeptafederatedPolicy {
  const signedExpiry = Date.parse(policy.expiresAt);
  const leaseExpiry = Math.min(signedExpiry, now.getTime() + MAX_SNAPSHOT_AGE_MS - 1_000);
  return {
    ...policy,
    issuedAt: now.toISOString(),
    expiresAt: new Date(leaseExpiry).toISOString(),
  };
}

function capabilityForRoute(method: string, path: readonly string[], env: Env, context?: IsabellaGovernanceContext): CapabilityRequest | null {
  const route = path.join("/");
  const base = {
    principalId: context?.principalId || "service:tamv-isabella-api",
    tenantId: context?.tenantId || env.TAMV_TENANT_ID?.trim() || "tamv",
    riskScore: 25,
    mfaVerified: context?.mfaVerified === true,
  } as const;

  if (method === "POST" && route === "model/chat") {
    return { ...base, federation: "cognition", surface: "network", action: "invoke", resourceId: "provider:vercel-ai-gateway", riskScore: 55 };
  }
  if (method === "POST" && route === "model/deepseek/chat") {
    return { ...base, federation: "cognition", surface: "network", action: "invoke", resourceId: "provider:deepseek", riskScore: 55 };
  }
  if (method === "GET" && route === "latido/status") {
    return { ...base, federation: "governance", surface: "network", action: "health", resourceId: "service:latido-g", riskScore: 10 };
  }
  if (method === "POST" && route === "latido/toy-run") {
    return { ...base, federation: "cognition", surface: "network", action: "simulate", resourceId: "service:latido-g:toy-run", riskScore: 25 };
  }
  if (method === "POST" && route === "mnemos/record") {
    return { ...base, federation: "persistence", surface: "filesystem", action: "write", resourceId: "isabella:mnemos:record", riskScore: 35 };
  }
  if (method === "GET" && route === "pat/maps") {
    return { ...base, federation: "cognition", surface: "filesystem", action: "read", resourceId: "tamv:pat:maps", riskScore: 10 };
  }
  if (method === "POST" && route === "pat/read") {
    return { ...base, federation: "cognition", surface: "network", action: "invoke", resourceId: "provider:vercel-ai-gateway", riskScore: 55 };
  }
  return null;
}

export function createIsabellaGovernanceGate() {
  const adapter = new HeptafederatedPolicyAdapter();
  let fingerprint: string | null = null;
  let lastRevision = 0;
  let minimumRevision = 0;
  let configuredMinimumRevision = 0;
  let cachedFailure: IsabellaGovernanceResult | null = null;
  let verifiedPolicy: HeptafederatedPolicy | null = null;

  function invalidate(code: string, requestedFence: number): IsabellaGovernanceResult {
    const fence = Math.max(minimumRevision, requestedFence, lastRevision + 1);
    adapter.revokeBefore(fence);
    minimumRevision = fence;
    verifiedPolicy = null;
    cachedFailure = { ok: false, status: 503, code };
    return cachedFailure;
  }

  return function authorize(
    capability: CapabilityRequest,
    env: Env,
    now = new Date(),
  ): IsabellaGovernanceResult {
    const requestedMinimum = readMinimumRevision(env);
    if (requestedMinimum === null || requestedMinimum < configuredMinimumRevision) {
      return invalidate("LATAMV_GOVERNANCE_REVOCATION_CONFIG_INVALID", minimumRevision);
    }
    if (requestedMinimum > configuredMinimumRevision) {
      configuredMinimumRevision = requestedMinimum;
      minimumRevision = Math.max(minimumRevision, requestedMinimum);
      adapter.revokeBefore(minimumRevision);
    }

    const rawPolicy = env.LATAMV_GOVERNANCE_POLICY_JSON;
    const rawManifest = env.LATAMV_GOVERNANCE_KEY_MANIFEST_JSON;
    const nextFingerprint = sha256Hex(`${rawPolicy ?? ""}\0${rawManifest ?? ""}`);
    if (fingerprint !== nextFingerprint) {
      fingerprint = nextFingerprint;
      cachedFailure = null;
      const parsedEnvelope = parseJson(rawPolicy);
      const parsedManifest = parseJson(rawManifest);
      if (!isPolicyEnvelope(parsedEnvelope) || !isKeyManifest(parsedManifest)) {
        return invalidate("LATAMV_GOVERNANCE_NOT_CONFIGURED_OR_INVALID", minimumRevision);
      }

      const signatures = parsedEnvelope.signatures;
      const signerIds = signatures.map((signature) => signature.key_id);
      if (new Set(signerIds).size !== signerIds.length) {
        return invalidate("LATAMV_GOVERNANCE_DUPLICATE_SIGNER", minimumRevision);
      }
      const verification = verifySignatureSet(signatures, {
        purpose: LATAMV_POLICY_PURPOSE,
        schema: HEPTAFEDERATED_POLICY_SCHEMA,
        value: parsedEnvelope.policy,
        keys: parsedManifest,
        now,
        acceptance: "REQUIRE_QUORUM",
        quorum: 2,
      });
      // A quorum is necessary, and every declared signature must be valid.
      // This avoids accepting a mixed set containing invalid or revoked signers.
      if (!verification.ok || verification.satisfied < 2 || !verification.checks.every((check) => check.ok)) {
        return invalidate("LATAMV_GOVERNANCE_POLICY_SIGNATURE_INVALID", minimumRevision);
      }
      const federationByKeyId = new Map(
        parsedManifest.keys.map((key) => [key.key_id, (key as typeof key & { federation: string }).federation]),
      );
      const signingFederations = new Set(
        verification.checks
          .filter((check) => check.ok)
          .map((check) => federationByKeyId.get(check.key_id))
          .filter((federation): federation is string => typeof federation === "string"),
      );
      if (signingFederations.size < 2) {
        return invalidate("LATAMV_GOVERNANCE_FEDERATION_QUORUM_NOT_MET", minimumRevision);
      }
      if (parsedEnvelope.policy.revision < minimumRevision) {
        return invalidate("LATAMV_GOVERNANCE_POLICY_REVISION_STALE", minimumRevision);
      }
      if (!isSignedPolicyCurrent(parsedEnvelope.policy, now)) {
        return invalidate("LATAMV_GOVERNANCE_POLICY_EXPIRED_OR_STALE", minimumRevision);
      }
      verifiedPolicy = parsedEnvelope.policy;
      const installed = adapter.installPolicy(createRuntimeLease(verifiedPolicy, now), now);
      if (!installed.installed) {
        return invalidate(`LATAMV_GOVERNANCE_POLICY_${installed.reason}`, minimumRevision);
      }
      lastRevision = installed.revision ?? lastRevision;
    } else if (cachedFailure) {
      return cachedFailure;
    }

    if (!verifiedPolicy || verifiedPolicy.revision < minimumRevision) {
      return invalidate("LATAMV_GOVERNANCE_POLICY_REVISION_STALE", minimumRevision);
    }
    if (!isSignedPolicyCurrent(verifiedPolicy, now)) {
      return invalidate("LATAMV_GOVERNANCE_POLICY_EXPIRED_OR_STALE", minimumRevision);
    }

    let decision = adapter.decide(capability, now);
    if (!decision.allowed && decision.reason === "SNAPSHOT_EXPIRED") {
      const renewed = adapter.renewPolicyLease(now);
      if (!renewed.installed) {
        return invalidate(`LATAMV_GOVERNANCE_POLICY_${renewed.reason}`, minimumRevision);
      }
      lastRevision = renewed.revision ?? lastRevision;
      decision = adapter.decide(capability, now);
    } else if (!decision.allowed && decision.reason === "SNAPSHOT_UNAVAILABLE") {
      const refreshed = adapter.installPolicy(createRuntimeLease(verifiedPolicy, now), now);
      if (!refreshed.installed) {
        return invalidate(`LATAMV_GOVERNANCE_POLICY_${refreshed.reason}`, minimumRevision);
      }
      lastRevision = refreshed.revision ?? lastRevision;
      decision = adapter.decide(capability, now);
    }
    if (!decision.allowed) {
      return {
        ok: false,
        status: 403,
        code: "LATAMV_GOVERNANCE_DENIED",
        reason: decision.reason,
      };
    }
    return {
      ok: true,
      allowed: true,
      revision: decision.revision ?? 0,
      matchedRuleIds: [...decision.matchedRuleIds],
    };
  };
}

const defaultGate = createIsabellaGovernanceGate();

export function authorizeIsabellaCapability(
  method: string,
  path: readonly string[],
  env: Env,
  now = new Date(),
  context?: IsabellaGovernanceContext,
): IsabellaGovernanceResult | null {
  const capability = capabilityForRoute(method.toUpperCase(), path, env, context);
  if (!capability) return null;
  return defaultGate(capability, env, now);
}
