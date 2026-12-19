# Database migrations and integrity

## Contract

- Migrations are forward-only, versioned SQL files named `NNNN_description.sql` in `migrations/`.
- Never edit a migration after it has been applied. The runner stores the SHA-256 digest and refuses to rerun a file whose content changed.
- Generate a read-only plan with `pnpm db:migrate:plan`; apply only with `pnpm db:migrate:apply --plan-digest DIGEST_DEL_PLAN` from a trusted operator environment. CI and application startup must not mutate production schema automatically.
- The repository inventory is not a live database status. Only a fresh plan against the explicitly identified database can establish which migrations are pending.
- The runner uses a PostgreSQL advisory lock and a transaction per migration. It logs filenames and safe status only; it does not print DATABASE_URL.
- Keep a tested backup and a reviewed rollback/recovery plan before any production migration.

## Inventario del directorio de migraciones

Este inventario se contrasta con los archivos versionados del directorio `migrations/`. El prefijo numérico no es una clave única perfecta en el historial legado: las colisiones enumeradas abajo son excepciones conocidas, no un patrón permitido para archivos nuevos.

| Prefijo | Archivo |
|---|---|
| 0000 | `0000_familiar_speedball.sql` |
| 0001 | `0001_integrity_indexes.sql` |
| 0002 | `0002_public_query_indexes.sql` |
| 0003 | `0003_memberships_billing.sql` |
| 0004 | `0004_public_rate_limits.sql` |
| 0005 | `0005_lgs_audit_events.sql` |
| 0006 | `0006_stripe_checkout_ordering.sql` |
| 0007 | `0007_hcu_run_reservations.sql` |
| 0008 | `0008_collaboration_governance.sql` |
| 0009 | `0009_ambiguous_write_recovery.sql` |
| 0010 | `0010_account_policy_consents.sql` |
| 0011 | `0011_social_relay_publications.sql` |
| 0012 | `0012_community_forum.sql` |
| 0013 | `0013_msr_v2_transactional.sql` |
| 0014 | `0014_isabella_native_ml_registry.sql` |
| 0015 | `0015_msr_gasless_checkpoints.sql` |
| 0016 | `0016_community_forum_moderation.sql` |
| 0016 | `0016_orcid_oauth.sql` |
| 0017 | `0017_encyclopedia_private_content.sql` |
| 0017 | `0017_forum_moderation_audit.sql` |
| 0018 | `0018_forum_moderation_audit_compatibility.sql` |
| 0019 | `0019_ai_usage_billing_controls.sql` |
| 0020 | `0020_forum_reports.sql` |
| 0021 | `0021_forum_attachments.sql` |
| 0022 | `0022_web_vitals.sql` |
| 0023 | `0023_orcid_repository.sql` |
| 0024 | `0024_forum_reactions.sql` |
| 0025 | `0025_evolution_engine.sql` |
| 0026 | `0026_forum_notifications.sql` |
| 0027 | `0027_pat_anchor_bridge.sql` |
| 0028 | `0028_pat_compliance.sql` |
| 0029 | `0029_pat_map_corpus_binding.sql` |
| 0030 | `0030_community_membership.sql` |
| 0031 | `0031_forum_community_features.sql` |
| 0031 | `0031_isabella_ml_training_consents.sql` |
| 0032 | `0032_msr_federated_quorum.sql` |
| 0033 | `0033_msr_v2_token_oracle.sql` |
| 0034 | `0034_membership_price_ladder.sql` |
| 0035 | `0035_msr_v2_hwm_heads.sql` |
| 0036 | `0036_msr_v2_lane_semantics.sql` |
| 0037 | `0037_msr_v2_hwm_attestation_index.sql` |
| 0038 | `0038_msr_v2_lane_bound_votes.sql` |
| 0039 | `0039_msr_f_bookpi_outbox.sql` |
| 0040 | `0040_bookpi_actor_scoped_ledger.sql` |
| 0041 | `0041_bookpi_actor_scoped_chain_validation.sql` |
| 0042 | `0042_msr_f_bookpi_outbox_crash_recovery.sql` |
| 0043 | `0043_bookpi_actor_chain_sequence_canonical_validation.sql` |
| 0044 | `0044_msr_v2_persist_certificate_body.sql` |
| 0045 | `0045_muo_tamv_runtime.sql` |
| 0046 | `0046_msr_outbox_delivery_leases.sql` |
| 0047 | `0047_tamv_heptafederation_runtime.sql` |
| 0048 | `0048_citemesh_native_media_mesh.sql` |
| 0048 | `0048_notification_preferences_email_outbox.sql` |
| 0049 | `0049_tamv_federation_node_capabilities.sql` |
| 0050 | `0050_creator_marketplace.sql` |
| 0051 | `0051_agent_sessions.sql` |
| 0052 | `0052_msr_receipts_authorized_state.sql` |
| 0053 | `0053_msr_retention_audit.sql` |
| 0054 | `0054_isabella_mlops_governance.sql` |

**Precaución de compatibilidad:** antes de aplicar cualquier plan a una base compartida, inspecciona `public.tamv_schema_migrations`. Si un entorno externo registró manualmente el antiguo nombre `0014_msr_gasless_checkpoints.sql`, no elimines ni edites su registro para forzar una ejecución. Detén el despliegue y realiza una reconciliación de historial aprobada, respaldada y comprobada. No se ejecuta ni se recomienda ejecutar ninguna migración contra producción como parte de la sanitización documental.

Se añadió una prueba de regresión para cargar el directorio real `migrations/` y comprobar que los identificadores numéricos sean únicos, además de las pruebas unitarias del contrato del plan.

## Colisiones legadas documentadas (0016, 0017, 0031 y 0048)

Cuatro prefijos aparecen en dos archivos cada uno. Estas colisiones son deuda histórica, no un patrón permitido para nuevas migraciones. Los nombres existentes se conservan porque el migrador registra cada archivo por nombre y SHA-256; renombrar una migración ya aplicada la haría parecer pendiente. La lista canónica vive en `DOCUMENTED_LEGACY_COLLISIONS` (`scripts/db-migration-contract.mjs`) y la comparten el migrador, la auditoría y las pruebas. Cualquier colisión no listada —incluida una tercera migración que reutilice uno de estos prefijos— sigue siendo de severidad alta y bloquea `--strict`. Las migraciones nuevas deben usar prefijos únicos posteriores al máximo existente.

- `0016_community_forum_moderation.sql` y `0016_orcid_oauth.sql`
- `0017_encyclopedia_private_content.sql` y `0017_forum_moderation_audit.sql`
- `0031_forum_community_features.sql` y `0031_isabella_ml_training_consents.sql`
- `0048_citemesh_native_media_mesh.sql` y `0048_notification_preferences_email_outbox.sql`

Reconciliar la línea base de la base compartida (cuáles nombres están registrados) requiere inspeccionar `public.tamv_schema_migrations` en cada entorno. Hasta entonces, no se renombran ni se reordenan estos archivos.

**Nota de reparación 0048 CITEMESH (2026-12-18):** el archivo `0048_citemesh_native_media_mesh.sql` contenido en `main` estaba sintácticamente corrupto (fragmentos duplicados y una cadena sin cerrar), por lo que no podía aplicarse con éxito en PostgreSQL. Se corrigió su contenido conservando nombre e identidad de secuencia; la colisión 0048 quedó registrada en `DOCUMENTED_LEGACY_COLLISIONS` en lugar de renumerar el archivo. Antes de aplicar el plan, comprueba en `public.tamv_schema_migrations` que ningún entorno haya registrado manualmente `0048_citemesh_native_media_mesh.sql` con un SHA-256 distinto: si existe esa fila, detén el despliegue y reconcilia el historial con respaldo aprobado.

## Community forum moderation

See [`docs/architecture/community-forum-moderation.md`](../architecture/community-forum-moderation.md) for the permission model, audit trail, migration ordering and verification gates. Migration `0016_community_forum_moderation.sql` is additive and defaults existing topics and replies to `visible`; it must be applied and verified before deploying code that queries the new columns.

## Read-only preflight

Run `pnpm db:preflight` against the intended database before any migration. It verifies required table/column presence and reports orphan/duplicate counts without printing row contents or changing data. Use `pnpm db:preflight -- --strict` to return a failing exit code when integrity findings exist. A non-strict run is diagnostic only; warnings still require review.

## First migration

`0001_integrity_indexes.sql` adds non-unique indexes to improve owner-scoped queries, evidence version lookup, event history, appeals and HCU run retrieval. It does not delete, rewrite or validate existing data. It assumes the tables/columns in the current Drizzle schema already exist; it is not an initial schema bootstrap.

## Second migration

`0002_public_query_indexes.sql` adds indexes for public research-topic/project/publication listings, researcher directory reads, HCU graph queries, and topic-scoped proposal/interest lookups. It is additive and does not add constraints or rewrite rows. Apply it through the same strict-preflight migration runner only after a backup/restore rehearsal and query-plan review on a disposable database.

## Third migration

`0003_memberships_billing.sql` adds membership subscriptions, signed-webhook event ledger, and member course progress tables with plan/status/currency/terms checks. It is additive and does not enable live billing by itself.

## Fourth migration

`0004_public_rate_limits.sql` adds `public.tamv_rate_limit_counters` with a `(bucket, window_start_ms)` primary key so the shared limiter increments atomically across instances. Bucket identifiers use **HMAC-SHA-256** with the secret `TAMV_RATE_LIMIT_SALT`; the salt must be unique per environment, secret, high-entropy and at least 32 characters. There is no default/fallback salt. Raw IP addresses are not persisted.

**Deployment ordering is mandatory:** before deploying a build to Vercel production (where the shared limiter is enabled automatically unless deliberately disabled) or setting `TAMV_RATE_LIMIT_ENABLED=true` elsewhere, verify the intended database and then run `pnpm db:preflight`, `pnpm db:migrate:plan`, `pnpm db:migrate:apply --plan-digest DIGEST_DEL_PLAN`, and `pnpm db:preflight` again from the trusted operator environment. Take and verify a recoverable backup first. The migration must be applied only through `scripts/db-migrate.mjs`, which enforces the repository's preflight, advisory lock, transaction, and SHA-256 checksum safeguards. Do not apply the SQL manually. A missing migration or missing/weak salt causes the limiter to fail closed and protected routes can return HTTP 503; that is an operational block, not a reason to silently bypass the limiter.

## 0008 — gobernanza de colaboración (creada, no aplicada)

`0008_collaboration_governance.sql` existe en el repositorio, pero **no está aplicada**. Crea once tablas: proyectos, colaboradores, aceptaciones CLA, concesiones, contribuciones, revisiones, migraciones, promociones, eventos, eventos de webhook y estados OAuth.

La siembra inserta nueve proyectos sólo cuando se ejecuta la migración. Isabella Terminus V6 queda en `pilot`; Método 4L, Aegis, RDM Digital, Atlas TAMV, Litle, Xclusive, TAMV Intelligence Creator y Play and Go quedan en `paused`.

La migración impone `security_review_required = true` y `tjg_scan_required = true` mediante CHECK. Un propietario de proyecto no puede desactivarlos. También restringe `did` al formato interno `did:tamv:collab:<id>`; no es un método DID registrado ante W3C.

Los triggers append-only se limitan a `collaborator_cla_acceptances` y `collaboration_events`. Las demás tablas conservan operaciones de actualización autorizadas. La hash-chain detecta alteraciones dentro de la secuencia consultada; no prueba autoría, verdad, firma externa ni anclaje externo.

Para aplicarla, generar primero `pnpm db:migrate:plan` y después ejecutar `pnpm db:migrate:apply --plan-digest DIGEST_DEL_PLAN` en un entorno autorizado. El plan debe mostrar `0008` como pendiente antes y aplicada después.

**Preflight:** `pnpm db:preflight` sigue siendo el perfil previo a la migración y no exige las tablas de `0008`. Después de aplicarla, ejecutar `pnpm db:preflight:0008` (equivalente a `pnpm db:preflight -- --strict --expect-0008`) comprueba, en modo de sólo lectura, la presencia de las once tablas y sus columnas críticas. No lee filas de siembra, nombres de proyectos ni contenido de CLA; no prueba constraints, triggers, datos ni despliegue. Deben comprobarse también el tracker, el plan posterior y la respuesta de `GET /api/v1/collaboration/projects`.

Las APIs de migración y promoción sólo registran evidencia. No ejecutan SQL ni despliegan infraestructura.

## Important limitation

The repository did not contain a verified migration history at the time of this audit. Before running the migration against any shared database:

1. Confirm the database and environment are correct.
2. Compare actual table/column names against `lib/db/schema.ts`.
3. Take a recoverable backup and verify a restore to a disposable database.
4. Apply the migration to a disposable copy and test key queries.
5. Record the operator, commit SHA, database environment and result.

Foreign keys and unique constraints are intentionally not introduced until duplicate/orphan checks and deletion/retention semantics have been reviewed. A follow-up migration should add them using a documented cleanup plan and, where appropriate, PostgreSQL `NOT VALID` constraints followed by explicit validation.

## Recovery

Do not delete rows from `tamv_schema_migrations` to force a rerun. If a migration fails, inspect its exact error and database state, repair forward with a new migration when possible, and use the provider's verified restore process for data corruption. Indexes from migration 0001 can be removed individually with reviewed `DROP INDEX CONCURRENTLY` operations outside a transaction if rollback is necessary.

## Required next constraints

After data profiling and integration tests, evaluate:
- unique researcher profile per user;
- foreign keys for user-owned proposals, evidence, reviews, appeals, interests and simulation runs;
- unique proposal evidence version per proposal and owner;
- one active appeal per proposal;
- check constraints for role/status/visibility and bounded simulation fields.

Do not enable these constraints until the data has been checked and the account deletion/retention policy is explicit.


## Migration 0017 — private encyclopedia content (pending environment application)

`migrations/0017_encyclopedia_private_content.sql` creates the private editorial corpus in PostgreSQL, separate from public Git Markdown files. It defines draft/published/withdrawn states, individual/enterprise tiers, versioning, source URL and license metadata, and a rights-confirmation attestation. The database constraint rejects a published record unless the publication timestamp and rights confirmation timestamp are present.

The file is part of the repository's migration plan; **this documentation does not mean it has been applied to staging or production**. Run `pnpm db:migrate` to generate a read-only plan against the intended `DATABASE_URL`, review the database identity and plan digest, take/verify a recoverable backup, then apply only with the exact digest from that fresh plan. Run the plan again afterward and retain the output.

## Verificación local de 0022 y 0023 (2026-12-07, base desechable)

Docker Desktop está instalado en el equipo de trabajo, pero WSL2 no puede iniciar porque la virtualización está deshabilitada en la BIOS/UEFI; por eso no se usaron contenedores. La prueba se hizo con PostgreSQL 18.7 efímero (binarios de `embedded-postgres`) escuchando solo en `127.0.0.1:55432`.

- Base `tamv`: esquema reconstruido desde `lib/db/schema.ts` en `f2b7732` (sin las tablas de 0022/0023) y tracker sembrado para 0001–0021. **Esto no es el historial de producción**: es una línea base desechable para probar las migraciones pendientes.
- `db:migrate` mostró `23 already applied; 2 pending` y un digest. `db:migrate:apply --plan-digest …` aplicó `0022_web_vitals.sql` y `0023_orcid_repository.sql` dentro de transacción.
- Después: plan con `0 pending` y preflight estricto sin hallazgos.
- Comportamiento comprobado: rechazo de `orcid_work_syncs` en `synced` sin `put_code`, ORCID inválido, token de invitación sin hash SHA-256, invitación `authenticated` sin ORCID, operación desconocida en `orcid_api_events`, métrica Web Vitals desconocida y `path` con query string. La vista `web_vitals_p75_28d` agregó una muestra insertada.
- Exportación/importación lógica: 8 tablas exportadas a JSON (incluye `tamv_schema_migrations`) e importadas en una segunda base `tamv_import` que replicó el plan. Conteos y SHA-256 de filas coinciden, ignorando `applied_at` porque la segunda base reaplicó el plan. No es un respaldo físico `pg_dump`.

**Producción no fue modificada.** La CLI de Vercel no entrega las variables sensibles (`DATABASE_URL`) a `vercel env run`, así que el plan real sigue pendiente. Antes de aplicar en producción hacen falta un respaldo restaurable verificado, un plan fresco con digest y una ventana de mantenimiento.

## Bootstrap de una base vacía — flujo canónico

Para crear una base nueva, utiliza:

```bash
pnpm db:bootstrap
```

El comando delega al planificador y ejecutor canónico de `scripts/db-migrate.mjs`; no aplica DDL por una ruta paralela. El flujo:

1. Exige `DATABASE_URL` y genera un plan de sólo lectura.
2. Extrae el digest SHA-256 del plan; si falta o no es único, se detiene sin aplicar cambios.
3. Ejecuta el migrador con `--apply --bootstrap-only --plan-digest DIGEST`.
4. El migrador adquiere el advisory lock, vuelve a calcular el plan y valida el digest contra la base y los archivos actuales.
5. Bajo ese bloqueo, sólo permite el modo bootstrap cuando no existe `public.tamv_schema_migrations`, el esquema `public` no contiene tablas de aplicación y está presente la migración inmutable `0000_familiar_speedball.sql`.
6. Aplica cada migración en su propia transacción, registra el nombre y SHA-256 y verifica el ledger y el preflight estricto posterior.

**Corrección importante:** la versión anterior de `scripts/db-bootstrap.mjs` ejecutaba `database/base-schema.sql` y después todas las migraciones. Se verificó que el snapshot de esquema comparte 21 nombres de tabla con `0000_familiar_speedball.sql`; esa combinación podía fallar por tablas duplicadas. El bootstrap ya no ejecuta el snapshot. `database/base-schema.sql` queda como artefacto de comparación de esquema y no debe ejecutarse junto con las migraciones.

Para una base existente, no utilices el modo bootstrap. Ejecuta `pnpm db:migrate`, revisa identidad, archivos pendientes, hashes y digest; luego aplica sólo con el digest revisado mediante `pnpm db:migrate:apply --plan-digest DIGEST_DEL_PLAN`. Si el esquema existente no tiene ledger, el runner se detiene y requiere una reconciliación de línea base aprobada.

**Evidencia histórica, no evidencia del flujo actual:** el registro del 2026-12-08 describe una prueba desechable que creó el esquema con `drizzle-kit push`, sembró el ledger y aplicó 27 migraciones manualmente. Esa receta no ejecutó el wrapper `pnpm db:bootstrap` y no debe presentarse como prueba de ese comando. La nueva prueba de integración CI ejecuta el bootstrap canónico contra PostgreSQL desechable y después verifica que la segunda planificación tenga cero pendientes; hasta que esa ejecución termine, el resultado de CI permanece pendiente.

**No se afirma que una migración haya sido aplicada a producción.** Antes de modificar una base compartida, exige un respaldo restaurable, un plan revisado y autorización del operador. Nunca marques migraciones como aplicadas sin verificar que su efecto real existe en el esquema.

## Isabella MLOps governance - migration 0054

Migration `0054_isabella_mlops_governance.sql` is the additive governance plane for Isabella native ML, adapted from the supplied `0055` draft to the repository's canonical `migrations/` directory and next unused sequence (`0054`, after `0053`). It creates `isabella_models`, `isabella_aibom_manifests`, `isabella_drift_events`, `isabella_ml_jobs` and `isabella_cryptographic_receipts`, with check constraints, partial unique indexes, tenant-independent model lifecycle fields and an append-only trigger on the receipts table.

The migrator already wraps each file in its own transaction, so `0054` intentionally contains no top-level `BEGIN`/`COMMIT` pair. The supplied `drizzle/migrations/0055_isabella_mlops_governance.sql` path was not used because the repository contract only reads `migrations/` and requires unique sequence prefixes. The existing `isabella_ml_models` and `isabella_ml_training_consents` tables (0014/0031) are preserved separately; `0054` neither renames nor mutates them.

The migration has been validated by static contract tests only. It has **not** been applied to a shared or production database. As above, use the reviewed plan/digest flow and a restorable backup before applying it.

## Isabella MLOps runtime state - migration 0055

Migration `0055_isabella_runtime_state.sql` is the additive companion to `0054_isabella_mlops_governance.sql`, adapted from the supplied `drizzle/migrations/0056_isabella_runtime_state.sql` draft to the canonical `migrations/` directory and the next unused sequence prefix (`0055`, after `0054`). It creates:

- `isabella_replay_nonces` with primary key `(scope, nonce)` for single-use actor assertions and signed federation heartbeats; cleanup may delete rows older than one day.
- `isabella_federation_state` with primary key `federation` restricted to `F1..F7`, storing `last_verified_at`, `last_seq`, `operational` and `updated_at` for the heartbeat liveness state machine.

Indexes, check constraints (`scope`/`nonce` non-empty, federation id pattern, non-negative sequence) and comments are included. The file has no top-level `BEGIN`/`COMMIT` pair because the canonical migrator wraps each migration in its own transaction; it is idempotent and additive. A row in `isabella_federation_state` is only the last verified signed heartbeat recorded by the server, not proof of a live node or of an operational federation.

Like `0054`, this migration is covered by static contract tests only and has **not** been applied to a shared or production database. Application requires the reviewed plan/digest flow and a restorable backup. The Drizzle mirror lives in `lib/db/schema/isabella-runtime.ts` and is registered in `lib/db/index.ts`.

## Isabella ML training consent authority - migration 0031

Migration `0031_isabella_ml_training_consents.sql` adds a server-side grant registry bound to the consent reference, territory, dataset ID, purpose and canonical SHA-256 of the exact training payload. A grant also records the SHA-256 of the retained consent evidence, verifier identity, grant time, optional expiry and revocation state.

The training endpoint checks for a matching active grant **before** invoking the training algorithm. Missing, expired, revoked, out-of-scope or hash-mismatched grants are rejected. The table has no public write endpoint; records must be provisioned by an authorized, audited operator process. A string supplied by the client is not itself proof of consent.

The migration has been committed to the working branch but has **not** been confirmed applied to any shared or production database. Use the normal read-only migration plan, inspect database identity and digest, confirm a restorable backup, apply only with the exact reviewed digest, and verify the post-apply plan. Do not enable ML training in production until the grant-provisioning workflow and its access controls are reviewed.
