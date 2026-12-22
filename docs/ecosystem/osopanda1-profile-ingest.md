# Ingesta de perfil OsoPanda1 (TAMV)

**Fecha:** 2026-12-21  
**Fuente pública:** https://github.com/OsoPanda1 y README de perfil (`OsoPanda1/OsoPanda1`) + metadatos de repos seleccionados.

## Resumen

Se ingestó un manifiesto curado (machine-readable) en `data/ecosystem/osopanda1-profile.json` con:

- identidad declarada (nombre, alias ecosistema, origen, ORCID/ISNI, enlaces públicos);
- 5 axiomas TAMV (perfil);
- módulos núcleo declarados (MD-X4, RDM-TOS, Isabella AI, MSR/BookPI, TAMV Network) con estado **declarado en perfil** vs **estado en este repo**;
- repos clave priorizados para integración;
- gaps detectados (incompletos/no implementados en este proyecto).

## Hallazgos (ingesta inicial)

### Presentes/parciales en TAMV
- Isabella: implementada parcial (API/model gateway, MLOps, literary, HyperCore preflight integrado).
- MSR/BookPI: piezas presentes (ledger/evidence/audit/scripts), no grafo causal completo automatizado.
- TAMV Network/web: implementado parcial (Next.js app + APIs + docs).
- UTAMV: catálogo integrado como referencia (`/utamv/programas`), sin inscripción/cobro/certificación en vivo.

### Incompletos/no implementados (candidatos de fase siguiente)
- MD-X4 como kernel ejecutable de federación (hoy mayormente documental/contratos).
- RDM-TOS como sistema operativo territorial runtime (hoy intención/fragmentos).
- Integración de Creator Intelligence (upstream `AnubisVillasenor1/tamv-creator-intelligence`) como módulo/contratos en TAMV.
- Puente de evidencia BookPI extremo a extremo (decisión→cambio→código→evidencia→deploy→resultado) automatizado.
- Pruebas contractuales/end-to-end más amplias para rutas v1/v2.

## Límites

- Esta ingesta no verifica despliegue, producción, certificaciones ni titularidad legal más allá de lo publicado.
- Los estados “Active/Genesis” son etiquetas declaradas por el perfil, no evidencia de operación en producción.
- `SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION`.
