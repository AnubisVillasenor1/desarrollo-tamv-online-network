/**
 * Compuerta de eliminación de cuenta propia.
 *
 * La mecánica real vive en lib/account-erasure.ts y la migración 0070, pero
 * la ejecución permanece desactivada por defecto: solo se habilita cuando el
 * operador aprueba la política de retención
 * (docs/governance/POLITICA-RETENCION-ELIMINACION-CUENTAS.md), aplica la
 * migración 0070 y define TAMV_ACCOUNT_ERASURE_ENABLED=true. Sin esa variable
 * la ruta responde 409 con el bloqueo exacto y no borra nada.
 */

export const ACCOUNT_ERASURE_BLOCKED_CODE = "BLOCKED_ERASURE_DISABLED" as const;
export const ACCOUNT_ERASURE_ENABLED_CODE = "ERASURE_ENABLED" as const;

export interface AccountErasureGate {
  enabled: boolean;
  code: typeof ACCOUNT_ERASURE_BLOCKED_CODE | typeof ACCOUNT_ERASURE_ENABLED_CODE;
  blockers: readonly string[];
  nextSteps: readonly string[];
}

export function accountErasureGate(env: Record<string, string | undefined> = process.env): AccountErasureGate {
  const enabled = env.TAMV_ACCOUNT_ERASURE_ENABLED?.trim().toLowerCase() === "true";
  if (enabled) {
    return {
      enabled: true,
      code: ACCOUNT_ERASURE_ENABLED_CODE,
      blockers: [],
      nextSteps: [
        "La baja se ejecuta en una transacción: borra credenciales, sesiones, suscripciones push y preferencias, y anonimiza la cuenta.",
      ],
    };
  }
  return {
    enabled: false,
    code: ACCOUNT_ERASURE_BLOCKED_CODE,
    blockers: [
      "TAMV_ACCOUNT_ERASURE_ENABLED no está activado: falta la aprobación de la política de retención por Edwin con revisión jurídica.",
      "La migración 0070 (anonimización de la cuenta y FK RESTRICT anulables convertidas a SET NULL) debe estar aplicada y verificada contra el catálogo real de PostgreSQL de producción.",
      "Falta la prueba e2e en staging con restauración antes de habilitar la baja para toda la comunidad.",
    ],
    nextSteps: [
      "Aprobar la política de retención y anonimización con revisión jurídica.",
      "Aplicar la migración 0070 y confirmar en el catálogo que no quedan bloqueos sobre columnas anulables.",
      "Definir TAMV_ACCOUNT_ERASURE_ENABLED=true tras la prueba e2e en staging con restauración.",
    ],
  };
}
