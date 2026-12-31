import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { governanceActionReceipts } from "@/lib/db/schema";
import type { GovernanceDecisionRecord } from "./action-contract.ts";
import { buildActionReceipt, type ToipReceipt } from "./toip-receipt.ts";

type DbLike = Pick<typeof db, "insert">;

function digest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function makeIdempotencyKey(parts: Record<string, unknown>): string {
  return digest(parts);
}

export async function persistGovernanceReceipt(input: {
  decision: GovernanceDecisionRecord;
  effectState: "intent_recorded" | "decision_made" | "effect_confirmed" | "effect_unknown" | "effect_failed";
  idempotencyKey: string;
  tenantId?: string | null;
  principalId?: string | null;
  agentId?: string | null;
  effectClass: string;
  actionName: string;
  payload?: unknown;
  executor?: DbLike;
}): Promise<{ inserted: boolean; receipt: ToipReceipt; idempotencyKey: string }> {
  const previous = "0".repeat(64);
  const receipt = buildActionReceipt({
    receipt_id: `rcpt-${input.decision.action_id}-${input.effectState}`,
    action_id: input.decision.action_id,
    classification: "PRIMARY",
    decision: input.decision.decision,
    effect_state: input.effectState,
    payload: { decision_digest: input.decision.decision_digest, payload_digest: digest(input.payload ?? {}), effect_state: input.effectState },
    previous_digest: previous,
    created_at: input.decision.evaluated_at,
  });

  const executor = input.executor ?? db;
  const rows = await executor.insert(governanceActionReceipts).values({
    id: `gar_${receipt.receipt_digest.slice(0, 24)}`,
    actionId: input.decision.action_id,
    idempotencyKey: input.idempotencyKey,
    tenantId: input.tenantId ?? null,
    principalId: input.principalId ?? null,
    agentId: input.agentId ?? null,
    effectClass: input.effectClass,
    actionName: input.actionName,
    decision: input.decision.decision,
    effectState: input.effectState,
    policyDigest: input.decision.policy_digest,
    decisionDigest: input.decision.decision_digest,
    receiptDigest: receipt.receipt_digest,
    previousDigest: previous,
    payloadDigest: digest(input.payload ?? {}),
    evidenceJson: { version: "v1", effectState: input.effectState } as any,
  }).onConflictDoNothing({ target: governanceActionReceipts.idempotencyKey }).returning({ id: governanceActionReceipts.id });

  return { inserted: rows.length > 0, receipt, idempotencyKey: input.idempotencyKey };
}
