/**
 * Medición de uso/coste OpenCode por usuario y workspace.
 *
 * Reutiliza el ledger append-only existente `public.ai_usage_events` y los
 * presupuestos `public.ai_usage_budgets` (migración 0019): provider
 * `opencode-console`, actor = usuario TAMV, scope team = workspace.
 * No guarda prompt ni respuesta. El coste se calcula con el precio del
 * catálogo oficial vigente en la llamada, no con tarifas env genéricas.
 * Sin presupuesto configurado, un modelo de pago se bloquea (fail-closed);
 * los topes env por usuario/workspace actúan como techo adicional.
 */
import { randomUUID } from "node:crypto";
import type { OpenCodeModel } from "./catalog.ts";
import type { OpenCodeTamvConfig } from "./config.ts";

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

function validTokens(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0 && n <= 10_000_000;
}

/** Coste USD exacto según catálogo; null si falta algún precio necesario. */
export function estimateCostUsd(model: OpenCodeModel, usage: TokenUsage): number | null {
  if (!validTokens(usage.inputTokens) || !validTokens(usage.outputTokens)) return null;
  const cacheRead = usage.cacheReadTokens ?? 0;
  const cacheWrite = usage.cacheWriteTokens ?? 0;
  if (!validTokens(cacheRead) || !validTokens(cacheWrite)) return null;
  if (model.free) return 0;
  let inputPrice = model.price.inputUsdPerMillion;
  let outputPrice = model.price.outputUsdPerMillion;
  for (const o of model.price.contextOverrides) {
    if (usage.inputTokens > o.gtTokens) {
      if (o.inputUsdPerMillion !== null) inputPrice = o.inputUsdPerMillion;
      if (o.outputUsdPerMillion !== null) outputPrice = o.outputUsdPerMillion;
    }
  }
  if (inputPrice === null || outputPrice === null) return null;
  const billableInput = Math.max(0, usage.inputTokens - cacheRead);
  let cost = (billableInput * inputPrice + usage.outputTokens * outputPrice) / 1_000_000;
  if (cacheRead > 0) {
    if (model.price.cacheReadUsdPerMillion === null) return null;
    cost += (cacheRead * model.price.cacheReadUsdPerMillion) / 1_000_000;
  }
  if (cacheWrite > 0) {
    if (model.price.cacheWriteUsdPerMillion === null) return null;
    cost += (cacheWrite * model.price.cacheWriteUsdPerMillion) / 1_000_000;
  }
  return Number(cost.toFixed(8));
}

export interface BudgetSnapshot {
  /** Gasto mensual acumulado USD del usuario (provider opencode-console). */
  userSpentUsd: number;
  workspaceSpentUsd: number;
  /** true si existe al menos un presupuesto activo aplicable en BD. */
  budgetConfigured: boolean;
  /** Límite duro más restrictivo aplicable de BD; null si ninguno. */
  hardLimitUsd: number | null;
  hardLimitSpentUsd: number;
}

export type BudgetDecision =
  | { allowed: true }
  | { allowed: false; code: string; reason: string };

export function decideBudget(
  model: OpenCodeModel,
  estimatedCostUsd: number | null,
  snapshot: BudgetSnapshot,
  config: OpenCodeTamvConfig,
): BudgetDecision {
  if (model.free) return { allowed: true };
  if (estimatedCostUsd === null) {
    return { allowed: false, code: "pricing_unavailable", reason: "Precio oficial incompleto: no se llama a un modelo de pago sin coste calculable." };
  }
  const hasEnvCap = config.userMonthlyCapUsd !== null || config.workspaceMonthlyCapUsd !== null;
  if (!snapshot.budgetConfigured && !hasEnvCap) {
    return { allowed: false, code: "budget_not_configured", reason: "Sin presupuesto BD ni tope env: modelo de pago bloqueado (fail-closed)." };
  }
  if (snapshot.hardLimitUsd !== null
    && snapshot.hardLimitSpentUsd + estimatedCostUsd > snapshot.hardLimitUsd) {
    return { allowed: false, code: "budget_exceeded", reason: "Presupuesto duro aplicable excedido." };
  }
  if (config.userMonthlyCapUsd !== null
    && snapshot.userSpentUsd + estimatedCostUsd > config.userMonthlyCapUsd) {
    return { allowed: false, code: "user_cap_exceeded", reason: "Tope mensual por usuario excedido." };
  }
  if (config.workspaceMonthlyCapUsd !== null
    && snapshot.workspaceSpentUsd + estimatedCostUsd > config.workspaceMonthlyCapUsd) {
    return { allowed: false, code: "workspace_cap_exceeded", reason: "Tope mensual por workspace excedido." };
  }
  return { allowed: true };
}

type PgClient = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
  release: () => void;
};
type PgPool = { connect: () => Promise<PgClient> };

async function getPool(): Promise<PgPool> {
  const mod = await import("../db/index.ts");
  return mod.pool as unknown as PgPool;
}

export interface Reservation {
  reservationId: string;
  estimatedCostUsd: number;
}

/**
 * Reserva atómica: bloquea presupuestos aplicables, verifica gasto mensual
 * y registra el evento `reserved`. Lanza con `code` en el mensaje si deniega.
 */
export async function reserveOpenCodeUsage(input: {
  actorUserId: string;
  workspaceId: string;
  model: OpenCodeModel;
  estimatedUsage: TokenUsage;
  config: OpenCodeTamvConfig;
  pool?: PgPool;
}): Promise<Reservation> {
  const estimatedCostUsd = estimateCostUsd(input.model, input.estimatedUsage);
  if (estimatedCostUsd === null) throw new Error("pricing_unavailable");
  const pool = input.pool ?? (await getPool());
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const budgets = await client.query(
      `SELECT scope_type, scope_id, period, limit_usd, hard_limit
       FROM public.ai_usage_budgets
       WHERE active = true AND (
         (scope_type = 'organization' AND scope_id = 'tamv')
         OR (scope_type = 'user' AND scope_id = $1)
         OR (scope_type = 'team' AND scope_id = $2))
       ORDER BY scope_type, period FOR UPDATE`,
      [input.actorUserId, input.workspaceId],
    );
    const spent = async (where: string, values: unknown[], period = "month"): Promise<number> => {
      const trunc = period === "daily" ? "day" : "month";
      const r = await client.query(
        `SELECT COALESCE(SUM(COALESCE(actual_cost_usd, estimated_cost_usd, 0)), 0)::numeric AS spent
         FROM public.ai_usage_events
         WHERE provider = 'opencode-console' AND status IN ('reserved','succeeded','failed')
           AND created_at >= date_trunc('${trunc}', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
           AND ${where}`,
        values,
      );
      return Number(r.rows[0]?.spent ?? 0);
    };
    const userSpentUsd = await spent("actor_user_id = $1", [input.actorUserId]);
    const workspaceSpentUsd = await spent("scope_type = 'team' AND scope_id = $1", [input.workspaceId]);

    let hardLimitUsd: number | null = null;
    let hardLimitSpentUsd = 0;
    for (const b of budgets.rows) {
      if (b.hard_limit !== true) continue;
      const limit = Number(b.limit_usd);
      if (!Number.isFinite(limit)) continue;
      const period = typeof b.period === "string" ? b.period : "monthly";
      const scopeSpent = period === "monthly" && b.scope_type === "user" ? userSpentUsd
        : period === "monthly" && b.scope_type === "team" ? workspaceSpentUsd
        : b.scope_type === "user" ? await spent("actor_user_id = $1", [input.actorUserId], period)
        : b.scope_type === "team" ? await spent("scope_type = 'team' AND scope_id = $1", [input.workspaceId], period)
        : await spent("true", [], period);
      // El límite que antes se agota manda.
      if (hardLimitUsd === null || (limit - scopeSpent) < (hardLimitUsd - hardLimitSpentUsd)) {
        hardLimitUsd = limit;
        hardLimitSpentUsd = scopeSpent;
      }
    }
    const decision = decideBudget(input.model, estimatedCostUsd, {
      userSpentUsd, workspaceSpentUsd,
      budgetConfigured: budgets.rows.length > 0,
      hardLimitUsd, hardLimitSpentUsd,
    }, input.config);
    if (!decision.allowed) {
      await client.query("ROLLBACK");
      throw new Error(decision.code);
    }
    const reservationId = randomUUID();
    await client.query(
      `INSERT INTO public.ai_usage_events
       (id, reservation_id, actor_user_id, scope_type, scope_id, provider, model,
        prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, status)
       VALUES ($1,$1,$2,'team',$3,'opencode-console',$4,$5,$6,$5+$6,$7,'reserved')`,
      [reservationId, input.actorUserId, input.workspaceId, input.model.id,
       input.estimatedUsage.inputTokens, input.estimatedUsage.outputTokens, estimatedCostUsd],
    );
    await client.query("COMMIT");
    return { reservationId, estimatedCostUsd };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* ya revertido */ }
    throw error;
  } finally {
    client.release();
  }
}

export async function completeOpenCodeUsage(input: {
  reservationId: string;
  model: OpenCodeModel;
  actualUsage: TokenUsage;
  status: "succeeded" | "failed";
  pool?: PgPool;
}): Promise<number | null> {
  const actualCostUsd = estimateCostUsd(input.model, input.actualUsage);
  const pool = input.pool ?? (await getPool());
  await pool.connect().then(async (client) => {
    try {
      await client.query(
        `UPDATE public.ai_usage_events
         SET status = $2, prompt_tokens = $3, completion_tokens = $4,
             total_tokens = $3 + $4, actual_cost_usd = $5, completed_at = now()
         WHERE reservation_id = $1 AND status = 'reserved'`,
        [input.reservationId, input.status, input.actualUsage.inputTokens,
         input.actualUsage.outputTokens, actualCostUsd],
      );
    } finally { client.release(); }
  });
  return actualCostUsd;
}

export async function openCodeUsageSummary(input: {
  actorUserId: string;
  workspaceId?: string;
  pool?: PgPool;
}) {
  const pool = input.pool ?? (await getPool());
  const client = await pool.connect();
  try {
    const r = await client.query(
      `SELECT model, status, COUNT(*)::int AS calls,
              COALESCE(SUM(prompt_tokens),0)::bigint AS input_tokens,
              COALESCE(SUM(completion_tokens),0)::bigint AS output_tokens,
              COALESCE(SUM(COALESCE(actual_cost_usd, estimated_cost_usd, 0)),0)::numeric AS cost_usd
       FROM public.ai_usage_events
       WHERE provider = 'opencode-console' AND actor_user_id = $1
         AND ($2::text IS NULL OR scope_id = $2)
         AND created_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
       GROUP BY model, status ORDER BY model, status`,
      [input.actorUserId, input.workspaceId ?? null],
    );
    return r.rows.map((row) => ({
      model: String(row.model), status: String(row.status),
      calls: Number(row.calls), inputTokens: Number(row.input_tokens),
      outputTokens: Number(row.output_tokens), costUsd: Number(row.cost_usd),
    }));
  } finally { client.release(); }
}
