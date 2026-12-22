import type { HAALExecuteResult } from "./core.ts";

export function haalExecutionToBookpiEvidence(result: HAALExecuteResult & { replayed?: boolean }, request: { traceId: string; federation: string; runtime: string; operation: string }) {
  return {
    kind: "evidence" as const,
    ref: request.traceId,
    title: `HAAL ${request.operation} ${result.status.toLowerCase()}`,
    status: "declared" as const,
    actor: "isabella:haal",
    metadata: {
      schema: "tamv.haal.execution-evidence.v1",
      federation: request.federation,
      runtime: request.runtime,
      operation: request.operation,
      backend: result.backend,
      evidenceId: result.evidenceId,
      replayed: result.replayed === true,
      elapsedMs: result.elapsedMs,
    },
  };
}
