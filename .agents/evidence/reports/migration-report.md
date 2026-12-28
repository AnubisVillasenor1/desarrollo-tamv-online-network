# TAMV Genesis Protocol v4 · Informe de migración

Generado por `scripts/agents/migration-report.mjs`. No editar manualmente: regenerar con `pnpm agents:migration:write`.

## Fases

| Fase | Nombre | Estado | Detalle |
|---|---|---|---|
| I | Descubrimiento | `complete` | Inventario de 221 archivos, grafo de 41 nodos/74 aristas y 23 duplicados clasificados. |
| II | Consolidación | `complete` | Fuente canónica creada bajo genesis/ y .agents/ sin modificar consumidores ni proveedores. |
| III | Compatibilidad | `complete` | 12 archivos de adaptador para 6 proveedores, todos bajo .agents/adapters/. |
| IV | Validación | `complete` | validate-config=findings, verify-integrity=pass, adaptadores=ok, pruebas=6, workflows=3/3. |
| V | Migración | `not_started` | No ejecutada: ninguna configuración de proveedor se eliminó ni reescribió. Requiere aprobación humana explícita. |

## Directorios de proveedor (auditados, no modificados)

| Proveedor | Estrategia | Archivos | Adaptador | Mutable en fase V |
|---|---|---|---|---|
| `claude` | `extract_common` | 79 | `.agents/adapters/claude` | no |
| `codex` | `unify_instructions` | 1 | `.agents/adapters/codex` | no |
| `cursor` | `centralize_policies` | 2 | `.agents/adapters/cursor` | no |
| `copilot` | `extract_common` | 2 | `.agents/adapters/copilot` | no |
| `opencode` | `preserve_executables` | 1 | `.agents/adapters/opencode` | no |
| `entire` | `determine_dependencies` | 1 | — | no |
| `captain` | `preserve_tests` | 1 | — | no |
| `rwx` | `preserve_ci` | 1 | — | no |
| `depot` | `preserve_automation` | 24 | — | no |
| `octopus` | `review_deploy_deps` | 4 | — | no |
| `custom` | `extract_common` | 0 | `.agents/adapters/custom` | no |

## Criterios de aceptación

| Indicador | Condición | Estado | Detalle |
|---|---|---|---|
| Pérdida de capacidades | Ninguna pérdida conocida en consumidores validados | `not_applicable` | Fase V no ejecutada; ninguna configuración de proveedor fue modificada. |
| Configuraciones duplicadas | Duplicaciones identificadas y resueltas o justificadas | `met` | 23 duplicados identificados; 0 eliminables sin revisión (CROWN-MIGRATION-001). |
| Conflictos críticos | Cero conflictos críticos sin resolver | `met` | CRITICAL=0, HIGH=0 en validate-config. |
| Dependencias de CI | Todas las referencias activas conservadas o migradas | `met` | 59 consumidores escaneados; ninguna ruta de proveedor fue modificada. |
| Skills | Inventario y hashes disponibles y verificados | `met` | 49/49 skills verificados; 0 alterados. |
| Adaptadores | Compatibilidad comprobada | `met` | 12 archivos generados para 6 proveedores. |
| Gobernanza | Políticas evaluadas mediante pruebas | `met` | validate-config=findings; 6 archivos de prueba de gobernanza. |
| Reversibilidad | Recuperación posible y comprobable | `met` | Estrategia git; 0 proveedores mutables en fase V. |
| Trazabilidad | Evidencias de migración conservadas y verificables | `met` | 5 evidencias con digest verificado. |
| Seguridad | Sin incremento de privilegios no autorizado | `met` | 0 hallazgos de escalada de permisos. |

## Reversibilidad

- Estrategia: `git`
- Plantilla de recuperación: `git restore --source=<commit-verificado> -- <ruta>`
- Fase V ejecutada: `false`
- Configuraciones de proveedor modificadas: 0
