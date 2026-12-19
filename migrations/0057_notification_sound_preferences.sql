-- Preferencias de sonido de notificación (0057).
-- Aditiva: añade el interruptor general y un mute por categoría semántica.
-- Los defaults mantienen los sonidos activos para cuentas existentes.
-- Sin BEGIN/COMMIT propio: el migrador envuelve migración+tracker en una
-- transacción (ver scripts/db-migration-contract.mjs).

ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS sound_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_social boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_mensajeria boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_sistema boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_economia boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sound_seguridad boolean NOT NULL DEFAULT true;
