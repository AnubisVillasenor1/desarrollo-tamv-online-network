# Auditoría técnica del repositorio — 15 de diciembre de 2026

**Repositorio:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**SHA base inspeccionado:** `98c3d32849586131ce008a31a0a84100efb83839`  
**Rama de correcciones:** `audit/production-hardening-2026-12-15`  
**Alcance:** evidencia de GitHub Actions, el corpus de Isabella, la integración Next.js y el estado de despliegue observable. No equivale a una auditoría legal, pentest ni evaluación completa de todos los sistemas externos.

## Métricas que deben mantenerse separadas

- **Preparación del repositorio:** 65 % verificado según la rúbrica existente `docs/production/readiness-scorecard.md`. Mide controles presentes en el árbol de código, no la aprobación de una entrega.
- **Puertas críticas del release de `main@98c3d32`:** 0/4 aprobadas (0 % en el corte observado). La suite falló; typecheck y build quedaron sin ejecutar por orden del job; Vercel no pudo generar un nuevo despliegue por `build-rate-limit`.
- El porcentaje de puertas es **específico del commit evaluado**. No debe extrapolarse a otra rama ni presentarse como porcentaje total de funciones implementadas.

## Hallazgo P0 corregido en la rama

### Corpus de Isabella no reproducible

El CI de `main@98c3d32` falló con **1.422 pruebas aprobadas y una fallida de 1.423**. La prueba `tests/isabella-federation-nanolize.test.mjs:91` informó que el corpus almacenado difería del resultado de `buildCorpus()`. El fallo incluía un manifiesto SHA-256/longitud de `README.md` atrasado y el archivo `AGENTS.md`, que Next.js genera o reescribe como guía de desarrollo.

Cambios implementados en esta rama:
1. Excluir `AGENTS.md` del corpus de conocimiento: no es una fuente estable de la plataforma, sino una guía generada por el framework.
2. Regenerar `data/isabella/corpus.json` a partir de los documentos versionados actuales, con los hashes, longitudes UTF-8, secciones y recuentos actualizados.
3. Añadir una regresión que prohíbe volver a incluir `AGENTS.md` en el manifiesto del corpus.
4. Añadir `pnpm isabella:corpus:check` a CI antes de ejecutar el conjunto de tests.
5. Añadir un validador versionado del estado de puertas críticas y mostrarlo en `pnpm progress:report`, separado del porcentaje de preparación del repositorio.

**Estado:** la corrección está en una rama de trabajo. No se considera cerrada hasta que el nuevo SHA termine la suite, typecheck y build en GitHub Actions.

## Estado real del SHA base

| Control | Evidencia observada | Estado del corte |
|---|---|---|
| Suite automatizada | Run `49599927643`: 1 fallo, `tests/isabella-federation-nanolize.test.mjs:91` | Fallido |
| TypeScript estricto | El job se detuvo en la etapa de tests | No ejecutado |
| Build de producción | El job se detuvo en la etapa de tests | No ejecutado |
| Secret scanning | Run `49597643340` | Aprobado |
| CodeQL | Run `49597643259` | Aprobado |
| Auditoría de dependencias de producción | Job de CI `49597643477` | Aprobado |
| Pruebas Python de gobernanza | Job de CI `49597643477` | Aprobado |
| Migraciones/replay safety PostgreSQL en CI | Job de CI `49597643477` | Aprobado para la base desechable de CI; no acredita producción |
| TTS ledger y MSR-F edge con sanitizadores | Jobs de CI `49597643477` | Aprobados en los targets ejecutados |
| Instalación/verificación del contrato de skill Auth0 | Job de CI `49597643477` | Aprobado; no acredita credenciales de producción |
| Vercel | Checks para `desarrollo-tamv-online-network` y `tamv-online-open-science` fallan con `build-rate-limit` | Bloqueado por cuota externa |

## Deuda que sigue abierta

- **P0 — CI del candidato:** obtener una ejecución verde de tests, TypeScript y build sobre el SHA de corrección.
- **P0 — Vercel:** el límite de builds es un bloqueador externo; no se puede arreglar cambiando TypeScript o rutas. Tras resolver la cuota, desplegar preview y verificar la URL, commit y build evidence.
- **P1 — E2E con proveedores reales:** autenticación/correo, secretos de plataforma, permisos y migraciones del entorno objetivo requieren configuración y pruebas autorizadas.
- **P1 — Operación:** restauración de backups, alertas, rollback ensayado y observabilidad con eventos reales no se pueden certificar desde el código fuente.
- **P1 — Runtime de agentes:** el evaluador de capacidades aún no es un sandbox de herramientas completo, ni un flujo de aprobación durable conectado a BookPI/MSR.
- **P1 — Cuenta y privacidad:** borrado, retención, anonimización y conservación de auditoría necesitan política aprobada y pruebas de irreversibilidad.
- **P1 — APIs:** mantener el inventario de Route Handlers enlazado con OpenAPI, autorización, errores y esquemas de respuesta por método.

## Regla de salida a producción

No declarar el proyecto listo porque la compilación pase o porque el marcador de preparación sea 65 %. Deben converger: suite verde, TypeScript, build, revisión de secretos/licencias, migraciones del entorno objetivo, pruebas de staging, despliegue del SHA esperado y verificación posterior al despliegue. El estado observable y su commit quedan registrados en `docs/production/release-gate-status-2026-12-15.json`.


## Actualización verificable del candidato — CI #539

**SHA ensayado:** `921ea9210f9cb58fe4e643688236568bc9fa9512`  
**GitHub Actions:** [CI #539 — resultado completo](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions/runs/49604009053)  
**Estado de CI:** éxito.

La corrección del corpus de Isabella quedó validada por la cadena de pruebas: `Validate generated presentation`, `Validate reproducible Isabella corpus`, `Validate release-gate evidence snapshot`, la suite principal (**1.427 aprobadas, 0 fallidas**), TypeScript estricto y build de producción pasaron sobre el mismo SHA. También terminaron en éxito los jobs PostgreSQL/replay safety, TTS, GovCard, Auth0 Agent Skill, auditoría de dependencias y MSR-F C con sanitizadores. El escaneo de secretos y el paquete de licencia/SBOM/evidencia de release también terminaron correctamente. CodeQL seguía ejecutándose al cierre de este registro; su resultado queda como desconocido hasta completar el workflow.

### Progreso del candidato

- **Puertas críticas de release:** **3/4 = 75 %** para `921ea92`: pruebas, TypeScript y build aprobados; despliegue integral bloqueado.
- **Preparación del repositorio:** sigue siendo **65 % verificado** según la rúbrica establecida en `docs/production/readiness-scorecard.md`. No se cambió esa puntuación porque mide otra cosa.
- **Despliegue:** GitHub registra un estado Vercel satisfactorio para `desarrollo-tamv-online-network` y controles de despliegue positivos para el SHA, pero `tamv-online-open-science` sigue en `build-rate-limit`. No se declara producción integral ni se presenta un smoke test histórico como validación del candidato actual.

### Corrección de deuda aplicada

1. Se excluyó `AGENTS.md` generado por Next.js del corpus estable y se regeneró el corpus a partir de fuentes de producto versionadas.
2. Se incorporó una prueba de regresión para evitar que ese archivo vuelva a entrar al corpus.
3. Se ordenó CI para validar primero la presentación generada y después el corpus que la ingiere.
4. Se añadieron `pnpm derived:build` y `pnpm derived:check` para expresar esa dependencia de forma reproducible.
5. Se añadió un reporter de puertas críticas que no confunde el 65 % de preparación del repositorio con el avance real del release.
6. Se retiró el import de tipo no utilizado `QuorumCert` de `lib/msr/v2/federation-runtime.ts`, que TypeScript reveló tras desbloquear las pruebas.

La deuda P0 de reproducibilidad del corpus, el import TS sin uso y los artefactos derivados quedó corregida y comprobada en CI. Continúa abierto el bloqueo de despliegue multi-proyecto y la necesidad de una verificación HTTP del candidato desplegado.


## Último corte validado — CI #556/#557, SHA `38c4b7d9348588f42435a412d1e1e20a1a1c5f5d`

- **Suite automatizada:** 1.428 aprobadas, 0 fallidas.
- **TypeScript estricto:** aprobado.
- **Build de producción:** aprobado.
- **Artefactos deterministas:** presentación generada, corpus Isabella (505 documentos), registro de puertas y readiness scorecard aprobados.
- **Pruebas auxiliares:** PostgreSQL/replay safety, GovCard, TTS, Auth0 skill contract, MSR-F edge con ASan/UBSan y auditoría de dependencias, todos en éxito.
- **Secret scanning y licencia/SBOM:** en éxito. **CodeQL #373:** pendiente al momento del corte; no se cuenta como aprobado.
- **Avance del release:** **3/4 = 75 %** de puertas críticas aprobadas sobre este SHA; el despliegue integral continúa bloqueado.
- **Preparación del repositorio:** permanece en **65 % verificado** según su rúbrica independiente. El scorecard es generado y no se edita manualmente para reflejar el porcentaje del release.
- **Vercel:** los checks de `tamv-online-open-science` y `desarrollo-tamv-online-network` fallan con `build-rate-limit`; el check de despliegue `tamv-ai` también falla. Team Real del Monte muestra un check de deploy success, pero no se pudo verificar directamente la URL final para todas las superficies. No afirmar producción integral.

El registro estructurado exacto se mantiene en [`release-gate-status-2026-12-15.json`](../production/release-gate-status-2026-12-15.json), con SHA y enlaces de ejecución.


## Actualización de seguridad y validación — 2026-12-15T17:50:07.761Z

CodeQL #373 terminó en **éxito** para el candidato de código evaluado: [resultado del análisis]( https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions/runs/49606283308 ). Secret scanning y License/SBOM también permanecen en éxito. Para el SHA probado `38c4b7d9348588f42435a412d1e1e20a1a1c5f5d`, CI #556 y PR CI #557 aprobaron 1.428 pruebas, TypeScript estricto, build de producción, presentación, corpus reproducible y readiness scorecard. El avance continúa en **75 % de puertas críticas (3/4)**; Vercel es el único bloqueo de esa rúbrica y sigue indicando `build-rate-limit` en dos superficies, por lo que no se afirma despliegue integral.
