# Inventario del repositorio, stack y límites

## 1. Dato obtenido desde la enciclopedia pública

El documento de [módulos técnicos](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos) atribuye al manifiesto de un corte: Node.js `>=22`, pnpm `12.16.1`, Next.js `16.4.6`, React `19.3.1`, TypeScript `7.0.2`, Better Auth, Drizzle ORM, PostgreSQL mediante `pg`, Zod, jose y paquetes AI SDK. **Son declaraciones del manifiesto del corte documentado, no versiones validadas al momento de creación de esta Wiki.** Antes de instalar, comparar con `package.json`, lockfile y release actual.

## 2. Organización documentada, no recrear carpetas existentes

| Ruta referida en la enciclopedia | Uso |
|---|---|
| `app/` | App Router y endpoints |
| `components/` | Experiencia |
| `lib/` | Dominio, auth, auditoría y verificación |
| `migrations/` | SQL ordenado |
| `scripts/` | Preflight y operaciones |
| `tests/` | Contratos y regresiones |
| `docs/` | arquitectura y políticas |
| `WEBINSTITUCIONAL-TAMVONLINE/` | sitio institucional estático bilingüe |
| `tamv-msr/` | módulo auxiliar MSR |
| `govcard_unified/` | herramienta auxiliar |

La enumeración procede de la enciclopedia, no de una inspección completa del commit más reciente por esta entrega.

## 3. Repositorios y proyectos relacionados

El [catálogo de ecosistema](https://desarrollo-tamv-online-network.vercel.app/ecosistema) declara ocho sistemas y ofrece metadatos de origen. Entre los repositorios externos que aparecen en páginas públicas están Isabella AI, RDM Digital, Terminus V6, TAMV Creator Intelligence, Atlas y web institucional. Mantener por proyecto: `repository`, `owner`, `licence`, `commit`, `contract`, `runtime`, `identityIssuer`, `dataController`, `integrationTest`. **Vínculo público no equivale a integración activa.**

## 4. Fuente de verdad

`package.json` y lockfile para dependencias; migraciones y Drizzle para esquema; contrato OpenAPI y tests para HTTP; `CITATION.cff` para metadatos de cita; `LICENSE*` por activo para reutilización; Actions y logs para CI; deployment físico para salud; ADR para decisiones. No usar un README como evidencia suficiente de todos los apartados.

## 5. Política de cambios

Inventario con SHA previo; detectar duplicados, código muerto, rutas huérfanas y dependencias inseguras; abrir PR granular por dominio; añadir prueba; evaluar reversibilidad. No ejecutar limpiezas generales ni borrar archivos no inventariados.
