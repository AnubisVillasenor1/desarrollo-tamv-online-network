# Análisis del repositorio `ecosistema-tamv-online`

**Fecha:** 2026-12-11
**Fuente local analizada:** `ecosistema-tamv-online-main.zip` (snapshot de `https://github.com/anubisvillasenor/ecosistema-tamv-online.git`)
**Estado:** `draft | engine-generated` — pendiente de revisión humana nominal (AGENTS.md §2)
**Invariante:** `CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION`

## 1. Qué contiene realmente el repositorio

El snapshot descargado es **documentación y scripts de operación**, no una base de
código ejecutable. Contenido verificado:

| Archivo | Tipo | Valor |
| --- | --- | --- |
| `README.md` | Manifiesto | Lema, horizonte 2026–2040, capas de seguridad |
| `CGIFTS-TAMV-IMPLEMENTATION-SUMMARY.md` | Resumen de implementación | Catálogo de regalos, XR, subastas, MSR |
| `TAMV-DREAMWORLD-V1-IMPLEMENTACION-COMPLETA.md` | Blueprint XR | Neo-Tokio 2099, audio, santuario fractal |
| `TAMV-SISTEMA-INTEGRADO-COMPLETO.md` | Arquitectura y economía | Quantum-Split 20/30/50, 7 federaciones |
| `TAMV-PROPUESTA-DEFINITIVA-SUPERIOR.md` | Propuesta de negocio | Comisiones, proyecciones, DreamSpaces |
| `TAMV-DESCRIPCION-COMPLETA-ACTUALIZADA.md`, `TAMV-ONLINE-DESCRIPCION-COMPLETA-OFICIAL.md` | Descripción | Narrativa institucional |
| `TAMV-DEBUG-REPORT-CGIFTS.md` | Reporte de debug | Afirma correcciones sobre archivos JS que no están en el snapshot |
| `TAMV-SOLUCION-LOGS-PERSISTENTES.md` + `TAMV-MCP-Cleanup*.ps1` | Operación MCP | Limpieza de procesos y logs de Kiro |
| `tamv-enhanced-complete-bundle.zip` | Bundle | Solo contiene documentación y `.kiro/settings/mcp.json` (placeholders) |
| `.gitattributes`, `commit-changes.ps1` | Utilidades | Sin lógica de producto |

**No hay** `src/`, `services/`, `infra/`, `frontend/`, contratos, pruebas ni
dependencias. El propio bundle anuncia directorios (`services/payment-gateway`,
`frontend/tamv-web`, `infra/cdk`, `tests/`) que **no existen** en el ZIP.

## 2. Afirmaciones que no se pueden adoptar como hechos

- “Producción ejecutable integrada”, “listo para producción global”, “30+ fuentes
  de monetización”, “blockchain MSR”, “NFT”, “WebXR completo”.
- Identificadores de Stripe (`acct_...`), credenciales o rutas de cuenta. **No se
  copiaron** al repositorio; el `.kiro/settings/mcp.json` solo contiene
  placeholders y no se importó.
- Cifras de rendimiento (`60+ FPS`, `<20 ms`, `30–150 usuarios por instancia`) sin
  instrumentación ni evidencia.
- Proyecciones financieras de 24 meses. Son escenarios, no resultados.

Se registran como `SPECIFIED`, nunca como `IMPLEMENTED` ni `PRODUCTION`.

## 3. Qué ya existe en `desarrollo-tamv-online-network`

Antes de portar nada se verificó el árbol real:

| Idea del repo fuente | Estado real en el repo principal |
| --- | --- |
| Reparto 20/30/50 (Fénix / infraestructura / DAO) | **Ya implementado** en `src/commerce/revenue-share.ts` (`splitPlatformRevenue`, 20 % / 30 % / resto) |
| Reparto creator/plataforma 50–80 % | **Ya implementado** (`revenue-share.ts`, `monetization-streams.ts`) |
| Economía sin movimiento de fondos | **Ya implementado** con `fundsMoved: false` en varios módulos |
| Auditoría encadenada / BookPI | **Ya implementado** (SHA-256/SHA3-512, Merkle, STH) |
| Seguridad XR (acoso, espacio personal) | **Ya implementado** en `src/xr/safety.ts` |
| Gobernanza, rate limit, API keys | **Ya implementado** en `src/server.ts` y `src/security/` |
| Catálogo de regalos digitales | **Faltaba** |
| Subasta determinista de regalos | **Faltaba** |

## 4. Qué se implementó desde este análisis

### 4.1 Catálogo CGIFTS (`services/isabella/src/commerce/gift-catalog.ts`)

- 39 regalos en cuatro categorías (`light`, `epic`, `legendary`, `ultra`), con
  precios en **centavos enteros de USD** y bandas de precio verificadas.
- Descriptores de efecto (`renderTier`, `particleBudget`, `hapticIntensity`,
  `reducedMotionSafe`). Son **datos de presentación**, no un renderer.
- `verifyGiftCatalog()` devuelve problemas en lugar de lanzar en importación.
- `quoteGift()` calcula comisión de plataforma (10–30 %), parte del creador y el
  reparto 20/30/50 de la comisión, con la invariante
  `creatorMinor + platformFeeMinor === priceMinor` y `fundsMoved: false`.
- **No** cobra, **no** debita, **no** transfiere y **no** promete WebXR.

### 4.2 Subasta determinista (`services/isabella/src/commerce/dream-auction.ts`)

- Incremento mínimo configurable (5 % por defecto, redondeo hacia arriba).
- Reserva, rechazo de auto-puja del líder, rechazo fuera de plazo y extensión
  anti-sniping (2 minutos) cuando se puja en la ventana final.
- `closeAuction()` solo cierra al alcanzar la fecha; `auctionSummary()` declara
  `reserveMet` y `fundsMoved: false`.
- **No** hay blockchain, NFT, custodia ni liquidación.

### 4.3 Superficie HTTP de solo lectura

- `GET /api/v1/gifts/catalog` (filtros `category`, `renderTier`, `maxPriceMinor`).
- `GET /api/v1/gifts/catalog/:id`.
- `POST /api/v1/gifts/quote` (cálculo exacto; sin efectos secundarios).
- Documentadas en `docs/api/openapi.yaml`; contadas por
  `services/isabella/scripts/route-inventory.mjs` y protegidas por el rate limit existente.

## 5. Qué se decidió NO portar

- Scripts de limpieza de MCP/Kiro: son operación local del entorno del autor, no
  del runtime desplegado; matar procesos por nombre es peligroso en producción.
- Configuración MCP con placeholders de Stripe/AWS: no se importan credenciales
  ni configuraciones de terceros.
- Blueprints de DreamSpaces y “8 mundos”: no hay assets, presupuesto de render
  ni métricas; quedan como `SPECIFIED`.
- Cualquier afirmación de “listo para producción”, certificación o SLA.

## 6. Verificación reproducible

```sh
cd services/isabella
npx vitest run test/commerce test/routes/gift-catalog.test.ts
node services/isabella/scripts/route-inventory.mjs
node services/isabella/scripts/production-progress.mjs
```

La evidencia de este cambio son las pruebas del repositorio, no el documento
fuente. Un test verde demuestra capacidad computacional; **no** demuestra
autoridad, despliegue ni producción.
