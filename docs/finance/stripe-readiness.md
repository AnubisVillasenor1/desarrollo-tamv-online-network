# Finanzas TAMV — Estado de implementación y conexión (Stripe)

> Estado: **código preparado (parcial)** / **operación real NO verificada**. No afirmar cobros en producción sin configuración externa y prueba real observada.

## 1) Implementado en código (listo para conectar)

### Suscripciones / membresías (núcleo)
- Catálogo: `lib/billing/catalog.ts` (precios USD, yearly=10 meses, regla headline-available + flag operador).
- Planes legacy MXN: `lib/billing/plans.ts`.
- Checkout: `POST /api/billing/checkout` (Stripe Checkout Session `mode=subscription`, `price_data` inline, monto server-side, auth, same-origin, rate limit, idempotency, validación host Stripe).
- Portal: `POST /api/billing/portal` (Stripe Billing Portal, host validado).
- Estado usuario: `GET /api/billing/me`.
- Webhook firmado: `POST /api/webhooks/stripe` (raw body + firma Stripe, dedupe `billing_webhook_events`, orden por watermark, checkout/subscription/invoice).
- UI: `app/membresias/*`, `components/membership-checkout.tsx`.

### Marketplace / Connect (base preparada)
- Ruta: `app/api/marketplace/connect/route.ts`
- Cliente: `lib/marketplace/stripe-connect.ts`
- Requiere activación/configuración Stripe Connect (externo).

## 2) Variables de entorno (nombres)

### Cobros suscripción (requeridas para activar)
- `TAMV_BILLING_MODE=disabled|test|live`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `APP_URL` (o `BETTER_AUTH_URL`)
- `TAMV_TIER_PLUS_ENABLED=true` (para vender Plus)
- Flags de niveles: `TAMV_TIER_CREATOR_ENABLED`, `TAMV_TIER_CREATOR_PRO_ENABLED`, `TAMV_TIER_ENTERPRISE_ENABLED`, `TAMV_TIER_ENTERPRISE_PLUS_ENABLED`

### Aprobaciones live (obligatorias en live)
- `TAMV_MEMBERSHIP_TERMS_VERSION=TAMV-MEMBERSHIP-TERMS-2026-11-23-v1`
- `TAMV_MEMBERSHIP_PRIVACY_APPROVED=true`
- `TAMV_MEMBERSHIP_LEGAL_APPROVED=true`
- `TAMV_MEMBERSHIP_TAX_APPROVED=true`
- `TAMV_MEMBERSHIP_REFUNDS_APPROVED=true`

### Impuestos (opcional)
- `STRIPE_AUTOMATIC_TAX_ENABLED=true|false`
- `STRIPE_TAX_BEHAVIOR=inclusive|exclusive`

### Conexión ya usada por otros módulos
- `TAMV_RATE_LIMIT_SALT` (también usada por idempotency de Connect)

## 3) Configuración Stripe Dashboard (cuando se active)

1. Crear/usar cuenta Stripe (test primero).
2. Registrar webhook `https://<dominio>/api/webhooks/stripe` con eventos:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
   - `invoice.payment_action_required`
3. Activar/configurar **Customer Portal** (planes, cancelación, método de pago).
4. Si se usa Stripe Tax: activar Stripe Tax y definir tratamiento fiscal.
5. Para Connect/marketplace: activar Connect, onboarding, capacidades, políticas/KYC/fiscales.

## 4) Checklist de puesta en marcha (evidencia requerida)

- [ ] DB migrada (`pnpm db:preflight && pnpm db:migrate && pnpm db:preflight`)
- [ ] Env vars en Vercel (sin exponer valores)
- [ ] Webhook Stripe apuntando al dominio correcto
- [ ] Checkout test completado (suscripción)
- [ ] Webhook recibido y estado reflejado en `/api/billing/me`
- [ ] Portal abre y permite gestionar suscripción
- [ ] Smoke post-deploy de `/membresias` y `/api/billing/*`

## 5) Capas futuras (preparar, no activar sin decisión)

- **Invoicing** (Stripe Invoicing): usar cuando haya cobros B2B/manuales; no requerido para suscripciones actuales.
- **Payment Links**: útil para campañas/no-code; no sustituye el flujo de membresía autenticada.
- **Connect**: para marketplace/payouts a creadores; requiere diseño legal/fiscal/operativo.
- **Treasury/Issuing/Capital**: solo si el modelo de negocio lo exige; requiere cumplimiento y onboarding Stripe adicional.

## 6) Nota de seguridad
- No guardar secretos en repo/chat.
- Rotar cualquier secreto expuesto.
- No afirmar “cobros funcionando en producción” sin evidencia de transacción + webhook + estado en DB.