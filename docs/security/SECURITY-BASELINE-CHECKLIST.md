# TAMV Security Baseline — checklist de activación

Paquete/base integrada en repo (no desplegada automáticamente). Revisar antes de afirmar cumplimiento.

## En GitHub (Settings)
1. **Security > Advanced Security**: habilitar Private vulnerability reporting, Dependabot alerts, secret scanning y push protection (según plan/disponibilidad).
2. **Code scanning**: confirmar CodeQL activo y revisar alertas (no ignorar cancelaciones como “fix”).
3. **Branches / Rulesets**: requerir PR + checks obligatorios existentes (no bloquear con checks inexistentes). Incluir `Quarantine guard`.
4. **Actions**: permisos mínimos para `GITHUB_TOKEN`; limitar acciones externas.
5. Verificar botón “Report a vulnerability” y que `SECURITY.md` aparece en la pestaña Security.

## En código/operación
- Confirmar `TAMV_RATE_LIMIT_ENABLED=true` + `TAMV_RATE_LIMIT_SALT` fuerte en entornos habilitados (orden: preflight+migración+verificación).
- Configurar llaves de integridad/sellado solo en gestor de secretos (no repo).
- Rotar secretos ante sospecha de fuga; no pegarlos en issues/logs.
- Ejecutar guardia local antes de merge sensible: `node scripts/quarantine-check.mjs --base origin/main --head HEAD`.

## security.txt (opcional, solo tras verificación)
Si se publica `/.well-known/security.txt`, usar URL HTTPS real/canónica y contacto probado. Revisar `Expires` antes de caducar.

## Límite
Esta checklist no implementa MFA/TLS/backups/Stripe/permisos backend por sí sola; solo guía activación y verificación.
