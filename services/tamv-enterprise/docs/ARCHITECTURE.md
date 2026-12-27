# Arquitectura de referencia
- MD-X4: catálogo de rutas, no federación distribuida.
- CROWN: evaluación estática de políticas, no PDP/PIP empresarial.
- RDM-TOS: expedientes SQLite.
- Isabella: skills deterministas, sin LLM ni RAG.
- BookPI: cadena SHA-256 local, sin anclaje externo ni inmutabilidad.
- LATIDO-G: contadores de base de datos, sin telemetría distribuida.
- Tools: registro de herramientas locales sin acceso a red.
- API: FastAPI y contrato OpenAPI autogenerado.

## Límites de confianza
La clave administrativa permite TODAS las operaciones. El rol que recibe `/governance/evaluate` es un dato de prueba, NO un rol verificado. La evaluación de políticas no se aplica a las mutaciones. No exponer públicamente ni utilizar datos reales.

## Arquitectura de producción pendiente
JWT/JWKS, OIDC, RLS, PostgreSQL, auditoría anclada, event outbox, consentimiento vinculante, autorización por recurso, circuit breakers, colas, secretos gestionados, observabilidad, backups, HAAL, runtimes duales, siete federaciones, RAG híbrido y revisión de seguridad.
