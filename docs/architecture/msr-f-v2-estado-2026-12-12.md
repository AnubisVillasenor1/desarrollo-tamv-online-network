# MSR-F v2 · estado de evidencia (2026-12-12)

Este documento separa lo que se ejecutó en este checkout de lo que solo está
especificado o importado. No es una auditoría externa ni una certificación.

## Etiquetas

| Etiqueta | Significado |
|---|---|
| **TESTED** | Hay código en el repositorio y una prueba ejecutada en este checkout que lo cubre. |
| **DRAFT** | Hay código y diseño, pero la prueba contra el entorno real (PostgreSQL, hardware, red) no se ejecutó aquí. |
| **SPECIFIED** | Solo existe especificación, afirmación del autor o diseño; no hay código ejecutado que lo respalde. |

## Artefactos y estado

| Artefacto | Ubicación | Evidencia | Estado |
|---|---|---|---|
| Certificados de quórum, firmas listadas y HLC | `lib/msr/v2/receipt.ts` | `tests/msr-v2-federated.test.mjs` contra 7 vectores generados por `tests/msr/v2/verify-reference.py` | **TESTED** (offline) |
| Merkle federado con separación de dominio | `lib/msr/v2/receipt.ts` | Vector `merkle` del mismo archivo | **TESTED** (offline) |
| Migración de quórum federado y voto bloqueado | `migrations/0032_msr_federated_quorum.sql` | Invariantes SQL verificados por texto en `tests/msr-v2-federated.test.mjs`; no ejecutada contra PostgreSQL | **DRAFT** |
| Oráculo local de tokens | `lib/msr/v2/token-oracle.ts`, `migrations/0033_msr_v2_token_oracle.sql` | `tests/msr-v2-token-oracle.test.mjs` (almacén en memoria + invariantes SQL) | **TESTED** (lógica); adaptador PostgreSQL **DRAFT** |
| Marcas de agua atestiguadas (anti-rollback) | `lib/msr/v2/watermark.ts`, tabla `msr_v2_hwm_attestations` (0032) | `tests/msr-v2-watermark.test.mjs` con claves Ed25519 generadas | **TESTED** (verificación); persistencia real **DRAFT** |
| Diario del borde | `edge/msr-f/` | `test/test_journal.c` compilado con Zig 0.14.1 (`zig cc -O2 -Wall -Wextra -Werror`) y ejecutado en host | **TESTED** (host); Zephyr y hardware **DRAFT** |
| Protocolo de votación entre nodos | — | No hay implementación | **SPECIFIED** |
| Reconfiguración de membresía entre épocas | Esquema 0032 | No hay flujo de certificación de época nuevo probado | **SPECIFIED** |
| Verificación poscuántica (ML-DSA/Falcon) | — | El verificador solo acepta Ed25519; ML-DSA-44 no cabe en 64 bytes | **SPECIFIED** |
| Anclaje externo, testigos independientes, consenso BFT | — | Fuera de alcance de esta evolución | **SPECIFIED** |

## Decisiones de integración

1. **0029 no se aplica.** El paquete traía un esquema «definitivo» que definía
   `msr_v2_receipt_edges` con `token_id` obligatorio y una FK a certificados, y
   `msr_v2_quorum_certs` con una clave única distinta. La migración 0032 ya
   integrada en `main` define otra forma incompatible. Aplicar ambas en secuencia
   dejaría un esquema ambiguo. Se conserva 0032 como fuente de verdad y 0033 es
   aditiva sobre ella.
2. **0030 del paquete pasa a 0032.** El prefijo 0030 ya estaba ocupado por
   `0030_community_membership.sql`; la integración previa renumeró el quórum
   federado a 0032.
3. **El oráculo no escribe aristas certificadas.** Sus reservas viven en
   `msr_v2_oracle_reservations`. La arista definitiva sigue siendo
   `msr_v2_receipt_edges` y exige certificado de quórum. Así el oráculo no puede
   fabricar finalidad.
4. **El oráculo no es fuente de verdad.** La propiedad k=1 depende del voto
   bloqueado (`msr_v2_votes`), no de la tabla de tokens.
5. **La marca de agua se guarda fuera del almacén restaurable.** La tabla
   `msr_v2_hwm_attestations` sola no impide restaurar un respaldo; el verificador
   compara la cabeza local con atestaciones firmadas por un umbral de validadores
   distintos y devuelve N5 ante rollback o equivocación.
6. **El diario C se compila con Zig en revisión, no en CI.** GitHub Actions sigue
   bloqueada por facturación. El host test se ejecutó aquí con Zig 0.14.1
   (`-O2 -Wall -Wextra -Werror`) y pasó. La prueba usaba `assert()`, que
   desaparece con `NDEBUG`; se sustituyó por `CHECK()` para que el resultado no
   pueda ser un no-op silencioso. El enlace Zephyr y el hardware siguen sin
   probar.

## Verificación ejecutada en este checkout

```bash
node --experimental-strip-types --test \
  tests/msr-v2-token-oracle.test.mjs \
  tests/msr-v2-watermark.test.mjs \
  tests/db-migration-contract.test.mjs
# Pruebas enfocadas de oráculo, marcas de agua y contrato de migraciones: todas pasan
```

La suite completa `npm test`, `npm run typecheck`, `npm run presentation:check` y
`npm run build` se ejecutan antes del commit; sus resultados se registran en el
mensaje de commit y en la conversación de entrega.

## No ejecutado / bloqueos

- Migraciones 0032 y 0033 contra PostgreSQL real: falta `DATABASE_URL` y un
  respaldo restaurable. El plan de migraciones es de solo lectura y exige identidad,
  pendientes y digest fresco.
- Diario C compilado: el host test pasa con Zig 0.14.1, pero Zephyr/LittleFS y
  hardware no se probaron, y no hay ensayo de corte de energía.
- Firma del borde: Mbed TLS integrado en Zephyr no implementa Ed25519.
- CI remota: las ejecuciones de GitHub Actions están bloqueadas por facturación.
  `pnpm audit` no reporta vulnerabilidades conocidas con el lock actual
  (2026-12-12); el aviso previo de Dependabot no se pudo reproducir aquí.
- Votación entre nodos, reconfiguración de membresía, algoritmos poscuánticos y
  consenso distribuido: no implementados. Inventar consenso propio sería de alto
  riesgo; se recomienda una capa probada (Raft/Paxos) y limitar MSR-F a recibos.

## Reproducir

```bash
npm test
npm run typecheck
npm run presentation:check
npm run build
# Solo si existe un PostgreSQL desechable y un respaldo verificado:
# DATABASE_URL=... pnpm db:migrate            # plan de solo lectura
# DATABASE_URL=... pnpm db:migrate:apply -- --plan-digest=<digest>
```
