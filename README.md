# TAMV Online Network

<div align="center">

<img src="./public/tamv-official.jpg" alt="Logotipo de TAMV Online Network" width="220" />

## Tecnología Avanzada Mexicana Versátil

**Infraestructura digital soberana · ciencia abierta · inteligencia artificial gobernada · evidencia verificable**

[Repositorio](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network) · [Issues](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/issues) · [Pull requests](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pulls) · [Investigación Undermind](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53)

</div>

> **Transparencia del estado:** código presente ≠ integrado ≠ probado ≠ desplegado ≠ verificado en producción. Este README separa la arquitectura prevista, los scripts disponibles y la evidencia operativa observada. No constituye una certificación externa ni una garantía de disponibilidad.

## Qué es TAMV

TAMV Online Network es un monorepositorio para una plataforma latinoamericana independiente orientada a ciencia abierta, herramientas de conocimiento, comunidad digital, inteligencia artificial gobernada y trazabilidad de decisiones. Incluye una aplicación web, APIs, contratos, migraciones de PostgreSQL, pruebas automatizadas, utilidades de gobernanza y documentación de investigación.

La arquitectura documenta dominios federativos F1–F7, Isabella, CROWN, MSR, TOIP, BookPI y HCU. La presencia de estos nombres o componentes en documentación/código no prueba que cada subsistema opere como servicio distribuido independiente en producción. La implementación y madurez se deben comprobar por ruta, prueba, commit y entorno.

TAMV se presenta como iniciativa independiente originada en Real del Monte (Mineral del Monte), Hidalgo, México. **UTAMV** es una academia/red de ciencia abierta dentro del ecosistema; este repositorio no afirma que sea una institución escolarizada con RVOE ni que emita títulos o cédulas profesionales estatales.

## Estado comprobado del repositorio

**Corte de auditoría:** 29 de diciembre de 2026. **Commit base inspeccionado:** [`356590aa5dbe4082914e0e6847c15293ba0d6b0f`](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/commit/356590aa5dbe4082914e0e6847c15293ba0d6b0f).

| Control | Evidencia al corte | Estado |
|---|---|---|
| Repositorio | Público; permiso de escritura y administración disponible para la conexión auditada | Verificado |
| Rama principal | `main`; el endpoint de ramas informa `protected: false` | Bloqueo de gobernanza |
| Isabella CI | Ejecución 680 sobre el commit base | Correcta |
| Quarantine Guard | Ejecución 405 sobre el commit base | Correcta |
| Secret scanning | Ejecución 2913 sobre el commit base | Correcta |
| CodeQL | Ejecución 2910 sobre el commit base | Correcta |
| License, SBOM and release evidence | Ejecución 956: falló el paso de tests; typecheck y build quedaron omitidos | Bloqueo de CI |
| CI general | Ejecución 3065 estaba en cola al consultar el estado | Pendiente |
| Vercel | La conexión consultada no pudo resolver el proyecto esperado ni leer sus despliegues | No verificado |
| Gateway SSH | La cuenta no tiene servidores registrados ni saldo/tiempo incluido de navegador | No operativo desde esta conexión |
| GitBook | Espacio privado disponible; no se encontró sitio publicado ni sincronización Git configurada | Documentación privada |

El resultado de pruebas fallidas es un bloqueo real del commit base; no implica que todas las suites fallen ni identifica por sí solo la causa raíz. Consulta [CI y ejecuciones](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions) y revisa los resultados del SHA exacto antes de liberar.

## Stack

Versiones declaradas en el `package.json` del commit base; vuelve a comprobarlas después de actualizar dependencias:

- Node.js `24.x`
- pnpm `12.16.1`
- Next.js `16.5.3`
- React / React DOM `19.3.1`
- TypeScript `7.1.2`
- PostgreSQL con Drizzle ORM y migraciones versionadas
- Better Auth para autenticación de aplicación
- Zod para validación de datos
- Despliegue previsto en Vercel

No se debe asumir que una variable de entorno, una base de datos o un proveedor externo está configurado porque aparezca en el código o en un archivo de ejemplo.

## Inicio local

Requisitos: Node.js 24, pnpm 12.16.1 y una base PostgreSQL de desarrollo si se ejecutan funciones que dependen de persistencia.

```bash
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm env:check
pnpm typecheck
pnpm dev
```

Edita `.env.local` con valores de desarrollo autorizados. Nunca copies secretos de producción a un entorno local ni subas archivos `.env` al repositorio.

Antes de aplicar migraciones, verifica el destino de base de datos y el plan:

```bash
pnpm db:preflight
pnpm db:migrate:plan
```

La aplicación de migraciones requiere una base de datos autorizada y una revisión del plan. No ejecutes `pnpm db:migrate:apply` contra producción como parte de una prueba.

## Comandos de validación

```bash
pnpm typecheck
pnpm test
pnpm security:secrets
pnpm isabella:drift
pnpm release:gates
pnpm readiness:scorecard:check
pnpm build
```

Otros controles disponibles incluyen `pnpm audit:gaps`, `pnpm routes:inventory`, `pnpm marketplace:inventory`, `pnpm deploy:verify`, `pnpm research:catalog:check`, `pnpm undermind:import` y `pnpm undermind:sync`. Revisa la definición en `package.json` antes de ejecutar un comando de escritura o sincronización.

**La suite, el typecheck y el build deben ejecutarse en el commit candidato.** No se heredan como aprobados a partir de una ejecución anterior.

## Mapa de arquitectura y documentación

| Área | Ubicación inicial | Responsabilidad |
|---|---|---|
| Aplicación web y APIs | `app/` | Interfaz y rutas de servidor Next.js |
| Componentes reutilizables | `components/`, `lib/` | UI, políticas y servicios de dominio |
| Isabella | `lib/isabella/`, `services/isabella/` | Asistencia y módulos de inteligencia/gobernanza |
| Migraciones | `migrations/`, scripts `db:*` | Evolución del esquema PostgreSQL |
| Evidencia y procedencia | `lib/toip/`, MSR/BookPI | Verificación y registro de evidencia según cada contrato |
| Investigación | `docs/research/` | Fuentes, bibliografía, claim ledger y mapeo de investigación a código |
| Investigación Undermind | `docs/research/undermind/` | Importaciones seleccionadas y versionadas; no es una exportación completa del workspace |
| Integraciones operativas | `docs/integrations/` | Estado de Vercel, Gateway, GitBook y conexiones externas |
| Producción | `docs/production/` | Scorecards, runbooks y gates de liberación |
| Seguridad y licencias | `SECURITY.md`, `LICENSES.md`, `LICENSE-DOCS` | Reporte responsable y términos aplicables por activo |

Lecturas recomendadas:

- [Auditoría de integraciones, CI y producción](./docs/integrations/vercel-gateway-gitbook.md)
- [Investigación y evidencia](./docs/research/README.md)
- [Guía de integración de investigación a ingeniería](./docs/research/RESEARCH-TO-ENGINEERING-IMPLEMENTATION-GUIDE-v0.2.md)
- [Matriz de implementación de investigación](./docs/research/implementation-matrix-v0.1.md)
- [Scorecard de preparación para producción](./docs/production/readiness-scorecard.md)
- [Contrato y límites de sincronización Undermind](./docs/research/undermind/LIVE-SYNC-AND-ISABELLA-CORPUS.md)
- [Plan de implementación del gateway de IA basado en evidencia](./docs/research/undermind/PRODUCTION-AI-GATEWAY-IMPLEMENTATION.md)
- [Integración GitHub, Vercel, Gateway y GitBook](./docs/operations/INTEGRATION-AUDIT-2026-12-29.md)

## Undermind: de la investigación a la implementación

El workspace de investigación aplicada registra fuentes, documentos y búsquedas profundas sobre gateway de IA de producción, seguridad de herramientas MCP, gobernanza de agentes, federación, procedencia criptográfica y ciencia abierta.

- [Workspace principal de investigación TAMV](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53)
- [Investigación de licenciamiento híbrido, IP y gobernanza](https://app.undermind.ai/projects/5a993225-4386-4dcd-918d-518f6c8ad5e4)
- [Documentos importados y revisión de procedencia](./docs/research/README.md)

La investigación se utiliza como fuente para requisitos, ADRs, pruebas y criterios de aceptación. No es prueba de que un componente se haya implementado, desplegado o validado. Cada adopción debe vincularse a un cambio de código, una prueba reproducible y evidencia del entorno cuando corresponda.

## Plataformas y estado de integración

- **GitHub:** [repositorio canónico](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network). La rama `main` no estaba protegida en el corte auditado.
- **Vercel:** [panel de proyectos](https://vercel.com/dashboard). Las URLs `https://desarrollo-tamv-online-network.vercel.app/` y `https://desarrollo-tamv-online-network-wily.vercel.app/` son referencias de despliegues previos; no se certifica aquí su salud actual ni que correspondan al proyecto vinculado correcto.
- **GitBook:** [espacio privado TAMV ONLINE](https://app.gitbook.com/o/k2PSN3uI1X37rXJYjVo9/s/W6XIbExrClPBV8IEKJwq/). No se encontró un sitio publicado ni Git Sync configurado durante esta auditoría.
- **Gateway:** el conector no tenía servidores SSH registrados y el plan mostraba US$0.00 de saldo y cero minutos de navegador incluidos. No se afirma que una sesión SSH esté funcionando.
- **Undermind:** [workspace principal](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53).

## Seguridad y gobernanza

- Las operaciones protegidas deben cumplir `ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY`.
- Un fallo de autorización, evidencia o política debe denegar la operación protegida; no se debe degradar silenciosamente a una ejecución privilegiada.
- Isabella puede analizar y recomendar, pero no debe cambiar unilateralmente permisos, precios, contratos ni políticas.
- No almacenar tokens, claves privadas, cookies, datos personales sensibles ni valores de `.env` en código, logs, artefactos públicos o documentos de investigación.
- No activar pagos, liquidaciones, migraciones destructivas ni cambios de DNS sin verificación del entorno y autorización.
- Revisar licencias por activo. El código original, la documentación, los datasets y los materiales de terceros pueden tener condiciones distintas.

## Contribuir

1. Abre un issue con alcance, contexto, evidencia y criterios de aceptación.
2. Crea una rama dedicada y cambios pequeños que preserven el comportamiento existente.
3. Añade pruebas de regresión para cada defecto corregido.
4. Ejecuta los controles relevantes y registra sus resultados reales.
5. Abre un pull request; no declares la tarea completa hasta que las verificaciones requeridas estén verdes y los bloqueos estén documentados.

Consulta [CONTRIBUTING.md](./CONTRIBUTING.md) y [SECURITY.md](./SECURITY.md).

## Licencias y referencias

El repositorio contiene avisos de licencia separados. Consulta [LICENSES.md](./LICENSES.md), [LICENSE-DOCS](./LICENSE-DOCS) y los avisos de cada conjunto de datos o material de terceros antes de reutilizar contenido.

**TAMV Online Network — Orgullosamente Realmontenses. Orgullosamente Latinoamericanos.**
