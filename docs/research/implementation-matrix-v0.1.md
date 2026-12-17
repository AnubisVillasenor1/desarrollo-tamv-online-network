# Matriz de investigación a implementación — TAMV

**Versión:** 0.1 · **Fecha:** 15 de diciembre de 2026  
**Uso:** priorización y criterios de aceptación. No constituye evidencia de implementación.

| Frente | Pregunta de investigación | Superficies/repositorio a revisar | Evidencia de aceptación | Límite que debe mostrarse |
|---|---|---|---|---|
| Isabella/SVP | ¿Cada factor de `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY` deniega cuando falta, falla o es ambiguo? | `docs/architecture/isabella-svp-static-audit.md`, `docs/architecture/isabella-governance-core.md`, `lib/isabella/`, rutas SVP y tests correspondientes | Tabla de decisión; prueba negativa por cada factor; pruebas de timeout, excepción, prompt injection, multi-tenant y no ejecución; ruta, SHA, comando y resultado | El gate documentado recibe los bits IDENTITY/AUTHORITY; no verifica identidad externa por sí mismo. |
| F1–F7 | ¿Qué capa de federación existe y qué prueba demostraría que opera como servicio desplegado? | README, contratos de federación, estado MSR-F, API, migraciones, pruebas de integración | Evidencia separada de topología, contrato, código, persistencia, comunicación entre nodos, health/readiness y despliegue por SHA | El modelo F1–F7 no prueba siete redes independientes ni nodos activos. |
| MSR/BookPI/MSR-F | ¿Qué garantiza cada digest, firma, secuencia, checkpoint, voto o certificado? | `docs/architecture/msr-v2.md`, contratos transaccionales, estado MSR-F, migraciones y pruebas | Vectores canónicos; firma válida/inválida; alteración/replay; idempotencia; recuperación; PostgreSQL; anclaje externo solo si existe prueba externa | Integridad no implica verdad, autenticidad de la fuente, completitud, timestamp confiable, anclaje externo o consenso en producción. |
| Identidad y referencias | ¿ORCID, ROR, DOI, ISNI y páginas institucionales respaldan descubrimiento o una atribución más fuerte? | Registro bibliográfico, perfiles, rutas OAuth, páginas de destino, documentación de autoría | Página de destino comprobada; metadatos observados; vínculo de identidad; consentimiento/afiliación confirmados por fuente competente | Un identificador o enlace no demuestra afiliación, acreditación, revisión por pares, respaldo o alianza. |
| Ciencia abierta / FAIR / CARE | ¿Qué metadatos son públicos y qué datos requieren autorización, custodia o control comunitario? | Catálogo de investigación, licencias, corpus, política de ingestión, registros de procedencia | Fuente, licencia, custodio, consentimiento, autoridad, acceso, transformación, retención y condiciones de reutilización | FAIR no obliga a acceso irrestricto; CARE requiere autoridad y participación comunitarias. |
| Auditorías / publicaciones | ¿Puede una persona lectora entender quién evaluó, qué examinó, con qué método, acceso, recursos y conflictos? | `docs/research/`, informes de auditoría, PR, CI, evaluaciones externas | Audit card: evaluador, alcance, método, acceso/recursos, integridad, conflictos, revisión, fecha, hallazgos y límites | Un reporte con formato de audit card no garantiza calidad, independencia o corrección. |
| HCU | ¿Las salidas son reproducibles y separan descripción, inferencia y causalidad? | `app/hcu/`, API HCU, especificación, lint, replay, fixtures y tests | Repetición determinista; digest de entrada; procedencia por afirmación; casos negativos y límites de causalidad | Una visualización o simulación no es predicción validada ni causalidad demostrada. |
| Corpus Isabella | ¿Qué registros son obras canónicas, qué artefactos existen, qué permisos aplican y qué textos consulta el runtime? | `docs/knowledge-base/ingestion-policy.md`, scripts/corpus, índice, runtime y pruebas de recuperación | Identificador canónico, deduplicación, versión, licencia, PDF/texto, ingestión persistente, fuente recuperada y evaluación de precisión/recall | Una referencia o PDF disponible no demuestra lectura, ingestión en runtime o derecho de redistribución. |
| Madurez de producto | ¿Qué porcentaje describe código, prueba local, integración, despliegue y revisión independiente? | `README.md`, `docs/production/readiness-scorecard.md`, pruebas, workflows, Vercel | Denominador y definición estables; resultados por SHA/entorno; no ejecutar ni inferir estados desde un badge | No colapsar 25/38, 8/38 y 65/100 en una sola puntuación. |

## Priorización inicial

1. **P0 — SVP/identidad/autoridad:** comprobar denegación por defecto, evitar bits de identidad declarados sin prueba externa y probar que no hay ejecución tras fallo.
2. **P0 — Evidencia de CI y release:** resultados por SHA, dependencias, secretos, typecheck, tests, build, migraciones y rollback.
3. **P1 — MSR/BookPI/MSR-F:** recuperación e idempotencia contra persistencia; separación de integridad, autenticidad, completitud y anclaje.
4. **P1 — Corpus y derechos:** deduplicación, licencia, revisión de texto completo e ingestión real.
5. **P2 — F1–F7/HCU:** contrato de interoperabilidad, nodos/servicios observables y procedencia reproducible.
6. **P2 — Publicación/auditoría:** audit cards, autoría, revisión y límites del evaluador.

## Registro mínimo por prueba

Cada fila de aceptación debe incluir: `test_id`, `claim_id`, entrada/caso, condición esperada, salida observada, no-efecto verificado cuando aplique, comando, versión de herramientas, SHA, entorno, log/artefacto, responsable, revisor y fecha.
