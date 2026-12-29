import { createHash } from "node:crypto";

/**
 * Eliminación de cuenta propia: anonimización del usuario y borrado físico de
 * sus datos personales operativos.
 *
 * Reglas (docs/governance/POLITICA-RETENCION-ELIMINACION-CUENTAS.md):
 * - Se borran físicamente: sesiones, cuentas/credenciales, verificaciones
 *   ligadas al correo, suscripciones Web Push y preferencias de notificación.
 * - Se anonimiza la fila de public."user": nombre, correo (seudónimo
 *   irreversible), imagen, rol y verificación de correo. El id se conserva
 *   para no romper las FK RESTRICT de auditoría con retención legal.
 * - El contenido de comunidad y la evidencia de auditoría se conservan ya
 *   atribuidos a la identidad anonimizada.
 * - Todo ocurre en una sola transacción; cualquier fallo revierte completo.
 */

export const ACCOUNT_ERASURE_POLICY_VERSION = "1.0.0";
export const ACCOUNT_ERASED_DISPLAY_NAME = "Cuenta eliminada";
export const ACCOUNT_ERASED_EMAIL_DOMAIN = "deleted.invalid";

export const ACCOUNT_ERASURE_PLAN = Object.freeze({
  physicallyDeleted: Object.freeze([
    "session",
    "account",
    "verification",
    "web_push_subscriptions",
    "notification_preferences",
  ]),
  anonymized: Object.freeze(["user"]),
  retainedWithPseudonym: Object.freeze([
    "forum_notifications",
    "auditoría LGS (lgs_audit_events)",
    "moderación y evidencia TOIP",
    "acuerdos de colaboración y registros de cumplimiento (PAT/MUO)",
  ]),
});

export class AccountErasureError extends Error {
  readonly code: "ACCOUNT_ERASURE_NOT_FOUND" | "ACCOUNT_ERASURE_FAILED";
  constructor(code: AccountErasureError["code"], message: string) {
    super(`${code}: ${message}`);
    this.name = "AccountErasureError";
    this.code = code;
  }
}

export interface ErasureClient {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;
}

export interface AccountErasureReport {
  policyVersion: string;
  anonymized: true;
  deleted: Record<string, number>;
  retainedTables: readonly string[];
  completedAt: string;
}

export function erasedEmailFor(userId: string): string {
  const digest = createHash("sha256").update(`tamv-erased-account:${userId}`, "utf8").digest("hex");
  return `deleted+${digest.slice(0, 32)}@${ACCOUNT_ERASED_EMAIL_DOMAIN}`;
}

async function tableExists(client: ErasureClient, table: string): Promise<boolean> {
  const result = await client.query("SELECT to_regclass($1) IS NOT NULL AS present", [`public.${table}`]);
  return result.rows[0]?.present === true;
}

async function deletePersonalTable(
  client: ErasureClient,
  table: string,
  column: string,
  userId: string,
): Promise<number> {
  if (!(await tableExists(client, table))) return 0;
  const result = await client.query(`DELETE FROM public."${table}" WHERE "${column}" = $1`, [userId]);
  return Number(result.rowCount ?? 0);
}

export async function eraseAccount(
  client: ErasureClient,
  input: { userId: string; now?: Date },
): Promise<AccountErasureReport> {
  const now = input.now ?? new Date();
  await client.query("BEGIN");
  try {
    const existing = await client.query(
      'SELECT id, email, deleted_at FROM public."user" WHERE id = $1 FOR UPDATE',
      [input.userId],
    );
    const userRow = existing.rows[0];
    if (!userRow) throw new AccountErasureError("ACCOUNT_ERASURE_NOT_FOUND", "la cuenta no existe");

    const deleted: Record<string, number> = {};

    if (typeof userRow.email === "string" && userRow.email.length > 0) {
      if (await tableExists(client, "verification")) {
        const verification = await client.query("DELETE FROM public.verification WHERE identifier = $1", [
          userRow.email,
        ]);
        deleted.verification = Number(verification.rowCount ?? 0);
      } else {
        deleted.verification = 0;
      }
    } else {
      deleted.verification = 0;
    }

    deleted.session = await deletePersonalTable(client, "session", "userId", input.userId);
    deleted.account = await deletePersonalTable(client, "account", "userId", input.userId);
    deleted.web_push_subscriptions = await deletePersonalTable(client, "web_push_subscriptions", "user_id", input.userId);
    deleted.notification_preferences = await deletePersonalTable(
      client,
      "notification_preferences",
      "user_id",
      input.userId,
    );

    const pseudonymEmail = erasedEmailFor(input.userId);
    await client.query(
      `UPDATE public."user"
          SET name = $2,
              email = $3,
              "emailVerified" = false,
              image = NULL,
              role = 'member',
              "updatedAt" = $4,
              deleted_at = COALESCE(deleted_at, $4),
              erasure_requested_at = COALESCE(erasure_requested_at, $4)
        WHERE id = $1`,
      [input.userId, ACCOUNT_ERASED_DISPLAY_NAME, pseudonymEmail, now],
    );

    const report: AccountErasureReport = {
      policyVersion: ACCOUNT_ERASURE_POLICY_VERSION,
      anonymized: true,
      deleted,
      retainedTables: ACCOUNT_ERASURE_PLAN.retainedWithPseudonym,
      completedAt: now.toISOString(),
    };

    if (await tableExists(client, "account_erasure_log")) {
      await client.query(
        `INSERT INTO public.account_erasure_log (user_id, policy_version, outcome, report)
         VALUES ($1, $2, 'completed', $3::jsonb)`,
        [input.userId, ACCOUNT_ERASURE_POLICY_VERSION, JSON.stringify(report)],
      );
    }

    await client.query("COMMIT");
    return report;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // La transacción ya podría estar abortada; se conserva el error original.
    }
    if (error instanceof AccountErasureError) throw error;
    throw new AccountErasureError(
      "ACCOUNT_ERASURE_FAILED",
      error instanceof Error ? error.message : "fallo desconocido",
    );
  }
}
