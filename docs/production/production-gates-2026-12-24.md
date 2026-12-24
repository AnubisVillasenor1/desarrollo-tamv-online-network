# Compuertas de producción — 24 dic 2026

Base: `main` `b092a0950752`. Este documento registra evidencia observada;
no afirma producción lista. METAVERSO TAMV, 7 federaciones, UTAMV academia
y red de ciencia abierta sin RVOE. CROWN V=VALIDITY no aprobado.

## Evidencia observada

- Proyecto Vercel visible en la cuenta conectada:
  `auditoria-y-codigo-del-repo-tamv` (team `tamvonlinenetwork-7731s-projects`,
  plan hobby), enlazado a `AnubisVillasenor1/desarrollo-tamv-online-network`.
  Despliegue `target=production` READY sirviendo `f059f70` (#88), no
  `b092a09` (#89) al momento de la verificación.
- `node scripts/verify-deployment.mjs` contra el dominio del proyecto y
  contra `https://desarrollo-tamv-online-network.vercel.app`: 10/11,
  liveness 200, 8 páginas 200, build-evidence con SHA anterior y
  readiness 503 `not_ready` (base de datos no configurada).
- Inventario funcional: 57 funciones (8 e2e, 18 tested, 17 external,
  7 partial, 7 missing en el registro); 96 páginas y 220 route handlers.
  BookPI ya tiene runtime PostgreSQL cableado (#88) y el correo de
  notificaciones ya tiene despachador Resend fail-closed: el registro los
  declara parcial/ausente y queda superado en esos dos puntos (no se editó
  el registro porque genera la tabla del README).
- `.env.example`: env-check en verde (229 documentadas, 207 leídas,
  0 sin documentar, 0 duplicadas), sin valores reales.
- Eliminación de cuenta: endpoint fail-closed
  `DELETE /api/account/delete` (409 `BLOCKED_PENDING_ERASURE_POLICY`);
  preflight: 142 referencias FK, 43 RESTRICT. No borra datos.

## Compuertas (verificadas 2/8)

| # | Compuerta | Estado | Evidencia / bloqueo |
|---|---|---|---|
| 1 | Proyecto Vercel correcto y SHA servido | Parcial | Proyecto enlazado al repo; sirve `f059f70`, falta desplegar el SHA candidato |
| 2 | CI verde sobre SHA candidato | Pendiente | Depende del lote de CI base; sin PRs abiertos al corte |
| 3 | BD destino: preflight/migraciones | Bloqueada | Readiness 503 sin BD; falta `DATABASE_URL` productiva y aplicar migraciones hasta 0065 |
| 4 | Secretos productivos en gestor | Bloqueada | Solo Edwin los provee en Vercel (Production/Preview), nunca en el repo |
| 5 | Smoke staging con readiness | Bloqueada | Sin staging identificado con BD y secretos propios |
| 6 | Smoke producción `--require-ready` | Bloqueada | Hoy 10/11 sin readiness; exige compuertas 1, 3 y 4 |
| 7 | Backup y restore drill | Bloqueada | Sin BD destino no hay backup que restaurar |
| 8 | Alertas y rollback probados | Parcial | Rollback candidate existe en Vercel; sin alerta de prueba ni simulacro medido |

Verificadas con evidencia completa: proyecto enlazado (1, parcial) y
superficie pública servida (parte de 6). Conteo estricto: 0/8 completas,
2/8 parciales. Producción funcional completa no afirmada.

## Qué debe proveer Edwin (exacto)

En Vercel → proyecto `auditoria-y-codigo-del-repo-tamv` → Settings →
Environment Variables (Production y Preview, valores solo ahí):
`DATABASE_URL` (PostgreSQL con SSL), `BETTER_AUTH_SECRET` (≥32 aleatorio),
`BETTER_AUTH_URL` (origen HTTPS canónico), `TAMV_RATE_LIMIT_SALT` (≥32),
`RESEND_API_KEY` + remitente verificado (`AUTH_EMAIL_FROM` o
`RESEND_EMAIL_DOMAIN`). Opcionales por función: ORCID
(`ORCID_CLIENT_ID/SECRET/REDIRECT_URI/TOKEN_ENCRYPTION_KEY`), Stripe
(monetización gated, apagada), claves MSR/TAMV Pass/federación según
`.env.example`. Además: aprobar política de retención para eliminación de
cuenta, decidir dominio canónico y confirmar si el proyecto Vercel visible
es el de producción o existe otro equipo/proyecto.
