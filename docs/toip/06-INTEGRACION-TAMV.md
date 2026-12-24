# 06 · Unificación operativa con el sistema TAMV

Este documento describe la integración **real** de TOIP 0.2 en el repositorio `desarrollo-tamv-online-network`. Lo que sigue se contrastó con el código: cada fila indica si está comprobado en el repositorio o si sigue siendo propuesta.

## 1. Estrategia aplicada

1. **Contrato antes que código:** el contrato son los registros JSON y `services/toip/testvectors/toip-vectors-0.2.json`; ambas implementaciones deben pasar los mismos vectores.
2. **Núcleo portable en TypeScript:** el port vive en `lib/toip/` y es el que atiende el sitio. El servicio Python de `services/toip/` queda como implementación de referencia y como contenedor interno opcional.
3. **Un solo log de procedencia** en PostgreSQL (`migrations/0066_toip_provenance_log.sql`), con adaptadores hacia los componentes existentes.

## 2. Mapa de integración

| Componente | Rol con TOIP | Implementación real | Estado |
| --- | --- | --- | --- |
| Núcleo TOIP (TS) | Canónico, Ed25519, SHA-256/512, Merkle, registros, SPE, servicio | `lib/toip/{canonical,crypto,merkle,records,claims,service}.ts` | Comprobado |
| Almacén | Log append-only con cadena de hashes y checkpoint | `lib/toip/store.ts` (`MemoryToipStore`, desarrollo) y `lib/toip/postgres-store.ts` (`PostgresToipStore`) | Comprobado |
| PostgreSQL | Tablas `toip_issuers`, `toip_log`, `toip_checkpoints` con triggers que rechazan UPDATE/DELETE/TRUNCATE | `migrations/0066_toip_provenance_log.sql` | Comprobado |
| BookPI | Cada registro aceptado se inscribe como evidencia `toip:<record_hash>` en el registro BookPI existente | `lib/toip/adapters/bookpi.ts` sobre `lib/isabella/cognitive/bookpi-evidence-registry.ts` + migración 0065 | Comprobado |
| MSR / anclaje | Recibo de anclaje del punto de control en un diario append-only local | `lib/toip/adapters/msr.ts` (`PostgresJournalAnchorAdapter`, método `postgres-append-only-anchor-journal`, `external_timestamp: false`) | Comprobado (anclaje local, no externo) |
| Anclaje externo (sello de tiempo de terceros, cadena) | Anclaje verificable fuera de la base | Interfaz `ToipAnchorAdapter` lista; sin proveedor elegido | Propuesto |
| API HTTP pública | Verificación sin estado, consulta de registros, pruebas de inclusión, linaje, checkpoint, integridad y salud | `app/api/v1/toip/*` | Comprobado |
| Escritura (emisores y registros) | Sesión con rol de moderación + petición same-origin | `lib/toip/operator-auth.ts` (`requireModeratorRequest`) | Comprobado |
| Clave del operador del log | Firma de puntos de control | `TOIP_LOG_SEED_B64` (32 bytes Ed25519 en base64); en producción ausente ⇒ 503, nunca clave efímera | Comprobado |
| Sitio público | Página `/toip` con verificador y consultas al log | `app/toip/page.tsx` + `components/toip/toip-verifier.tsx` | Comprobado |
| Contrato publicado | Rutas TOIP documentadas con esquemas | `public/openapi.yaml` (etiqueta `TOIP`) | Comprobado |
| Isabella / HAAL | SPE probabilístico evaluado por modelo a través de HAAL | Solo existe `BaselineEvaluator` determinista | Propuesto |
| TINA | Orquestar registrar → derivar → evaluar usando la API | Sin llamadas en el repositorio | Propuesto |
| security/pqc-bridge | Segunda firma poscuántica (ML-DSA) en `signature` como lista, versión 0.3 | Sin cambios de formato | Propuesto |
| edge/msr-f | Verificación en el borde con pruebas de inclusión sin acceso al log | `verifyInclusion` en `lib/toip/merkle.ts` es portable; sin cableado al borde | Propuesto |
| Servicio Python de referencia | Implementación alterna del protocolo | `services/toip/` + `Dockerfile`; perfil `toip-reference` en `docker-compose.yml`, solo red interna | Comprobado (interno) |

## 3. Límites de confianza declarados

- **Sin base de datos configurada:** en desarrollo se usa memoria (no durable) y un anclaje simulado marcado como `simulated`; en producción la API responde `503 TOIP_NOT_CONFIGURED`.
- **Sin `TOIP_LOG_SEED_B64`:** en producción falla cerrado; en desarrollo usa una clave efímera por proceso y `health` lo declara como `ephemeral`.
- **BookPI caído:** el recibo devuelve `bookpi: "unavailable"`; no se simula persistencia.
- **Anclaje:** `postgres-append-only-anchor-journal` es un diario local, no un sello de tiempo externo ni una transacción on-chain; el recibo lo dice explícitamente.
- **Servicio Python:** su API HTTP no tiene autenticación propia. Por eso no se declara en `vercel.json`, no se publica con `ports` y no se enlaza desde `web`; se levanta con `docker compose --profile toip-reference up -d toip-reference` dentro de la red `sidecar`.

## 4. Integración con las federaciones

- **F1 Gobernanza:** decide quién puede registrar y acreditar; hoy la escritura se apoya en el rol de moderación existente y en `accreditIssuer()` de la capa de servicio (sin flujo administrativo expuesto).
- **F7-A Evidencia y procedencia:** consume TOIP para respaldar una afirmación con un registro verificable.
- **F2-B Síntesis y verificación:** consulta `/api/v1/toip/verify` antes de citar y registra sus resúmenes como `DERIVED`.
- **F4-A Generación:** todo contenido generado se registraría como `DERIVED` con `tool` y antecedentes.
- **TSLEP y HyperCore:** pueden transportar `record_id` y `record_hash`. Sin cambios de esquema en este trabajo.

## 5. Pendientes para pasar de "propuesto" a "comprobado"

1. Evaluador SPE probabilístico a través de HAAL, con banco etiquetado y umbrales fijados antes de medir.
2. Proveedor de anclaje externo y verificador de su recibo.
3. Perfil poscuántico de firma (versión 0.3 del formato).
4. Revocación y rotación de claves de emisor.
5. Proceso formal de acreditación de emisores y de disputa de origen.
6. Orquestación de flujos por TINA.
