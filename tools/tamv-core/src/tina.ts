import { randomUUID } from "node:crypto";
import { hashOf, type Ledger } from "./bookpi.js";
import { TamvError } from "./errors.js";

export interface ActionRule { roles: string[]; requiresHumanApproval: boolean }
export interface Principal { id: string; roles: string[] }
export interface Action { name: string; params: Record<string, unknown> }
interface Approval { actionHash: string; approverId: string; expiresAt: number }

/**
 * TINA autoriza por política, nunca por lo que diga un modelo: authorize() no recibe
 * respuestas de IA. La autenticación de `Principal` es responsabilidad de quien llama.
 */
export class Tina {
  private approvals = new Map<string, Approval>();

  constructor(
    private readonly rules: Record<string, ActionRule>,
    private readonly ledger: Ledger,
    private readonly approverRole = "approver",
    private readonly now: () => number = Date.now,
  ) {}

  private rule(a: Action): ActionRule {
    if (!Object.hasOwn(this.rules, a.name)) throw new TamvError("ACTION_UNKNOWN", `acción no registrada: ${a.name}`);
    return this.rules[a.name]!;
  }

  private actionHash(by: Principal, a: Action) { return hashOf({ by: by.id, name: a.name, params: a.params }); }

  approve(approver: Principal, requester: Principal, action: Action, ttlMs = 5 * 60_000): string {
    this.rule(action);
    if (!approver.roles.includes(this.approverRole)) throw new TamvError("NOT_APPROVER", "sin rol de aprobación");
    if (approver.id === requester.id) throw new TamvError("SELF_APPROVAL", "nadie aprueba su propia acción");
    const id = randomUUID();
    const actionHash = this.actionHash(requester, action);
    this.ledger.append("approval", "verified", { id, actionHash, approverId: approver.id });
    this.approvals.set(id, { actionHash, approverId: approver.id, expiresAt: this.now() + ttlMs });
    return id;
  }

  authorize(by: Principal, action: Action, approvalId?: string): void {
    const actionHash = this.actionHash(by, action);
    const deny = (code: string, message: string): never => {
      this.ledger.append("authorization", "verified", { allowed: false, code, actionHash, by: by.id, action: action.name });
      throw new TamvError(code, message);
    };
    if (!Object.hasOwn(this.rules, action.name)) deny("ACTION_UNKNOWN", `acción no registrada: ${action.name}`);
    const rule = this.rules[action.name]!;
    if (!rule.roles.some((r) => by.roles.includes(r))) deny("ROLE_DENIED", "rol sin permiso");
    if (rule.requiresHumanApproval) {
      const ap = approvalId ? this.approvals.get(approvalId) : undefined;
      if (!ap) deny("APPROVAL_REQUIRED", "requiere aprobación humana");
      if (ap!.actionHash !== actionHash) deny("APPROVAL_MISMATCH", "la aprobación es para otra acción o parámetros");
      if (ap!.expiresAt <= this.now()) deny("APPROVAL_EXPIRED", "aprobación vencida");
      this.approvals.delete(approvalId!); // un solo uso
    }
    this.ledger.append("authorization", "verified", { allowed: true, actionHash, by: by.id, action: action.name, approvalId: approvalId ?? null });
  }
}
