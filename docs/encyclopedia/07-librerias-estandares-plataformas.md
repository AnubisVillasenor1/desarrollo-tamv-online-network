# 07. Librerías, bibliotecas, estándares, servicios y plataformas

## 1. Dependencias del repositorio núcleo

El `package.json` vigente declara Node.js 24.x (`engines`) y pnpm 12.16.1 (`packageManager`). Las dependencias directas enumeradas son las siguientes; la existencia en package.json no prueba que cada biblioteca se utilice en producción en todas las rutas.

| Paquete | Versión declarada en el corte | Rol nominal |
|---|---|---|
| next | 16.5.1 | Framework de aplicación web. |
| react / react-dom | 19.3.1 / 19.3.1 | UI y rendering. |
| typescript | 7.0.2 | Tipado estático y tooling. |
| better-auth | ^1.7.28 | Sesiones/autenticación del núcleo. |
| drizzle-orm | ^0.45.4 | ORM y consultas PostgreSQL. |
| pg | ^8.23.1 | Cliente de PostgreSQL. |
| ai | ^7.0.181 | SDK para flujos de modelo y herramientas. |
| @ai-sdk/react | ^4.0.186 | Integración UI para AI SDK. |
| jose | 6.2.18 | Herramientas criptográficas/JOSE/JWT. |
| zod | ^4.6.7 | Validación de esquemas de datos. |
| @base-ui/react | ^1.9.0 | Primitivas de interfaz. |
| @shadcn/react | ^0.3.1 | Componentes declarados en el stack visual. |
| class-variance-authority | ^0.7.1 | Variantes tipadas de componentes. |
| clsx | ^2.1.1 | Composición de clases CSS. |
| tailwind-merge | ^3.7.1 | Resolución de clases Tailwind. |
| tw-animate-css | ^1.4.0 | Utilidades de animación CSS. |
| @vercel/analytics | 2.0.1 | Analítica web. |
| @vercel/speed-insights | ^2.1.0 | Métricas de rendimiento declaradas. |
| @tailwindcss/postcss | ^4.3.5 | Integración de Tailwind con PostCSS. |
| tailwindcss | ^4.3.5 | Utilidades CSS. |
| postcss | ^8.5 | Transformación CSS. |
| shadcn | ^4.23.1 | Tooling de componentes. |
| @types/node | ^26 | Tipos de Node.js. |
| @types/pg | ^8.23.1 | Tipos del cliente pg. |
| @types/react / @types/react-dom | ^19 / ^19 | Tipos React. |
| h264-mp4-encoder | ^1.0.12 | Codificación de video según dependencia declarada. |

La tabla se deriva de package.json y debe cotejarse con el lockfile, imports y grafo de dependencia antes de llamarse inventario de uso real. Las dependencias de workspaces y subrepositorios tienen sus propios manifiestos y no se mezclan en esta tabla.

## 2. Estándares y protocolos citados

| Estándar | Qué define | Uso correcto en TAMV |
|---|---|---|
| RFC 8785 — JSON Canonicalization Scheme | Canonicalización JSON interoperable para hash/firma. | MSR declara un subconjunto propio; no afirmar conformidad formal de esa implementación sin pruebas de conformidad. https://www.rfc-editor.org/info/rfc8785/ |
| RFC 9457 — Problem Details for HTTP APIs | Formato de errores HTTP estructurados. | Referencia para respuestas de error; citar el RFC no acredita conformidad automática. https://www.rfc-editor.org/info/rfc9457/ |
| RFC 3161 — Time-Stamp Protocol | Protocolo para autoridad de sellado de tiempo. | El anclaje externo se menciona como capacidad futura en MSR; no constaba como servicio operativo. https://www.rfc-editor.org/info/rfc3161/ |
| W3C DID Core | Modelo de identificadores descentralizados. | Referencia de identidad; no demuestra resolver/DID operativo de TAMV. https://www.w3.org/TR/did/ |
| W3C Verifiable Credentials Data Model 2.0 | Modelo de credenciales verificables. | Referencia de estructura/semántica; no equivale a issuer/verifier desplegado. https://www.w3.org/TR/vc-data-model/ |
| NIST FIPS 203 — ML-KEM | Encapsulación poscuántica de claves. | No es un algoritmo de firma ni un cifrador de archivos por sí solo. https://csrc.nist.gov/pubs/fips/203/final |
| NIST FIPS 204 — ML-DSA | Firma digital poscuántica. | La mención o roadmap no demuestra implementación en producción. https://csrc.nist.gov/pubs/fips/204/final |
| NIST FIPS 205 — SLH-DSA | Firma digital hash-based poscuántica. | No declarar uso operativo sin implementación, pruebas y gestión de claves. https://csrc.nist.gov/pubs/fips/205/final |
| NIST AI RMF | Marco voluntario de gestión del riesgo de IA. | Usar como estructura de gobernanza/evaluación; citarlo no certifica conformidad. https://www.nist.gov/itl/ai-risk-management-framework |
| NIST AI RMF Generative AI Profile | Consideraciones de riesgo específicas de IA generativa. | Referencia de proceso para evaluación y controles; no prueba validación de Isabella. https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence |
| FAIR Guiding Principles | Descubribilidad, accesibilidad, interoperabilidad y reutilización de datos. | Referencia de gestión de datos científicos; no licencia ni obligación de abrir todos los datos. https://doi.org/10.1038/sdata.2016.18 |
| OpenAPI 3.1 | Descripción de interfaces HTTP/API. | Hay contrato OpenAPI público en el repo; su validez y sincronía con rutas deben comprobarse. |
| JSON Schema | Validación de documentos estructurados. | Hay esquemas de procedencia/recibo; la presencia requiere validación de implementación. |
| OAuth 2.0 / OIDC / PKCE | Autorización e identidad federada. | Mantener dominios separados y validar issuer, audience, state/nonce/PKCE, claves, scopes y revocación. |
| Ed25519 | Firma asimétrica. | Su validez requiere clave confiable, verificación de firma, política y rotación. |
| SHA-256 / SHA-512 | Funciones hash. | Integridad/digest, no prueba de verdad, autoría o anclaje. |
| Merkle trees | Resúmenes y pruebas de inclusión sobre una raíz. | Prueban inclusión respecto de una raíz conocida; la confianza en la raíz es cuestión separada. |

## 3. APIs y plataformas de ciencia abierta

Las plataformas se catalogan por función; ninguna se presenta como alianza, acreditación o integración operativa de TAMV salvo evidencia separada.

| Plataforma / organismo | Función externa útil | Fuente oficial |
|---|---|---|
| CERN Open Data | Datos, documentación y software de investigación publicados para reutilización bajo condiciones del objeto. | https://opendata.cern.ch/ y https://opendata.cern/docs/about |
| DataCite | API REST de metadata DOI, filtros, paginación y provenance de metadata. La API pública descrita devuelve DOIs Findable, no drafts. | https://support.datacite.org/docs/rest-api |
| Zenodo | Depósito de artefactos y API de registros/metadata. | https://developers.zenodo.org/ |
| Figshare | API de contenido y metadatos según instancia/permisos. | https://docs.figshare.com/v2/ |
| ORCID | API pública para OAuth/inicio de sesión, ORCID iDs validados, registros y búsqueda. | https://info.orcid.org/what-is-orcid/services/public-api/ |
| OpenAlex | API de descubrimiento de obras, autores, venues e instituciones. | https://help.openalex.org/api/ |
| Crossref | REST API para consultar metadata depositada por miembros. | https://www.crossref.org/documentation/retrieve-metadata/rest-api/ |
| OpenAIRE Graph | API de descubrimiento de productos, datasets, software, proyectos, organizaciones y fuentes. | https://graph.openaire.eu/docs/ |
| OSF | API para proyectos, archivos, registros y metadata. | https://developer.osf.io/ |
| NCBI / PubMed E-utilities | Búsqueda y recuperación programática de información NCBI. | https://www.ncbi.nlm.nih.gov/home/develop/api/ |
| Scopus | APIs bibliográficas y analíticas con acceso dependiente de credenciales/licencia. | https://dev.elsevier.com/sc_apis.html |
| Frontiers | Guías de autores, requisitos editoriales y declaraciones por tipo de artículo. | https://www.frontiersin.org/guidelines/author-guidelines |
| ROR | Identificadores de organizaciones de investigación y resolución de metadata institucional. | https://ror.org/about/faqs/ |
| Microsoft Learn / Developer platforms | Documentación oficial de desarrollo, SDK, APIs y servicios Microsoft. | https://learn.microsoft.com/ |
| Google for Developers | Documentación oficial de APIs, SDK y herramientas de desarrollo Google. | https://developers.google.com/ |
| AVIXA Xchange | Comunidad y recursos profesionales del ámbito audiovisual. | https://www.avixa.org/ |
| World Economic Forum | Publicaciones, análisis e iniciativas de gobernanza e industria. | https://www.weforum.org/ |

La descripción anterior es un catálogo de posibles referencias. La adaptación nativa a TAMV requiere, por cada servicio, caso de uso, contrato API, licencia, rate limits, autorización, procedencia, plan de fallos y prueba de integración. La integración con AVIXA Xchange, WEF, Microsoft Devs o Google Devs **[NO CONSTA EN FUENTES]** en el corte.

## 4. Reglas de selección de tecnología

1. Preferir estándares abiertos versionados cuando sirvan al contrato concreto y existan implementaciones mantenidas.
2. Documentar versión exacta, lockfile, licencia y uso real de cada biblioteca.
3. Diferenciar herramientas de creación, dependencia runtime, proveedor remoto y plataforma de publicación.
4. Mantener pruebas positivas y negativas, así como fallback seguro cuando la fuente externa esté caída.
5. No declarar conformidad normativa sólo porque el nombre de la norma esté en un README o arquitectura.
6. Revisar periódicamente APIs, licencias, términos, rate limits y estados deprecados, siempre fijando fecha de consulta.

## 5. Licencias y compatibilidad

La presencia de una biblioteca no resuelve su licencia. Antes de incorporar una dependencia o un contenido de terceros se comprueba:

| Pregunta | Por qué importa | Dónde se registra |
|---|---|---|
| ¿Cuál es la licencia declarada? | Determina si se puede usar, modificar y distribuir | Manifiesto del paquete o archivo `LICENSE` |
| ¿Es compatible con el uso previsto? | Una licencia copyleft puede exigir publicar derivados | Nota de revisión legal/editorial |
| ¿Cubre todos los archivos? | Assets, fuentes e imágenes pueden tener licencia distinta | Inventario por artefacto |
| ¿Requiere atribución? | Obliga a conservar avisos y créditos | Plantilla de atribución |
| ¿Permite uso comercial? | Afecta a membresías y servicios pagos | Ficha de licencia |
| ¿Incluye patentes? | Algunas licencias no conceden derechos de patente | Revisión específica |
| ¿Es la versión correcta? | Cambios de licencia entre versiones | Versión fijada en lockfile |

Ninguna tabla de licencias reemplaza una revisión jurídica cuando el uso es comercial o cuando hay datos personales. La enciclopedia puede declarar la licencia conocida y marcar “no consta” cuando falta.

## 6. Evaluación de una dependencia antes de adoptarla

1. **Necesidad:** qué problema resuelve y si una alternativa mantenida ya está en el stack.
2. **Mantenimiento:** actividad, issues abiertos, política de versiones y respondedores.
3. **Seguridad:** historial de vulnerabilidades, auditoría y superficie de ataque.
4. **Licencia:** compatibilidad con el proyecto y con el uso comercial.
5. **Tamaño y rendimiento:** impacto en bundle, runtime y despliegue.
6. **Transitivas:** cuántas dependencias añade y si introduce duplicados.
7. **Salida:** facilidad para reemplazarla y formatos de exportación.
8. **Evidencia:** versión fijada, lockfile y prueba de que se usa realmente.

La tabla del apartado 1 lista dependencias declaradas; no todas se usan en cada ruta. Un inventario de uso real requiere análisis de imports y build, no sólo `package.json`.

## 7. Criterios de cierre del capítulo

- [ ] Cada dependencia directa tiene versión fijada y rol declarado.
- [ ] Las licencias se registran por artefacto, no sólo por repositorio.
- [ ] Los estándares citados se distinguen de las implementaciones conformes.
- [ ] Las plataformas externas se presentan como referencia, no como alianza.
- [ ] Las APIs tienen fecha de consulta, versión y límites.
- [ ] La selección de tecnología documenta necesidad, alternativas y salida.
- [ ] Ninguna conformidad normativa se declara sin prueba específica.
