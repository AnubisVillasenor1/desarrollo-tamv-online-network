# Isabella Literary Intelligence Engine 2.0 — implementación incremental

**Estado:** implementación inicial en revisión; no declarada lista para producción.  
**Runtime:** Node.js / TypeScript del repositorio TAMV.  
**API:** `POST /api/v2/research/literature` y `POST /api/v2/research/literature/identifier`; superficie interna ISA-API en `/api/v1/isabella/literary/*`.

## Alcance entregado

- Búsqueda real contra Zenodo, Figshare, Crossref, arXiv y GitHub.
- Registro de proveedores limitado a dominios HTTPS explícitos; no se acepta una URL arbitraria del usuario.
- Redirecciones HTTP bloqueadas, timeout por proveedor, límite de bytes de respuesta y máximo de resultados.
- Fallos independientes por proveedor con estado `COMPLETED`, `PARTIAL` o `FAILED`; una fuente caída no se oculta como búsqueda vacía exitosa.
- Normalización bibliográfica con proveedor, endpoint, fecha de recuperación y digest SHA-256 de la representación normalizada.
- Resolución DOI en Crossref con comprobación de coincidencia exacta entre el identificador solicitado y el devuelto.
- Anclajes documentales que verifican hash SHA-512 del texto, offsets y hash SHA-256 de la cita exacta.
- Evaluación literal conservadora: la coincidencia exacta se registra como soporte textual, pero `verifiedScientificTruth` permanece siempre `false`. Sin coincidencia exacta el resultado es `undetermined`.
- Ledger encadenado con secuencia, digest del payload y hash de evento; detecta modificación, secuencias rotas y enlaces previos inconsistentes.
- Endpoint autenticado, con comprobación de origen, consentimiento explícito, rate limit, validación estricta y respuesta `no-store`.

## Uso del endpoint

Solicitud autenticada desde el mismo origen:

```http
POST /api/v2/research/literature
Content-Type: application/json
```

```json
{
  "query": "federated AI governance",
  "providers": ["crossref", "zenodo", "arxiv"],
  "limit": 5,
  "consent_granted": true
}
```

`providers` y `limit` son opcionales. Si se omiten los proveedores, se consultan los cinco conectores habilitados. El endpoint requiere una sesión reconocida por el middleware de sesiones de agente y rechaza solicitudes cross-origin.

La respuesta contiene `status`, `records`, `providerResults`, `providersPlanned` y `providersCompleted`.

Resolución DOI: `POST /api/v2/research/literature/identifier` con `{"doi":"10.xxxx/identifier","consent_granted":true}`. El endpoint comprueba identidad DOI exacta; no adquiere el documento ni verifica afirmaciones científicas. Cada resultado de proveedor fallido incluye un código de error estable, sin exponer el contenido de excepciones, secretos ni URLs arbitrarias.

## Superficie interna ISA-API: evidencia y ledger

Las primitivas de anclaje, evaluación literal y verificación de ledger existían sólo como módulo (`lib/isabella/literary-engine.ts`). Desde diciembre de 2026 se exponen en la capa interna `ISA-API` (`/api/v1/isabella/*`), protegida por `TAMV_INTERNAL_API_TOKEN`, con el mismo formato de respuesta y límites explícitos:

| Ruta | Qué hace | Límite principal |
|---|---|---|
| `POST literary/anchor` | Crea un anclaje con hash SHA-512 del documento, offsets y hash SHA-256 de la cita exacta | Cuerpo ≤ 64 KiB; cita ≤ 20 000 caracteres; `QUOTE_NOT_FOUND` si la cita no existe |
| `POST literary/verify-anchor` | Verifica documento + anclaje; responde `200` con `verified: true` o `422` con `verified: false` | No certifica autenticidad ni verdad científica |
| `POST literary/assess-claim` | Evaluación literal determinista (`supports` o `undetermined`) | `verifiedScientificTruth` siempre es `false` |
| `POST literary/ledger/verify` | Verifica secuencia, enlaces previos y hashes de una cadena de eventos | Máximo 500 eventos por solicitud; la cadena se valida en memoria |

Los endpoints viven dentro del catch-all existente `app/api/v1/isabella/[...path]/route.ts` (no se añaden archivos de ruta nuevos) y se anuncian en `GET manifest` de ISA-API junto con `skill.literary` y sus límites. La suite `tests/isabella-literary-api.test.mjs` cubre autenticación, anclaje, manipulación documental, evaluación conservadora, ledger alterado, entradas inválidas, cuerpo sobredimensionado y contrato del manifiesto.

## Límites deliberados

1. La recuperación de metadatos **no** equivale a adquirir ni verificar el PDF original.
2. La coincidencia literal no prueba causalidad, calidad metodológica, consenso científico ni verdad.
3. El ledger de este incremento es una primitiva funcional en memoria; todavía no constituye persistencia durable PostgreSQL, almacenamiento append-only entre reinicios, firma Ed25519 ni anclaje externo.
4. No se afirma soporte operativo de alphaXiv, DataCite, extracción PDF, pgvector, MCP, IKES persistente ni exportación BookPI. Esos módulos requieren contratos e integración adicionales.
5. El endpoint devuelve explícitamente `persistence: "not_persisted"` y `scientificVerification: "not_performed"`.
6. Los conectores dependen de la disponibilidad y límites de los proveedores. El smoke test de red está opt-in con `ISABELLA_LIT_NETWORK_TESTS=1`; la suite normal no debe depender de internet.
7. La deduplicación actual prioriza DOI y URL; no fusiona automáticamente registros únicamente por título.

## Validación

La suite `tests/isabella-literary-engine.test.mjs` cubre anclajes, manipulación documental, evaluación conservadora, cadena de ledger, entradas inválidas y contrato de resultados federados. Ejecutar:

```bash
pnpm test
pnpm typecheck
pnpm build
```

La aceptación del PR requiere resultados CI satisfactorios y revisión del diff. Para habilitar despliegue productivo se requieren además pruebas de integración contra PostgreSQL, pruebas de contrato de cada proveedor, revisión de privacidad/retención y decisión explícita sobre persistencia del ledger.

## Secuencia de evolución

1. **Este incremento:** recuperación limitada, procedencia, anclaje y primitives de auditoría.
2. Persistencia transaccional con migraciones y políticas RLS donde corresponda.
3. Adquisición documental autorizada y extracción reproducible de PDF/HTML.
4. Evaluación contextual de afirmaciones con calibración y revisión humana; nunca autoetiquetar verdad científica.
5. IKES y BookPI interoperables, versionados y firmados, con pruebas de conformidad.
6. Observabilidad, SLO, límites de gasto, recuperación, threat modeling y despliegue canario.

La regla de estado del proyecto se mantiene: **SPECIFIED ≠ IMPLEMENTED ≠ TESTED ≠ PRODUCTION**.
