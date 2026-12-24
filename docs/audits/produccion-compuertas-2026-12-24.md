# Producción y compuertas — Lote 3+4 — 24 dic 2026

Repo `AnubisVillasenor1/desarrollo-tamv-online-network`, `main`
`b092a0950752` reverificado por conector GitHub (cuenta
`AnubisVillasenor1`). Worktree propio
`~/workspace/repos/tamv-lote34-2026-12-24`, rama
`feat/produccion-compuertas-2026-12-24`, PR #90, commit remoto `de205cf`.
README intacto byte a byte (diff 0). METAVERSO TAMV, 7 federaciones,
UTAMV sin RVOE, CROWN V=VALIDITY no aprobado, monetización gated.
Producción funcional completa NO afirmada.

## Rúbricas separadas (sin mezclar)

- Construido (inventario): 43/57 funciones construidas según registro
  (8 e2e + 18 tested + 17 external); con reclasificación por evidencia
  (BookPI runtime cableado #88, correo Resend cableado) serían 45/57
  construidas, 6 parciales, 6 ausentes reales + push. El registro no se
  editó porque genera la tabla del README.
- Readiness verificado (scorecard del repo): 65/100 verificado,
  15 declarado, 20 desconocido. No re-medido en este lote.
- Despliegue verificado: 0/8 compuertas completas, 2/8 parciales
  (proyecto Vercel enlazado y superficie pública servida). SHA servido
  `f059f70` ≠ candidato `b092a09`; readiness 503 sin BD.

## Inventario clasificado (57 funciones, 96 páginas, 220 APIs)

- Funcional conectado (26): 8 e2e (foro publicar/moderar/exportar,
  cuentas, Isabella local, Nanolize, páginas públicas, bootstrap BD) +
  18 tested (incorporación, recuperación, búsqueda, gobernanza, SVP,
  ILWP, investigación, enciclopedia, MSR v2, PAT, logros, HCU, archivo,
  Atlas vivo, orquestador, TINA, motor cognitivo).
- No conectado / external (17+2): chat generativo, guía, ML/MLOps (9),
  ORCID, alphaXiv, GitHub colaboración, TAMV Pass, Stripe desactivado;
  más BookPI (runtime PostgreSQL cableado, falta BD+migración 0065
  aplicada) y correo de notificaciones (despachador Resend fail-closed,
  falta `RESEND_API_KEY`+remitente). Todos fail-closed sin config.
- Parcial (6): Social Relay (publicaciones con hash canónico, sin
  publicación externa automática), motor de evolución (owner corregido
  en este lote), MSR-F votos/certificados, MSR-F HWM, estado federativo
  F1–F7, Atlas Cognitivo (hipergrafo sin validación e2e).
- Missing (6+push): eliminación real de cuenta (endpoint fail-closed
  nuevo, ver abajo), modelo de lenguaje propio, emisión DOI, anclaje
  externo con sello de tiempo, criptografía poscuántica, federación
  distribuida/Kafka/Kubernetes, notificaciones push (sin VAPID).
- Roto encontrado: test BookPI/TINA con `SyntaxError` en main (await en
  callback no-async) — corregido; defaults del motor de evolución al
  espejo `OsoPanda1` — corregidos a `AnubisVillasenor1`; readiness de
  producción 503; SHA servido atrasado un commit.
- Placeholder/declarado honesto: Nexus 11 módulos (6 parciales,
  5 declarados, 7 federaciones, 4 espacios, sin participantes
  inventados); marketplace con cobro gated; Banco/Universidad de la
  fuente Nexus son demostraciones, no servicios.
- Superado: registro funcional en BookPI/correo; snapshot de gates del
  15 dic; evidencia D8 `b062e18` del 4 dic; 76 enlaces
  `github.com/OsoPanda1/desarrollo-tamv-online-network` apuntan al
  espejo público estancado el 2 dic (no 404, pero no es el canónico;
  no se editaron en masa por colisión con otros lotes y URIs de
  procedencia históricas); 6 HIGH del auditor funcional son falsos
  positivos de evidencia (directorios sin `route.ts` directo:
  account, orcid, collaboration, tamv-pass, billing, social-relay —
  las rutas hijas existen).
- Comunidad/foro/Nexus, notificaciones in-app con política adaptativa,
  Isabella, MSR/BookPI/CROWN: presentes y testeados según arriba;
  `services/isabella` vendored drift-gated no tocado.

Tests ejecutados en este lote: 43/43 acotados en verde
(account-erasure-gate, audit-account-erasure, evolution hardening,
functional-status, audit-functional-inventory, notification mail,
social-relay, community-nexus, forum notifications). BookPI/TINA:
sintaxis corregida y verificada con `node --check`; ejecución completa
requiere `node_modules` (zod), ausente local sin pnpm — lo verifica CI.
Env-check en verde: 229 documentadas, 207 leídas, 0 sin documentar,
0 duplicadas, sin valores reales en `.env.example`.

## Cableados/correcciones del lote (PR #90, 9 archivos)

1. `DELETE /api/account/delete` + `lib/account-erasure-gate.ts`:
   autenticado, mismo origen, rate-limit, 409
   `BLOCKED_PENDING_ERASURE_POLICY` con bloqueos exactos; no borra
   datos. Preflight ahora: endpoint present, decisión sigue BLOCKED
   (142 FK, 43 RESTRICT).
2. Fix `async` en test BookPI/TINA.
3. Owner canónico `AnubisVillasenor1` en 3 rutas de evolución y
   `.env.example` (`GITHUB_OWNER`).
4. `docs/production/production-gates-2026-12-24.md` con compuertas.
Eliminaciones: ninguna. Regla de código muerto respetada (conectar,
no eliminar).

## Compuertas de despliegue (0/8 completas, 2/8 parciales)

1. Proyecto Vercel/SHA: parcial. Cuenta conectada ve 1 equipo
   (`tamvonlinenetwork-7731s-projects`, hobby) y 1 proyecto
   `auditoria-y-codigo-del-repo-tamv` enlazado al repo canónico;
   despliegue production READY `dpl_9iEsLsS852jy1AfmgjEC2RnEG79C`
   sirviendo `f059f70`. Falta desplegar el SHA candidato y confirmar
   que este proyecto es el de producción (el dominio
   `desarrollo-tamv-online-network.vercel.app` sirve el mismo SHA).
2. CI verde candidato: pendiente del lote CI base / PR #90.
3. BD destino: bloqueada, readiness 503 `not_ready` sin BD; faltan
   preflight, migraciones hasta 0065 y backup previo.
4. Secretos productivos: bloqueada, solo Edwin.
5. Smoke staging: bloqueada, sin staging identificado.
6. Smoke producción: parcial 10/11 (liveness y 8 páginas 200);
   `--require-ready` imposible hoy.
7. Restore drill: bloqueada sin BD.
8. Alertas/rollback: parcial, existe rollback candidate en Vercel;
   sin alerta probada ni simulacro medido.

## Lista exacta para Edwin

En Vercel → `auditoria-y-codigo-del-repo-tamv` → Settings →
Environment Variables (Production y Preview; valores solo ahí, nunca
en chat ni repo): `DATABASE_URL`, `BETTER_AUTH_SECRET` (≥32),
`BETTER_AUTH_URL`, `TAMV_RATE_LIMIT_SALT` (≥32), `RESEND_API_KEY` +
`AUTH_EMAIL_FROM` verificado o `RESEND_EMAIL_DOMAIN`. Por función:
ORCID (4 vars), Stripe solo si aprueba monetización con revisión
jurídica/fiscal, claves MSR v2/TAMV Pass/federación según
`.env.example`. Decisiones: confirmar proyecto/dominio canónico de
producción, aprobar política de retención (eliminación de cuenta),
precios y comisión marketplace/OpenCode, proveedor de pago.
Con BD+secretos: preflight → migraciones 0065 → smoke staging →
despliegue candidato → `deploy:verify --require-ready` → restore
drill → alerta de prueba → simulacro rollback.

## Estado CI PR #90 (24 dic, corte posterior)

Checks: failure. Vercel `auditoria-y-codigo-del-repo-tamv` y
`tamv-online-open-science`: deployment rate limited, retry in 24 hours.
RWX `ci.yml (pull request)`: failed in 40s (logs no inspeccionados;
base heredada en rojo documentada en auditoría). Vercel
`desarrollo-tamv-online-network`: success por Ignored Build Step.
Fusión NO ejecutada: regla nunca en rojo. Bloqueo exacto: CI base
verde (lote paralelo) + fin del rate-limit Vercel o plan Pro decidido
por Edwin; entonces re-correr checks y fusionar #90.
