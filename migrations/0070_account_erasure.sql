-- Eliminación de cuenta propia (0070).
--
-- Política: docs/governance/POLITICA-RETENCION-ELIMINACION-CUENTAS.md
-- La fila de public."user" NO se borra físicamente: se anonimiza (nombre,
-- correo, imagen, rol) conservando su id para que la evidencia de auditoría
-- con retención legal siga siendo íntegra. Las credenciales, sesiones,
-- suscripciones push y preferencias se borran físicamente en la misma
-- transacción (lib/account-erasure.ts).
--
-- Esta migración:
--   1. Añade deleted_at y erasure_requested_at a public."user".
--   2. Convierte a ON DELETE SET NULL las FK RESTRICT/NO ACTION hacia
--      public."user"(id) sobre columnas anulables de una sola columna, para
--      que un borrado físico administrativo futuro no quede bloqueado por
--      tablas sin obligación de retención. Las FK RESTRICT sobre columnas
--      NOT NULL de auditoría se conservan a propósito: son la razón por la
--      que la baja es lógica/anonimizante y no física.
--   3. Crea el registro de bajas (sin PII) para trazabilidad.
--
-- Sin BEGIN/COMMIT propio: el migrador envuelve migración+tracker en una
-- transacción (ver scripts/db-migration-contract.mjs).

ALTER TABLE public."user"
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS erasure_requested_at timestamptz;

DO $$
DECLARE
  fk record;
BEGIN
  FOR fk IN
    SELECT con.conname AS constraint_name,
           rel.relname AS table_name,
           att.attname AS column_name
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace ns ON ns.oid = rel.relnamespace
      JOIN pg_attribute att
        ON att.attrelid = con.conrelid
       AND att.attnum = con.conkey[1]
     WHERE con.contype = 'f'
       AND ns.nspname = 'public'
       AND con.confrelid = 'public."user"'::regclass
       AND array_length(con.conkey, 1) = 1
       AND con.confdeltype IN ('r', 'a')
       AND NOT att.attnotnull
       AND rel.relname <> 'user'
  LOOP
    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', fk.table_name, fk.constraint_name);
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public."user"(id) ON DELETE SET NULL',
      fk.table_name,
      fk.constraint_name,
      fk.column_name
    );
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.account_erasure_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL CHECK (length(user_id) BETWEEN 1 AND 128),
  policy_version text NOT NULL CHECK (length(policy_version) BETWEEN 1 AND 32),
  outcome text NOT NULL CHECK (outcome IN ('completed', 'failed')),
  report jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(report) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS account_erasure_log_user_idx
  ON public.account_erasure_log (user_id, created_at DESC);
