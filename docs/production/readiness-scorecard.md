# Marcador de preparación para producción

Generado por `scripts/production-readiness-report.mjs`. No editar a mano: ejecuta `pnpm readiness:scorecard`.

Este marcador mide **lo que el repositorio puede probar de sí mismo**. No es una certificación, no evalúa calidad de producto y no sustituye la verificación en un entorno vivo. Los pesos son una decisión explícita del proyecto, alineada con `docs/security/release-readiness.md`.

## Resultado

| Medida | Puntos | Porcentaje |
|---|---:|---:|
| Verificado en el repositorio | 65 / 100 | 65 % |
| Declarado, sin ejecución comprobable | 15 / 100 | 15 % |
| Desconocido: requiere sistema vivo | 20 / 100 | 20 % |
| Ausente | 0 / 100 | 0 % |

- **Suelo defendible:** 65 %. Sólo cuenta controles presentes y conectados en el repositorio.
- **Techo condicional:** 80 %. Se alcanzaría si cada elemento declarado se confirma con evidencia de ejecución.
- **Estimación heurística:** 72,5 %. Cuenta lo declarado al 50 %; es una convención del proyecto, no una medición.

## Desglose por categoría

| Categoría | Peso | Verificado | Declarado | Desconocido | Ausente |
|---|---:|---:|---:|---:|---:|
| A. Ingeniería y entrega | 25 | 21 | 0 | 4 | 0 |
| B. Seguridad | 25 | 14 | 9 | 2 | 0 |
| C. Datos y gobernanza | 20 | 12 | 2 | 6 | 0 |
| D. Operación y despliegue | 20 | 10 | 4 | 6 | 0 |
| E. Cumplimiento y documentación | 10 | 8 | 0 | 2 | 0 |

## Detalle

| ID | Control | Peso | Estado | Evidencia |
|---|---|---:|---|---|
| A1 | TypeScript estricto | 3 | verificado | `strict: true` en tsconfig.json. |
| A2 | Puerta contra código muerto | 3 | verificado | `noUnusedLocals` y `noUnusedParameters` activos. |
| A3 | Typecheck en CI | 2 | verificado | `pnpm typecheck` en ci.yml. |
| A4 | Build de producción en CI | 3 | verificado | `pnpm build` en ci.yml. |
| A5 | Pruebas automatizadas | 4 | verificado | Suite de al menos 50 archivos de prueba conectada a CI. |
| A6 | Instalación reproducible | 3 | verificado | Lockfile versionado, `packageManager` fijado e instalación congelada en CI. |
| A7 | CI verde sobre el commit candidato | 4 | desconocido | Requiere una ejecución remota de GitHub Actions; no se puede probar desde el repositorio. |
| A8 | Suite Python de gobernanza en CI | 3 | verificado | Job `python-governance` ejecuta pytest sobre `govcard_unified`. |
| B1 | Frontera de secretos | 3 | verificado | Escáner fail-closed de credenciales y `.env` versionados, conectado a CI. |
| B2 | Escaneo histórico de secretos | 3 | declarado | Workflow Gitleaks presente; su última ejecución no es verificable aquí. |
| B3 | Análisis estático (CodeQL) | 3 | declarado | Workflow CodeQL presente; resultados remotos no verificados. |
| B4 | Auditoría de dependencias de producción | 3 | declarado | Job de auditoría de producción configurado; el resultado del commit candidato no consta aquí. |
| B5 | Autenticación y sesión | 3 | verificado | Better Auth con helpers de sesión de servidor y configuración de runtime. |
| B6 | Control de origen/CSRF | 3 | verificado | Verificación de mismo origen en la capa HTTP, usada por rutas mutables. |
| B7 | Límite de tasa compartido | 3 | verificado | Limitador compartido con HMAC y migración de contadores. |
| B8 | Política de divulgación | 2 | verificado | `SECURITY.md` versionado. |
| B9 | Secretos en gestor de plataforma | 2 | desconocido | Requiere acceso al gestor de secretos del proveedor; no verificable aquí. |
| C1 | Migraciones versionadas | 3 | verificado | Al menos 9 migraciones SQL versionadas con preflight y plan. |
| C2 | Migraciones aplicadas al entorno objetivo | 4 | desconocido | Requiere la base de datos objetivo; el repositorio no puede probar su estado. |
| C3 | Integridad del ledger | 3 | verificado | Verificador de secuencia y cadena de hashes con autoprueba en CI. |
| C4 | Consentimiento, retiro y apelación | 3 | verificado | Controles de consentimiento, apelación y flujo de estados implementados. |
| C5 | Hallazgos de auditoría trazados | 3 | verificado | Respuesta de auditoría con estados honestos y contrato validado en CI. |
| C6 | Restauración de backup probada | 2 | desconocido | Requiere una base real y un simulacro de restauración; no hay evidencia en el repositorio. |
| C7 | Retención y borrado documentados | 2 | declarado | Política de privacidad publicada; la retención operativa no se verifica aquí. |
| D1 | Endpoint de liveness | 2 | verificado | `/api/health` independiente de la base de datos. |
| D2 | Endpoint de readiness | 2 | verificado | Readiness con presupuesto de tiempo, cancelación de consulta y liberación de conexión. |
| D3 | Observabilidad | 2 | verificado | Endpoint de observabilidad con `no-store`. |
| D4 | Evidencia de build | 2 | verificado | Huella SHA-512 de artefactos de build con validación de esquema. |
| D5 | Errores y alertas en producción | 3 | desconocido | Requiere un proveedor de errores/alertas configurado y probado; no consta en el repositorio. |
| D6 | Smoke test sobre staging | 3 | desconocido | Script de humo presente; no hay evidencia de una ejecución sobre un staging identificado. |
| D7 | Runbook de rollback | 2 | declarado | El gate de release exige destino de rollback y operador; no hay simulacro registrado. |
| D8 | Despliegue de producción verificado | 2 | verificado | Smoke test HTTP registrado sobre https://desarrollo-tamv-online-network.vercel.app para el commit b062e18 el 2026-12-04T03:14:48.510Z (11/11 comprobaciones). Es una observación puntual y no se re-ejecuta en cada build. |
| D9 | Proceso de incidentes | 2 | declarado | Condiciones de parada documentadas; contactos y guardias no constan. |
| E1 | Licencias | 2 | verificado | Licencias de código, documentación y catálogo versionadas. |
| E2 | Privacidad y condiciones | 2 | verificado | Páginas de privacidad y condiciones de membresía publicadas. |
| E3 | Aprobaciones legales de cobro | 2 | desconocido | Depende de revisión jurídica, fiscal y de reembolsos firmada; las banderas permanecen desactivadas. |
| E4 | Auditoría i18n del sitio institucional | 2 | verificado | Auditoría de locales ejecutada en CI sobre el sitio estático. |
| E5 | Límites declarados sin sobreafirmar | 2 | verificado | La documentación de release separa explícitamente checklist de evidencia. |

## Cómo leer este número

- `verificado` significa que el control existe y está conectado en el árbol de código; no significa que su última ejecución remota haya pasado.
- `declarado` significa que hay documentación o configuración, pero su efecto real no se puede comprobar sin ejecutarlo.
- `desconocido` agrupa todo lo que exige credenciales, base de datos, staging, producción o un run remoto de CI.
- Un 100 % exigiría, como mínimo: CI verde sobre el commit candidato, migraciones aplicadas y preflight limpio, restauración de backup probada, alertas probadas, smoke test en staging, smoke test en producción y aprobaciones legales firmadas.
- La ausencia de esos elementos no se compensa con documentación: por eso el suelo y el techo se publican por separado.



## Estado adicional de release — 15 de diciembre de 2026

La puntuación de **65 % verificado** de esta rúbrica no se recalcula automáticamente a partir de una nueva corrida de CI. Para no mezclar métricas, TAMV registra aparte un índice de puertas críticas del candidato:

- **CI #539 — SHA `921ea9210f9cb58fe4e643688236568bc9fa9512`:** suite 1.427/1.427, TypeScript estricto y build de producción aprobados.
- **Puertas críticas aprobadas:** 3 de 4 (**75 %**) para el SHA ensayado.
- **Puerta pendiente:** despliegue integral de Vercel; `desarrollo-tamv-online-network` tiene estado satisfactorio en el check, mientras `tamv-online-open-science` permanece bloqueado por `build-rate-limit`.
- **Interpretación:** 65 % mide controles de preparación del repositorio; 75 % mide las puertas críticas del release sobre un SHA específico. Ninguna de las dos cifras sustituye la verificación HTTP y operativa del despliegue final.

La evidencia detallada y fechada vive en [`release-gate-status-2026-12-15.json`](release-gate-status-2026-12-15.json) y en [la auditoría del 15-12-2026](../audits/repository-audit-2026-12-15.md). El CI satisfecho no implica que la rama ya esté fusionada a `main`, ni que todos los proyectos Vercel estén desplegados.
