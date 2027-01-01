# TAMV OpenCode Native Agents Ω 1.0 + Isabella Omega-3

## Estado

Implementación versionada de diez perfiles Markdown nativos de OpenCode y un núcleo Python de decisión de referencia. Este cambio no modifica el núcleo de OpenCode y no convierte por sí solo los perfiles en un motor CROWN externo.

## Agentes

| Perfil | Responsabilidad | Permisos previstos |
|---|---|---|
| `crown-orchestrator` | Coordina la tarea y delega | Edición/shell bajo aprobación; subagentes allowlisted |
| `reviewer` | Revisión independiente | Solo lectura |
| `security-auditor` | Seguridad y límites de confianza | Solo lectura |
| `architecture-auditor` | Arquitectura y contratos | Solo lectura |
| `bookpi-provenance` | Procedencia y trazabilidad | Solo lectura |
| `qa-test-designer` | Diseño de pruebas | Solo lectura |
| `aks-readiness` | Preparación Kubernetes/AKS | Solo lectura |
| `browser-auditor` | Riesgos de automatización web | Solo lectura |
| `integration-planner` | Mapa de integración | Solo lectura |
| `implementation-engineer` | Cambios autorizados | Shell/edición con aprobación |

Los perfiles están en `.opencode/agents/`. Se conserva el agente predeterminado existente `tamv-plan`; este cambio no lo reemplaza. La configuración efectiva de OpenCode depende también de las políticas globales/sistema y debe verificarse localmente.

## Isabella Omega-3

El núcleo de referencia vive en `tools/isabella-omega3/`. Aplica denegación por defecto a acciones desconocidas, separa riesgo de acción y estado de evidencia, exige aprobadores humanos para riesgos altos y genera una cadena de hashes de referencia.

## Verificación local

```sh
python -m unittest discover -s tools/isabella-omega3 -p 'test_*.py' -v
pnpm test
```

El primer comando valida las reglas Python de referencia. La suite estructural JavaScript comprueba que los diez perfiles existan y que los agentes de revisión sean de solo lectura. Ninguno demuestra integración real con una instancia OpenCode, autenticación de aprobadores, persistencia BookPI ni operación en producción.

## Gates pendientes para uso real

1. Verificar la versión instalada de OpenCode y resolver el esquema/configuración efectiva de permisos.
2. Integrar identidad autenticada y firmas de aprobaciones; nunca aceptar una lista de aprobadores suministrada por el modelo.
3. Añadir almacenamiento durable, anclaje externo y pruebas de alteración/recuperación de BookPI.
4. Cablear un adaptador CROWN con contratos tipados y pruebas de integración.
5. Ejecutar auditoría independiente y pruebas negativas de alto impacto.
6. Verificar despliegue y smoke tests por SHA antes de cualquier declaración de producción.
