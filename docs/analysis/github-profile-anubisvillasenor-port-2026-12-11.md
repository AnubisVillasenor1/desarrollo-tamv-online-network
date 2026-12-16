# Análisis del perfil `anubisvillasenor` y port útil a TAMV Online Network

**Fecha:** 2026-12-11
**Perfil analizado:** `https://github.com/anubisvillasenor` (9 repositorios públicos)
**Estado:** `draft | engine-generated` — pendiente de revisión humana nominal (AGENTS.md §2)
**Invariante:** `CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION`

## 1. Método y límites

- Se enumeraron los 9 repositorios públicos con `gh repo list anubisvillasenor`
  y se leyó el árbol de cada uno con la API de GitHub (`git/trees/HEAD?recursive=1`).
- Se inspeccionaron archivos de código y documentos con `raw.githubusercontent.com`.
  No se ejecutó ningún binario, script ni ZIP de los repositorios de origen.
- **No se abrió, copió ni imprimió** `githubtoken.docx`, `.env`, `.env.*` ni
  ningún otro archivo con credenciales. Los ZIP de `Plataforma-Territorial-*`
  no se descomprimieron.
- El perfil `OsoPanda1` (200 repositorios) **no** forma parte de este barrido.
  Varios repos de `anubisvillasenor` son forks de `OsoPanda1`; se indican abajo.
- Afirmaciones de los repos de origen se tratan como `SPECIFIED`, no como hechos.
  Un documento que declara “MITIGADO”, “producción” o “blockchain implementado”
  no se acepta sin evidencia reproducible en este repositorio.

## 2. Inventario y decisión por repositorio

| Repositorio | Contenido real | Decisión | Motivo |
| --- | --- | --- | --- |
| `isabellavillase-or-ai` | 15 archivos TypeScript: `isabella-core` con adapters, `YunValidator`, `EthicalAuditLog`, `VectorMemoryStore`, `InferenceEngine`, `DilithiumSigner` | **Rechazado como implementación** | Son stubs: `DilithiumSigner` devuelve `DILITHIUM5_SIGNATURE_PLACEHOLDER`, `VectorMemoryStore` devuelve `[]`, el audit log solo hace `console.log`. La Isabella de este repo ya tiene adapters, política PQC y gobernanza más completos. No se copió nada. |
| `tamv-unified-sphere` | 143 archivos: frontend Vite/React (civilization, discover, feed, home, `IsabellaWidget`, shadcn/ui) | **Rechazado como duplicado** | No hay backend ni contratos. El repo principal ya tiene Next.js, portal, foro, Isabella y visuales. Se conserva solo como referencia UX. No se copió nada. |
| `tamv-ecosystem` | Solo `README.md` (36 bytes) | **Rechazado** | Sin código ni documentación sustantiva. |
| `ecositema-tamv-nextgen` | Solo `README.md` (111 bytes) | **Rechazado** | Sin código ni documentación sustantiva. |
| `informacion-tamv` | 60 archivos: `.docx`, `.txt`, `.md`, `.tex`, `.zip`, `.epub`, `.xlsx`, imágenes y `githubtoken.docx` | **Rechazado como evidencia** | Corpus narrativo sin resultados reproducibles. El whitepaper y el IMRaD son esqueletos sin método ni resultados. `githubtoken.docx` no se abrió. No se copió nada. |
| `ecosistema-nextgen-tamv` (fork de `OsoPanda1`) | 371 archivos: backend Express/Postgres, migraciones, STRIDE, economía, gobernanza, CGIFTS, muro social | **Port parcial** | Se reutiliza **solo** la lógica pura y determinista del muro social (`CORE/ai/tamv-social-wall.ts`), reescrita y adaptada. El resto se rechaza: stack distinto, supuestos de token/NFT/blockchain, SQL de deepfake/biometría no ejecutable y estados “MITIGADO” sin evidencia. |
| `utamv-elite-masterclass` (fork de `OsoPanda1`) | 237 archivos: sitio Vite, `api/certificates/issue.ts`, `validate.ts`, webhook Stripe, documentos institucionales pre-RVOE | **Rechazado** | El repo principal ya tiene página UTAMV y `litle/certificate.ts`. Emitir certificados o cobrar con Stripe exige integración autorizada, secretos y custodia; los documentos legales son borradores, no acreditación verificada. No se copió nada. |
| `Plataforma-Territorial-LTOS-REAL-DEL-MONTE` (fork de `OsoPanda1`) | 14 archivos: `LICENSE`, `README.md` y 12 ZIP (RDM, atlas, smart-city) | **Rechazado** | El árbol no contiene código ejecutable; solo archivos comprimidos sin procedencia verificable. No se descomprimió nada. |
| `ecosistema-tamv-online` | Documentación y scripts; sin `src/`, contratos ni pruebas | **Ya portado** | El núcleo CGIFTS verificable se implementó en el commit `5972b4be`. Este barrido no añade archivos nuevos de ese repo. |

## 3. Qué se portó y por qué

Se implementó el **núcleo determinista del muro social**, que no existía en este
repositorio:

| Archivo | Función |
| --- | --- |
| `services/isabella/src/commerce/social-wall.ts` | Resolución de visibilidad, cotización de superlike, aplicación de contadores, prioridad de comentarios, puntuación y orden del feed. |
| `services/isabella/src/routes/social-wall.ts` | `GET /api/v1/social-wall/capabilities`, `POST /api/v1/social-wall/superlike-quote`, `POST /api/v1/social-wall/feed-preview`. |
| `services/isabella/test/commerce/social-wall.test.ts` | 22 pruebas de visibilidad, reparto exacto, inmutabilidad, ranking y límites. |
| `services/isabella/test/routes/social-wall.test.ts` | 6 pruebas de registro, cotización, feed, validación de entrada y rate limit. |
| `services/isabella/src/server.ts` | Cableado de las rutas con el rate limiter público existente. |
| `services/isabella/src/commerce/index.ts` | Exportación del módulo. |
| `services/isabella/docs/api/openapi.yaml` | Contrato de las tres operaciones nuevas. |

### Adaptaciones deliberadas

1. **Dinero en centavos enteros.** El origen usaba números flotantes
   (`creatorShare: 0.75`). Aquí el reparto se calcula con `BigInt` y se exige
   `creatorMinor + platformFeeMinor === priceMinor`.
2. **Reparto compatible con la política existente.** El origen fija 75/25. Aquí
   la comisión de plataforma es configurable entre 20 % y 50 % (creador 50–80 %)
   y se reutiliza `splitPlatformRevenue` para el reparto 20/30/50 ya existente.
3. **Sin tokens, wallets, blockchain ni NFT.** El peso de gobernanza es una
   señal de orden *advisory*; no emite votos ni representa un activo negociable.
4. **Sin ejecución financiera.** `quoteSuperlike`, `applySuperlike` y
   `quoteBadge` declaran `fundsMoved: false`. No cobran, no debitan, no liquidan.
5. **Sin WebXR productivo.** El módulo no promete renderizado inmersivo ni
   hardware; solo calcula visibilidad y ranking.
6. **Sin persistencia.** La vista previa del feed y las cotizaciones son
   cálculos en memoria. Moderación, autenticación de autores y almacenamiento
   quedan en capas separadas.

## 4. Qué se rechazó explícitamente

- **Stubs presentados como criptografía o memoria:** `DilithiumSigner`,
  `VectorMemoryStore`, `EthicalAuditLog`. Un placeholder no es una capacidad.
- **Afirmaciones de producción/seguridad:** “MITIGADO”, “blockchain MSR”,
  “NFT minting”, “WebXR completo”, “deepfake detection” y funciones SQL que
  llaman a funciones inexistentes (`ai_deepfake_detection`, etc.).
- **Credenciales y datos personales:** `githubtoken.docx`, `.env`, `.env.*`,
  `.rdp`, `.lnk`, `.url` y bins de chat. Nada de esto se copió.
- **Documentos legales/académicos como acreditación:** los textos UTAMV son
  borradores pre-RVOE; no se presentan como validez oficial.
- **Código de pagos:** `api/certificates/*` y `api/webhooks/stripe.ts` dependen
  de Stripe y de secretos; no se portan sin una integración autorizada.
- **Frontend duplicado:** el repo principal ya es la aplicación Next.js vigente.

## 5. Verificación reproducible

Desde `services/isabella`:

```text
node node_modules/vitest/vitest.mjs run test/commerce/social-wall.test.ts test/routes/social-wall.test.ts
pnpm --dir services/isabella exec tsc --noEmit
node services/isabella/scripts/route-inventory.mjs
```

Desde la raíz:

```text
npm test
npm run typecheck
npm run presentation:check
npm run build
```

Resultados esperados: 28/28 pruebas nuevas en verde, typecheck sin errores,
inventario de rutas regenerado (374 rutas, 227 sensibles, 203 con contrato
verificado) y build reproducible. Un test verde demuestra una capacidad
computacional; **no** demuestra autoridad, producción ni una auditoría externa.

## 6. Pendientes y límites

- No se aplicó ninguna migración ni se usó `DATABASE_URL`.
- No se ejecutó ningún ZIP ni script de los repos analizados.
- No se verificó ninguna afirmación institucional, financiera o de seguridad
  de los repos de origen.
- El perfil `OsoPanda1` (200 repos) queda fuera de este análisis; requeriría un
  barrido separado con el mismo criterio.
- Las rutas nuevas son de cálculo; no sustituyen un sistema de moderación,
  autenticación, pagos o almacenamiento.
