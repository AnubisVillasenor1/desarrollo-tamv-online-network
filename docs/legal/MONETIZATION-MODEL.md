# Modelo de monetización y reparto de TAMV

**Estado:** diseño operativo implementado como política y calculadora en `lib/licensing/monetization.ts`, con pruebas. **No** es dictamen jurídico, **no** demuestra pagos reales y **no** sustituye los términos del marketplace, la revisión fiscal ni la revisión legal mexicana.

**Fecha:** 9 de diciembre de 2026.

## 1. La contradicción que este documento corrige

TAMV publica su software bajo **Apache-2.0** y su documentación narrativa bajo **CC BY 4.0**. Ambas licencias permiten reutilización comercial por terceros y no permiten cobrar una regalía por esa reutilización.

En términos operativos: la reutilización de material ya publicado **no genera pago por reutilización**. Esa es la regla que el código aplica y la que la documentación debe respetar.

Por tanto, era incorrecto presentar el reparto del 75 % como una regla general del ecosistema o como una remuneración garantizada por el hecho de publicar. Ninguna persona que copie, modifique o explote comercialmente el código Apache-2.0 tiene obligación de pagar a TAMV ni al creador. Prometer lo contrario no es una estrategia de monetización: es una promesa que la propia licencia desmiente.

La corrección es separar tres relaciones distintas:

| Relación | Instrumento | ¿Genera pago? |
|---|---|---|
| Reutilización de software o documentación ya publicados | Apache-2.0 / CC BY 4.0 | **No.** La licencia ya concedió esos derechos |
| Venta de una obra original listada por su creador | Términos del marketplace + contrato de venta | **Sí.** 75 % creador / 25 % TAMV sobre la base neta, si TAMV procesa el cobro |
| Venta de módulos privados, servicios o acceso alojado | Licencia privada / contrato de servicios / suscripción | **Sí.** Según el contrato o el precio del servicio |

## 2. Qué se puede vender legalmente

| Fuente de ingreso | Activo | Quién paga | ¿Aplica el 75 %? | Condición |
|---|---|---|---|---|
| Marketplace de obras originales | Investigación, curso, audio, plantilla o dataset **no publicado antes bajo CC BY/ODbL** | Comprador | **Sí**, sobre el neto | Términos del marketplace, obra original, identidad y datos fiscales del creador |
| Membresías | Acceso al servicio alojado, comunidad y contenidos privados | Miembro | No | Términos, privacidad, fiscalidad y compuertas de cobro aprobadas |
| Servicios profesionales | Integración, soporte, formación, auditoría | Cliente | No | Contrato de servicios; retribución pactada |
| Licencia comercial de módulos privados | Código o know-how excluido del repositorio público | Licenciatario | No por defecto | Anexo firmado, titularidad acreditada, precio definido |
| Datasets privados | Datos con derechos y privacidad revisados | Licenciatario | No por defecto | Manifiesto de procedencia y contrato específico |
| Patrocinios, subvenciones y filantropía | Ninguno (financiamiento) | Patrocinador o fondeador | No | Transparencia, conflicto de interés y ausencia de contraprestación editorial |
| Venta de datos personales | — | — | **Prohibido** | Contradice la base jurídica y la política de privacidad |
| Venta de posiciones en rankings | — | — | **Prohibido** | Destruye la independencia de las métricas |

## 3. La regla del 75 %

El reparto fijo 75 % / 25 % se aplica **sólo** a una venta del marketplace que cumpla todas estas condiciones:

1. La obra es original del creador y no estaba ya publicada bajo una licencia que permita su reutilización gratuita.
2. El comprador paga a través de la pasarela que TAMV opere como comerciante o intermediario.
3. TAMV conoce la comisión real del procesador, las devoluciones y los contracargos.
4. El creador completó identidad, datos fiscales y método de cobro.
5. Existe un término de marketplace aceptado y versionado.

La política canónica fijada para ventas del marketplace es **75 % creador / 25 % TAMV** sobre una base neta documentada en el contrato. El cálculo deduce únicamente importes aplicables y contractualmente autorizados:

```text
base_neta = importe efectivamente cobrado
          − impuestos y retenciones legalmente aplicables
          − reembolsos y contracargos confirmados
          − comisiones/costes deducibles aceptados expresamente
creador = floor(base_neta × 75 %)
plataforma_TAMV = base_neta − creador
Fondo_Fénix = floor(plataforma_TAMV × 20 %)
infraestructura = floor(plataforma_TAMV × 30 %)
DAO_tesorería = plataforma_TAMV − Fondo_Fénix − infraestructura
```

Por tanto, en centavos ideales, la asignación interna equivale al 5 % de la base neta para Fondo Fénix, 7.5 % para infraestructura y 12.5 % para DAO/tesorería. El último destino absorbe el residuo de redondeo para conservar la suma exacta. Los tiers de confianza pueden afectar elegibilidad o acceso, pero no modifican el porcentaje de reparto. Las tasas históricas variables (50–80 %, 70/30, 80/15/5 y 15/5) no son defaults válidos para una venta de creador en TAMV. Afiliación es un coste comercial separado: no se descuenta de forma oculta del 75 % del creador y no se activa hasta tener su propia base aprobada. No se reparte dinero no cobrado ni se usa como base el precio bruto anunciado.

**Lo que el 75 % no es:**

- No es una regalía sobre reutilización de código Apache-2.0.
- No es una regalía sobre documentos CC BY 4.0.
- No es una regalía sobre datasets ODbL.
- No es un rendimiento garantizado ni una inversión.
- No es un derecho adquirido por publicar en el repositorio público.

## 4. Qué está implementado hoy

| Pieza | Estado | Evidencia |
|---|---|---|
| Política por tipo de activo | **Implementada** | `lib/licensing/monetization.ts` |
| Calculadora de reparto con aritmética entera | **Implementada y probada** | `tests/licensing-monetization.test.mjs` |
| Bloqueo de venta de activos abiertos | **Implementado** | `PUBLIC_ASSET_CANNOT_BE_SOLD` |
| Rechazo de porcentajes de marketplace distintos del 75/25 versionado | **Implementado** | `INVALID_CREATOR_SHARE` |
| Registro piloto MSR con reparto interno | **Piloto sin valor real** | `lib/msr/ledger.ts`, `tamv-msr/` |
| Cobro de membresías con Stripe | **Implementado pero desactivado por compuertas** | `app/api/billing/*`, `docs/production/membership-billing-runbook.md` |
| Onboarding Stripe Connect Express y persistencia de cuenta | **Implementado en esta iteración; pendiente de prueba operativa** | `app/api/marketplace/connect`, `lib/marketplace/stripe-connect.ts`, migración `0045`; no acredita cuentas habilitadas |
| Propuestas de productos y decisión administrativa | **Implementado en esta iteración; pendiente de prueba operativa** | `app/api/marketplace/products`, `app/api/admin/marketplace/products/[id]/review`; las propuestas aún no son comprables |
| Checkout, webhooks de venta, ledger durable y payout de creador | **No implementado** | Cobros y liquidaciones siguen desactivados hasta cerrar revisión legal, fiscal, reembolsos, base neta y conciliación |
| Verificación fiscal del creador, retenciones e impuestos | **No implementado** | Stripe Connect gestiona su onboarding; no sustituye las obligaciones fiscales de TAMV |
| Conciliación, devoluciones y disputas del marketplace | **No implementado** | Requiere operación y contratos |

## 5. Qué se deja de afirmar

Hasta que exista un marketplace operativo con pagos reconciliados, TAMV no debe afirmar:

- que “los creadores reciben el 75 %” como garantía general;
- que la reutilización del código o de la documentación genera ingresos para el creador;
- que el sistema “monetiza investigaciones” por el hecho de publicarlas;
- que el reparto del piloto MSR es dinero real, pago ejecutado o obligación legal;
- que existe un modelo de ingresos operativo o sostenibilidad financiera demostrada.

Sí puede afirmar, con este documento y las pruebas: que existe una política de reparto determinista, que el 75 % está acotado a ventas del marketplace y que el sistema rechaza vender activos que ya fueron publicados bajo una licencia abierta.

## 6. Condiciones para activar pagos reales del marketplace

1. Términos del marketplace redactados y revisados por abogado mexicano, con versión y aceptación registrada.
2. Contrato de creador con precio, reparto, devoluciones, contracargos, impuestos y plazo de pago.
3. Proveedor de pagos con cuentas conectadas de creadores (por ejemplo, Stripe Connect) y verificación de identidad.
4. Datos fiscales, retenciones y facturación aprobados antes de la primera venta.
5. Ledger de ventas y payouts conciliado contra el proveedor, con idempotencia y auditoría.
6. Flujo de disputas, contenido prohibido y retirada de listados.
7. Presupuesto de soporte y responsables de guardia.
8. Prueba de extremo a extremo en modo test: venta, recibo, reparto, devolución y payout.

## 7. Regla de alineación editorial

Toda página, presentación o publicación que mencione el 75 % debe enlazar a este documento y usar el alcance exacto: **venta neta procesada por TAMV en el marketplace, no reutilización de material abierto**. Si una superficie no puede sostener esa precisión, debe eliminar la cifra.

La política ejecutable es la fuente de verdad para el cálculo. Si el texto y el código divergen, el código y sus pruebas mandan y el texto debe corregirse.
