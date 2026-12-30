# Auditoría de integraciones TAMV — 2026-12-29

## Alcance

Inspección remota de metadatos del repositorio, archivos, ejecuciones de GitHub Actions, conexiones de Vercel/Gateway/GitBook y workspace principal de Undermind. No hubo checkout local, ejecución local de pnpm, inspección de base PostgreSQL productiva ni lectura de secretos. Los estados describen solo la evidencia consultada.

## GitHub

- Repositorio público: [AnubisVillasenor1/desarrollo-tamv-online-network](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network).
- Rama predeterminada: `main`.
- SHA base: `356590aa5dbe4082914e0e6847c15293ba0d6b0f`.
- API de ramas: `main protected: false`; endpoint detallado de protección devolvió 403 a la integración.
- La consulta de ramas paginada devolvió solo `main`.

### CI sobre el SHA base

| Workflow | Run | Resultado |
|---|---:|---|
| Isabella CI | 680 | Éxito |
| Quarantine Guard | 405 | Éxito |
| Secret scanning | 2913 | Éxito |
| CodeQL | 2910 | Éxito |
| License, SBOM and release evidence | 956 | Fallo en `Run tests`; typecheck y build omitidos |
| CI | 3065 | En cola al consultar |

La instalación, el contrato de respuesta de auditoría, el audit de dependencias de producción y la generación de SBOM SPDX/CycloneDX pasaron en jobs específicos. El job principal falló durante la suite; no se afirma una causa raíz sin los logs del paso fallido.

**Gate:** diagnosticar y corregir el test, ejecutar tests/typecheck/build en el mismo SHA candidato y revisar todos los workflows. Proteger `main` con checks requeridos, revisiones y restricciones de force-push.

## Vercel

Equipo visible: `TAMV Online Network`, slug `tamvonlinenetwork`, ID `team_QbYxBq0wdGuWTaCKV6U5TL2N`, plan Hobby.

- Listar proyectos del equipo y personales devolvió cero proyectos.
- El ID registrado `prj_eEEYjFykICboiB78FpVPTPc07fNa` devolvió 404 `Project not found`.
- Listar despliegues con ese ID devolvió 403.
- No se verificaron proyecto vinculado, variables, despliegue activo ni salud productiva. Esto es una discrepancia de alcance/permisos o identificación; no prueba que el proyecto haya sido eliminado.

Se genera un consentimiento de equipo temporal, de un solo uso y con caducidad de 10 minutos. Una persona autorizada debe abrirlo, revisar permisos y aprobarlo; después se debe volver a consultar el equipo/proyecto con la misma conexión. Si el enlace caduca o ya se usó, genera una solicitud nueva mediante el conector de Vercel. No guardes el enlace en el repositorio ni cambies dominios, aliases, secretos o despliegues hasta identificar el recurso correcto.

Referencias previas: [desarrollo-tamv-online-network.vercel.app](https://desarrollo-tamv-online-network.vercel.app/) y [desarrollo-tamv-online-network-wily.vercel.app](https://desarrollo-tamv-online-network-wily.vercel.app/). Su salud actual no está verificada.

## Gateway SSH

- Saldo: US$0.00.
- Minutos y datos de navegador incluidos: 0.
- Servidores registrados: 0.

La ruta SSH no está configurada ni probada desde esta conexión; no puede declararse funcional ni gratuita con el estado actual. Se necesita un host autorizado, endpoint, identidad/clave y permisos mínimos. No compartir claves privadas por chat o GitHub. Antes de permitir cambios remotos, probar primero una inspección de solo lectura. No lanzar browser/Cloud Execution sin cotización y autorización requeridas.

## GitBook

- Organización `TAMV ONLINE`: `k2PSN3uI1X37rXJYjVo9`.
- Espacio `TAMV ONLINE`: `W6XIbExrClPBV8IEKJwq`, privado.
- Dos páginas raíz en la revisión consultada.
- No se encontraron sitios publicados; Git Sync no está verificado/configurado.
- Se abrió change request #6 para esta documentación, aún sin fusionar.

[Espacio privado GitBook](https://app.gitbook.com/o/k2PSN3uI1X37rXJYjVo9/s/W6XIbExrClPBV8IEKJwq/). El espacio privado no equivale a documentación pública ni sincronización GitHub automática.

## Undermind y Compound Engineering

Workspace principal [TAMV investigación aplicada](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53): reporta 175 archivos, 20 búsquedas profundas y actividad reciente el 28 de diciembre. La búsqueda [Production-grade AI Gateway systems and native TAMV gateway architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FProduction-grade%20AI%20Gateway%20systems%20and%20native%20TAMV%20gateway%20architecture) completó el 18 de diciembre.

El repo ya contiene siete artefactos de investigación seleccionados; no es exportación completa del workspace. La conexión fuente del adaptador Undermind no está configurada/verificada. La investigación se tradujo en criterios para identidad/tenant confiables, control/data plane, enrutamiento bajo política, broker de secretos, presupuestos, autorización de efectos MCP, evidencia durable, reconciliación, federación/revocación y despliegue gradual. No se afirma que estos controles estén todos implementados.

Se aplicaron criterios de revisión estructurada de Compound Engineering al material accesible: alcance explícito, evidencia por componente, regresiones, criterios de aceptación y límites de cobertura. No hubo checkout local ni ejecución de la revisión multiagente completa ni de comandos pnpm; no se declara esa ejecución.

## P0

1. Corregir el fallo de tests y obtener typecheck/build verdes en el SHA candidato.
2. Autorizar el equipo correcto de Vercel y reconciliar proyecto/repositorio antes de inspeccionar logs.
3. Proteger `main`.
4. Configurar un host SSH autorizado y validar acceso de solo lectura.
5. Mantener GitBook privado hasta configurar Git Sync o decidir publicación.
6. Convertir investigación en ADR/issue, código, prueba y evidencia antes de declarar una capacidad implementada.

Estados válidos: `IMPLEMENTED`, `TESTED`, `STAGING_VERIFIED`, `PRODUCTION_VERIFIED`, `BLOCKED`, `NOT_IMPLEMENTED`. No se declara el proyecto globalmente listo para producción.
