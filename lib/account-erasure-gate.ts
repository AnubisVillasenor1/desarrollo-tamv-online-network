/**
 * Compuerta fail-closed de eliminación de cuenta propia.
 *
 * La eliminación física NO está habilitada: el preflight estático
 * (`scripts/audit-account-erasure.mjs`, 24 dic 2026) encontró 142 referencias
 * FK a usuario (39 en schema, 103 en migraciones) con 43 acciones RESTRICT
 * sobre auditoría LGS, colaboración y moderación. Borrar la fila de usuario
 * hoy rompería integridad referencial o destruiría evidencia que puede tener
 * obligación de retención.
 *
 * Habilitar exige, en orden: (1) política de retención aprobada por Edwin
 * con revisión jurídica (qué se borra, qué se anonimiza, qué se retiene y
 * por cuánto tiempo), (2) migración que resuelva cada FK RESTRICT según esa
 * política, (3) verificación contra el catálogo real de PostgreSQL de
 * producción, y (4) prueba e2e en staging con restauración. Hasta entonces
 * este módulo declara el bloqueo exacto y ningún llamador debe borrar datos.
 */

export const ACCOUNT_ERASURE_BLOCKED_CODE = "BLOCKED_PENDING_ERASURE_POLICY" as const;

export interface AccountErasureGate {
  enabled: false;
  code: typeof ACCOUNT_ERASURE_BLOCKED_CODE;
  blockers: readonly string[];
  nextSteps: readonly string[];
}

export function accountErasureGate(): AccountErasureGate {
  return {
    enabled: false,
    code: ACCOUNT_ERASURE_BLOCKED_CODE,
    blockers: [
      "142 referencias FK a usuario (39 en lib/db/schema.ts, 103 en migraciones); 43 con acción RESTRICT sobre auditoría, colaboración y moderación.",
      "Sin política de retención aprobada: no está definido qué contenido se borra, se anonimiza o se retiene por obligación legal o de auditoría.",
      "El catálogo FK real de la base de producción no ha sido verificado; el preflight estático no lo sustituye.",
    ],
    nextSteps: [
      "Edwin aprueba la política de retención con revisión jurídica.",
      "Migración que resuelve cada FK RESTRICT según la política aprobada.",
      "Preflight contra PostgreSQL de producción y prueba e2e en staging con restauración.",
      "Solo entonces habilitar el borrado en este módulo y en DELETE /api/account/delete.",
    ],
  };
}
