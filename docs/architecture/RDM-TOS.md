# RDM-TOS — Sistema operativo territorial (especificación declarada)

**Estado:** `SPECIFIED / DECLARED` (ingestado desde perfil público OsoPanda1).  
**No es:** runtime territorial completo desplegado/verificado en producción.

## Rol declarado

RDM-TOS traduce flujos sociales, económicos, culturales y operativos en memoria estructural contextual.

## Capacidades objetivo

- Administración de casos, expedientes y eventos.
- Gestión de flujos de datos y alertas.
- Registro de dinámicas económicas locales y servicios comunitarios.
- Políticas de acceso basadas en roles, contexto y gobernanza.
- Versionado, retención y preservación de datos.

## Mapeo actual en este repo (evidencia parcial)

- Datos/expedientes/memoria operativa: `lib/operations/memory.ts`, `data/operations/memory.json`.
- Foro/comunidad/reportes: `app/api/forum/*`, `lib/forum/*`.
- Gobernanza/consentimiento: `app/api/governance/*`, `components/portal/consent-control.tsx`.
- Knowledge/document archive: `lib/knowledge/*`, `lib/archive/*`, rutas `app/api/public/*`.

## Brechas

- No existe un “RDM-TOS runtime” unificado con modelo de casos/expedientes territorial end-to-end.
- Faltan políticas de retención/borrado ejecutables por clase de dato (más allá de documentación).
- Falta tablero operativo territorial con señales vivas verificadas.

## Criterio de aceptación futuro

- Modelo de expediente/evento versionado con auditoría.
- Políticas de acceso/retención probadas.
- Exportación/auditoría de evidencia por caso.
- Métricas de operación y runbooks de incidente.
