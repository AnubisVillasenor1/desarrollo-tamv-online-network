import { auditCodeWithAST } from "./static-audit.ts";

/**
 * SVPGate — fail-closed execution gate for Isabella ML payloads.
 *
 * Before a prompt or payload reaches the governed inference path it must
 * prove: air-gap verified, memory within the declared limit and a clean
 * static AST audit. The audit never executes the payload; a PASS only means
 * the configured SVP rules did not match.
 */

export interface SVPExecutionContext {
  airGapVerified: boolean;
  memoryLimitMb: number;
  allocatedMemoryMb: number;
  promptOrPayload: string;
}

export interface SVPExecutionVerdict {
  approved: boolean;
  reason: string;
  violations: string[];
}

export class SVPGate {
  public static validateExecution(context: SVPExecutionContext): SVPExecutionVerdict {
    if (context.airGapVerified !== true) {
      return { approved: false, reason: "Fail-Closed: Air-Gap no verificado.", violations: [] };
    }
    if (
      !Number.isFinite(context.memoryLimitMb) ||
      context.memoryLimitMb <= 0 ||
      !Number.isFinite(context.allocatedMemoryMb) ||
      context.allocatedMemoryMb < 0
    ) {
      return { approved: false, reason: "Fail-Closed: Límites de memoria inválidos.", violations: [] };
    }
    if (context.allocatedMemoryMb > context.memoryLimitMb) {
      return { approved: false, reason: "Fail-Closed: Memoria excedida.", violations: [] };
    }
    if (typeof context.promptOrPayload !== "string" || context.promptOrPayload.trim().length === 0) {
      return { approved: false, reason: "Fail-Closed: Payload vacío.", violations: [] };
    }
    const audit = auditCodeWithAST(context.promptOrPayload, "svp-payload.ts");
    if (audit.verdict !== "PASS") {
      return {
        approved: false,
        reason: "Fail-Closed: Violación AST estática.",
        violations: audit.violations.map((violation) => violation.ruleId),
      };
    }
    return { approved: true, reason: "SVP Approved", violations: [] };
  }
}
