/**
 * TAMV Isabella — governed capability policy.
 *
 * This module evaluates whether a declared capability may be considered for
 * execution. It does not execute tools, grant credentials, or replace route-level
 * authentication. Callers must enforce the returned decision at the execution
 * boundary and must never interpret a missing capability as allowed.
 */

export const TAMV_AGENT_POLICY_VERSION = "tamv-agent-capability-policy/1.1.0" as const;

export type CapabilityRisk = "read" | "write" | "external" | "privileged";
export type CapabilityEnvironment = "development" | "test" | "staging" | "production";

/** Resolve deployment context only from server-controlled environment values. */
export function resolveCapabilityEnvironment(
  env: Readonly<Record<string, string | undefined>>,
): CapabilityEnvironment {
  const explicit = env.TAMV_RUNTIME_ENV?.trim().toLowerCase();
  if (explicit) {
    if (explicit === "development" || explicit === "test" || explicit === "staging" || explicit === "production") {
      return explicit;
    }
    return "production";
  }

  if (env.NODE_ENV === "production") return "production";
  if (env.NODE_ENV === "test") return "test";
  if (env.NODE_ENV === "staging") return "staging";
  if (!env.NODE_ENV || env.NODE_ENV === "development") return "development";
  return "production";
}

export type CapabilityId =
  | "knowledge.search"
  | "evidence.verify"
  | "memory.read"
  | "skill.invoke"
  | "memory.write"
  | "connector.invoke"
  | "publication.submit"
  | "deployment.promote"
  | "shell.execute";

export interface CapabilityDefinition {
  readonly id: CapabilityId;
  readonly description: string;
  readonly requiredScopes: readonly string[];
  readonly risk: CapabilityRisk;
  readonly enabledByDefault: boolean;
  readonly requiresApproval: boolean;
  readonly allowedEnvironments: readonly CapabilityEnvironment[];
}

export interface CapabilityEvaluationContext {
  readonly authenticated: boolean;
  readonly grantedScopes: readonly string[];
  readonly purpose: string;
  readonly environment: CapabilityEnvironment;
  readonly approvalGranted?: boolean;
  /** Server-controlled rollout list; never populate this from user input. */
  readonly enabledCapabilities?: readonly CapabilityId[];
}

export type CapabilityDenialCode =
  | "UNKNOWN_CAPABILITY"
  | "UNAUTHENTICATED"
  | "PURPOSE_REQUIRED"
  | "DISABLED_BY_DEFAULT"
  | "ENVIRONMENT_NOT_ALLOWED"
  | "MISSING_SCOPE"
  | "APPROVAL_REQUIRED";

export interface CapabilityDecision {
  readonly allowed: boolean;
  readonly policyVersion: typeof TAMV_AGENT_POLICY_VERSION;
  readonly capability: CapabilityId | null;
  readonly reasonCode: CapabilityDenialCode | "ALLOWED";
  readonly reason: string;
  readonly missingScopes: readonly string[];
}

const ALL_ENVIRONMENTS = Object.freeze([
  "development",
  "test",
  "staging",
  "production",
] as const);

const NON_PRODUCTION = Object.freeze([
  "development",
  "test",
  "staging",
] as const);

/**
 * Deliberately small allowlist. Adding a capability is a security-sensitive
 * change: define the minimum scopes, risk class, default state and approval rule.
 */
export const TAMV_AGENT_CAPABILITIES: Readonly<Record<CapabilityId, CapabilityDefinition>> =
  Object.freeze({
    "knowledge.search": Object.freeze({
      id: "knowledge.search",
      description: "Search the versioned TAMV knowledge corpus.",
      requiredScopes: Object.freeze(["knowledge:read"]),
      risk: "read",
      enabledByDefault: true,
      requiresApproval: false,
      allowedEnvironments: ALL_ENVIRONMENTS,
    }),
    "evidence.verify": Object.freeze({
      id: "evidence.verify",
      description: "Verify supplied evidence and integrity metadata without changing records.",
      requiredScopes: Object.freeze(["evidence:verify"]),
      risk: "read",
      enabledByDefault: true,
      requiresApproval: false,
      allowedEnvironments: ALL_ENVIRONMENTS,
    }),
    "memory.read": Object.freeze({
      id: "memory.read",
      description: "Read memory explicitly available to the current principal and purpose.",
      requiredScopes: Object.freeze(["memory:read"]),
      risk: "read",
      enabledByDefault: true,
      requiresApproval: false,
      allowedEnvironments: ALL_ENVIRONMENTS,
    }),
    "skill.invoke": Object.freeze({
      id: "skill.invoke",
      description: "Invoke a registered local TAMV skill that performs bounded analysis without external side effects.",
      requiredScopes: Object.freeze(["skill:invoke"]),
      risk: "read",
      enabledByDefault: true,
      requiresApproval: false,
      allowedEnvironments: ALL_ENVIRONMENTS,
    }),
    "memory.write": Object.freeze({
      id: "memory.write",
      description: "Propose a durable memory mutation for a separately authorized writer.",
      requiredScopes: Object.freeze(["memory:write"]),
      risk: "write",
      enabledByDefault: false,
      requiresApproval: true,
      allowedEnvironments: NON_PRODUCTION,
    }),
    "connector.invoke": Object.freeze({
      id: "connector.invoke",
      description: "Invoke a registered connector through its own scoped adapter.",
      requiredScopes: Object.freeze(["connector:invoke"]),
      risk: "external",
      enabledByDefault: false,
      requiresApproval: true,
      allowedEnvironments: NON_PRODUCTION,
    }),
    "publication.submit": Object.freeze({
      id: "publication.submit",
      description: "Submit content to an external publication destination.",
      requiredScopes: Object.freeze(["publication:submit"]),
      risk: "external",
      enabledByDefault: false,
      requiresApproval: true,
      allowedEnvironments: NON_PRODUCTION,
    }),
    "deployment.promote": Object.freeze({
      id: "deployment.promote",
      description: "Request promotion of a previously validated release candidate.",
      requiredScopes: Object.freeze(["deployment:promote"]),
      risk: "privileged",
      enabledByDefault: false,
      requiresApproval: true,
      allowedEnvironments: Object.freeze(["staging"] as const),
    }),
    "shell.execute": Object.freeze({
      id: "shell.execute",
      description: "Arbitrary shell execution is intentionally unavailable to this policy surface.",
      requiredScopes: Object.freeze(["runtime:shell"]),
      risk: "privileged",
      enabledByDefault: false,
      requiresApproval: true,
      allowedEnvironments: Object.freeze([] as CapabilityEnvironment[]),
    }),
  });

function deny(
  capability: CapabilityId | null,
  reasonCode: CapabilityDenialCode,
  reason: string,
  missingScopes: readonly string[] = [],
): CapabilityDecision {
  return Object.freeze({
    allowed: false,
    policyVersion: TAMV_AGENT_POLICY_VERSION,
    capability,
    reasonCode,
    reason,
    missingScopes: Object.freeze([...missingScopes]),
  });
}

/**
 * Evaluate a capability against explicit identity, purpose, scope, environment,
 * and approval context. Unknown IDs and malformed contexts are denied.
 */
export function evaluateCapability(
  capabilityId: string,
  context: CapabilityEvaluationContext,
): CapabilityDecision {
  if (!Object.hasOwn(TAMV_AGENT_CAPABILITIES, capabilityId)) {
    return deny(null, "UNKNOWN_CAPABILITY", "Capability is not registered.");
  }

  const definition = TAMV_AGENT_CAPABILITIES[capabilityId as CapabilityId];

  if (!context || context.authenticated !== true) {
    return deny(definition.id, "UNAUTHENTICATED", "An authenticated principal is required.");
  }

  if (typeof context.purpose !== "string" || context.purpose.trim().length < 3) {
    return deny(definition.id, "PURPOSE_REQUIRED", "A meaningful, explicit purpose is required.");
  }

  if (!definition.allowedEnvironments.includes(context.environment)) {
    return deny(
      definition.id,
      "ENVIRONMENT_NOT_ALLOWED",
      "Capability is not permitted in this environment.",
    );
  }

  const rolloutEnabled = Array.isArray(context.enabledCapabilities) && context.enabledCapabilities.includes(definition.id);
  if (!definition.enabledByDefault && !rolloutEnabled) {
    return deny(
      definition.id,
      "DISABLED_BY_DEFAULT",
      "Capability remains disabled until an explicit server-controlled rollout enables it.",
    );
  }

  const granted = new Set(
    Array.isArray(context.grantedScopes)
      ? context.grantedScopes.filter((scope): scope is string => typeof scope === "string")
      : [],
  );
  const missingScopes = definition.requiredScopes.filter((scope) => !granted.has(scope));

  if (missingScopes.length > 0) {
    return deny(
      definition.id,
      "MISSING_SCOPE",
      "The principal lacks one or more required scopes.",
      missingScopes,
    );
  }

  if (definition.requiresApproval && context.approvalGranted !== true) {
    return deny(
      definition.id,
      "APPROVAL_REQUIRED",
      "Explicit approval is required before this capability can be considered.",
    );
  }

  return Object.freeze({
    allowed: true,
    policyVersion: TAMV_AGENT_POLICY_VERSION,
    capability: definition.id,
    reasonCode: "ALLOWED",
    reason: "Capability passed the registered policy checks; execution must still be enforced by the caller.",
    missingScopes: Object.freeze([]),
  });
}
