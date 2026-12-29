-- Web Push (VAPID + RFC 8291) — suscripciones por usuario, preferencias push
-- opt-in y cola de despacho sobre forum_notifications. Aditiva: no borra ni
-- reescribe notificaciones existentes y deja el push desactivado por defecto.
-- Sin BEGIN/COMMIT propio: el migrador envuelve migración+tracker en una
-- transacción (ver scripts/db-migration-contract.mjs).

ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS push_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS push_reply boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS push_accepted boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS push_moderation boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS push_report_resolved boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.web_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (length(endpoint) BETWEEN 12 AND 2048),
  p256dh text NOT NULL CHECK (length(p256dh) BETWEEN 80 AND 128),
  auth text NOT NULL CHECK (length(auth) BETWEEN 20 AND 64),
  user_agent text CHECK (user_agent IS NULL OR length(user_agent) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  last_failure_at timestamptz,
  failure_count integer NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
  disabled_at timestamptz,
  CONSTRAINT web_push_subscriptions_endpoint_unique UNIQUE (endpoint)
);

CREATE INDEX IF NOT EXISTS web_push_subscriptions_active_user_idx
  ON public.web_push_subscriptions (user_id, created_at)
  WHERE disabled_at IS NULL;

ALTER TABLE public.forum_notifications
  ADD COLUMN IF NOT EXISTS push_status text NOT NULL DEFAULT 'not_requested'
    CHECK (push_status IN (
      'not_requested', 'queued', 'sending', 'sent', 'failed',
      'skipped_opt_out', 'skipped_no_subscription', 'skipped_gone'
    )),
  ADD COLUMN IF NOT EXISTS push_attempts integer NOT NULL DEFAULT 0
    CHECK (push_attempts >= 0),
  ADD COLUMN IF NOT EXISTS push_last_error text,
  ADD COLUMN IF NOT EXISTS push_claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS push_sent_at timestamptz;

CREATE INDEX IF NOT EXISTS forum_notifications_push_queue_idx
  ON public.forum_notifications (created_at, id)
  WHERE push_status IN ('queued', 'failed', 'sending');
