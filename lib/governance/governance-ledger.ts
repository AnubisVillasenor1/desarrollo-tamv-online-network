import { buildActionReceipt, verifyReceiptChain, type ToipReceipt } from "./toip-receipt.ts";
import { HaalEvidenceJournal } from "./haal-guard.ts";
import type { GovernanceDecisionRecord } from "./action-contract.ts";

export class GovernanceLedger {
  private journal = new HaalEvidenceJournal();
  private receipts: ToipReceipt[] = [];

  recordDecision(decision: GovernanceDecisionRecord, payload: unknown = {}): { evidenceId: string; receipt: ToipReceipt } {
    const previous = this.receipts.at(-1)?.receipt_digest ?? "0".repeat(64);
    const receipt = buildActionReceipt({
      receipt_id: `rcpt-${decision.decision_digest.slice(0, 16)}`,
      action_id: decision.action_id,
      classification: "PRIMARY",
      decision: decision.decision,
      effect_state: "decision_made",
      payload: { decision, payload },
      previous_digest: previous,
      created_at: decision.evaluated_at,
    });
    const evidenceId = this.journal.append({ kind: "governance_decision", action_id: decision.action_id, decision: decision.decision, decision_digest: decision.decision_digest, receipt_digest: receipt.receipt_digest });
    this.receipts.push(receipt);
    return { evidenceId, receipt };
  }

  recordEffect(actionId: string, decision: string, effectState: "effect_confirmed" | "effect_unknown" | "effect_failed", payload: unknown, createdAt: string): { evidenceId: string; receipt: ToipReceipt } {
    const previous = this.receipts.at(-1)?.receipt_digest ?? "0".repeat(64);
    const receipt = buildActionReceipt({
      receipt_id: `rcpt-eff-${Date.now()}`,
      action_id: actionId,
      classification: "DERIVED",
      decision,
      effect_state: effectState,
      payload,
      previous_digest: previous,
      created_at: createdAt,
    });
    const evidenceId = this.journal.append({ kind: "governance_effect", action_id: actionId, decision, effect_state: effectState, receipt_digest: receipt.receipt_digest });
    this.receipts.push(receipt);
    return { evidenceId, receipt };
  }

  verify(): boolean { return this.journal.verify() && verifyReceiptChain(this.receipts); }
  export() { return { receipts: structuredClone(this.receipts), journal: this.journal.export() }; }
}
