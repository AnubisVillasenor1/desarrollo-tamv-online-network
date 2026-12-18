/**
 * Native governed-tool runner.
 *
 * It forges the operational patterns described in the agent-governance
 * notebook into local TypeScript controls: deterministic intent routing,
 * capability scopes, kill switch, credential references, budget metering,
 * redaction, approval downgrade, LGS ledger, Merkle checkpoint and a
 * pre-effect gate. It has no built-in tool, network client or persistence.
 * An effect runs only when the caller injects one and the final verdict is
 * ALLOW; credential material is passed to that effect and never serialized.
 */

import {
  buildMerkleTree,
  createMerkleInclusionProof,
  verifyMerkleInclusionProof,
} from "../../lgs/merkle.ts";
import type { LgsAuditEvent } from "../../lgs/audit-chain.ts";
import type {
  ImpactLevel,
  Jurisdiction,
  RegulatoryGene,
  RuleCondition,
} from "../latamv-v2.ts";
import type { DecisionReceipt } from "../decision-receipt.ts";
import type { UnifiedDecision } from "../unified-policy.ts";
import { createUnifiedGovernance } from "../unified.ts";
import type { UnifiedGovernanceCard } from "../unified-card.ts";
import {
  createBudgetMeter,
  type BudgetUsage,
} from "./budget-meter.ts";
import {
  isPathAllowed,
  isToolAllowed,
  requiresCredential,
  requiresHumanApproval,
  type AgentCapabilityContract,
} from "./capability-contract.ts";
import {
  createCredentialBroker,
  type CredentialHandle,
  type CredentialProvider,
} from "./credential-broker.ts";
import { createKillSwitch, type KillSwitchState } from "./kill-switch.ts";
import { routeIntent, type IntentRoute } from "./intent-router.ts";
import { redactSensitiveText, safeLabel } from "./redaction.ts";
import { evaluateChildSafety, type ChildSafetyRequest } from "../child-safety.ts";

const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
const TOOL_ID = /^[a-z][a-z0-9._:-]{0,79}$/;
const UTC_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const GOVERNANCE_FACTOR_KEYS = ["identity", "authority", "policy", "evidence", "safety"] as const;
type GateVerdict = Extract<UnifiedDecision["verdict"], "DENY" | "REQUIRE_APPROVAL" | "HOLD">;

export interface MerkleCheckpoint {
  algorithm: "SHA-256";
  leafCount: number;
  root: string;
  lastLeafHash: string | null;
  verified: boolean;
}

export interface GovernedEffectInput {
  requestId: string;
  args: unknown;
  credentialHandles: readonly CredentialHandle[];
}

export interface GovernanceFactors {
  identity: boolean;
  authority: boolean;
  policy: boolean;
  evidence: boolean;
  safety: boolean;
}

export interface GovernedInvocation {
  requestId: string;
  intentText?: string;
  action?: string;
  tool: string;
  subjectRef?: string;
  paths?: readonly string[];
  estimatedCostUsd?: number;
  evaluatedAt: string;
  jurisdiction?: Jurisdiction;
  condition?: RuleCondition;
  impact?: ImpactLevel;
  consensusApprovals?: number;
  /** Assertions supplied by a trusted server-side adapter after its own verification; these values are not cryptographic proof. */
  governanceFactors?: Partial<GovernanceFactors>;
  credentialRefs?: readonly string[];
  context?: Record<string, unknown>;
  args?: unknown;
  /** Must be assembled by a trusted server adapter; never trust age claims from client JSON. */
  childSafety?: ChildSafetyRequest;
  effect?: (input: GovernedEffectInput) => unknown | Promise<unknown>;
}

export interface GovernedInvocationResult {
  requestId: string;
  intent: IntentRoute;
  action: string;
  decision: UnifiedDecision;
  executed: boolean;
  effectStatus: "not-run" | "succeeded" | "failed";
  effectSummary: string | null;
  approvalQueued: boolean;
  receipt: DecisionReceipt;
  lgsEvent: LgsAuditEvent;
  ledgerIntegrity: boolean;
  receiptChainIntegrity: boolean;
  receiptLedgerIntegrity: boolean;
  merkle: MerkleCheckpoint;
  redactions: string[];
  budget: BudgetUsage;
  killSwitch: KillSwitchState;
}

export interface AgentRuntimeState {
  lgsEvents: readonly LgsAuditEvent[];
  receipts: readonly DecisionReceipt[];
  approvalQueue: readonly {
    actor: string;
    action: string;
    subjectRef: string;
    verdict: "REQUIRE_APPROVAL";
    receiptId: string;
    evaluatedAt: string;
  }[];
  budget: BudgetUsage;
  killSwitch: KillSwitchState;
  merkle: MerkleCheckpoint;
}

export interface AgentRuntimeOptions {
  card: UnifiedGovernanceCard;
  contract: AgentCapabilityContract;
  credentialProvider?: CredentialProvider;
  genes?: readonly RegulatoryGene[];
  initialKillSwitch?: { halted?: boolean; reason?: string | null; changedAt: string };
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function canonicalUtcTimestamp(value: string): boolean {
  if (!UTC_MS.test(value)) return false;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value;
}

function normalizeGovernanceFactors(value: unknown): GovernanceFactors {
  if (value === undefined) {
    return { identity: false, authority: false, policy: false, evidence: false, safety: false };
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("governanceFactors must be an object of explicit Boolean claims");
  }

  const source = value as Record<string, unknown>;
  if (Object.keys(source).some((key) => !GOVERNANCE_FACTOR_KEYS.includes(key as typeof GOVERNANCE_FACTOR_KEYS[number]))) {
    throw new TypeError("governanceFactors contains an unknown factor");
  }
  for (const key of GOVERNANCE_FACTOR_KEYS) {
    if (Object.hasOwn(source, key) && typeof source[key] !== "boolean") {
      throw new TypeError(`governanceFactors.${key} must be a Boolean`);
    }
  }
  return {
    identity: source.identity === true,
    authority: source.authority === true,
    policy: source.policy === true,
    evidence: source.evidence === true,
    safety: source.safety === true,
  };
}

function gateDecision(
  base: UnifiedDecision,
  verdict: GateVerdict,
  matchedRuleId: string,
  reason: string,
): UnifiedDecision {
  return { ...base, allowed: false, verdict, matchedRuleId, reason, source: "card" };
}

function buildCheckpoint(events: readonly LgsAuditEvent[]): MerkleCheckpoint {
  const hashes = events.map((event) => event.eventHash);
  const tree = buildMerkleTree(hashes);
  if (hashes.length === 0) {
    return { algorithm: "SHA-256", leafCount: 0, root: tree.root, lastLeafHash: null, verified: false };
  }
  const lastIndex = hashes.length - 1;
  const proof = createMerkleInclusionProof(hashes, lastIndex);
  return {
    algorithm: "SHA-256",
    leafCount: tree.leafCount,
    root: tree.root,
    lastLeafHash: hashes[lastIndex],
    verified: verifyMerkleInclusionProof(hashes[lastIndex], proof, tree.root),
  };
}

function summarizeOutput(
  value: unknown,
  handles: readonly CredentialHandle[],
  redactions: string[],
): string {
  let raw: string;
  if (typeof value === "string") raw = value;
  else {
    try {
      raw = JSON.stringify(value) ?? "null";
    } catch {
      raw = "[unserializable-effect-output]";
    }
  }

  let exposed = false;
  for (const handle of handles) {
    if (handle.material.length === 0) continue;
    const escaped = JSON.stringify(handle.material).slice(1, -1);
    if (raw.includes(handle.material) || raw.includes(escaped)) {
      exposed = true;
    }
  }
  if (exposed && !redactions.includes("credential-material")) {
    redactions.push("credential-material");
  }

  const result = redactSensitiveText(raw);
  for (const label of result.redactions) {
    if (!redactions.includes(label)) redactions.push(label);
  }

  // Never emit arbitrary effect output. The redaction labels above describe
  // what was detected, but the summarized text is always an opaque placeholder.
  return "[REDACTED:effect-output]";
}

/**
 * Creates one in-memory runtime. Every invocation is recorded before any
 * injected effect; all control decisions are deterministic for a given input.
 */
export function createAgentGovernanceRuntime(options: AgentRuntimeOptions) {
  const governance = createUnifiedGovernance(options.card);
  const budget = createBudgetMeter(options.contract);
  const requestedKillSwitch = options.initialKillSwitch;
  const killSwitch = createKillSwitch({
    halted: options.contract.requireKillSwitch
      ? true
      : (requestedKillSwitch?.halted ?? options.contract.requireKillSwitch),
    reason: options.contract.requireKillSwitch
      ? "default-deny: kill switch starts halted"
      : (requestedKillSwitch?.reason ??
        (requestedKillSwitch?.halted === false ? null : "default-deny: kill switch starts halted")),
    changedAt: requestedKillSwitch?.changedAt ?? options.card.updatedAt,
  });
  const broker = createCredentialBroker(options.credentialProvider);
  const seenRequestIds = new Set<string>();
  let lastEvaluatedAt: string | null = null;

  async function invoke(request: GovernedInvocation): Promise<GovernedInvocationResult> {
    if (typeof request.requestId !== "string" || !REQUEST_ID.test(request.requestId)) {
      throw new TypeError("requestId is invalid");
    }
    if (seenRequestIds.has(request.requestId)) {
      throw new TypeError("requestId was already used in this runtime");
    }
    if (typeof request.tool !== "string" || !TOOL_ID.test(request.tool)) {
      throw new TypeError("tool is invalid");
    }
    if (typeof request.evaluatedAt !== "string" || !canonicalUtcTimestamp(request.evaluatedAt)) {
      throw new TypeError("evaluatedAt must be a valid canonical UTC timestamp with milliseconds");
    }
    if (request.impact !== undefined && (!Number.isInteger(request.impact) || request.impact < 0 || request.impact > 4)) {
      throw new TypeError("impact must be an integer between 0 and 4");
    }
    const governanceFactors = normalizeGovernanceFactors(request.governanceFactors);
    if (lastEvaluatedAt !== null && request.evaluatedAt < lastEvaluatedAt) {
      throw new TypeError("evaluatedAt cannot move backwards in this runtime");
    }
    if (request.paths !== undefined && (!Array.isArray(request.paths) || request.paths.some((path) => typeof path !== "string"))) {
      throw new TypeError("paths must be an array of strings");
    }
    if (request.credentialRefs !== undefined && (!Array.isArray(request.credentialRefs) || request.credentialRefs.some((ref) => typeof ref !== "string"))) {
      throw new TypeError("credentialRefs must be an array of strings");
    }
    seenRequestIds.add(request.requestId);

    const intent = request.intentText !== undefined
      ? routeIntent(request.intentText)
      : {
          intent: "unclassified" as const,
          action: request.action ?? "unclassified.intent",
          matchedRuleId: null,
          deterministic: true as const,
        };
    if (
      request.intentText !== undefined &&
      request.action !== undefined &&
      request.action !== intent.action
    ) {
      throw new TypeError("an explicit action cannot override the routed intent");
    }
    const action = intent.action;
    if (!/^[a-z][a-z0-9._:-]{0,119}$/.test(action)) {
      throw new TypeError("action is invalid");
    }
    const redactions: string[] = [];
    const subject = safeLabel(request.subjectRef ?? request.requestId, 120);
    redactions.push(...subject.redactions);
    const credentialHandles: CredentialHandle[] = [];
    let executed = false;
    let effectStatus: GovernedInvocationResult["effectStatus"] = "not-run";
    let effectSummary: string | null = null;

    const result = governance.evaluateBeforeEffect({
      actor: options.contract.agentId,
      action,
      subjectRef: subject.text,
      evaluatedAt: request.evaluatedAt,
      eventId: request.requestId,
      receiptId: request.requestId,
      genes: options.genes ? [...options.genes] : undefined,
      context: {
        ...(request.context ?? {}),
        jurisdiction: request.jurisdiction ?? "LATAM",
        condition: request.condition ?? "high_impact_action",
        impact: request.impact ?? 2,
        identity: governanceFactors.identity,
        authority: governanceFactors.authority,
        policy: governanceFactors.policy,
        evidence: governanceFactors.evidence,
        safety: governanceFactors.safety,
        consensusApprovals: request.consensusApprovals ?? 0,
        tool: request.tool,
        paths: (request.paths ?? []).map((path) => safeLabel(path, 120).text),
      },
      decisionTransform: (base) => {
        if (base.verdict !== "ALLOW") return base;

        if (intent.intent === "unclassified") {
          return gateDecision(base, "DENY", "CAP-UNCLASSIFIED-INTENT", "Intent was not classified by the deterministic router.");
        }
        if (!isToolAllowed(options.contract, request.tool)) {
          return gateDecision(base, "DENY", "CAP-TOOL-NOT-ALLOWED", `Tool '${request.tool}' is outside the capability contract.`);
        }
        for (const candidate of request.paths ?? []) {
          if (!isPathAllowed(options.contract, candidate)) {
            const label = safeLabel(candidate, 120);
            redactions.push(...label.redactions);
            return gateDecision(base, "DENY", "CAP-PATH-OUT-OF-SCOPE", `Path '${label.text}' is outside the capability contract.`);
          }
        }
        const safetySensitiveAction = /(?:direct[._:-]?message|share[._:-]?(?:precise|coarse)[._:-]?location|location|offline[._:-]?meeting|community[._:-]?contact)/i.test(action);
        if (safetySensitiveAction) {
          if (!request.childSafety) {
            return gateDecision(base, "DENY", "CAP-CHILD-SAFETY-CONTEXT-MISSING", "Sensitive community action requires trusted child-safety context.");
          }
          const expectedSafetyAction = action.includes("direct_message")
            ? "direct_message"
            : action.includes("share_precise") || action.includes("location")
              ? (action.includes("coarse") ? "share_coarse_location" : "share_precise_location")
              : action.includes("offline_meeting")
                ? "arrange_offline_meeting"
                : null;
          if (!expectedSafetyAction || request.childSafety.action !== expectedSafetyAction) {
            return gateDecision(base, "DENY", "CAP-CHILD-SAFETY-ACTION-MISMATCH", "The child-safety context does not match the governed action.");
          }
          let childSafetyDecision;
          try {
            childSafetyDecision = evaluateChildSafety(request.childSafety);
          } catch {
            return gateDecision(base, "DENY", "CAP-CHILD-SAFETY-CONTEXT-INVALID", "Child-safety context is invalid.");
          }
          if (childSafetyDecision.outcome === "DENY") {
            return gateDecision(base, "DENY", "CAP-CHILD-SAFETY-POLICY", childSafetyDecision.reasons.join(" "));
          }
          if (childSafetyDecision.outcome === "ESCALATE") {
            return gateDecision(base, "REQUIRE_APPROVAL", "CAP-CHILD-SAFETY-REVIEW", childSafetyDecision.reasons.join(" "));
          }
        }
        if (killSwitch.snapshot().halted) {
          return gateDecision(base, "DENY", "CAP-KILL-SWITCH", "The governed runtime is halted.");
        }
        if (requiresCredential(options.contract, request.tool)) {
          const allowedRefs = (request.credentialRefs ?? []).filter((ref) =>
            options.contract.credentialRefs.includes(ref),
          );
          for (const ref of allowedRefs) {
            const resolution = broker.resolve(ref);
            if (resolution.ok && resolution.handle) credentialHandles.push(resolution.handle);
          }
          if (credentialHandles.length === 0) {
            return gateDecision(base, "DENY", "CAP-CREDENTIAL-UNAVAILABLE", "No usable credential handle was injected for this tool.");
          }
        }

        const reservation = budget.reserve(request.estimatedCostUsd ?? 0);
        if (!reservation.allowed) {
          return gateDecision(base, "DENY", "CAP-BUDGET", reservation.reason);
        }
        if (
          requiresHumanApproval(options.contract, action) ||
          requiresHumanApproval(options.contract, intent.action)
        ) {
          return gateDecision(base, "REQUIRE_APPROVAL", "CAP-HUMAN-APPROVAL", `Action '${action}' requires human approval.`);
        }
        return base;
      },
    });
    lastEvaluatedAt = request.evaluatedAt;

    if (result.decision.allowed && request.effect) {
      try {
        const output = await request.effect({
          requestId: request.requestId,
          args: request.args ?? null,
          credentialHandles,
        });
        executed = true;
        effectStatus = "succeeded";
        effectSummary = summarizeOutput(output, credentialHandles, redactions);
      } catch (error) {
        executed = true;
        effectStatus = "failed";
        const message = error instanceof Error ? error.message : String(error);
        effectSummary = summarizeOutput(message, credentialHandles, redactions);
      }
    }

    const state = governance.getState();
    return {
      requestId: request.requestId,
      intent,
      action,
      decision: result.decision,
      executed,
      effectStatus,
      effectSummary,
      approvalQueued: result.approvalQueued,
      receipt: result.receipt,
      lgsEvent: result.lgsEvent,
      ledgerIntegrity: result.ledgerIntegrity,
      receiptChainIntegrity: result.receiptChainIntegrity,
      receiptLedgerIntegrity: result.receiptLedgerIntegrity,
      merkle: buildCheckpoint(state.lgsEvents),
      redactions: unique(redactions),
      budget: budget.usage(),
      killSwitch: killSwitch.snapshot(),
    };
  }

  return {
    routeIntent,

    async invoke(request: GovernedInvocation): Promise<GovernedInvocationResult> {
      return invoke(request);
    },

    halt(reason: string, changedAt: string): KillSwitchState {
      return killSwitch.halt(reason, changedAt);
    },

    resume(changedAt: string): KillSwitchState {
      return killSwitch.resume(changedAt);
    },

    getState(): AgentRuntimeState {
      const state = governance.getState();
      return {
        lgsEvents: state.lgsEvents,
        receipts: state.receipts,
        approvalQueue: state.approvalQueue,
        budget: budget.usage(),
        killSwitch: killSwitch.snapshot(),
        merkle: buildCheckpoint(state.lgsEvents),
      };
    },
  };
}

export type AgentGovernanceRuntime = ReturnType<typeof createAgentGovernanceRuntime>;
