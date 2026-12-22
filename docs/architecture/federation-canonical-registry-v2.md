# Registro federativo canónico v2 y adaptadores de taxonomías divergentes

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:9c9dafdfe40c32bf6965edc5a399282bba5e05a98aaf76aab0563ffe49124671 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:fd0585b6141b808c952d22555d5abeb0aa2195797357d6ff423e3a9d17aee95b -->

**Vigente desde:** 2026-12-22 · **Perfil:** `tamv-hepta-operational-v2` · **Versión del perfil:** 2.0.0 · **Revisión del registro:** 2

Revisión 2: `sha256:e109a838a8cd2ea3452328a5dffbf0911c6a81dc5ce310cca3c28409d86c6045`.
F4 registra la procedencia de ORION local, adaptada de [Isabella-V6-TINA](https://github.com/OsoPanda1/Isabella-V6-TINA/tree/8dddc96d1cfe1fff04a5ae8f36570664eb3f3d35/src) bajo MIT (ver NOTICE). El cargador y la evaluación comprueban las secciones del corpus v2. POST /api/isabella/search y POST /api/v1/isabella/orion/search devuelven provenance con fuentes únicas, estado E0_UNVERIFIED o E1_SOURCE_FOUND y grantsAuthority=false. Los hashes de archivo proceden del manifiesto local. No acreditan la veracidad del texto, independencia de fuentes, autorización ni ejecución federada. El servicio local no requiere nuevas credenciales. No se habilitan tareas adicionales en F4 o F5.

F5 registra [Isabella Guardian](https://github.com/OsoPanda1/visitarealdelmonte/blob/79c6189b121f087cc5c8005835afeef354c93b76/src/core/ai/isabella-guardian.ts) (MIT). POST /api/v1/isabella/kernel/aesthetic usa la autenticación interna ISA-API. Con metrics.load (cpuLoad de 0 a 1, requestPerSecond no negativo y latencyP95 en ms), devuelve guardian.mode, recommendations y grantsAuthority=false. Las recomendaciones se basan en datos declarados por el cliente. No cambian límites, cachés ni permisos. El planificador exige un nivel de riesgo explícito; rechaza niveles desconocidos y nodos duplicados.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->
**Estado de esta implementación:** código, configuración, validador y pruebas presentes en el repositorio. Migraciones aplicadas, claves registradas, nodos vivos y despliegue en producción: **UNVERIFIED**.

> **Alcance.** Este documento y sus archivos fijan la taxonomía y las reglas de tareas del perfil operativo `tamv-hepta-operational-v2`. No declaran equivalencia entre ese perfil y ninguna otra taxonomía F1–F7, ni con los seis mapas históricos de Drive. Toda afirmación sobre una correspondencia entre taxonomías requiere una decisión registrada en `config/federations/taxonomy-adapters.v1.json`; por defecto el resultado es `UNMAPPED`.

## 1. Fuentes de verdad y consumidores

| Artefacto | Función |
|---|---|
| `config/federations/registry.v2.json` | Registro versionado del perfil operativo v2: siete federaciones F1–F7, responsabilidades, tareas permitidas, contratos de rutas, permisos, disponibilidad, estado operativo declarado, propietario funcional y evidencia. |
| `lib/federation/canonical-registry.ts` | Parser estricto sin dependencias de base de datos ni alias `@/`; rechaza campos desconocidos, cobertura incompleta, códigos duplicados, tareas fuera de política y estados verificados sin evidencia. Calcula un digest separado por dominio. |
| `config/federations/taxonomy-adapters.v1.json` | Catálogo explícito de taxonomías divergentes y de decisiones de correspondencia. Con `decisions: []`, los 42 elementos catalogados resuelven `UNMAPPED`. |
| `scripts/check-federation-registry.mjs` | Validador para CI (`federation:registry:check`): parsea ambos JSON, contrasta rutas con los Route Handlers, compara la migración 0047, comprueba la integración del runtime y del bootstrap y verifica que cada adaptador coincide con sus fuentes. |
| `tests/federation-canonical-registry.test.mjs` | Pruebas de contrato del parser, digest, políticas de tareas, adaptadores, decisiones explícitas y fidelidad con las fuentes. |
| `lib/federation/heptafederation-runtime.ts` | Importa `config/federations/registry.v2.json`, lo valida con `parseFederationRegistry` y deriva `FEDERATION_DOMAINS` y las comprobaciones de tareas permitidas. No duplica los nombres canónicos. |
| `scripts/bootstrap-heptafederation.mjs` | Deriva del registro los códigos F1–F7 y sus nombres para el alta de los siete nodos; no mantiene una lista literal paralela. |

La migración `migrations/0047_tamv_heptafederation_runtime.sql` sigue siendo la fuente histórica de las tablas y semillas del perfil; no se edita ni se sustituye por el registro. El validador exige que los nombres y responsabilidades de sus siete filas coincidan literalmente con el registro. La migración `migrations/0049_tamv_federation_node_capabilities.sql` fija en SQL las restricciones de tareas de F4/F5, también verificadas por el validador.

## 2. Taxonomía operativa v2

| Código | Nombre | Responsabilidad | Tareas permitidas |
|---|---|---|---|
| F1 | Identidad y Soberanía | Identidad digital, credenciales, firma, control de usuarios y agentes; separación de datos personales. | `runtime.health`, `federation.echo` |
| F2 | Gobernanza y Políticas | RBAC/ABAC, políticas constitucionales, coordinación, contratos, autorización y auditoría. | `runtime.health`, `federation.echo` |
| F3 | Cómputo e Infraestructura | Nodos, cómputo distribuido, contenedores, GPU, cuotas y aislamiento de ejecución. | `runtime.health`, `federation.echo` |
| F4 | Conocimiento y Memoria | Fuentes, corpus, ontología, recuperación, linaje de datos y BookPI. | `runtime.health`, `federation.echo`, `knowledge.lookup` |
| F5 | Sistemas Cognitivos | Isabella AI, razonamiento, inferencia, planificación y evaluación de agentes. | `runtime.health`, `federation.echo`, `isabella.inference` |
| F6 | Red y Economía | Mensajería federada, transporte seguro, operaciones económicas, medición y liquidación. | `runtime.health`, `federation.echo` |
| F7 | Aplicaciones e Interacción | Interfaces, paneles, CLI, voz, experiencias digitales e integración territorial. | `runtime.health`, `federation.echo` |

Reglas fijadas por el registro y aplicadas por el runtime y el validador:

- Todo nodo debe declarar al menos `runtime.health` y `federation.echo`, sin duplicados, y sólo tareas admitidas por el registro para su federación.
- `knowledge.lookup` sólo se admite en F4; `isabella.inference` sólo se admite en F5. El encolado genérico de administración no puede saltar esa compuerta.
- Cada federación exige `minLiveNodes: 1` y heartbeat fresco de 90 segundos para el estado agregado; el payload máximo de trabajo es de 32 768 bytes.
- El perfil declara diez rutas `/api/v1/federation/*`; el validador comprueba que el inventario de Route Handlers coincide con el registro y que las rutas dedicadas de F5 tienen declarado su contrato y superficie de sesión.
- Los nombres y responsabilidades canónicos no se duplican en el runtime ni en el bootstrap: se leen del registro validado.

### Propietarios funcionales y estado operativo

Las siete entradas declaran `functionalOwner.status: "UNASSIGNED"` con el rol requerido `federation-domain-owner`. El repositorio no registra un propietario funcional nominado para ninguna federación y este cambio no infiere ni inventa asignaciones. Asignar un propietario requiere una edición explícita del registro con `ownerRef` verificable.

Las siete entradas declaran `operationalState.status: "UNVERIFIED"` y enumera brechas que no pueden resolverse sólo con documentación. La implementación en el repositorio incluye el alta/revocación de nodos Ed25519, heartbeats firmados con nonce anti-replay, cola PostgreSQL con leases, evidencia encadenada y la ruta de chat de Isabella F5 con sesión, consentimiento y M.U.O. Eso no demuestra que la migración 0047/0049 esté aplicada en una base viva, que existan claves registradas, que haya heartbeats observados ni que el despliegue esté operativo en producción.

### Digest del registro

`federationRegistryDigest(registry)` calcula `sha256:<hex>` sobre el sobre `{ domain: "TAMV-FEDERATION-REGISTRY-V2", schema, value }` serializado con `canonicalJson` de `lib/msr/v2/canonical.ts`. Es un digest de integridad del contrato local, no una firma ni una certificación.

- Revisión 1: `sha256:f87fc779166d711433003d8b247248acc6ddd6c7325855e9793f04c638347a51`

`canonicalJson` implementa el subconjunto de JCS descrito en su propio archivo; este registro no declara conformidad formal completa con RFC 8785.

## 3. Taxonomías divergentes y adaptadores explícitos

El repositorio contiene varias taxonomías F1–F7 o conjuntos de siete federaciones que no son equivalentes entre sí. `docs/architecture/federation-reconciliation.md` §6 documenta tres taxonomías activas —áreas canónicas del repositorio, perfil operativo v2 e Isabella funcional— y deja la decisión de equivalencia pendiente del mantenedor. Además existen otros registros en el código con sus propias etiquetas o códigos. El catálogo de adaptadores los hace explícitos sin mezclarlos:

| ID de taxonomía | Fuente principal | Tipo de divergencia | Elementos |
|---|---|---|---|
| `tamv-repository-areas` | `data/seed/hcu-federation-model.json`; roster `services/latido-g/config/federations.json` | Áreas canónicas del repositorio; usa también F1–F7 con dominios distintos (p. ej. F5 es Aprendizaje y academia). | 7 |
| `isabella-functional-f1-f7` | `data/isabella/capabilities.json`; `docs/isabella/heptafederacion.md` | Taxonomía funcional de Isabella; F1 es Cognitiva y F5 es Operaciones. | 7 |
| `isabella-yun-registry` | `services/isabella/src/federation/registry.ts`; `services/isabella/src/authority/method-id.ts` | Ids 1–7 y códigos YUN (`IDENTITY`, `PATRIMONY`, …); no usa F1–F7. | 7 |
| `isabella-engine-labels` | `services/isabella/src/isabella/engine.ts` | Nombres de producto (`Sociologica`, `Identidad`, …); no usa F1–F7. | 7 |
| `isabella-meta-orchestrator-master` | `services/isabella/src/cognition/heptafederated-meta-orchestrator.ts` | Federaciones maestras (`COGNITIVE`, `GOVERNANCE`, …); no usa F1–F7. | 7 |
| `latamv-policy-federations` | `lib/governance/heptafederated-policy-adapter.ts` | Ámbitos del adaptador de políticas (`cognition`, `identity`, `vault`, …); no usa F1–F7. | 7 |

Los seis mapas históricos de Drive de `docs/architecture/federation-reconciliation.md` §2 permanecen como transcripción documental histórica; no se presentan como taxonomías operativas ni como equivalencias aprobadas.

### Contrato de resolución

`parseTaxonomyAdapters(value, registry)` valida el catálogo con claves cerradas. Cada taxonomía debe declarar al menos un elemento con `legacyId` único y `label`; un `code` opcional no puede duplicarse dentro de la taxonomía. Las decisiones son la única vía de correspondencia:

- `MAPPED`: exige `canonicalCode` F1–F7, `decidedBy`, `decidedAt`, `rationale` y `sourceRef`.
- `NO_EQUIVALENCE`: prohíbe `canonicalCode` y documenta la decisión de no equivalencia.
- Sólo puede existir una decisión por par `(taxonomyId, legacyId)`; los elementos y fuentes referenciados deben existir.

`resolveLegacyFederation(catalog, taxonomyId, legacyId)` devuelve:

- `UNMAPPED` con `canonicalCode: null` cuando no hay decisión registrada;
- `MAPPED` con el `canonicalCode` sólo si existe una decisión `MAPPED`;
- `NO_EQUIVALENCE` con `canonicalCode: null` si existe una decisión de no equivalencia;
- error cerrado para taxonomía o elemento desconocidos.

Con el catálogo versionado actual (`decisions: []`), los 42 elementos resuelven `UNMAPPED` (`MAPPED: 0`, `NO_EQUIVALENCE: 0`). Ningún código o nombre parecido se traduce automáticamente.

## 4. Verificación

```bash
node --experimental-strip-types scripts/check-federation-registry.mjs
node --experimental-strip-types scripts/check-federation-registry.mjs --json
node --experimental-strip-types --test tests/federation-canonical-registry.test.mjs \
  tests/heptafederation-runtime-contract.test.mjs tests/heptafederation-node-capabilities.test.mjs
```

También está expuesto como `pnpm federation:registry:check`. La salida normal resume el perfil, la revisión, el digest, las siete federaciones, los propietarios asignados, las rutas verificadas, el estado operativo declarado, las taxonomías divergentes, las decisiones y el conteo de resoluciones. El script falla cerrado si el registro, los adaptadores, la migración 0047, las restricciones de la migración 0049, las rutas del runtime, el bootstrap o las fuentes de taxonomía se desalinean.

## 5. Límites explícitos

- **Producción y persistencia viva:** no hay evidencia en este cambio de migraciones aplicadas, nodos registrados, heartbeats reales, pruebas E2E contra PostgreSQL o despliegue en producción. Todo ello permanece `UNVERIFIED` y debe acreditarse con evidencia del entorno y SHA correspondientes.
- **AHP:** este incremento no modifica ni valida el protocolo AHP, sus migraciones o su operación.
- **Federación productiva:** el registro fija contratos y reglas del perfil v2; no establece que las siete federaciones estén interconectadas, consensuadas o activas fuera de las pruebas locales.
- **Post-cuántica:** no se añade ni se declara criptografía post-cuántica; la autenticación de nodos descrita sigue siendo Ed25519.
- **Equivalencias de taxonomías:** no se aprueba ninguna correspondencia entre taxonomías; la decisión sigue pendiente y cualquier `MAPPED`/`NO_EQUIVALENCE` futuro debe registrarse con sus fuentes y justificación.
- **RFC 8785:** el digest reutiliza la canonicalización local documentada en `lib/msr/v2/canonical.ts`; no se declara conformidad formal completa con RFC 8785.
