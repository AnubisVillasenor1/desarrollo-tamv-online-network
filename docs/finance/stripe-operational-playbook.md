# TAMV Finanzas — Playbook operativo (Stripe) para Isabella/operación

> Estado: **implementado en código (parcial) / operación real UNVERIFIED**. Este documento es conocimiento operativo interno; no afirma cobros en producción, aprobación legal/fiscal, ni certificación.

## A. Lo que ya está implementado en código (observado)

### Suscripciones (TAMV Membresías)
- Catálogo y precios (USD, centavos): `lib/billing/catalog.ts`.
  - Plus: $18.99/mes, $189.90/año.
  - Creator: $24.99/mes, $249.90/año.
  - Creator Pro: $49.99/mes, $499.90/año.
  - Enterprise: $89.99/mes, $899.90/año.
  - Enterprise Plus: $129.99/mes, $1,299.90/año.
  - Custom/Federación: cotización $149.99–$699.99/mes.
  - Regla: un nivel se vende solo si sus capacidades headline están `available` y el flag `TAMV_TIER_*_ENABLED=true`.
- Checkout API: `POST /api/billing/checkout` (`app/api/billing/checkout/route.ts`).
  - Stripe Checkout Session `mode=subscription`, `price_data` inline (servidor fija monto/moneda/intervalo).
  - Requiere sesión autenticada, same-origin, rate limit, aceptación de términos.
  - Idempotencia por membresía pendiente; evita doble checkout.
  - URLs de retorno: `/membresias?checkout=success|cancelled`.
- Portal: `POST /api/billing/portal` (`app/api/billing/portal/route.ts`).
- Estado: `GET /api/billing/me` (`app/api/billing/me/route.ts`).
- Webhook firmado: `POST /api/webhooks/stripe` (`app/api/webhooks/stripe/route.ts`).
  - Verifica firma con cuerpo raw (`STRIPE_WEBHOOK_SECRET`).
  - Dedupe por `billing_webhook_events`.
  - Orden por watermark (`stripe_event_created` / `stripe_checkout_event_created`).
  - Eventos manejados: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`, `invoice.payment_action_required`.
- UI: `app/membresias/page.tsx`, `components/membership-checkout.tsx`, `components/membership-status.tsx`.
- Gates: `lib/billing/checkout-readiness.ts` (UI gate test/live); API valida config real.

### Marketplace / Connect (base, no activada)
- `app/api/marketplace/connect/route.ts`, `lib/marketplace/stripe-connect.ts`.
- Objetivo futuro: onboarding de cuentas conectadas y pagos/plataforma. Requiere configuración Stripe Connect y decisiones legales/fiscales.

## B. Variables de entorno (nombres; sin valores)

- `TAMV_BILLING_MODE=disabled|test|live`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `APP_URL` / `BETTER_AUTH_URL` (HTTPS en live)
- `TAMV_TIER_PLUS_ENABLED` / `TAMV_TIER_CREATOR_ENABLED` / `TAMV_TIER_CREATOR_PRO_ENABLED` / `TAMV_TIER_ENTERPRISE_ENABLED` / `TAMV_TIER_ENTERPRISE_PLUS_ENABLED`
- Aprobaciones live: `TAMV_MEMBERSHIP_TERMS_VERSION`, `TAMV_MEMBERSHIP_PRIVACY_APPROVED`, `TAMV_MEMBERSHIP_LEGAL_APPROVED`, `TAMV_MEMBERSHIP_TAX_APPROVED`, `TAMV_MEMBERSHIP_REFUNDS_APPROVED`
- Tax opcional: `STRIPE_AUTOMATIC_TAX_ENABLED`, `STRIPE_TAX_BEHAVIOR` (`inclusive|exclusive`)

## C. Checklist de conexión (externo)

1. Configurar envs en Vercel (test primero). No exponer secretos.
2. DB real: `pnpm db:preflight && pnpm db:migrate && pnpm db:preflight`.
3. Stripe Dashboard (test): crear webhook a `https://<dominio>/api/webhooks/stripe` con los eventos listados arriba.
4. Activar Stripe Customer Portal.
5. Prueba test: checkout completo, webhook recibido, `/api/billing/me` refleja estado, portal funciona.
6. Live solo con: `sk_live`, webhook live, dominio HTTPS, aprobaciones legales/fiscales/reembolsos, smoke post-deploy y rollback.

## D. Capas futuras (preparar, no activar sin decisión)

- **Invoicing Stripe**: para cobros manuales/B2B; no requerido para suscripciones self-serve actuales.
- **Payment Links**: campañas/no-code; no sustituye membresía autenticada.
- **Connect (SaaS/marketplace)**: requiere definir merchant of record (MoR), flujo de cargos (direct/destination/separate charges+transfers), fees, KYC/onboarding, payouts, riesgos.
- **Accounts v2**: útil cuando una cuenta conectada también sea cliente Billing; evaluar migración cuando Connect sea prioridad.
- **Managed Risk / pausas / disputas**: solo para Connect con responsabilidad definida; requiere webhooks, soporte, políticas y operación.
- **Fee coverage / custom payment methods**: previews con restricciones; no aplicar a suscripciones TAMV actuales.

## E. Regla de seguridad

Nunca guardar ni repetir secretos/tokens/keys en repo, logs o chat. Rotar cualquier secreto expuesto. No activar live sin evidencia de prueba y aprobaciones.