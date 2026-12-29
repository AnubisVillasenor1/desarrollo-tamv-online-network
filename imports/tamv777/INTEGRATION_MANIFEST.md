# tamv777 — manifiesto de unificación (importado)

- **Origen**: https://github.com/AnubisVillasenor1/tamv777.git (clonado superficial, referencia local de trabajo).
- **Destino en este proyecto**: `imports/tamv777/` (snapshot de código/información funcional para unificación controlada).
- **Fecha de integración**: 2026-12-29.

## Incluido (código/información funcional)
- `server/` (kernel, TRKI/SSAC crypto, TOIP/evidence/governance/observability engines, TSLEP/HAAL, foundationalOmega, desarrollo bridge, osopanda core).
- `src/` (UI React/Vite del prototipo), `server.ts`, `index.html`, `vite.config.ts`, `tsconfig.json`.
- `genesis/` (políticas/registry CROWN), `docs/`, `security_spec.md`, `tests/`, `tamv-obs-core/`, `.github/workflows/quality.yml`.
- Archivos de configuración de ejemplo/licencias del origen (`.env.example`, `firestore.rules`, `package.json`, etc.).

## Excluido por seguridad/ruido (no copiado)
- `.git/`, `node_modules/`, `bun.lock`.
- Estados runtime locales: `.tamv_*_state.json`.
- Config Firebase del origen: `firebase-applet-config.json`, `firebase-blueprint.json`.

## Estado de unificación
- **Importado/preservado**: sí (snapshot en repo).
- **Cableado al runtime Next.js/TAMV principal**: NO (requiere adaptación de dependencias/arquitectura Vite-Express -> Next.js/lib). 
- **Producción/despliegue/certificación**: DESCONOCIDO / NO VERIFICADO.

## Uso previsto
- Fuente de referencia para portar módulos funcionales al runtime nativo (`lib/`, `app/api/`, `tools/`) con pruebas y gates.
