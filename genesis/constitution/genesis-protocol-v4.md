# TAMV GENESIS PROTOCOL V4

**Versión:** 4.0.0
**Estado:** SPEC de gobernanza de agentes (constitución operativa).
**Relación con v3:** hereda y sustituye como referencia arquitectónica a `docs/governance/tamv-genesis-protocol-v3.md`, que permanece como antecedente histórico.
**No otorga permisos por sí mismo.** La autorización real, la ejecución, CI, merges, deploys y el acceso a producción dependen de controles de plataforma (GitHub, Vercel, ramas protegidas) y de revisión humana.

## 1. Principio rector: una autoridad, múltiples adaptadores

`AGENTS.md` es el contrato principal de comportamiento, pero no es el único lugar donde vive la gobernanza. Un solo archivo acumularía instrucciones, políticas, contratos, capacidades y excepciones hasta volverse contradictorio.

La autoridad se centraliza en capas explícitas; la ejecución permanece distribuida entre proveedores.

| Nivel | Componente | Responsabilidad |
|---|---|---|
| L0 | `AGENTS.md` | Contrato principal de comportamiento |
| L1 | `genesis/constitution/` | Principios constitucionales, invariantes y límites de autoridad |
| L2 | `genesis/policies/` | Políticas CROWN ejecutables y verificables por máquina |
| L3 | `genesis/contracts/` | Esquemas e interfaces de registros y evidencias |
| L4 | `.agents/registry/` | Registro canónico de agentes, skills, capacidades, herramientas y proveedores |
| L5 | `.agents/skills/` | Capacidades reutilizables con hash de integridad |
| L6 | `.agents/adapters/` | Compatibilidad generada para IDE y proveedores |
| L7 | `scripts/agents/` | Descubrimiento, validación, generación y verificación |
| L8 | `.agents/evidence/` | Evidencias verificables (manifiestos e informes) |

Regla de autoridad: ningún artefacto de L4–L8 puede contradecir L0–L3. Cuando exista contradicción, prevalece la capa de menor número y la configuración contradictoria se rechaza (ver §5).

## 2. Qué es y qué no es este protocolo

Es:

- Un contrato de configuración verificable por scripts deterministas sin dependencias externas.
- Un mecanismo de detección de conflictos, deriva y escalada de privilegios de configuración.
- Un registro auditable de qué agentes, skills, herramientas y proveedores existen y con qué límites declarados.

No es:

- Un motor de ejecución. Los scripts de `scripts/agents/` inspeccionan, validan y generan adaptadores; no ejecutan agentes.
- Una prueba de que CROWN esté conectado en runtime ni de que Isabella tenga capacidades activas. Los registros expresan configuración declarada, con estado de validación explícito.
- Una autorización para eliminar configuraciones existentes.

## 3. Estructura canónica

```
genesis/
  constitution/
    genesis-protocol-v4.md
    architectural-invariants.yaml
    authority-boundaries.yaml
    federation-model.yaml
  policies/
    crown-policy.yaml
    execution-policy.yaml
    installation-policy.yaml
    deployment-policy.yaml
    data-governance.yaml
  contracts/
    agent.schema.json
    skill.schema.json
    capability.schema.json
    evidence.schema.json
    federation.schema.json
.agents/
  registry/
    agents.yaml
    capabilities.yaml
    skills.yaml
    tools.yaml
    providers.yaml
  compatibility/
    matrix.yaml
    exceptions.yaml
  adapters/            # generado por scripts/agents/generate-adapters.mjs
  evidence/
    manifests/
    reports/
scripts/agents/
  inventory.mjs
  dependency-graph.mjs
  detect-duplicates.mjs
  validate-config.mjs
  generate-adapters.mjs
  verify-integrity.mjs
  migration-report.mjs
tests/agent-governance-*.test.mjs
```

Notas de adaptación al repositorio real:

- `capabilities.yaml` se añade al registro para que las capacidades declaradas por cada agente tengan catálogo canónico contra el que validarse.
- Las pruebas viven en `tests/agent-governance-*.test.mjs` (convención `node --test` del repositorio) en lugar de `tests/agent-governance/*.test.ts`.
- El modelo federado no duplica nombres ni responsabilidades de F1–F7: `genesis/constitution/federation-model.yaml` declara las reglas y referencia `config/federations/registry.v2.json` como fuente canónica.

## 4. Configuraciones de proveedor existentes: auditoría antes que modificación

Los directorios y archivos de proveedor (`.claude/`, `.codex/`, `.cursor/`, `.opencode/`, `.entire/`, `.captain/`, `.rwx/`, `.depot/`, `.octopus/`, `.mcp.json`, `.coderabbit.yaml`, `.github/hooks/`) son propiedad de herramientas externas o de CI. **No se eliminan ni se reescriben en esta fase.**

Regla CROWN-MIGRATION-001: ninguna configuración puede eliminarse únicamente porque exista información aparentemente duplicada. La eliminación o consolidación futura requiere, como mínimo:

1. Inventario de archivos con hashes (`inventory.mjs`).
2. Análisis de referencias desde CI, scripts y proveedores (`dependency-graph.mjs`).
3. Comparación semántica y detección de copias divergentes (`detect-duplicates.mjs`).
4. Identificación de funcionalidades exclusivas por proveedor.
5. Pruebas de compatibilidad y evidencia de que el consumidor usa la nueva ubicación.
6. Ruta de reversión documentada y comprobable.

Estrategia inicial por proveedor (detalle en `.agents/compatibility/matrix.yaml`):

| Directorio | Estrategia inicial |
|---|---|
| `.claude` | Extraer reglas comunes y conservar configuración específica (hooks, copia de skills) |
| `.codex` | Unificar instrucciones sin eliminar hooks requeridos |
| `.cursor` | Centralizar políticas y mantener hooks y MCP compatibles |
| `.opencode` | Conservar plugins y configuraciones ejecutables |
| `.entire` | Determinar dependencias antes de migrar (checkpoints, telemetría) |
| `.captain` | Preservar integración con pruebas |
| `.rwx` | Preservar configuración de CI |
| `.depot` | Mantener automatización y acciones propias |
| `.octopus` | Revisar dependencias de despliegue |

## 5. Motor de detección de deriva y conflictos

La validación debe detectar automáticamente configuraciones incompatibles en lugar de resolverlas de forma implícita. Ejemplo de conflicto: un agente declara `deployment.production.approval_required: true` y otro `false`.

El resultado debe ser un hallazgo estructurado:

```json
{
  "code": "POLICY_CONFLICT",
  "severity": "CRITICAL",
  "subject": "deployment.production.approval_required",
  "resolution": "REJECT_CONFLICTING_CONFIGURATION",
  "requires_human_review": true
}
```

Reglas del motor (`scripts/agents/lib/policy-engine.mjs`):

- Nunca resuelve un conflicto crítico eligiendo la configuración más permisiva.
- Los hallazgos `CRITICAL` y `HIGH` hacen fallar la validación.
- Toda escalada de privilegios de configuración es un hallazgo `PERMISSION_ESCALATION`, aunque el agente que la declara esté marcado como "propuesto".

## 6. Gobernanza CROWN ejecutable

Cinco invariantes obligatorios, definidos en `architectural-invariants.yaml` y comprobados por scripts y pruebas:

| Invariante | Enunciado |
|---|---|
| CROWN-AGENT-001 | Autoridad explícita: ningún agente adquiere permisos por instalar un skill. |
| CROWN-AGENT-002 | Integridad de capacidades: todo skill tiene identificador, versión, procedencia, hash de integridad, permisos requeridos, dependencias y estado de validación. |
| CROWN-AGENT-003 | Separación de responsabilidades: un agente puede proponer una modificación sin autoridad para ejecutarla. |
| CROWN-AGENT-004 | Compatibilidad verificable: una migración debe preservar las capacidades de los consumidores activos. |
| CROWN-AGENT-005 | Reversibilidad: toda migración tiene ruta de recuperación documentada y comprobable. |

## 7. Registro canónico de agentes

`agents.yaml` declara agentes con `status` (`declared`, `proposed`, `validated`, `active`, `retired`), federación (`F1`–`F7`, exigida contra `config/federations/registry.v2.json`), capacidades (exigidas contra `capabilities.yaml`), permisos booleanos, política de gobierno y configuración de evidencia.

Los permisos efectivos se calculan así: un permiso solo es efectivo si (a) la política `crown-policy.yaml` no lo deniega, (b) el agente está en `permission_holders` de `authority-boundaries.yaml` y (c) el permiso no está denegado por defecto. Un permiso declarado en el registro que no cumpla las tres condiciones es un hallazgo `PERMISSION_ESCALATION`.

Configuración propuesta no es configuración verificada: el registro no demuestra que Isabella, el agente Genesis ni ningún otro agente estén operativos ni conectados a CROWN.

## 8. Migración transaccional en cinco fases

| Fase | Nombre | Estado de esta entrega |
|---|---|---|
| I | Descubrimiento | Implementada: inventario, grafo de dependencias y duplicados generados como evidencia |
| II | Consolidación | Implementada: fuente canónica creada sin modificar consumidores |
| III | Compatibilidad | Implementada: adaptadores generados solo bajo `.agents/adapters/` |
| IV | Validación | Implementada: validadores, pruebas y workflows declarados en CI |
| V | Migración | No iniciada: ninguna configuración de proveedor fue eliminada ni reescrita |

La fase V exige aprobación humana explícita y evidencia de todas las fases previas. La reversibilidad se apoya en Git: los archivos originales permanecen versionados y sin modificar; cualquier cambio futuro debe poder recuperarse desde un commit verificable.

## 9. Observabilidad

Los hallazgos de configuración se emiten como eventos estructurados con severidad, agente o sujeto afectado, fuente canónica y estado de gobernanza. Un evento `AGENT_CONFIGURATION_DRIFT` describe una observación del validador; **no** es una decisión de CROWN y debe llevar `governance.decision: NOT_EVALUATED` mientras no exista un motor autorizado que la emita. La evidencia de cada ejecución se persiste en `.agents/evidence/` con digest propio.

## 10. Criterios de aceptación

| Indicador | Condición de aceptación | Verificado por |
|---|---|---|
| Pérdida de capacidades | Ninguna pérdida conocida en consumidores validados | `migration-report.mjs` (fase V no ejecutada) |
| Configuraciones duplicadas | Duplicaciones identificadas y clasificadas | `detect-duplicates.mjs` |
| Conflictos críticos | Cero conflictos críticos sin resolver | `validate-config.mjs` |
| Dependencias de CI | Referencias activas conservadas o migradas | `dependency-graph.mjs` |
| Skills | Inventario y hashes disponibles y verificados | `inventory.mjs`, `verify-integrity.mjs` |
| Adaptadores | Compatibilidad comprobada | `generate-adapters.mjs --check` |
| Gobernanza | Políticas evaluadas mediante pruebas | `tests/agent-governance-*.test.mjs` |
| Reversibilidad | Recuperación posible desde Git | `migration-report.mjs` |
| Trazabilidad | Evidencias con digest verificable | `verify-integrity.mjs` |
| Seguridad | Sin incremento de privilegios no autorizado | motor de conflictos |

## 11. Comandos

```
pnpm agents:inventory        # resumen de inventario (sin escribir)
pnpm agents:inventory:write  # regenera manifiesto y .agents/registry/skills.yaml
pnpm agents:graph            # grafo de dependencias de configuración
pnpm agents:duplicates       # informe de duplicados
pnpm agents:validate         # valida registro, políticas, contratos y conflictos
pnpm agents:integrity        # verifica hashes de skills y digest de evidencias
pnpm agents:adapters:check   # comprueba adaptadores generados
pnpm agents:adapters         # regenera adaptadores bajo .agents/adapters/
pnpm agents:migration        # informe de migración en cinco fases
pnpm agents:governance       # validate + integrity + adapters:check + graph --check
```

## 12. Decisión arquitectónica

TAMV Genesis Protocol v4 se compone de cuatro piezas centrales: **Genesis Constitution** (reglas y límites), **Agent Registry** (capacidades, proveedores y dependencias), **CROWN Enforcement** (validación de permisos y conflictos) y **BookPI Evidence** (evidencias verificables). El objetivo no es tener menos carpetas, sino una sola autoridad arquitectónica, múltiples agentes compatibles, capacidades reutilizables y mecanismos verificables contra la deriva.

Esta especificación se contrasta con el contenido real del repositorio en cada ejecución de los validadores; cualquier divergencia es un hallazgo, no una suposición.
