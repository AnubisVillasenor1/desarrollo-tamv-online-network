import type { Pool } from "pg";
import { PostgresBookpiEvidenceStore } from "../../../lib/isabella/cognitive/bookpi-postgres-store.ts";
import { BookpiEvidenceRegistry } from "../../../lib/isabella/cognitive/bookpi-evidence-registry.ts";
import type { ChainedAuditRecord } from "./audit.ts";

/** Optional real BookPI sink. An unavailable PostgreSQL store is reported, never simulated. */
export async function recordBrowserAuditInBookpi(
  pool: Pool,
  record: ChainedAuditRecord,
): Promise<"recorded" | "unavailable"> {
  const registry = new BookpiEvidenceRegistry(new PostgresBookpiEvidenceStore(pool));
  const result = await registry.register({
    id: "browser:" + record.recordHash,
    kind: "decision",
    source: "tamv:agent-browser-omega",
    title: "Browser action " + record.action + " " + record.outcome,
    contentSha256: record.recordHash,
    createdAt: record.at,
    metadata: {
      protocol: "tamv.agent-browser-omega.audit.v1",
      task_id: record.taskId,
      session_id: record.sessionId,
      step: record.step,
      action: record.action,
      outcome: record.outcome,
      reason_code: record.reasonCode,
      domain: record.domain,
      previous_hash: record.previousHash,
      record_hash: record.recordHash,
    },
  });
  return result.ok ? "recorded" : "unavailable";
}
