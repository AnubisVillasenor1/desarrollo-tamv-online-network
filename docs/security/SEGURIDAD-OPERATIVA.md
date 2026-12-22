# TAMV — Seguridad operativa y trazabilidad

**Estado:** procedimiento/controles en implementación progresiva. No es certificación ni evidencia de producción.

## Inventario mínimo (mantener privado)

Registrar por servicio: nombre, owner, URL, entorno, proveedor, región real, clasificación de datos, auth, permisos, retención, backups, logs. No publicar secretos/tokens/rutas sensibles.

## Controles y evidencia (estado real)

| Control | Evidencia / ubicación | Estado |
|---|---|---|
| Política de divulgación | `SECURITY.md` | Implementada en repo |
| Dependabot (npm + github-actions) | `.github/dependabot.yml` | Configurado (requiere ejecución/PRs en GitHub) |
| Guardia de cuarentena (autor/ruta/patrón) | `.github/workflows/quarantine-guard.yml`, `scripts/quarantine-check.mjs`, `data/security/quarantine-policy.json` | Implementada en repo / CI por activar-verificar |
| Hardening headers HTTP | `next.config.mjs` | Implementado en código |
| Rate-limit API (cobertura propia) | `lib/rate-limit/*`, tests | Implementado parcial (193/202 rutas; exclusiones documentadas) |
| Comparaciones timing-safe | `lib/evolution-engine/auth.ts`, webhooks/billing/citemesh/hypercore | Implementado en código (revisión puntual) |
| Validación cuerpo/origen/tamaño/UTF-8 | `lib/http.ts` | Implementado |
| Sobre híbrido integridad/confidencialidad | `lib/security/integrity-envelope.ts`, `lib/security/sealed-payload.ts` | Implementado como building block (no desplegado con llaves) |
| Secret scanning / push protection | Config GitHub (Settings > Security) | Pendiente activar/verificar |
| Private vulnerability reporting | Config GitHub (Security Advisories) | Pendiente activar/verificar |
| Protección de rama / rulesets | Config GitHub | Pendiente configurar/verificar |
| MFA cuentas admin | GitHub/Vercel/proveedores | Pendiente verificar (no comprobable desde repo) |
| Backups + restauración probada | Runbook + evidencia real | Pendiente |
| TLS/cabeceras en producción | Verificación sobre dominio real | Pendiente evidencia |

## Gestión de incidentes

1. Registro privado (ID, fecha, sistemas, responsable, evidencia mínima; sin secretos/datos de pago).
2. Contención: revocar tokens/llaves, aislar componente; sin borrados masivos.
3. Preservar evidencia con mínimo dato personal.
4. Evaluar alcance/impacto; priorizar corrección.
5. Validar en pruebas, desplegar controlado, supervisar.
6. Postmortem y notificación cuando aplique legalmente.

## Isabella / agentes / federación

- Separar identidad humana, servicio y autorización por herramienta.
- No tratar salida de modelo/agente como permiso para acción sensible.
- Autorización server-side en cada llamada (no solo UI/prompt).
- Trazar consentimiento, ejecutor, acción, decisión y resultado (sin secretos/prompts innecesarios).
- Quarantine guard: cambios de agentes/IA conocidos requieren revisión del dueño.

## Pagos

No afirmar uso de Stripe/certificaciones sin verificación real. Si se integra: checkout hosted/tokenizado, webhooks firmados, idempotencia, sin PAN/CVV en TAMV.
