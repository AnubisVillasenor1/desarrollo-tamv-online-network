# Escalera de precios en USD

Fuente única: `lib/billing/catalog.ts`. Los importes los fija el servidor; el cliente solo elige `planId` e `interval`.

| Nivel | Mensual | Anual (10 meses) | Estado |
|---|---|---|---|
| Plus | $14.99 | $149.90 | Vendible al activar `TAMV_TIER_PLUS_ENABLED=true` |
| Creator | $19.99 | $199.90 | Cerrado: falta venta directa de obras |
| Creator Pro | $39.99 | $399.90 | Cerrado: faltan monetización y herramientas de IA |
| Enterprise | $69.99 | $699.90 | Cerrado: faltan subcuentas con roles |
| Enterprise Plus | $89.99 | $899.90 | Cerrado: faltan subcuentas y gobernanza |
| Custom / Federación | $129.99–$499.99 por cotización | — | Solo cotización, no se compra en línea |

Los planes MXN existentes (individual $229, business $699) no cambian.

## Regla de venta

Un nivel se vende solo si (1) todas sus capacidades `headline` están `available` en el catálogo (cambio de código revisado) y (2) el operador activa `TAMV_TIER_<ID>_ENABLED=true`. Además rigen las compuertas live existentes (clave live, webhook firmado, aprobaciones legales, fiscales y de reembolsos).

Para abrir un nivel: construir la capacidad, marcarla `available` con su prueba, y luego activar la variable.

## Correcciones respecto al plan original

- Comisión Stripe México: 3.6 % + MXN 3 (tarjetas nacionales), +0.5 % internacionales, +2 % conversión; no 2.9 % + $0.30 (tarifa de EE. UU.).
- El reparto 75/25 se calculaba sobre bruto; el modelo legal del repo (`docs/legal/MONETIZATION-MODEL.md`) opera sobre neto. Sin decisión del titular no se alinea.
- Disponibilidad de Stripe Connect en México: no verificada; no se implementa pago a creadores.
- No se inventa tipo de cambio; el cobro se hace en USD y Stripe convierte según su configuración.

No es asesoría legal, fiscal ni financiera: validar con contador y abogado.
