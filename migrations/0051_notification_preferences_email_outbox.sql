-- Preferencias de notificación y outbox de correo (0051).
-- Aditiva: no borra ni reescribe notificaciones existentes.
-- El correo es opt-in (email_enabled=false por defecto) y solo se encola para
-- cuentas con correo verificado; el estado de envío queda declarado en la fila
-- (queued/sending/sent/failed/skipped_*), nunca se finge un envío.
-- Sin BEGIN/COMMIT propio: el migrador envuelve migración+tracker en una
-- transacción (ver scripts/db-migration-contract.mjs).

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  in_app_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  email_reply boolean NOT NULL DEFAULT true,
  email_accepted boolean NOT NULL DEFAULT true,
  email_moderation boolean NOT NULL DEFAULT true,
  email_report_resolved boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.forum_notifications
  ADD COLUMN IF NOT EXISTS email_status text NOT NULL DEFAULT 'not_requested'
    CHECK (email_status IN (
      'not_requested', 'queued', 'sending', 'sent', 'failed',
      'skipped_unverified', 'skipped_opt_out'
    )),
  ADD COLUMN IF NOT EXISTS email_attempts integer NOT NULL DEFAULT 0
    CHECK (email_attempts >= 0),
  ADD COLUMN IF NOT EXISTS email_last_error text,
  ADD COLUMN IF NOT EXISTS email_claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_sent_at timestamptz;

-- Cola del despachador: solo filas pendientes de envío o reintento.
CREATE INDEX IF NOT EXISTS forum_notifications_email_queue_idx
  ON public.forum_notifications (created_at, id)
  WHERE email_status IN ('queued', 'failed', 'sending');
