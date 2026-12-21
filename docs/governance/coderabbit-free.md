# CodeRabbit (plan gratuito) — apoyo de revisión para TAMV

**Estado:** configuración preparada en repo; **no activa** hasta instalar la GitHub App.

## Qué aporta
- Revisión automática de PRs (resumen, hallazgos por archivo, esfuerzo estimado).
- Señales útiles para seguridad/calidad (gitleaks/actionlint/yamllint/markdownlint según config).
- Instrucciones por ruta alineadas a gobernanza TAMV (drift-gated `services/isabella`, migraciones append-only, APIs con auth/rate-limit/validación, sin secretos).

## Activación (admin GitHub)
1. Instalar CodeRabbit GitHub App en `AnubisVillasenor1/desarrollo-tamv-online-network` (plan Free para repos públicos/elegibles).
2. Confirmar permisos mínimos de la app y que solo actúe en PRs.
3. Mantener `.coderabbit.yaml` en la raíz (esta config).
4. Verificar en un PR de prueba que publique review sin exponer secretos.

## Uso recomendado (TAMV)
- Tratar feedback de CodeRabbit como **señal de revisión**, no como autorización de merge.
- Priorizar hallazgos de: secretos, auth bypass, rate-limit faltante, migraciones riesgosas, cambios en `services/isabella/` (drift gate), workflows con permisos amplios.
- Si CodeRabbit sugiere cambio inseguro o fuera de alcance, aplicar `INVARIANTS.md` y quarantine guard.
- No usarlo para subir secretos/logs sensibles; revisar comentarios antes de responder.

## Límites (honesto)
- Plan gratuito: sujeto a límites/cambios del proveedor; no garantiza cobertura total ni ausencia de falsos positivos/negativos.
- No reemplaza CodeQL, pruebas, revisión humana ni branch protection.
- La configuración local no equivale a app instalada/activa.