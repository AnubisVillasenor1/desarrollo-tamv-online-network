# Auditoría de la documentación y matriz de prioridades

## 1. Descubrimiento que cambia el diseño

El texto original imponía federaciones llamadas infraestructura, identidad, datos, servicios, seguridad, interfaz y economía. **Esa taxonomía NO coincide con el mapa canónico del portado que recoge la enciclopedia del proyecto**: identidad y confianza; conocimiento e investigación; gobernanza y responsabilidad; IA; aprendizaje y academia; economía y participación; territorio y comunidad. La misma fuente registra **seis variantes históricas** adicionales, además de un HCU histórico de seis dominios. Ninguna equivalencia automática es legítima. Fuente: [Federaciones y modelos históricos](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/02-federaciones-y-modelos-historicos).

El Living Atlas de la portada también representa otra visualización heptafederada: cognición, identidad, bóveda, gobernanza, persistencia, territorio, educación y cultura. Por tanto, todo diagrama debe declarar `mapId` y versión; no sustituir las variantes de forma silenciosa. Fuente: [Living Atlas](https://desarrollo-tamv-online-network.vercel.app/).

## 2. Procedencia del repositorio

- URL proporcionada: `https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network.git`.
- Fuentes técnicas públicas enlazadas desde el portal y la enciclopedia: `https://github.com/OsoPanda1/desarrollo-tamv-online-network`.
- **No se acreditó que ambas rutas sean el mismo repositorio, un fork, un traslado ni un mirror fiel.** El README, ramas, SHA y propietario deben cotejarse antes de publicar la Wiki en una wiki concreta.
- No se debe atribuir todo el inventario de `OsoPanda1` a `AnubisVillasenor1` sin identificar procedencia.

## 3. Hallazgos y tratamiento

| ID | Severidad | Hecho localizado o brecha | Intervención verificable |
|---|---|---|---|
| P0-01 | Crítica documental | Mapas heptafederados divergentes | ADR de taxonomía y `mapId` por vista |
| P0-02 | Crítica documental | Repositorios de propietarios diferentes en la petición y las fuentes | Verificar remote, commit y titularidad |
| P0-03 | Crítica operativa | CI/CodeQL/SBOM/secret scan citados con bloqueos históricos | Obtener runs actuales, causas y SHA |
| P0-04 | Crítica de integridad | DOI 10.5281/zenodo.19436662 con atribución interna contradictoria | Resolver contra metadata del registrador |
| P0-05 | Crítica jurídica/técnica | Licencias variables entre repositorios y activos | Inventario de derechos previo a reutilización |
| P1-01 | Alta | Puente de investigación deshabilitado sin URL configurada | Prueba de 503 y control SSRF en preview |
| P1-02 | Alta | CROWN no demostrado como guardrail universal | Matriz ruta → política → prueba negativa |
| P1-03 | Alta | MSR outbox sin dispatcher duradero demostrado | Dispatcher, reintentos, DLQ y observación |
| P1-04 | Alta | Tenant por defecto en contratos MSR | Aislamiento real antes de multitenancy |
| P1-05 | Alta | Checkpoint Merkle local no equivale a anclaje externo | Estado separado: PREPARED vs ANCHORED |
| P1-06 | Alta | Migraciones de alcance no probado | Reproducir en staging y probar restauración |
| P1-07 | Alta | Sesión Better Auth vs Auth0/OIDC/Supabase separadas | No compartir cookies, roles ni sujeto por email |
| P2-01 | Media | HCU 6 dominios vs portado 7 áreas | Conservar Q1 abierta; principiar trazabilidad |
| P2-02 | Media | ML tabular confundible con LLM | Distinguir modalidades y validación de consentimiento |
| P2-03 | Media | Inferencias gráficas 2D descritas como 3D | Etiquetado de tecnología real |
| P2-04 | Media | Catálogo confundido con liveness o integración | Pruebas HTTP por entorno y proveedor |

Los hallazgos anteriores se derivan principalmente de la [matriz de trazabilidad pública](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/09-matriz-trazabilidad) y de [módulos técnicos](https://desarrollo-tamv-online-network.vercel.app/enciclopedia/04-modulos-tecnicos). Son hallazgos documentales, no explotación ni auditoría dinámica propia.

## 4. Formato obligatorio de evidencia

Guardar por afirmación: `claimId`, `scope`, `sourceUrl`, `sourceCommit`, `observedAt`, `evidenceType`, `environment`, `reproduction`, `expected`, `actual`, `limitations`, `reviewer`, `nextReview`. Dejar vacío equivale a **no verificado**, no a «superado».

## 5. Cierre ordenado

Prioridad P0 para procedencia, compatibilidad de licencias, robustez de pruebas y contradicciones de atribución; P1 para aislamiento e integraciones; P2 para vocabulario, UI y enriquecimiento. Ningún porcentaje de madurez sin denominador, metodología y versión observada.
