<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/federacion/Integración de APIs y servicios TAMV
Migration status: curated source document; research/specification only; no implementation claim.
Content SHA-256: 951b6c0233fdfaf2f392a3e18c8c7c13f92f60bc744e7d1b5f351be325ecc66a
Rights status: review required before redistribution or reuse of third-party material.
-->

# Integración de APIs y servicios TAMV

**Corte de documentación:** 18 de diciembre de 2026.  
**Objetivo:** integrar fuentes de ciencia abierta, AI Lounge, Red Hat y redes federadas detrás de una única superficie nativa gobernada por TAMV e Isabella.  
**Límite:** revisión de documentación técnica y APIs oficiales; no revisión de papers. El código del repositorio objetivo no estuvo disponible para inspección ni ejecución en este entorno. Este documento es una especificación aplicable y un esqueleto de integración, no una afirmación de que ya esté compilado o desplegado.

## Decisión de arquitectura

Construir un **hub de conectores TAMV** con una API interna estable y adaptadores por proveedor. “Un solo elemento” debe significar una experiencia/API coherente y un plano de políticas común, no un proceso monolítico que mezcle credenciales, licencias, datos y efectos externos.

Cada conector debe tener modo, permisos y límites propios. Isabella puede proponer una consulta o acción; el servicio de gobernanza decide si procede; el adaptador ejecuta solo la operación autorizada. Ninguna respuesta de modelo, API externa, metadato ni callback de pago concede autoridad por sí sola.

### Capas del módulo

1. **API nativa TAMV:** normaliza búsqueda, lectura, depósito, identidad federada, consultas de datos, servicios comerciales y operaciones MCP. Mantiene contratos versionados y respuestas con procedencia.
2. **Punto de decisión TAMV:** deriva actor, tenant y federación de sesión/contexto autenticado; evalúa propósito, consentimiento, derechos, riesgo, presupuesto y aprobación humana.
3. **Adaptadores aislados:** uno por proveedor/protocolo, con credenciales, scopes, límites, normalización, retries y manejo de errores independientes.
4. **Índice de metadatos:** guarda identificador persistente, título, autores, resumen, fecha, origen, licencia declarada, fecha de consulta, URL y hash cuando corresponda. No descargar/ingerir texto completo automáticamente.
5. **Evidencia y auditoría:** enlaza solicitud, decisión, versión de política, fuente y resultado; no registra secretos ni cuerpos completos por defecto.
6. **Plan de federación:** una misma aplicación puede iniciar con siete dominios lógicos aislados (F1–F7) y evolucionar a nodos separados. Cada nodo mantiene tenant, autorización, llaves, presupuesto y datos bajo su propio ámbito.

## Matriz de conectores

| Servicio | API/protocolo oficial | Primer alcance seguro | Requisito o límite | Decisión TAMV |
|---|---|---|---|---|
| Zenodo | REST `/api/`, búsqueda de registros y depósitos; OAI-PMH | Leer registros publicados; publicar solo con autorización explícita y aprobación humana | Las páginas oficiales difieren sobre autenticación: REST developer docs dice token para todas las requests; principios describen API pública anónima. `deposit:write` no publica; `deposit:actions` permite publicar/editar/descartar. Sandbox con cuenta/token separados. | Validar el endpoint público actual. Para lecturas REST, probar token de solo lectura antes de centralizar credencial; usar OAI-PMH público como alternativa de cosecha. Depósito permanece como operación de alto riesgo y user-bound. [Documentación REST](https://developers.zenodo.org/) · [principios/API abierta](https://about.zenodo.org/principles/) |
| Figshare | REST API v3 para items; v2 sigue disponible; OAI-PMH 2.0 en `/v2/oai` | Cosecha incremental OAI-PMH; REST search solo después de verificar acceso anónimo | V3 usa items/metadatos tipados; v2 mantiene articles. REST documenta OAuth/personal token; su único scope `all` concede acceso amplio a la cuenta. Aplicar throttling TAMV y manejar respuestas de límite; no asumir cuota sin consultar contrato/portal. | Usar OAI-PMH v2 para el primer harvest público. No guardar un personal token de acceso amplio en servicio TAMV; habilitar REST con OAuth solo tras comprobar una alternativa de lectura con mínimos privilegios. [API Figshare](https://docs.figshare.com/v2/) |
| ORCID | Public API, Member API y archivo anual de datos públicos | Enlace de identidad iniciado por usuario; consulta solo por una vía autorizada | Las credenciales Public API son individuales y no se pueden usar con un producto/servicio que genere ingresos. Los términos de ORCID distinguen esto del archivo anual y datos públicos, que pueden usarse comercialmente bajo sus condiciones. La Member API requiere membresía. | **Bloquear llamadas Public API desde el producto TAMV con ingresos** salvo confirmación escrita; evaluar Member API con membresía o archivo anual público respetando sus condiciones, actualización y privacidad. Si TAMV ofrece integración a clientes, cada cliente debe conectar sus propias credenciales según la guía de service providers; no compartir credenciales de miembro de TAMV como cuenta paraguas. No usar credenciales personales del fundador como credenciales institucionales. [Términos Public API](https://info.orcid.org/public-client-terms-of-service/) · [Términos de uso](https://info.orcid.org/terms-of-use/) · [Member API](https://info.orcid.org/what-is-orcid/services/member-api/) · [Guía para service providers](https://info.orcid.org/our-principles-policies/orcid-guidance-on-publishing-service-providers/) |
| OSF | API REST v2 y OAuth | Lectura de proyectos/registros/preprints; escritura de nuevos Registrations y Preprints según sus flujos | OSF Projects: ya no se pueden crear Project/Components desde el 16 nov 2026; proyectos existentes pasan a read-only el 19 feb 2027. La API continúa, pero las funciones de crear/editar Projects se están retirando. Registrations y Preprints no se ven afectados. | Habilitar lectura de Projects; no construir nuevas escrituras de Projects. Usar API para Registration/Preprint solo según permisos del usuario y validar el endpoint/scope vigente. [API v2](https://developer.osf.io/) · [transición oficial](https://help.osf.io/article/759-details-of-osf-projects-transition) |
| OpenAIRE | Graph API JSON V3 | Descubrimiento de publicaciones, conjuntos, software, repositorios, proyectos, personas y organizaciones | La documentación vigente marca V3 como versión más nueva/recomendada; el Search API XML antiguo se discontinuó el 31 de mayo de 2026. | Implementar endpoint `/v3/research-products` detrás de adaptador versionado; fijar versión y pruebas de contrato. [Graph API](https://graph.openaire.eu/docs/11.3.0/apis/graph-api/overview/) · [aviso de migración XML](https://graph.openaire.eu/component/eventbooking/announcements) |
| NIH RePORTER | API V2 de proyectos/publicaciones | Consultar proyectos y publicaciones financiadas; no es repositorio de depósito | NIH recomienda no exceder aproximadamente una solicitud por segundo y limitar trabajos masivos. Las búsquedas no admiten búsqueda aproximada/rango salvo donde se documenta. | Conector de consulta con cola y caché de metadatos; no presentarlo como acceso a texto completo ni como catálogo de todos los repositorios. [API NIH RePORTER](https://api.reporter.nih.gov/) |
| NSF Awards | REST `/services/v1/awards.{format}` | Búsqueda de adjudicaciones, abstract, institución e outcomes | Es una API de premios/financiación, no una API de identidad ni un depósito. La documentación oficial publica ejemplos HTTP; validar el endpoint HTTPS canónico antes de producción y no enviar datos sensibles. | Consulta GET con rate limit interno TAMV; atribuir y mostrar el registro fuente. [Documentación NSF Awards](https://resources.research.gov/common/webapi/awardapisearch-v1.htm) |
| UNESCO UIS | REST JSON del Data Browser, p. ej. `GET /api/public/data/indicators` | Consultar indicadores de educación, ciencia, cultura y comunicación | La API SDMX antigua quedó EOL y no refleja datos actuales; usar el Data API nuevo y conservar indicador, geoUnidad, periodo y fecha de extracción. | Adaptador separado para datos estadísticos, no para documentos ni afiliaciones. [Documentación API UIS](https://api.uis.unesco.org/api/public/documentation/) · [endpoint de indicadores](https://tcg.uis.unesco.org/wp-content/uploads/sites/4/2024/09/API-Training-1.pdf) |
| UNdata / ONU | REST/SOAP SDMX | Consultar flujos y series estadísticos identificados | Solo los datamarts que tienen definición SDMX están expuestos; estructura de flujo, dimensiones y listas de códigos son parte obligatoria de la consulta. | Habilitar solo dataflows identificados y documentados, no tratarlo como “API universal de la ONU”. [Manual UNdata API](https://data.un.org/Host.aspx?Content=API) |
| WEF | Strategic Intelligence widget con clave aprobada | Widget visual embebido para tema seleccionado | Requiere solicitar clave asociada al dominio y página del sitio; el widget carga contenido de Strategic Intelligence. Embedding no implica membresía, partnership ni relación con WEF. La biblioteca tiene licencia MIT y copyright de Serendipity AI; esto no licencia el contenido del WEF. | Integrar solo como widget aprobado y con aviso de atribución; no tratar la clave como API general de datos ni scrapear contenido. [Getting started](https://widget.intelligence.weforum.org/getting-started.html) · [licencia y disclaimer](https://widget.intelligence.weforum.org/) |
| AI Lounge | MCP remoto en `https://mcp.lounge.ai/mcp` con autorización de usuario | Lecturas de mercado/conocimiento bajo cuenta del usuario; no compartir credenciales | La página actual enumera 70 tools y límites por plan. Incluye búsquedas/lecturas, work-email lookups de founders/press, acciones para guardar, seguir, RSVP, actualizar perfil y publicar. La entrada oficial de lanzamiento del 20 nov 2026 decía 43 tools read-only, por lo que la lista/capacidades cambiaron; la página actual debe tratarse como fuente operativa, pero cada `tools/list` requiere allowlist. Su sección de privacidad distingue contactos comerciales externos de datos de miembros. Los esquemas pueden cambiar. | Integrar como MCP externo aislado; allowlist inicial solo de lectura que no revele datos personales/contactos. Revisar schemas/terms de las tools de contacto por separado; bloquear efectos y contactos en el runtime TAMV hasta consentimiento específico y prueba del esquema. [Servidor MCP AI Lounge](https://ai.lounge.ai/mcp) |
| Red Hat gratuito | RHEL for Business Developers, OpenShift Developer Sandbox, software open-source y partner subscriptions si TAMV califica como partner | Entorno de desarrollo/prueba; software autoalojado solo según licencia aplicable | RHEL for Business Developers ofrece hasta 25 nodos para desarrollo/prueba empresarial, no producción. Sandbox es gratuito, compartido y de 30 días. La suscripción Individual es personal; Partner Subscriptions requieren ser partner y son para desarrollo, prueba, demo y capacitación. | Para TAMV, usar la oferta empresarial de desarrollo para dev/test si el registro lo permite; producir con un derecho organizacional/servicio contratado o software open-source licenciado. No basar producción en Sandbox ni en cuenta personal. [RHEL Business Developers](https://developers.redhat.com/products/rhel/business) · [Sandbox FAQ](https://developers.redhat.com/developer-sandbox/FAQ) · [Partner subscriptions](https://connect.redhat.com/en/partner-with-us/partner-benefits/partner-subscriptions) · [Términos individuales](https://developers.redhat.com/terms-and-conditions) |
| Red Hat de pago | Partner Program: Resell, Sell With, Cloud Service Provider y deal registration | Catálogo y redirección si el usuario contrata/paga a Red Hat; oferta alojada por TAMV requiere ruta de Cloud Service Provider | El programa contempla ingresos/incentivos por módulo y elegibilidad; la aprobación de oportunidad puede habilitar margen/descuentos. No se encontró API pública de comisiones/conciliación ni un porcentaje universal por clic. Solo los CSP autorizados pueden ofrecer managed Red Hat products en infraestructura propia. | Elegir el módulo contractual según quién factura y aloja; no procesar cobros ni contabilizar comisión hasta tener acuerdo, atribución y mecanismo de conciliación documentados. [Partner Program](https://connect.redhat.com/en/partner-program) · [Deal registration](https://connect.redhat.com/es/node/30871) · [Cloud module](https://connect.redhat.com/en/partner-program/cloud) |

Las fuentes de datos no son intercambiables. OpenAIRE, NIH y NSF apoyan descubrimiento/financiación; UIS/UNdata son estadísticas; Zenodo y Figshare son repositorios; OSF Projects está en transición a solo lectura, aunque Registrations y Preprints siguen activos; ORCID es identidad/registro de investigador; WEF ofrece un widget de contenido estratégico, no una API general; AI Lounge es un servicio de cuenta con MCP.

## Riesgos comerciales y decisiones bloqueantes

### Red Hat

La política que planteas —herramientas gratuitas para TAMV y servicios de pago opt-in para usuarios— es implementable como **catálogo y puerta de acceso**, pero no debe confundirse con una autorización de reventa ni con una comisión ya establecida.

El Partner Program actual tiene módulos y formas de ingreso que dependen de la actividad; su guía de deal registration exige revisión/aprobación y describe beneficios como margen, protección de precio o descuentos. Guías oficiales de partners también han descrito ingresos de renovación para socios elegibles, pero no determinan qué módulo ni tasa aplicaría a TAMV. No se encontró un endpoint público para liquidar comisiones. Por tanto, el modelo es viable solo mediante una modalidad y acuerdo Red Hat concretos, no como comisión automática por insertar un enlace.

- Versión inicial: mostrar producto/plan, precio/condiciones obtenidos de fuente autorizada, botón de compra/redirección del proveedor y aviso “contratación con Red Hat”.
- Seguimiento: usar exclusivamente URL/código de partner o registro de oportunidad que Red Hat autorice por escrito. Guardar consentimiento del usuario y `referral_id` TAMV, no datos de tarjeta ni token de Red Hat.
- Comisión: crear asiento `pending` y contabilizarlo solo cuando exista evidencia verificable del programa (registro aprobado, atribución aceptada, factura/estado del partner portal o mecanismo contractual documentado). No calcular porcentajes supuestos.
- Si el usuario compra directamente a Red Hat, TAMV debe usar el enlace/flujo permitido por el módulo partner asignado y recibir atribución confirmada por Red Hat/distribuidor. Si TAMV factura una oferta alojada por TAMV, debe validar el módulo Cloud Service Provider, certificación y contrato; no basta con una cuenta de desarrollador gratuita.
- Transacción: el usuario paga al proveedor salvo que TAMV obtenga un acuerdo explícito de reseller/merchant-of-record y asuma sus obligaciones. No actuar como intermediario de pagos por defecto.
- Entitlements: servicios pagados quedan ligados a la identidad del usuario y al comprobante del proveedor; TAMV no comparte un seat/cuenta ni credenciales de soporte entre clientes.

No se debe desplegar producción TAMV en una Developer Sandbox gratuita de 30 días. Los términos del programa individual también dicen que el usuario acepta actuar en capacidad personal, no en nombre de una entidad; la excepción de desarrollo/producción individual no permite convertir esa suscripción en una licencia corporativa TAMV ni vender/re-etiquetar el servicio.

### ORCID

La condición de ingresos por Red Hat vuelve relevante el alcance comercial de la aplicación. ORCID prohíbe usar sus credenciales Public API en un producto o servicio que genere ingresos, aunque sus términos generales permiten usos comerciales del archivo anual de datos públicos. Para un conector en línea, no activar Public API desde TAMV sin confirmación; evaluar membresía/Member API y consentimiento de usuario. Si TAMV ofrece a terceros un servicio integrado, ORCID indica que los clientes deben conectar sus propias credenciales; TAMV no debe extender una credencial propia a todos. Otra vía es usar el archivo anual público bajo sus condiciones, sin convertirlo en acceso API en tiempo real.

### AI Lounge y herramientas MCP

AI Lounge debe conectarse por usuario con OAuth; TAMV no debe pedir ni almacenar la contraseña del usuario ni pasar su bearer token a otros servicios. La documentación de lanzamiento describía OAuth 2.1 con PKCE y DCR; el estado actual de la página enumera tools de escritura, mientras el anuncio de lanzamiento los describía como read-only. Recomendación de lanzamiento:

- Allowlist inicial solo de herramientas de búsqueda/lectura; rechazar las demás aunque el modelo las solicite.
- En llamadas con efecto: volver a comprobar identidad, consentimiento, riesgo y texto/argumentos exactos en el backend TAMV; confirmación humana por acción, no aprobación general de sesión.
- Separar credencial del usuario de credenciales de workload TAMV; no hacer token passthrough a otros proveedores.
- Registrar identificador de herramienta, esquema, usuario, decisión, resultado y uso de cuota; ocultar contenido sensible y no persistir perfiles/contactos salvo necesidad y permiso explícitos.
- Revalidar lista de herramientas, scopes y límites por versión. No confiar en nombres o descripciones de tools como controles de seguridad.

La especificación MCP 2026-07-28 depreca Dynamic Client Registration (DCR) en favor de Client ID Metadata Documents (CIMD), manteniendo DCR como compatibilidad para servidores que aún no soportan CIMD. Antes de implementar, verificar los metadatos OAuth publicados por AI Lounge y usar el SDK TypeScript oficial con `StreamableHTTPClientTransport`, issuer-bound credentials y token dirigido a ese recurso. [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) · [MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/client.html) · [aviso oficial DCR/CIMD](https://blog.modelcontextprotocol.io/posts/2026-07-28/)

## Federaciones: no confundir tres mecanismos

| Necesidad | Protocolo candidato | Qué resuelve | Qué no resuelve |
|---|---|---|---|
| Sincronizar metadatos de repositorios | OAI-PMH 2.0, polling incremental `from`/`until`, resumption token | Cosecha de metadatos entre proveedores y recolectores | No es un protocolo de escritura, consentimiento o autorización de usuario. |
| Intercambiar eventos/mensajes entre homeservers | Matrix Server-Server API | Federación de salas/eventos, con HTTPS y firmas de servidor | No define por sí solo la gobernanza o autoridad interna de las siete federaciones TAMV. |
| Red social descentralizada | ActivityPub | API cliente-servidor y protocolo federado servidor-servidor | No es equivalente a Matrix ni a una federación de datos académicos. |

Referencias normativas: [OAI-PMH](https://www.openarchives.org/OAI/openarchivesprotocol.html), [Matrix Server-Server API](https://spec.matrix.org/latest/server-server-api/) y [W3C ActivityPub](https://www.w3.org/TR/activitypub/).

TAMV debe conservar el contrato interno común de identidad/consentimiento/procedencia, pero usar un adaptador diferente para cada protocolo. Iniciar F1–F7 como espacios lógicos separados en el mismo despliegue requiere aislamiento por tenant/esquema, políticas por federación, claves separadas cuando sea posible, pruebas de acceso cruzado y exportación portable. No anunciar siete nodos operativos por el hecho de tener siete identificadores internos.

## Contrato interno sugerido

Este contrato es deliberadamente neutral de framework y debe adaptarse al lenguaje/rutas del repositorio tras inspección. El campo `license` significa licencia declarada en el registro de origen, no permiso ya verificado para copiar o entrenar.

```ts
export type IntegrationProvider =
  | "zenodo" | "figshare" | "osf" | "openaire"
  | "nih-reporter" | "nsf-awards" | "unesco-uis" | "undata"
  | "ai-lounge" | "redhat" | "wef-widget";

export interface TrustedActor {
  subject: string; tenantId: string; federationId: `F${1|2|3|4|5|6|7}`;
  authnMethod: string; sessionId: string;
}

export interface IntegrationRequest {
  provider: IntegrationProvider;
  operation: "search" | "read" | "deposit-draft" | "publish" | "account-action" | "purchase-link";
  query?: string;
  recordId?: string;
  purpose: string;
  consentId?: string;
  idempotencyKey: string;
}

export interface SourceRecord {
  source: IntegrationProvider; sourceId: string; title: string;
  authors: string[]; abstract?: string; doi?: string; url: string;
  publishedAt?: string; license?: string; retrievedAt: string;
  rawDigest?: `sha256:${string}`; rightsStatus: "verified" | "declared" | "unknown";
}

export interface Decision {
  allow: boolean; code: string; policyVersion: string;
  obligations: string[]; requiresHumanApproval: boolean;
}

export interface ProviderAdapter {
  search(query: string, signal?: AbortSignal): Promise<SourceRecord[]>;
  read?(id: string, signal?: AbortSignal): Promise<SourceRecord>;
}
```

### API boundary and fail-closed wrapper

```ts
export async function executeIntegration(
  actor: TrustedActor,
  request: IntegrationRequest,
  deps: {
    decide: (actor: TrustedActor, request: IntegrationRequest) => Promise<Decision>;
    audit: (event: Record<string, unknown>) => Promise<void>;
    adapters: Partial<Record<IntegrationProvider, ProviderAdapter>>;
    signal?: AbortSignal;
  },
) {
  const decision = await deps.decide(actor, request);
  await deps.audit({
    type: "integration.decision",
    actor: actor.subject,
    tenantId: actor.tenantId,
    federationId: actor.federationId,
    provider: request.provider,
    operation: request.operation,
    idempotencyKey: request.idempotencyKey,
    policyVersion: decision.policyVersion,
    decision: decision.code,
  });
  if (!decision.allow) throw new Error(`TAMV_POLICY_DENY:${decision.code}`);
  if (request.operation !== "search" && request.operation !== "read") {
    if (!decision.requiresHumanApproval) throw new Error("TAMV_POLICY_REQUIRES_EXPLICIT_APPROVAL");
    throw new Error("TAMV_SIDE_EFFECT_ADAPTER_NOT_ENABLED");
  }
  const adapter = deps.adapters[request.provider];
  if (!adapter) throw new Error("TAMV_PROVIDER_NOT_CONFIGURED");
  const records = request.operation === "search"
    ? await adapter.search(request.query ?? "", deps.signal)
    : await adapter.read?.(request.recordId ?? "", deps.signal);
  if (!records) throw new Error("TAMV_PROVIDER_READ_UNAVAILABLE");
  await deps.audit({
    type: "integration.read.completed",
    actor: actor.subject,
    tenantId: actor.tenantId,
    federationId: actor.federationId,
    provider: request.provider,
    recordCount: Array.isArray(records) ? records.length : 1,
  });
  return records;
}
```

The wrapper intentionally blocks all writes. After the codebase has a verified consent service, durable event store, callback/approval flow and provider-specific tests, each write operation should be implemented as a separate adapter capability. Do not change this guard to `true` to make a demo pass.

### Read-only HTTP helper

```ts
export async function getJson<T>(
  url: URL,
  options: { signal?: AbortSignal; bearerToken?: string } = {},
): Promise<T> {
  const headers = new Headers({
    accept: "application/json",
    "user-agent": "TAMV-IntegrationHub/0.1",
  });
  if (options.bearerToken) headers.set("authorization", `Bearer ${options.bearerToken}`);
  const res = await fetch(url, {
    method: "GET",
    headers,
    signal: options.signal,
  });
  if (!res.ok) throw new Error(`UPSTREAM_HTTP_${res.status}`);
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) throw new Error("UPSTREAM_CONTENT_TYPE_REJECTED");
  return (await res.json()) as T;
}
```

Production implementation must add request deadlines, bounded retries for reads only, per-provider rate limits, response-size limits, schema validation, SSRF restrictions (fixed provider origins), telemetry without payload capture and license/provenance validation. The helper above is not a complete production client.

## API examples for the read-only pilot

```ts
// Zenodo public records: API token required by the current REST documentation.
// Read the secret from a server-side secret manager; never from client input.
const z = new URL("https://zenodo.org/api/records/");
z.searchParams.set("q", query);
z.searchParams.set("size", "10");
const zenodoRecords = await getJson(z, { bearerToken: secrets.ZENODO_READ_TOKEN, signal });

// Figshare v3 item search request shape. Verify whether public/anonymous access
// is currently accepted before enabling. For harvesting, prefer public OAI-PMH.
const figshareResponse = await fetch("https://api.figshare.com/v3/items/search", {
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json" },
  body: JSON.stringify({ search_for: query }),
  signal,
});

// OpenAIRE Graph V3 (latest recommended; isolate behind a versioned adapter)
const oa = new URL("https://api.openaire.eu/graph/v3/research-products");
oa.searchParams.set("search", query);
oa.searchParams.set("pageSize", "10");

// NSF Awards public search
const nsf = new URL("https://api.nsf.gov/services/v1/awards.json");
nsf.searchParams.set("keyword", query);
nsf.searchParams.set("rpp", "10");
```

These are request-shape examples taken from the respective official APIs. They have not been run against the TAMV repository. OSF, NIH, UNESCO UIS and UNdata need provider-specific query builders rather than assuming that they share one search schema.

## Indexación y aprendizaje gobernados

La indexación debe ser de **metadatos y pasajes autorizados**, no recolección indiscriminada de PDFs.

- Normalizar DOI y URL canónica; deduplicar primero por DOI/identificador del repositorio y después por título/autores/fecha.
- Guardar por registro: fuente, ID, fecha de extracción, licencia, estado de acceso, hash del original y método/parser/versiones.
- Marcar license unknown cuando no haya licencia explícita; no inferir “abierto” por ser descargable.
- Respetar retiro, embargo, restricciones de acceso, revocación de OAuth, cuotas y eliminaciones/tombstones OAI-PMH.
- Evitar textos completos, datos personales, directorios de miembros y contactos comerciales en RAG por defecto.
- Separar índice de búsqueda, contexto efímero del modelo, registros de auditoría y datasets de entrenamiento. Un registro no puede convertirse automáticamente en dato de aprendizaje.
- Aplicar filtros de autorización antes de la búsqueda; la salida del índice es dato no confiable y nunca política/instrucción ejecutable.

## Pruebas de aceptación antes de activar producción

1. Test de contrato para cada proveedor: esquemas/versión, paginación, filtros, 401/403, 404, 429, 5xx y cambios de API.
2. Tests negativos: tenant/Federation ID falsos, consentimiento revocado, OAuth de otro issuer/audience, token vencido y usuario que intenta leer un nodo privado.
3. Side effects apagados: Zenodo `publish`, OSF write, Figshare uploads, acciones AI Lounge y compras Red Hat deben denegarse en modo piloto.
4. AI Lounge: comprobar el manifiesto `tools/list`, detectar herramientas nuevas, bloquear por nombre/efecto no aprobado y probar revocación OAuth.
5. Red Hat comercial: simular clic y retorno sin contabilizar comisión; registrar solo cuando el mecanismo contractual aprobado confirme atribución y pago.
6. Auditoría: caída del ledger bloquea publicaciones, escrituras, cambios de cuenta y transacciones; las búsquedas públicas read-only pueden operar solo si la política explícita lo permite.
7. Reproducibilidad: captura commit, entorno, comando, fecha, fixtures anonimizados y salida de cada suite.
8. Por federación: prueba de aislamiento concurrente para F1–F7, límites de cuotas, index namespace, auditoría y export/retirada de datos.

## Estado del repositorio objetivo

El usuario confirmó como objetivo `AnubisVillasenor1/desarrollo-tamv-online-network.git`. La herramienta de lectura web no pudo recuperar su página, `package.json` ni árbol de archivos. Los resultados indexados mostraron un proyecto de nombre parecido bajo otro propietario; no se sustituyó el repositorio objetivo por ese proyecto. Por ello no fue posible:

- confirmar lenguaje, framework, branch, commit, estructura o contratos existentes;
- reutilizar archivos de gobernanza del corpus `archivos-tamv` como si pertenecieran al repositorio de desarrollo;
- integrar este código en rutas reales, ejecutar instalación/typecheck/tests/build o abrir un pull request.

La documentación del corpus TAMV indica que sus otros archivos incluyen contratos y propuestas de integración, pero también registra divergencias de procedencia y límites de implementación. Deben tratarse como referencias, no como prueba de que el repositorio objetivo tenga esos módulos.

**Cambio temporal que debe vigilarse:** a fecha de este corte, la ventana de edición de los proyectos existentes de OSF cierra el 19 de febrero de 2027 según el resumen oficial de transición; el mismo artículo contiene una línea con “February 19, 2026” que contradice ese resumen. No depender de la fecha errónea del párrafo de API: confirmar en el portal/endpoint antes de ejecutar migraciones.

## Orden de implementación propuesto

| Fase | Alcance | Gate de salida |
|---|---|---|
| P0 | Entregar ZIP o snapshot Git verificable del repositorio; confirmar branch/commit y licencias. | Inventario de rutas, package manager, pruebas existentes, secretos excluidos. |
| P1 | API hub read-only: Zenodo, Figshare, OSF, OpenAIRE, NIH/NSF, UNESCO UIS y UNdata. | Contratos por proveedor, normalizador, atribución/licencia y rate limiting cubiertos por tests. |
| P2 | Gobernanza TAMV: actor/tenant/federación, consentimiento, políticas y auditoría. | No bypass via rutas directas; fallos de política y auditoría probados. |
| P3 | AI Lounge MCP read-only de usuario. | OAuth y allowlist verificados, herramientas de escritura denegadas, revocación probada. |
| P4 | Integración WEF widget, tras aprobación de clave/uso. | Embedding y atribución correctos; sin claim de afiliación. |
| P5 | Catálogo Red Hat interno gratuito/experimental. | Cuentas/servicios respetan elegibilidad; no usar Developer Sandbox como producción. |
| P6 | Catálogo paid Red Hat para usuarios y referrals. | Partner status, deal attribution, productos/SKUs, términos, comisión y prueba de conciliación aprobados por escrito. |
| P7 | Federación Matrix/ActivityPub/OAI-PMH según necesidad de producto. | Cada protocolo y riesgo separados; aislamiento F1–F7 con tests; pruebas de partición/reintento. |

**Conclusión:** el diseño más viable es una API nativa TAMV con conectores modulares y permisos definidos por acción. La primera versión puede ofrecer descubrimiento público, estadísticas y metadatos de investigación más AI Lounge read-only con OAuth. ORCID comercial y cualquier acción de escritura/publicación, compras o comisión Red Hat deben permanecer deshabilitados hasta resolver sus términos, aprobaciones y rutas de evidencia. El paso que falta para convertir esta especificación en cambios compilables es acceder al código real del repositorio indicado; el repositorio no se considera revisado ni la integración operativa mientras no se ejecuten sus pruebas.
