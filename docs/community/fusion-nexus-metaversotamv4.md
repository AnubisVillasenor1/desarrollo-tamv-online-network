# Fusión Nexus — metaversotamv4 en comunidad/foro (24 dic 2026)

## Procedencia verificada

- Fuente: `OsoPanda1/metaversotamv4`, HEAD `c069279`, proyecto Dreamspace Nexus
  construido con Lovable (TanStack Start + Vite + Supabase).
- `source-provenance.md` de la fuente: material proporcionado por Anubis
  Villaseñor; arquitecto Edwin Oswaldo Castillo Trejo; Banco, Universidad,
  Marketplace y BookPI son demostraciones, no servicios financieros ni
  certificación activa.
- No se copiaron activos alojados por Lovable (URLs `.asset.json`), secretos,
  datos personales ni código Supabase/TanStack. Se adaptaron datos y conceptos
  al stack destino.

## Qué entró y dónde

| Pieza fuente | Adaptación destino | Estado |
|---|---|---|
| `lib/fusion/registry.ts` (11 módulos) | `lib/community/nexus-fusion.ts` + `/comunidad/nexus` + `GET /api/v1/community/nexus` | parcial/declarado por ficha |
| `lib/fusion/rdmFederations.ts` (7 federaciones) | `NEXUS_FEDERATIONS`, alineado al modelo heptafederado; UTAMV como academia/red de ciencia abierta | declarado |
| `lib/fusion/canon-data.ts` (canon MD-X4) | Lema y capas citadas con nota de límite | declarado |
| `routes/dreamspaces.tsx` (4 espacios) | `NEXUS_SPACES` sin participantes inventados | parcial/declarado |
| `components/fusion/CommunityFeed.tsx` (muro Supabase) | Sustituido por el foro persistente existente `/foro` (Better Auth + PostgreSQL, moderación fail-closed, reacciones, reportes, notificaciones) | funcional existente |

## Límites honestos

- Presencia multiusuario/XR, streaming, pagos, reservas y certificación:
  pendientes explícitos por ficha; monetización gated.
- La fusión no prueba despliegue ni producción.
- Gobernanza: Isabella/CROWN se cita como superficie destino; V = VALIDITY no
  se presenta como aprobado.
