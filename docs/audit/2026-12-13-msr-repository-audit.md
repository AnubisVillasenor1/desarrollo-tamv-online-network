# Auditoría MSR y repositorio TAMV — corte 2026-12-13

**Repositorio:** `OsoPanda1/desarrollo-tamv-online-network`  
**Rama auditada:** `main`  
**Commit de referencia:** `030d4c593737c47c7a5201809c75c228c4be96f8`  
**Tipo de revisión:** inspección estática de árbol, documentación, contratos, migraciones, pruebas y estado de CI disponible en GitHub.  
**No es:** pentest, auditoría criptográfica independiente, prueba de base de datos productiva ni certificación.

## 1. Resumen ejecutivo

MSR ha evolucionado más allá del nodo de archivo local: el repositorio contiene una biblioteca MSR v2, emisión HTTP autenticada de recibos, esquema transaccional de idempotencia/outbox, endpoints de verificación y checkpoints locales, además de una línea MSR-F con verificación offline de certificados federados, HLC, oráculo de tokens, marcas anti-rollback y un diario de borde.

Sin embargo, el nivel de evidencia no es uniforme. Las pruebas unitarias, vectores y contratos de código no prueban por sí solos la integración real con PostgreSQL, la concurrencia entre procesos, el funcionamiento de un worker, la recuperación después de un resultado ambiguo ni la existencia de una red federada operativa.

En el commit de referencia, los checks consultados de GitHub Actions (**CI, CodeQL, Secret scanning y License/SBOM/release evidence**) fallaban; el estado de Vercel también era failure. Durante esta revisión, `main` avanzó a `f35f3f6320aa797a3f0de55c2ee513b5db7d64e2` al fusionarse el PR HCU; los mismos grupos de checks y Vercel continuaban en fallo en ese SHA más reciente. Los logs de los jobs no estuvieron disponibles (GitHub devolvió `BlobNotFound`), por lo que no se atribuye la causa a un cambio específico. No se deben declarar los cambios aprobados ni producción verificada hasta resolver y volver a ejecutar los checks sobre el SHA candidato.

## 2. Etiquetas de evidencia

- **Implementado:** el código o esquema está presente.
- **Prueba offline/local:** existe una prueba reproducible limitada al proceso, a vectores o al host especificado.
- **Integración pendiente:** falta ejecutar el comportamiento con el servicio real, especialmente PostgreSQL, red o hardware.
- **No implementado / no demostrado:** no hay evidencia suficiente para afirmar la capacidad.
- **Desplegado:** exige prueba contra un entorno y SHA identificados; no se deduce de la existencia del código.

## 3. MSR v2: hallazgos confirmados

| Área | Estado del código | Límite / riesgo residual |
|---|---|---|
| Canonicalización y digest | Implementación determinista, separación de dominio y pruebas unitarias | El módulo declara un subconjunto de RFC 8785/JCS; no se debe afirmar conformidad formal sin vectores oficiales y pruebas de casos límite/cross-runtime |
| Firmas | Ed25519 implementado y probado | ML-DSA/SLH-DSA se declaran no soportados; no hay criptografía poscuántica operativa |
| Recibos | Sobre `MSR-RECEIPT-V2`, digest y verificador determinista | La validez criptográfica no prueba que la acción subyacente sea verdadera, autorizada o institucionalmente aprobada |
| Políticas y estados | Políticas versionadas, motor de reglas y máquina de estados con evidencia | La emisión HTTP fija `MANUAL_REVIEW` y `policy_evaluated=false`; no es una decisión automática CROWN/LATAMV |
| Merkle/checkpoints | Construcción/verificación local, pruebas de inclusión y esquema SQL de lotes | `PREPARED` no significa anclado, atestiguado por terceros ni finalizado en una blockchain |
| Idempotencia de biblioteca | Helper en memoria y pruebas unitarias | No ofrece exclusión mutua durable entre procesos; no confundirlo con la clave UNIQUE de la API transaccional |
| Emisión transaccional HTTP | La ruta escribe idempotencia, recibo, outbox y respuesta cacheada dentro de una transacción Drizzle/PostgreSQL | El contrato estático no prueba carreras, rollback real ni recuperación después de timeout |
| Identidad de emisión | La ruta deriva el principal de la sesión Better Auth y usa tenant `default` | Es comportamiento single-tenant; no constituye un modelo completo de autorización multitenant |
| Privacidad | No conserva el payload original; almacena digest y metadatos acotados, con escaneo heurístico | El escaneo no es DLP completo. Se necesita política de retención, acceso, exportación y eliminación |
| Outbox | Encolado transaccional previsto por la migración y la ruta | No hay dispatcher/worker durable, entrega externa completada, sink idempotente ni reconciliación operacional |
| Checkpoints SQL | Migración `0015_msr_gasless_checkpoints.sql` y rutas presentes | La migración no envía transacciones ni demuestra anclaje. La integración PostgreSQL debe verificarse |
| Testigos y anclaje | Esquemas/campos y especificaciones preparatorias | No hay testigos independientes con firmas verificadas ni anclaje RFC 3161 operativo |

### Veredicto MSR v2

**Mejora real en el código; validación operacional incompleta.** La emisión transaccional es una mejora arquitectónica frente al helper de idempotencia en memoria, porque define la frontera de unicidad y agrupa escritura de recibo, respuesta y outbox. Pero las garantías reales dependen de que las migraciones correctas estén aplicadas, de PostgreSQL y de pruebas de concurrencia/fallos. La documentación del API transaccional reconoce expresamente que esas pruebas no se han completado.

## 4. MSR-F v2 y componentes federados

| Artefacto | Evidencia que sí existe | Lo que no demuestra |
|---|---|---|
| Certificados de quórum, firmas listadas y HLC | Vectores de conformidad y pruebas offline en `tests/msr-v2-federated.test.mjs` | No prueba transporte, votación ni operación entre nodos reales |
| Merkle federado | Pruebas de inclusión con separación de dominio | No prueba que el árbol represente un ledger remoto o independiente |
| Migración de quórum `0032` | SQL y comprobaciones de invariantes por contrato | No se ha ejecutado contra PostgreSQL en la evidencia consultada |
| Oráculo de tokens `0033` | Lógica con almacén en memoria y pruebas de reglas/fork | El adaptador/persistencia PostgreSQL no está probado en un entorno real |
| Marcas de agua anti-rollback | Verificación criptográfica con claves Ed25519 de prueba | Persistencia y resistencia real al rollback no verificadas |
| Diario de borde `edge/msr-f/` | El informe fechado registra compilación/prueba en host con Zig y warnings como errores | Zephyr, hardware, cortes de energía y recuperación física siguen pendientes |
| Consenso y membresía | Diseño y tablas relacionadas | No hay consenso BFT ni flujo probado de reconfiguración de validadores |
| PQC | Especificación y nombres de algoritmos en el material | El verificador de la biblioteca acepta Ed25519; PQC no está implementada |

Fuente específica: [estado de evidencia MSR-F v2](../architecture/msr-f-v2-estado-2026-12-12.md). Las etiquetas **TESTED** del informe se refieren al artefacto y entorno concretos, no al sistema federado completo.

## 5. Nodo piloto `lib/msr/` y `tamv-msr/`

La implementación de nodo usa HTTP de Node.js, un token Bearer cuando escucha fuera de loopback y un snapshot JSON con escritura temporal y rename atómico. Su propia documentación la define como piloto de un solo proceso. El almacenamiento no es WAL, no es multiescritor y no resuelve coordinación distribuida. La atomicidad de rename tampoco prueba durabilidad frente a todas las fallas de energía o del filesystem.

No debe confundirse con MSR v2 transaccional sobre PostgreSQL ni con MSR-F. Los componentes pueden compartir conceptos y formatos, pero la persistencia, garantías de concurrencia y superficies de operación son distintas.

## 6. Recuperación de escrituras ambiguas (R1/R2)

La existencia de una máquina de estados o una migración de recuperación no basta para cerrar la brecha de escritura ambigua. Se requiere demostrar, como mínimo:

1. El cliente envía una operación y el servidor la confirma en PostgreSQL, pero la respuesta se pierde.
2. El cliente reintenta con la misma clave y recibe exactamente el resultado persistido, sin crear una segunda operación.
3. La misma clave con un digest de solicitud diferente produce conflicto, no replay silencioso.
4. El proceso cae entre la escritura durable y el envío de la respuesta.
5. Falla la escritura del outbox y la transacción revierte el recibo/idempotencia en conjunto.
6. Se simulan timeout, reconexión y concurrencia entre varias solicitudes/procesos.
7. El estado final se reconcilia por identificador de operación y digest, sin inferir éxito a partir de un timeout.

**Estado del corte:** no se encontró evidencia ejecutada de una suite R1/R2 completa contra PostgreSQL de staging. La validación contractual o en memoria no cierra este punto.

## 7. Base de datos y migraciones

### Riesgos observados

- Existen colisiones históricas de prefijo en `0016`, `0017` y `0031`. El contrato del migrador las enumera como excepciones legadas explícitas. No deben renombrarse ni editarse para resolver el conflicto, porque los historiales guardan nombre y SHA-256.
- Hay migraciones MSR posteriores, incluidas `0032_msr_federated_quorum.sql` y `0033_msr_v2_token_oracle.sql`. El inventario previo de `docs/database/migrations.md` listaba solo 16 entradas frente a 37 archivos en el árbol; esta rama lo actualiza para enumerar los 37 archivos y conservar explícitamente las colisiones legadas.
- La presencia de archivos SQL no indica cuáles están aplicados en una base concreta.
- El runner de migraciones exige `DATABASE_URL`, plan vinculado a identidad de base/rol/esquema, digest explícito para aplicar, lock asesor y preflight. Esos controles son valiosos, pero deben verificarse en un entorno desechable/staging.
- No se aplicó ni se recomienda aplicar una migración a producción durante esta auditoría.

## 8. Auditoría del proyecto: alcance y estado

La inspección estática del árbol de referencia mostró 4.319 entradas en el árbol Git, con aplicaciones Next.js, Route Handlers, librerías de dominio, datos, scripts, migraciones, pruebas, un servicio Isabella con ciclo propio, el nodo MSR auxiliar y el sitio institucional estático. Este tamaño justifica separar documentación de portada y referencia técnica.

### Hallazgos prioritarios

| Prioridad | Hallazgo | Acción requerida |
|---|---|---|
| P0 | CI, CodeQL, secret scanning y SBOM/licencias fallaban en el commit de referencia; Vercel también reportaba failure | Obtener logs útiles, resolver cada causa y repetir todos los checks sobre un SHA candidato |
| P0 | Integración real de MSR transaccional/federado no demostrada | Probar en PostgreSQL desechable/staging, sin usar producción como entorno experimental |
| P0 | R1/R2, concurrencia y fallos entre commit/response no demostrados | Implementar y ejecutar pruebas de fallo/recuperación, incluyendo 50 solicitudes concurrentes y varios procesos |
| P1 | Outbox sin worker durable y sin reconciliación de entrega | Diseñar worker idempotente, política de reintentos, DLQ/alertas y recuperación de ACK perdido |
| P1 | Conformidad formal JCS no demostrada | Ejecutar vectores RFC 8785, Unicode inválido, números, objetos no planos y reproducibilidad entre runtimes |
| P1 | Política de retención de recibos/idempotencia no implementada | Definir retención, exportación/acceso, borrado y tratamiento de outbox pendiente |
| P1 | Índice de migraciones y documentación histórica con riesgo de deriva | Actualizar el inventario desde el árbol real, conservar excepciones legadas y marcar snapshots por fecha/SHA |
| P1 | README de 65.518 caracteres mezclaba portada, catálogo, instrucciones y reportes fechados | Reestructurar portada y delegar detalles a documentación canónica |
| P2 | Varios módulos/servicios tienen estados y ciclos propios | Definir responsables, contratos de integración, pruebas E2E y límites de despliegue |
| P2 | Hardware, PQC, testigos, anclaje externo y consenso son objetivos no probados | Mantenerlos como roadmap/especificación hasta disponer de implementación y evidencia independiente |

## 9. Reescritura del README

La portada original se conserva literalmente en la reescritura de esta rama: imagen `./public/tamv-official.jpg`, nombre institucional y cuadro de tres columnas con insignias e iconos. El README pasa de 65.518 a 16.698 caracteres, y la reestructuración comienza después del bloque visual. La comprobación de enlaces locales del README nuevo no encontró rutas locales inexistentes.

El nuevo README debe limitarse a:

- identidad y propósito;
- navegación rápida;
- descripción de los módulos;
- estado técnico y límites de MSR;
- instalación y comandos de validación;
- advertencia de migraciones;
- mapa del repositorio;
- enlaces a documentación canónica, seguridad y licencias.

No debe mantener inventarios exhaustivos de publicaciones, tablas de cada función, métricas estáticas de archivos, registros históricos de producción o listados extensos de endpoints. Esos detalles pertenecen a documentos de arquitectura, auditoría, OpenAPI y operación.

## 10. Plan de cierre

1. Recuperar logs de los checks fallidos y obtener un CI verde en el SHA candidato.
2. Ejecutar `pnpm test`, `pnpm typecheck`, `pnpm build` y `pnpm msr:v2:vectors:check`.
3. Preparar una base PostgreSQL desechable con historial limpio; revisar preflight y plan antes de aplicar migraciones.
4. Ejecutar integración de emisión, replay idempotente, conflicto de digest, rollback del outbox, recuperación R1/R2 y concurrencia multiproceso.
5. Añadir o completar worker/outbox, retención y reconciliación antes de afirmar entrega durable de eventos.
6. Corregir el inventario de migraciones y sincronizar las páginas de estado técnico.
7. Validar el release contra el entorno identificado; documentar SHA, resultados, fecha y limitaciones.

## 11. Fuentes de la revisión

- [MSR v2: arquitectura y límites](../architecture/msr-v2.md)
- [API transaccional MSR v2](../architecture/msr-v2-transactional-api.md)
- [Estado MSR-F v2 (2026-12-12)](../architecture/msr-f-v2-estado-2026-12-12.md)
- [Contrato del migrador](../database/migrations.md)
- [Referencia técnica del repositorio](../overview/technical-reference.md)
- [Readiness scorecard](../production/readiness-scorecard.md)
- `lib/msr/v2/`, `lib/msr/`, `tamv-msr/`, `edge/msr-f/`
- `migrations/0013_msr_v2_transactional.sql`, `0015_msr_gasless_checkpoints.sql`, `0032_msr_federated_quorum.sql`, `0033_msr_v2_token_oracle.sql`
- Pruebas `tests/msr-v2-*.test.mjs` y `tests/msr-v2-transactional-contract.test.mjs`

**Conclusión:** MSR ha incorporado mejoras sustanciales de diseño e implementación, pero la madurez criptográfica offline no equivale a madurez operacional distribuida. El cierre debe basarse en pruebas de integración, recuperación y despliegue, no en el número de módulos o documentos existentes.
