# Auditoría operativa de deuda técnica — 2026-12-23

## Alcance y criterio

Auditoría inicial basada en la API de GitHub y los archivos versionados de `main` en el commit `b54f5a148ea0c98bc185892cbbd4723a709261c6`. No equivale a una ejecución local del repositorio ni a una auditoría dinámica de producción. Los estados se separan así:

- **Verificado en repositorio:** visible en metadatos o archivos versionados.
- **Pendiente de ejecución:** exige CI, herramientas locales o pruebas de integración.
- **Bloqueado por acceso/entorno:** exige permisos del proveedor, secretos o una base de datos/producción identificada.
- **No demostrado:** no se considera terminado solo por existir código o documentación.

## Hallazgos confirmados

| ID | Severidad | Hallazgo | Evidencia / impacto | Criterio de cierre |
|---|---|---|---|---|
| TD-001 | Crítica | La rama predeterminada `main` figura sin protección. | GitHub API `/branches` devolvió `protected: false`. Cambios directos pueden saltarse revisión y checks requeridos. | Activar reglas de protección/ruleset con PR obligatorio, checks requeridos y restricción de force-push/eliminación; verificar lectura posterior. |
| TD-002 | Alta | La documentación del README contradice el runtime declarado. | `package.json` exige Node `24.x`; la acción compuesta de CI usa Node `24`, pero el README declaraba Node 22 y referenciaba `.nvmrc`, que no existe en la rama consultada. | README alineado con Node 24 y CI; decidir si añadir un archivo de versión solo si las herramientas locales lo consumen. |
| TD-003 | Alta | El estado del CI del SHA auditado aún no es concluyente. | Las ejecuciones recientes de CI, CodeQL, Secret scanning, Quarantine Guard y Actions Doctor para `b54f5a1` estaban en estado `queued` en la consulta. | Esperar resultados terminales; revisar fallos y re-ejecutar los checks necesarios sobre el SHA candidato final. |
| TD-004 | Alta | La integración Vercel no expone los proyectos del equipo en esta sesión. | La consulta de proyectos del team `team_QbYxBq0wdGuWTaCKV6U5TL2N` devolvió una lista vacía; consultas previas por nombres conocidos devolvieron 404 en el contexto actual. Esto no prueba que los proyectos no existan. | Aprobar el consentimiento de equipo de Vercel, repetir inventario y verificar por proyecto Git, dominios, variables por entorno, integraciones y despliegues. |
| TD-005 | Alta | El estado productivo de base de datos y migraciones no se puede inferir del repo. | El contrato de migraciones exige plan de solo lectura, digest revisado, respaldo restaurable y preflight; no se ha consultado una base productiva identificada en esta auditoría. | Por cada entorno: backup comprobado, plan/digest, revisión de colisiones históricas, aplicación aprobada, preflight y evidencia posterior. |
| TD-006 | Media | Los estados funcionales contienen límites explícitos que deben mantenerse como puertas de salida. | El README registra funciones parciales/no implementadas y distingue código, pruebas automatizadas, recorrido E2E y producción. | Mantener la clasificación; cerrar cada brecha con pruebas y evidencia, no cambiando etiquetas o porcentajes manualmente. |
| TD-007 | Media | La configuración de servicios múltiples requiere validación real de despliegue. | `vercel.json` declara servicios `app`, `isabella`, `latam-aegis-x` y `latido-g`, además de rewrites y crons. No se verificó que cada servicio exista, compile, tenga variables ni responda en producción. | Confirmar compatibilidad de configuración, build y routing de cada servicio en Preview; validar cron auth, health/readiness y rollback antes de producción. |

## Estado de las áreas

| Área | Estado actual de esta auditoría | Próxima evidencia exigida |
|---|---|---|
| Código / tipos | Configurado: TypeScript estricto, script `typecheck` y puerta en CI. No ejecutado por esta auditoría. | Salida de `pnpm typecheck` sobre SHA final. |
| Tests / build | Scripts y jobs existen; la ejecución remota consultada seguía en cola. | Todos los jobs obligatorios en verde y build reproducible. |
| Seguridad de dependencias | Existe job `pnpm audit --prod --audit-level high`. Resultado del SHA no disponible al consultar. | Resultado de auditoría de dependencias y resolución documentada de hallazgos. |
| Secretos / SAST | Workflows de secret scanning y CodeQL aparecen en ejecución/cola. | Resultados terminados; rotación si se encuentra exposición; ningún secreto en logs o artefactos. |
| PostgreSQL | Hay runner de migraciones y job de integración con PostgreSQL efímero. Estado de producción desconocido. | Plan y preflight de cada base objetivo; backup y restauración probada. |
| Vercel | Inventario de proyectos no accesible desde el contexto actual. | Consentimiento de equipo, inventario confirmado y verificación por entorno. |
| Gobernanza Git | `main` sin protección según API. | Ruleset/branch protection habilitado y comprobado. |
| Operación | Scorecard del repo marca elementos de producción como desconocidos, incluyendo backups/alertas/smoke actuales. | Runbook, alertas probadas, smoke en staging/producción y rollback ensayado. |

## Plan de cierre, orden obligatorio

1. **Control de cambios:** proteger `main`, requerir CI y revisión antes de aceptar cambios; conservar la vía de emergencia documentada.
2. **CI del SHA actual:** inspeccionar todos los jobs; corregir fallos reales y reejecutar; no promover un SHA distinto del probado.
3. **Configuración de runtime:** mantener Node 24 y pnpm 12.16.1 consistentes en package manager, CI, documentación y entornos de desarrollo.
4. **Seguridad:** cerrar findings de CodeQL/dependencias/secret scanning; separar falsos positivos documentados de vulnerabilidades aceptadas; rotar secretos comprometidos.
5. **Datos:** auditar migraciones y esquema por entorno con backups; no aplicar migraciones productivas a ciegas ni renombrar historial aplicado.
6. **Cableado Vercel:** inventariar proyectos reales, repo y rama conectados, build/root directory, dominios, variables por entorno, storage/DB/Redis y cron jobs. Conectar únicamente recursos que coincidan con dependencias del código.
7. **E2E y observabilidad:** ejecutar smoke de páginas y API en Preview, probar auth/foro/Isabella/rutas críticas, comprobar logs, alertas y rollback.
8. **Reducción de deuda funcional:** priorizar primero fallos de seguridad/datos/autenticación; después funciones parciales y faltantes del registro funcional. Cada tarea debe terminar con código, pruebas, documentación y evidencia.

## No ejecutar sin evidencia

- No conectar todos los recursos de almacenamiento por nombre sin mapearlos al código y al proyecto correcto.
- No desplegar producción ni cambiar dominios/variables productivas mientras la identidad del proyecto no esté confirmada.
- No declarar una migración aplicada sin evidencia de la base objetivo.
- No cerrar deuda como “resuelta” por añadir documentación o por pasar un build aislado.

## Resultado

La auditoría ha confirmado riesgos de gobernanza de cambios y discrepancia documental, y ha identificado bloqueos de verificación en CI, Vercel y producción. **La deuda técnica global no está cerrada todavía.** Este documento sirve como registro de cierre verificable; cada fila debe cerrarse con evidencia concreta y no con estimaciones.
