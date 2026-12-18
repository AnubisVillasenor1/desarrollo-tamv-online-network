/**
 * TAMV governed execution boundary.
 *
 * Enforces capability policy, verified server-side identity, tenant binding,
 * purpose, consent, bounded JSON payloads and audit append before invoking a
 * registered tool. Callers must construct context from trusted server-side
 * session/policy data. The audit appender must resolve only after durable commit;
 * this module cannot prove the durability of an injected implementation.
 */
import { createHash, randomUUID } from "node:crypto";
import { evaluateCapability, type CapabilityEnvironment, type CapabilityId } from "../isabella/agent-capability-policy.ts";

export const EXECUTION_GATEWAY_VERSION = "tamv-execution-gateway/1.1.0" as const;
export const DEFAULT_MAX_INPUT_BYTES = 65_536;
export const DEFAULT_MAX_OUTPUT_BYTES = 131_072;

export type AuditOutcome = "denied" | "started" | "succeeded" | "failed" | "unknown";

export interface TrustedExecutionContext {
  readonly authenticated: true;
  readonly principalId: string;
  readonly tenantId: string;
  readonly grantedScopes: readonly string[];
  readonly environment: CapabilityEnvironment;
  /** Server-controlled rollout only. Never copy this from a request body. */
  readonly enabledCapabilities?: readonly CapabilityId[];
  /** Consent must be verified by the server against an authoritative source. */
  readonly consent: {
    readonly verified: boolean;
    readonly purposes: readonly string[];
    readonly subjectId?: string;
    readonly expiresAt?: string;
  };
  readonly approvalGranted?: boolean;
}

export interface ToolContract<I = unknown, O = unknown> {
  readonly id: string;
  readonly version: string;
  readonly capability: CapabilityId;
  readonly purpose: string;
  readonly requiresConsent: boolean;
  readonly maxInputBytes?: number;
  readonly maxOutputBytes?: number;
  readonly validateInput: (input: unknown) => input is I;
  readonly sanitizeOutput?: (output: O) => unknown;
  readonly execute: (input: I, context: Readonly<{ principalId: string; tenantId: string; purpose: string }>) => Promise<O> | O;
}

export interface ExecutionAuditEvent {
  readonly eventId: string;
  /** Correlates the decision, start and terminal event for one invocation. */
  readonly executionId: string;
  readonly timestamp: string;
  readonly gatewayVersion: typeof EXECUTION_GATEWAY_VERSION;
  readonly contractId: string;
  readonly contractVersion: string;
  readonly capability: string;
  readonly principalHash: string;
  readonly tenantHash: string;
  readonly purpose: string;
  readonly inputDigest: string;
  readonly outputDigest?: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly durationMs?: number;
}

/**
 * The appender must be asynchronous and resolve only after its durable commit.
 * A volatile/in-memory implementation is suitable for tests, not production.
 */
export type AuditSink = (event: ExecutionAuditEvent) => Promise<void>;

export interface GovernedExecutionRequest {
  readonly contractId: string;
  readonly principalId: string;
  readonly tenantId: string;
  readonly purpose: string;
  readonly input: unknown;
}

export type GovernedExecutionResult =
  | {
      readonly ok: true;
      readonly executionId: string;
      readonly output: unknown;
      readonly audit: "recorded";
      readonly executionState: "completed";
    }
  | {
      readonly ok: false;
      readonly executionId: string;
      readonly status: 400 | 403 | 413 | 500 | 503;
      readonly code: string;
      readonly executionState?: "not_started" | "completed" | "unknown";
      /** False after invocation starts unless a target-specific reconciler proves no effect. */
      readonly retryable?: false;
      readonly outputDigest?: string;
    };

export class ExecutionGatewayConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExecutionGatewayConfigurationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (!(index in value)) throw new TypeError("sparse arrays are not canonical JSON");
      items.push(canonicalJson(value[index]));
    }
    return `[${items.join(",")}]`;
  }
  if (!isRecord(value)) throw new TypeError("non-JSON value");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError("non-plain object");
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
}

function digest(value: unknown): string {
  return `sha256:${createHash("sha256").update(canonicalJson(value)).digest("hex")}`;
}

function hashIdentifier(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safePurpose(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 3 && value.length <= 200;
}

function makeEvent(
  contract: ToolContract,
  context: TrustedExecutionContext,
  executionId: string,
  purpose: string,
  inputDigest: string,
  outcome: AuditOutcome,
  reasonCode: string,
  now: Date,
  extra: { outputDigest?: string; durationMs?: number } = {},
): ExecutionAuditEvent {
  return Object.freeze({
    eventId: randomUUID(),
    executionId,
    timestamp: now.toISOString(),
    gatewayVersion: EXECUTION_GATEWAY_VERSION,
    contractId: contract.id,
    contractVersion: contract.version,
    capability: contract.capability,
    principalHash: hashIdentifier(context.principalId),
    tenantHash: hashIdentifier(context.tenantId),
    purpose,
    inputDigest,
    outcome,
    reasonCode,
    ...extra,
  });
}

/**
 * Execute one registered tool only after every gate passes.
 * The audit sink is mandatory and awaited before execution; the production
 * caller must inject a BookPI/MSR-backed durable appender.
 */
export async function executeGovernedTool(
  request: GovernedExecutionRequest,
  context: TrustedExecutionContext,
  contracts: ReadonlyMap<string, ToolContract>,
  audit: AuditSink,
  options: { now?: () => Date; maxInputBytes?: number; maxOutputBytes?: number } = {},
): Promise<GovernedExecutionResult> {
  const executionId = randomUUID();
  const now = options.now ?? (() => new Date());
  if (typeof audit !== "function") throw new ExecutionGatewayConfigurationError("An asynchronous audit sink is required.");
  if (!isRecord(request) || !context || context.authenticated !== true) {
    return { ok: false, executionId, status: 403, code: "TRUSTED_IDENTITY_REQUIRED", executionState: "not_started", retryable: false };
  }
  if (typeof request.contractId !== "string" || !request.contractId.trim()) {
    return { ok: false, executionId, status: 400, code: "CONTRACT_ID_REQUIRED", executionState: "not_started", retryable: false };
  }
  const contract = contracts.get(request.contractId);
  if (!contract) return { ok: false, executionId, status: 403, code: "CONTRACT_NOT_REGISTERED", executionState: "not_started", retryable: false };

  let inputDigest: string;
  let inputBytes: number;
  try {
    const serialized = canonicalJson(request.input);
    inputBytes = new TextEncoder().encode(serialized).byteLength;
    inputDigest = digest(request.input);
  } catch {
    return { ok: false, executionId, status: 400, code: "INPUT_NOT_CANONICAL_JSON", executionState: "not_started", retryable: false };
  }

  const deny = async (status: 400 | 403 | 413 | 503, code: string): Promise<GovernedExecutionResult> => {
    try {
      await audit(makeEvent(
        contract,
        context,
        executionId,
        safePurpose(request.purpose) ? request.purpose : "invalid-purpose",
        inputDigest,
        "denied",
        code,
        now(),
      ));
    } catch {
      return { ok: false, executionId, status: 503, code: "AUDIT_UNAVAILABLE", executionState: "not_started", retryable: false };
    }
    return { ok: false, executionId, status, code, executionState: "not_started", retryable: false };
  };

  if (request.principalId !== context.principalId || request.tenantId !== context.tenantId) {
    return deny(403, "IDENTITY_OR_TENANT_MISMATCH");
  }
  if (!safePurpose(request.purpose) || request.purpose !== contract.purpose) {
    return deny(403, "PURPOSE_NOT_AUTHORIZED");
  }
  if (contract.requiresConsent) {
    const consent = context.consent;
    const expiry = consent?.expiresAt ? Date.parse(consent.expiresAt) : Number.NaN;
    if (consent?.verified !== true || !Array.isArray(consent.purposes) || !consent.purposes.includes(contract.purpose)
      || (consent.subjectId !== undefined && consent.subjectId !== context.principalId)
      || (consent.expiresAt !== undefined && (!Number.isFinite(expiry) || expiry <= now().getTime()))) {
      return deny(403, "VERIFIED_CONSENT_REQUIRED");
    }
  }

  const capability = evaluateCapability(contract.capability, {
    authenticated: context.authenticated,
    grantedScopes: context.grantedScopes,
    purpose: request.purpose,
    environment: context.environment,
    approvalGranted: context.approvalGranted,
    enabledCapabilities: context.enabledCapabilities,
  });
  if (!capability.allowed) return deny(403, capability.reasonCode);

  const maxInputBytes = Math.min(contract.maxInputBytes ?? DEFAULT_MAX_INPUT_BYTES, options.maxInputBytes ?? DEFAULT_MAX_INPUT_BYTES);
  if (inputBytes > maxInputBytes) return deny(413, "INPUT_SIZE_LIMIT_EXCEEDED");
  if (!contract.validateInput(request.input)) return deny(400, "INPUT_SCHEMA_REJECTED");

  try {
    await audit(makeEvent(contract, context, executionId, request.purpose, inputDigest, "started", "AUTHORIZED", now()));
  } catch {
    return { ok: false, executionId, status: 503, code: "AUDIT_UNAVAILABLE", executionState: "not_started", retryable: false };
  }

  const startedAt = now().getTime();
  const executionContext = {
    principalId: context.principalId,
    tenantId: context.tenantId,
    purpose: request.purpose,
  };

  let rawOutput: unknown;
  try {
    rawOutput = await contract.execute(request.input as never, executionContext);
  } catch {
    // A thrown adapter call can have committed remotely before losing its
    // response. Do not label it "failed" or invite a blind retry.
    try {
      await audit(makeEvent(
        contract,
        context,
        executionId,
        request.purpose,
        inputDigest,
        "unknown",
        "TOOL_EXECUTION_OUTCOME_UNKNOWN",
        now(),
        { durationMs: Math.max(0, now().getTime() - startedAt) },
      ));
    } catch {
      return {
        ok: false,
        executionId,
        status: 503,
        code: "AUDIT_COMMIT_FAILED_AFTER_UNKNOWN_OUTCOME",
        executionState: "unknown",
        retryable: false,
      };
    }
    return {
      ok: false,
      executionId,
      status: 503,
      code: "EXECUTION_OUTCOME_UNKNOWN",
      executionState: "unknown",
      retryable: false,
    };
  }

  let output: unknown;
  let outputBytes: number;
  let outputDigest: string;
  try {
    output = contract.sanitizeOutput
      ? contract.sanitizeOutput(rawOutput as never)
      : rawOutput;
    outputBytes = new TextEncoder().encode(canonicalJson(output)).byteLength;
    outputDigest = digest(output);
  } catch {
    // The adapter returned; serialization/sanitization failure is not evidence
    // that the external operation did not happen.
    try {
      await audit(makeEvent(
        contract,
        context,
        executionId,
        request.purpose,
        inputDigest,
        "succeeded",
        "OUTPUT_SUPPRESSED_NON_CANONICAL",
        now(),
        { durationMs: Math.max(0, now().getTime() - startedAt) },
      ));
    } catch {
      return {
        ok: false,
        executionId,
        status: 503,
        code: "AUDIT_COMMIT_FAILED_AFTER_EXECUTION",
        executionState: "completed",
        retryable: false,
      };
    }
    return {
      ok: false,
      executionId,
      status: 500,
      code: "OUTPUT_NOT_CANONICAL_JSON",
      executionState: "completed",
      retryable: false,
    };
  }

  const maxOutputBytes = Math.min(contract.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES, options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES);
  if (outputBytes > maxOutputBytes) {
    try {
      await audit(makeEvent(
        contract,
        context,
        executionId,
        request.purpose,
        inputDigest,
        "succeeded",
        "OUTPUT_SUPPRESSED_SIZE_LIMIT_EXCEEDED",
        now(),
        {
          outputDigest,
          durationMs: Math.max(0, now().getTime() - startedAt),
        },
      ));
    } catch {
      return {
        ok: false,
        executionId,
        status: 503,
        code: "AUDIT_COMMIT_FAILED_AFTER_EXECUTION",
        executionState: "completed",
        retryable: false,
        outputDigest,
      };
    }
    return {
      ok: false,
      executionId,
      status: 500,
      code: "OUTPUT_SIZE_LIMIT_EXCEEDED",
      executionState: "completed",
      retryable: false,
      outputDigest,
    };
  }

  try {
    await audit(makeEvent(
      contract,
      context,
      executionId,
      request.purpose,
      inputDigest,
      "succeeded",
      "EXECUTED",
      now(),
      { outputDigest, durationMs: Math.max(0, now().getTime() - startedAt) },
    ));
  } catch {
    // Tool execution completed, but the terminal evidence did not commit.
    return {
      ok: false,
      executionId,
      status: 503,
      code: "AUDIT_COMMIT_FAILED_AFTER_EXECUTION",
      executionState: "completed",
      retryable: false,
      outputDigest,
    };
  }

  return {
    ok: true,
    executionId,
    output,
    audit: "recorded",
    executionState: "completed",
  };
}
