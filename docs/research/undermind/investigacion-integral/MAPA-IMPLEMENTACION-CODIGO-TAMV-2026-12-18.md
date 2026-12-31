<!--
Source: Undermind workspace 35383148-1cf7-4662-8e78-a2ce27051a53
Source path: /investigacion-integral/Mapa de implementación de código TAMV
Migration status: curated research import; not proof of implementation or independent verification.
Content SHA-256: cc832734d42b348f624b7009007660c0c3f833a8ecfaa0bde81522cb1d6ec8b4
-->

# Mapa de implementación de código TAMV

**Corte del análisis:** 18 de diciembre de 2026.  
**Objeto:** traducir las carpetas, documentos rectores, artefactos técnicos y 20 búsquedas profundas de `investigacion-integral` en módulos, contratos, APIs y pruebas para TAMV.  
**Estado:** diseño de implementación y código base de referencia. **No** es un cambio integrado en el repositorio de producción, compilación, despliegue ni certificación.

## Conclusión ejecutiva

La documentación converge en un sistema TAMV con seis capacidades técnicas centrales: gobernanza ejecutable, registro de afirmaciones y fuentes, ingesta/indexación trazable, federación de servicios, un gateway seguro para Isabella y un plano de evidencia/auditoría. Deben conectarse bajo una API y un conjunto de contratos comunes, pero no fundirse en un proceso monolítico: cada proveedor, federación, conjunto de datos y operación con efectos externos requiere un adaptador y una política propia.

La regla de implementación es:

```text
DOCUMENTADO ≠ ESPECIFICADO ≠ IMPLEMENTADO ≠ PROBADO ≠ OPERADO ≠ EVALUADO INDEPENDIENTEMENTE
```

La primera entrega viable es de **solo lectura y efectos apagados**: identidad confiable, consulta de metadatos, claim ledger, RAG con acceso filtrado, contratos versionados y audit trail. Publicar, pagar, modificar cuentas, usar credenciales de terceros, ejecutar acciones de agentes o adoptar criptografía PQC requiere gates y pruebas adicionales.

## Alcance y límites de la lectura

Se recorrió la estructura actual de las siete subcarpetas, los documentos rectores, los inventarios de `archivos-tamv-fuente`, los artefactos de gobernanza/código relevantes y los informes de las 20 búsquedas profundas. Se usaron las síntesis de ingestión y auditoría ya existentes para clasificar los 119 objetos archivados del snapshot de `archivos-tamv`.

Esto no equivale a leer línea por línea cada uno de los 119 objetos, cada parte de las exportaciones bibliográficas ni los 5.404 resultados sumados de búsquedas. Los resultados se solapan; no son obras únicas. Los PDFs del corpus Isabella tampoco se trataron como código: el readiness dice que hay 200 registros con PDF disponible, pero derechos por revisar y cero textos cuya ingesta al runtime se haya verificado. La matriz cubre los documentos y familias actuales y señala dónde hace falta extracción, derechos o inspección de la fuente original.

**Bloqueo de integración:** el usuario confirmó como objetivo `AnubisVillasenor1/desarrollo-tamv-online-network`. En los documentos del workspace aparecen referencias a `OsoPanda1/desarrollo-tamv-online-network` y a varios repositorios distintos; además, el README del snapshot `archivos-tamv` describe otro producto y rutas no presentes en ese snapshot. Se conserva la instrucción más reciente del usuario, pero no se asume que los otros árboles, rutas, comandos o licencias correspondan al repositorio objetivo. No se dispone aquí de un checkout verificable para insertar código, ejecutar pruebas o comprobar el build.

## Modelo de madurez del código

| Estado | Evidencia mínima para asignarlo |
|---|---|
| `DECLARED` | Una fuente afirma la capacidad; no confirma artefacto. |
| `SPECIFIED` | Contrato, esquema, política y límites identificables. |
| `IMPLEMENTED` | Código localizable en un repositorio y commit exactos. |
| `TESTED` | Comando, entorno, datos de prueba y resultado reproducibles. |
| `OPERATED` | Servicio observado en un entorno y periodo definidos, con telemetría. |
| `INDEPENDENTLY_EVALUATED` | Revisor, alcance, método, acceso, conflictos y resultado documentados. |

No promover un módulo de estado porque exista una carpeta, una prueba escrita, un DOI, un hash, una firma, una declaración generada por IA o un endpoint que devuelve HTTP 200. Esta separación se aplica a toda la integración.

## Traducción de las carpetas

| Carpeta o fuente | Traducción a módulos/API/script | Prueba principal y estado actual |
|---|---|---|
| Raíz de `investigacion-integral` | `evidence-catalog`: documentos rectores, estado de búsqueda, claim ledger, mapa de versiones y páginas públicas. | Pruebas de conteos y enlaces; distinguir el mapa histórico del inventario actual. El mapa maestro se actualizó a 20 búsquedas; reconciliar las demás presentaciones que aún conservan el corte de 19. |
| `archivos-tamv-fuente` | `source-ingest`, `policy-kernel`, `skills-registry`, `release-integrity`, `pqc-lab`; además, ETL separado para RIS/BibTeX/XML. | El inventario contiene especificaciones, tests, logs, código, binarios y duplicados. `skills-loader.ts` sólo devuelve `dispatched`, no ejecuta el skill. Release indica `UNSIGNED_RELEASE_PENDING`; ningún fragmento debe declararse integrado sin el repo/commit de origen. |
| `blockchain-evolution` | `evidence-ledger` con backend intercambiable, recibos canonicalizados, idempotencia, anclaje opcional y adaptadores de verificación cross-ledger. | Test de reorg/finality, duplicados, crash-after-commit, proofs inválidos, replay y recuperación. Usar blockchain sólo cuando el modelo de confianza lo requiera; event sourcing y proofs no son motivo automático para desplegar una cadena [Aug24b, Bel00, Oua26]. |
| `federacion` | `integration-hub`, contratos OpenAPI, identidad OIDC/OAuth, adaptadores read-only y gateways separados para inferencia y efectos. | Contract tests por proveedor, scopes mínimos, aislamiento F1–F7, timeouts, 429/5xx, cambio de esquema. La matriz de APIs se encuentra en **Integración de APIs y servicios TAMV**; no se ejecutó en el repo objetivo. |
| `gobernanza-comunitaria` | `governance-records`: propuestas, autoridades, quórum cuando sea definido, actas, apelaciones, consentimiento y revocación. | Prueba de derechos por nivel, apelación, conflicto de interés, quórum y transparencia. No convertir estudios de casos en prueba de impacto de TAMV [Jha21, Car20, Man24]. |
| `ia-agentes-y-gobernanza` | `capability-registry`, `tool-effect-gateway`, aprobación vinculada al payload y suite de red-team. | Inyección indirecta, herramientas no autorizadas, argumentos alterados tras aprobación, tool rug-pull, token replay, egress y denegación por error de política [Abd23, Deb24, Shi25]. |
| `investigacion-abierta` | `claims-api`, `source-registry`, paquete RO-Crate/PROV, entitlement service, publisher workflow y componentes web accesibles. | Claim→source trace; verificación de licencia; no-confundir FAIR con acceso irrestricto; roles/appeals; prueba teclado/lector/subtítulos. La cifra de 20 slots de imagen y 12 de video es un contrato de contenido del search, no evidencia de que el sitio ya esté poblado. |
| `isabella-native-llm-corpus` | `corpus-ingest`, `document-store`, índices BM25+denso, reranker opcional, cita por chunk y eval harness ES/EN. | Rights gate, dedupe, reconstrucción determinista, filtros de acceso antes de recuperar, abstención, citación, poisoning/injection y medición Recall@k/nDCG/cita/latencia. Readiness: 200 PDFs disponibles en Undermind; 0/200 ingestados al runtime verificado. |

### Traducción de cada documento rector

| Documento | Qué debe convertirse en software | Estado/documentación que no debe sobreinterpretarse |
|---|---|---|
| **Mapa maestro de evidencia** | Claim ledger, catálogo de fuentes, estados de madurez, evidencia contradictoria y matriz claim→artefacto→prueba. | Los conteos del mapa son cortes temporales; el corte bibliográfico sigue fechado el 15 dic y la cifra de documentos archivados requiere reconciliación. |
| **Presentación integral de TAMV Online Network** | CMS con afirmaciones versionadas, autoría declarada, páginas de transparencia, campos de fuente/fecha y bloqueos de publicación cuando falte soporte. | Es presentación y síntesis, no certificación, auditoría independiente ni evidencia de que los módulos se operen. Las cifras que presenta quedaron al corte 17 dic. |
| **Guía manual de integración de investigación TAMV** | Registro `source_register`, `claim_ledger`, gates de release y CI para ejecutar typecheck/test/build con SHA, entorno y resultado. | La guía usa rutas/comandos de un README y un inventario que no se cotejaron con el checkout actual; su conteo de 38 funciones y el mapeo de los 8 repositorios deben validarse en el árbol correcto. |
| **TAMV-literature-roadmap-v1** | Requirement registry con relación literatura→requisito→componente→test→resultado; versionado por repositorio. | Los 8 repos nombrados no son un monorepo uniforme; el texto no autoriza a fusionarlos ni confirma sus estados actuales. |
| **TAMV-multiuniverso-architecture-v1** | Grafo/ontology APIs, RO-Crate/PROV manifests, control de versiones de evidencia y evaluador HCU con incertidumbre. | La fuente menciona `OsoPanda1/desarrollo-tamv-online-network` y conteos de código del corte 4 dic; no sustituye el target `AnubisVillasenor1` confirmado por el usuario ni demuestra despliegue. |
| **TAMV-section-evidence-v1** | Claim schema y pipeline de publicación que exige fuente, alcance, versión, licencias, alternativa textual, captions/transcripts y revisión. | Matriz editorial histórica; no es auditoría actual de cada página. Sus slots 20/12 son un requerimiento de diseño, no contenido real publicado. |
| **Puente PQC de TAMV** | Sandbox de referencia aislado, pruebas de vectors/interoperabilidad, inventario crypto y crypto-provider interface detrás de gates. | Propuesta candidata; pruebas 7/7 y 17/17 reportadas no reproducidas aquí; no usar código de CLI/archivos temporales en producción. |
| **CORPUS-200-READINESS** | Corpus ingestion queue, rights review, source artifact store, chunk/index versions, retrieval benchmark y rollback. | 200 PDFs disponibles, 0/200 runtime ingestados verificados; el número no significa 200 obras únicas ni derechos revisados. |
| **TAMV Native AI Gateway research synthesis** | Registro de modelos/proveedores, PDP, broker de credenciales, streaming adapter, effect gateway, evidence plane y adversarial test suite. | Arquitectura recomendada; no está conectada ni medida en el repositorio objetivo. SLOs ahí incluidos son propuestas, no resultados observados. |
| **Integración de APIs y servicios TAMV** | Adaptadores por servicio, OAuth scopes, public metadata search, attribution, rate limits, licenses, commercial referral state. | Matriz documental: no todos los servicios tienen API de datos; Red Hat requires partner terms, ORCID API has restrictions, OSF Projects is transitioning. No connectors were compiled. |

### Traducción de las 119 unidades archivadas en `archivos-tamv-fuente`

La carpeta se ingirió como un archivo compuesto, no como un código base coherente. La implementación debe separar al menos estas familias:

| Familia de archivos del snapshot | Pipeline/módulo nativo destino | Gate antes de usar |
|---|---|---|
| `FUENTE__README`, `ADR-001`, `ROADMAP`, `LIMITATIONS`, `SECURITY`, `NOTICE`, licencias | Policy manifest, release checklist, license inventory, threat model. | Confirmar repo y rutas de origen; no tratar un paquete Qoder como la aplicación web completa. |
| `CODIGO__contracts.ts`, `CODIGO__baseline.json`, `CODIGO__governance-manifest.json` | Versioned API schemas y configuración del PDP. | Validación runtime del schema; migración compatible; política firmada; comparar código implementado con contrato. |
| `CODIGO__skills-loader.ts`, `CODIGO__skill-registry.ts` | Skill registry + dispatcher de adapters. | El loader actual devuelve una respuesta `dispatched` sin invocar el skill; debe permanecer deshabilitado o etiquetarse catalogue-only hasta un handler funcional. |
| `CODIGO__sign-governance-pack.ts` | CLI/server release signer-verifier. | Validar schema, alg, keyId, dominio, digest, trust root, rotación y anti-rollback; el manifiesto archivado está unsigned. |
| `FUENTE__TAMV_PQC_Bridge...`, `CODIGO__pqc-envelope.yml`, `CODIGO__docker-composev2.yml`, `PRUEBA__test_tamv_pqc_v1.py` | Isolated crypto lab, fuzz/interop harness y policy-gated crypto adapter. | Sin uso de claves de producción; reproducir en entorno fijado; revisar protocolos y librería; persistir anti-replay; auditoría independiente. |
| `PRUEBA__providers`, `agent`, `composition`, `music`, `midi`, `pcm`, `dsp` | Provider contracts, agent effects, audio/music pipeline. | Ejecutar suites en commit objetivo; comprobar que mocks no se presentan como proveedor o modelo real. |
| `EVIDENCIA__tracked.patch`, `vitest-baseline`, `tsc-files`, `sim_results` | Historical build-evidence importer. | Marcar fecha/SHA/entorno; usar solo como baseline histórico hasta rerun actual. |
| `BIBLIOGRAFIA__*.bib/ris/xml` y partes | Reference import worker. | Reunir partes y validar checksums; dedupe por DOI/identificador/título; resolver cite keys; no indexar concatenación rota. |
| `FUENTE__revision`, `isafinal`, `isabellagenoma`, `isabellaV6learning`, `machinelearning_isabella`, `MAGPIE`, `Quickstart` y compendios | Requirements/proposal store, dependency map, contradiction ledger. | Mantener los claims en `DECLARED` o `SPECIFIED` hasta cotejar código; fuentes declaran API externa, RAG in-memory, PQC stubs y filtros regex. |
| objetos Git, hooks `.sample`, `.jar`, `.pyc`, binarios, configs de runtimes ajenos | Inventory/quarantine; no se integran a la app por defecto. | Verificar procedencia/licencia y escanear en sandbox; no ejecutarlos durante la ingesta documental. |

La clasificación anterior traduce las familias visibles y el protocolo existente de auditoría; no declara una lectura línea por línea de cada fragmento segmentado. Para afirmar cobertura integral del archivo, completar un manifest `source_id → original path → blob SHA → extraction status → license → code relationship` y conciliar cada uno de los 125 blobs del snapshot.

## Traducción de las búsquedas profundas

| Búsqueda | Módulo o entrega ejecutable | Gate de aceptación |
|---|---|---|
| Open Science governance and transparent AI infrastructure | `evidence-catalog`, claim ledger, source register, estados de madurez, política de derechos y mantenimiento. | Cada claim público apunta a versión/artefacto/prueba/alcance; no elevar arquitectura a producción. |
| Isabella native LLM corpus and retrieval architecture | Ingesta versionada, hybrid retrieval, citas por span, benchmark español/inglés, control de licencias. | 200 obras canónicas con derechos revisados y prueba de recuperación/abstención; no afirmar modelo entrenado por cargar PDFs. |
| Arquitecturas soberanas, gobernanza IA y ecosistemas digitales | Kernel de autoridad, política de identidad, auditoría y mapa de dependencias. | Denegar con contexto no confiable; ejecutar pruebas de seguridad y observabilidad contra commit real. |
| IA confiable, agentes y seguridad de producción | Gateway de efectos y permisos de herramienta, evaluación continua, approval binding. | Ningún efecto sin autorización determinista; probar entradas hostiles y caminos de bypass. |
| Zero knowledge, privacy and post-quantum blockchain prototypes | Interfaces de crypto provider, recibos firmados, ZK opcional, perfil crypto-agile. | No implementar algoritmo propio; revisar proveedor, vectores, claves, downgrade y performance antes de producción. |
| Blockchain architecture and scalability prototypes 2022–2026 | Backend de evidencia desacoplado de consensus; event log primero; ledger adapter opcional. | Medir workload, fallas, throughput y recuperación; no importar TPS de papers/vendor como SLO TAMV. |
| Blockchain interoperability, governance, auditability and recovery | Cross-domain message contract, finality verifier, idempotency, recovery state machine. | Pruebas reorg/replay/censorship/ambiguous-write y verificación independiente de proofs. |
| Open-source security assessment and verifiable software provenance | SBOM, build provenance, artifact signing, consumer verification, release gate. | Separar score, self-attestation, firma, procedencia, auditoría y certificación; ninguna puntuación es aprobación. |
| Interoperabilidad federada, identidad y contratos de API | OIDC/OAuth middleware, workload identity, versioned API contracts, event schema. | Issuer/audience/scope tests, tenancy negative tests, idempotency y compatibilidad de versiones. |
| Gobernanza de plataformas comunitarias y soberanía digital latinoamericana | Modelo de decision rights, proceso de apelación, registro de autoridad local/federativa. | Probar participación, revisión, resolución de disputas y control de datos; no inferir legitimidad del diagrama. |
| TAMV encyclopedia evidence audit and socio-technical governance | Claim graph y source ledger con apoyo/refutación, historial y revisión humana. | Claims atómicos, pinpoint evidence, estado no binario y evidencia contraria. |
| TAMV Secure Encyclopedia Membership and Knowledge Commons | Server-side entitlements, subscription state, webhook idempotency, límites de acceso y licencias. | No confiar en flags del cliente; prueba de replay, reordenamiento, usuario/tenant sustituto y acceso directo a assets. |
| TAMV Encyclopedia Architecture and Evidence Publishing | JSON-LD/RO-Crate/PROV profile, versioned read API, snapshots citables y SHACL/validation adapter. | Export/import en herramienta independiente; validar schema y licencias; no declarar que shape-valid equivale a truth-valid. |
| TAMV Verifiable Governance and Reproducible Digital Twins | Event schemas, proof verifier, reproducible run manifest, V&V/UQ para digital twin. | Integridad vs verdad; deterministic replay; calibrated uncertainty and real-world reference tests. |
| TAMV Open Knowledge Multi-Universe Architecture | Knowledge graph por dominios y vocabularios enlazados, no “universos” como objetos físicos. | Mapping provenance, PID resolution, schema migration, claim provenance y UQ. |
| Enciclopedia TAMV — trazabilidad académica y consolidación | Bibliography importer, evidence grading, version chronology, DOI/ORCID/ROR resolver. | Normalización y dedupe comprobables; asignar clase de fuente y no atribuir revisión por pares por DOI. |
| TAMV web research evidence and source citations | Source-capture API, citation resolver, media metadata, privacy-aware analytics. | Fuente, fecha, licencias, idioma y alcance visible; testear enlaces/retirada y no inferir asociación institucional. |
| Accessible multimedia web experience and visual storytelling | Content schema para media, alt text contextual, transcripts/captions, lazy loading y embeds por consentimiento. | WCAG 2.2 AA objetivo; keyboard/AT/manual media review; metadata de derechos. |
| Infraestructura científica abierta, procedencia y evaluación verificable | FAIR metadata, CARE permissions, repository adapters, RO-Crate bundles y sustainability ledger. | Separar acceso, licencia, portabilidad, gobernanza y sostenibilidad; pruebas de export/reuse. |
| Production-grade AI Gateway systems and native TAMV gateway architecture | Model gateway + efecto gateway, PDP, capability broker, audit intents, provider router. | Policy/consent before side effect, durable intent before effect, outcomes incl. `UNKNOWN`, no fallback policy escalation. |

## Estructura de código propuesta

Estos son nombres de módulos de referencia, no rutas confirmadas del repositorio. Tras obtener el checkout, mapearlos al framework y ORM ya existentes; no crear una segunda app ni duplicar autenticación.

```text
src/
  core/
    contracts/             # Zod/JSON-schema equivalents + API versions
    identity/              # trusted user/workload context and federation boundary
    policy/                # pure decision function, policy version and obligations
    evidence/              # source/claim records and provenance relationships
  services/
    integrations/          # one adapter per provider; no provider owns TAMV authority
    ingestion/             # quarantine -> license/right check -> parse -> hash -> index
    retrieval/             # access filter -> BM25+dense -> fuse -> rerank -> citation spans
    execution/             # model API gateway; tool/effect gateway; approvals
    audit/                 # append-only intent/outcome adapter and checkpoints
    entitlements/          # subscription/role/account entitlement service
    federation/            # F1-F7 namespaces, contracts, message outbox and relay
  routes/                  # versioned, authenticated HTTP endpoints
  workers/                 # idempotent ingestion/index builds and reconciliation jobs
  tests/
    unit/ integration/ contracts/ security/ recovery/ accessibility/
```

### Core contract and deterministic PDP

El siguiente ejemplo es una función TypeScript pura para expresar la política documentada en `baseline.json` y `ADR-001`. Requiere validar el esquema de entrada antes de invocarla. Los valores de identidad/tenant deben provenir del middleware servidor, no del body ni de headers controlados por el cliente.

```ts
export type Maturity =
  | "M0-declared" | "M1-contracted" | "M2-implemented"
  | "M3-tested" | "M4-operated" | "M5-audited";
export type Risk = "R0" | "R1" | "R2" | "R3" | "R4" | "R5";
export type Federation = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";

declare const trustedContextBrand: unique symbol;
export interface TrustedContext {
  readonly [trustedContextBrand]: true; // creado sólo por el middleware servidor
  subject: string;
  tenantId: string;
  federation: Federation;
  audience: string;
  identityVerified: true;
  sessionId: string;
}
export interface CapabilitySpec {
  id: string;
  risk: Risk;
  minMaturity: Maturity;
  allowedFederations: readonly Federation[];
  requiresConsent: boolean;
  requiresSignedRelease: boolean;
  hasExternalEffect: boolean;
}
export interface RequestFacts {
  // Facts loaded/verified server-side; never accept maturity, consent or release state from the client.
  resourceId: string;
  action: string;
  payloadDigest: `sha256:${string}`;
  maturity: Maturity;
  consentValid: boolean;
  releaseSignatureValid: boolean;
  killSwitchActive: boolean;
  approval?: {
    reviewer: string;
    payloadDigest: `sha256:${string}`;
    expiresAt: string;
  };
}
export type Denial =
  | "UNKNOWN_CAPABILITY" | "UNTRUSTED_CONTEXT" | "FEDERATION_MISMATCH"
  | "KILL_SWITCH_ACTIVE" | "MATURITY_TOO_LOW" | "EVIDENCE_MISSING"
  | "CONSENT_REQUIRED" | "RISK_REQUIRES_HUMAN" | "RISK_PROHIBITED";
export type PolicyDecision =
  | { allowed: true; code: "ALLOWED"; policyVersion: string; payloadDigest: string }
  | { allowed: false; code: Denial; policyVersion: string };

const maturityRank: Record<Maturity, number> = {
  "M0-declared": 0, "M1-contracted": 1, "M2-implemented": 2,
  "M3-tested": 3, "M4-operated": 4, "M5-audited": 5,
};

export function decideCapability(
  ctx: TrustedContext | null,
  spec: CapabilitySpec | null,
  facts: RequestFacts,
  policyVersion: string,
): PolicyDecision {
  const deny = (code: Denial): PolicyDecision => ({ allowed: false, code, policyVersion });
  if (!spec) return deny("UNKNOWN_CAPABILITY");
  if (!ctx || !ctx.identityVerified || !ctx.subject || !ctx.tenantId || !ctx.audience)
    return deny("UNTRUSTED_CONTEXT");
  if (!spec.allowedFederations.includes(ctx.federation)) return deny("FEDERATION_MISMATCH");
  if (facts.killSwitchActive) return deny("KILL_SWITCH_ACTIVE");
  if (maturityRank[facts.maturity] < maturityRank[spec.minMaturity])
    return deny("MATURITY_TOO_LOW");
  if (spec.requiresSignedRelease && !facts.releaseSignatureValid)
    return deny("EVIDENCE_MISSING");
  if (spec.requiresConsent && !facts.consentValid) return deny("CONSENT_REQUIRED");
  if (spec.risk === "R5") return deny("RISK_PROHIBITED");
  if (spec.risk === "R4") {
    const a = facts.approval;
    const expiresAt = a ? Date.parse(a.expiresAt) : Number.NaN;
    if (!a || !Number.isFinite(expiresAt) || a.reviewer === ctx.subject ||
        a.payloadDigest !== facts.payloadDigest || expiresAt <= Date.now())
      return deny("RISK_REQUIRES_HUMAN");
  }
  return { allowed: true, code: "ALLOWED", policyVersion, payloadDigest: facts.payloadDigest };
}
```

**No desplegar este ejemplo como PDP completo todavía.** Faltan el esquema de validación, revocación/consent DB, policy signature and anti-rollback, request canonicalization, audience verification, audit persistence, reason/obligation policy and tests against all call paths. En particular, el digest de payload debe provenir de una canonicalización de protocolo verificada, no de `JSON.stringify()` improvisado.

### Efectos externos y evidencia antes de ejecutar

Un efecto no debe ejecutarse directamente desde el handler HTTP ni desde un callback de modelo. Toda operación con efectos necesita un permiso de un solo uso vinculado a principal, tenant, federación, audiencia, acción, recurso, digest del payload y expiración. La aprobación humana se exige cuando lo determina la política (por ejemplo R4); R5 se deniega siempre. Antes de llamar al proveedor, consumir atómicamente el permiso y guardar la intención durable. No reintentar una escritura si el proveedor pudo aceptar la primera llamada y la respuesta se perdió.

```ts
export type EffectState = "DENIED" | "INTENT_COMMITTED" | "COMMITTED" | "FAILED" | "UNKNOWN";
export interface BoundPermit {
  id: string; decisionId: string; requestId: string; subject: string; tenantId: string;
  federation: Federation; audience: string; provider: string; action: string; resourceId: string;
  payloadDigest: `sha256:${string}`; idempotencyKey: string;
  policyVersion: string; expiresAt: string;
}
export type BoundDecision =
  | { allowed: false; code: Denial; decisionId: string; policyVersion: string }
  | { allowed: true; code: "ALLOWED"; decisionId: string; policyVersion: string;
      payloadDigest: `sha256:${string}` };

export interface EffectStore {
  appendDenial(input: { requestId: string; decisionId: string; code: string }): Promise<void>;
  // One DB transaction must verify permit exists, is unexpired/unrevoked/unused,
  // bindings match, and append INTENT with a unique idempotency key.
  consumePermitAndAppendIntent(input: {
    permit: BoundPermit; decisionId: string; requestId: string; idempotencyKey: string;
  }): Promise<void>;
  appendOutcome(input: {
    requestId: string; state: "COMMITTED" | "FAILED" | "UNKNOWN";
    providerReceipt?: string; errorCode?: string;
  }): Promise<void>;
}

export async function runProtectedEffect<T>(args: {
  context: TrustedContext; decision: BoundDecision; permit: BoundPermit;
  requestId: string; action: string; resourceId: string;
  provider: string; idempotencyKey: string; store: EffectStore;
  callProvider: (idempotencyKey: string) => Promise<{ value: T; receipt?: string }>;
}): Promise<T> {
  const d = args.decision, p = args.permit, c = args.context;
  if (!d.allowed) {
    await args.store.appendDenial({ requestId: args.requestId, decisionId: d.decisionId, code: d.code });
    throw new Error(`DENIED:${d.code}`);
  }
  if (d.decisionId !== p.decisionId || d.policyVersion !== p.policyVersion ||
      d.payloadDigest !== p.payloadDigest || p.requestId !== args.requestId ||
      p.idempotencyKey !== args.idempotencyKey || p.subject !== c.subject ||
      p.tenantId !== c.tenantId || p.federation !== c.federation || p.audience !== c.audience ||
      p.provider !== args.provider || p.action !== args.action || p.resourceId !== args.resourceId) {
    await args.store.appendDenial({ requestId: args.requestId, decisionId: d.decisionId,
      code: "PERMIT_BINDING_MISMATCH" });
    throw new Error("DENIED:PERMIT_BINDING_MISMATCH");
  }
  // Durable, atomic, one-use consumption must happen before the external call.
  await args.store.consumePermitAndAppendIntent({ permit: p, decisionId: d.decisionId,
    requestId: args.requestId, idempotencyKey: args.idempotencyKey });
  try {
    const result = await args.callProvider(args.idempotencyKey);
    await args.store.appendOutcome({ requestId: args.requestId, state: "COMMITTED",
      providerReceipt: result.receipt });
    return result.value;
  } catch {
    // Conservatively mark ambiguous network outcomes UNKNOWN; reconcile before retry.
    await args.store.appendOutcome({ requestId: args.requestId, state: "UNKNOWN",
      errorCode: "PROVIDER_OUTCOME_AMBIGUOUS" });
    throw new Error("EFFECT_OUTCOME_UNKNOWN:reconcile-before-retry");
  }
}
```

El permiso debe crearse en el servidor y consumirse una sola vez en una transacción de almacenamiento durable. Este ejemplo sigue siendo contrato de referencia: no implementa el store, la firma del permiso, canonicalización, revocación concurrente ni los adaptadores de proveedores. Si escribir el outcome falla después de una acción, el sistema debe alertar y reconciliar; no convertir ese fallo en éxito.

### APIs nativas propuestas

| Endpoint de referencia | Módulo | Regla de autorización |
|---|---|---|
| `GET /api/v1/sources` | Catálogo de fuentes | Acceso filtrado por ámbito; exponer licencia/estado y fecha. |
| `POST /api/v1/sources/ingest` | Ingesta | Consentimiento/derechos revisados; cuarentena; no confiar en archivos como instrucciones. |
| `GET /api/v1/claims/:id` | Claim ledger | Filtrar evidencia por permisos antes de devolver datos. |
| `POST /api/v1/claims` | Edición de claims | Identidad autenticada; versión optimista; evidencia y editor registrables. |
| `GET /api/v1/search` | Retrieval | Filtrar autorización antes del índice; citar chunk IDs; permitir abstención. |
| `POST /api/v1/ai/query` | Isabella gateway | Política de proveedor/modelo, propósito, consentimiento, budget y data residency. |
| `POST /api/v1/tools/:toolId/authorize` | PDP/effect gateway | Validar argumentos, recurso y digest canónico; emitir un uso de capacidad; no ejecución directa. |
| `POST /api/v1/tools/:toolId/execute` | Ejecución de tool | Re-evaluar permisos al commit boundary; registrar intención durable; idempotencia. |
| `GET /api/v1/federations/:id/health` | Federación | Health metadata only; no filtrar credenciales/PII. |
| `GET /api/v1/evidence/:eventId` | Auditoría | Acceso de auditoría por función/tenant; redactar datos sensibles. |
| `POST /api/v1/webhooks/:provider` | Entitlements | Verificar firma del raw body, dedupe por provider+event ID, transacción y reconciliación. |
| `GET /api/v1/entitlements/me` | Membresía | Derivar `subject` del servidor; nunca aceptar tier/plan como truth del cliente. |

Los endpoints son contratos sugeridos, no rutas confirmadas del repositorio. La documentación del repo y su framework se debe inspeccionar antes de crear rutas para evitar duplicar auth, routers, ORM o handler existentes.

## Matriz de archivos documentales y artefactos fuente

| Familia actual de archivos | Función en código | Tratamiento recomendado |
|---|---|---|
| `README`, `ADR-001`, `ROADMAP`, `LIMITATIONS`, `SECURITY`, `NOTICE`, licencias | Política, requisitos de release, threat model, licencia y condiciones de uso. | Traducir obligaciones a contratos y gates de CI. No copiar marketing como requisitos; licencia por archivo/paquete antes de fusionar. |
| `contracts.ts`, `baseline.json`, `governance-manifest.json` | Catálogo de claims/capacities, maturity, risk, consent, release integrity. | Convertir a schema validado + pure PDP + control server-side; preservar estado `UNSIGNED_RELEASE_PENDING` hasta firma auténtica y verificación. |
| `sign-governance-pack.ts` | Firmar/verificar releases. | Mantener claves fuera del repo; validar schema/alg/keyId/domain/digest; prueba de tampering, malformed, wrong key, rotation y anti-rollback. No fabricar firma. |
| `skills-loader.ts`, `skill-registry.ts` | Registro y dispatch de capacidades. | El loader archivado sólo devuelve `{status:"dispatched"...}`; no es ejecución. Implementar adapters contractuales o etiquetarlo `CATALOG_ONLY`; bloquear plugins desconocidos y medir sus efectos. |
| `PRUEBA__*.test.ts`, `test_tamv_pqc_v1.py` | Tests de audio, composición, agentes, PQC. | Tests existentes en un archivo no demuestran ejecución ni procedencia en commit. Ejecutar en checkout real; aislar fixtures; revisar pruebas que afirman comportamiento mock/stub. |
| `pqc-envelope.yml`, `docker-composev2.yml`, `Dockerfile-update` | Sandbox y CI declarativos. | Revisar dependencia/commit pinned, network none, read-only, no-new-privileges, `cap_drop`; el archivo no prueba que GitHub Actions corrió. No usar sobre PQC de referencia con claves temporales en producción. |
| `tracked.patch`, `tsc-files*.txt`, `vitest-baseline.log`, `sim_results.json` | Evidencia de estado en fecha/corte específico. | Asociar al commit/comando/entorno; tratar como evidencia histórica; no usar como estado actual si no hay CI vinculada. |
| Bibliografía `bib/ris/xml` segmentada | ETL de referencias y source register. | Importer reproducible, normalización DOI/title/author/year, record de duplicates, no copiar 4k-plus references sin export íntegro y reconciliation. |
| `revision`, `isafinal`, `isabellaV6learning`, `machinelearning_isabella`, `MAGPIE`, `Quickstart`, compendios | Requisitos, hipótesis, narrativas y propuestas. | Clasificar claim por claim; respetar contradicciones. La fuente `revision.txt` dice que el runtime no tiene LLM propio, usa APIs externas, RAG en memoria, PQC stubs y filtro por regex; no implementar afirmaciones de marketing como hechos. |
| Git packs, hooks, JAR, `.pyc`, configuraciones heterogéneas, artefactos binarios | Ninguna feature runtime hasta validar su pertenencia. | Quarantine/inventory only; no ejecutar; revisar licencias/procedencia/secret-scan fuera del runtime. |
| Docs de arquitectura, presentación, roadmap y sección de evidencia | Manuales operativos y políticas de publicación. | Convertir a `docs/architecture`, `docs/api`, `docs/security`, `docs/evidence`; documentar versión y estado de cada requisito. |

### Reglas específicas al traducir las fuentes heterogéneas

- Preservar contradicciones entre Isabella Cero/V6, Genesis, MAGPIE, CROWN/YUN y los nombres de F1–F7; usar un glosario con alias y versiones, no renombrar por intuición.
- Evitar afirmar 7 federaciones en operación solo por tener siete IDs; exigen identidades, autorización local, estado, contratos, pruebas de aislamiento y observación separadas.
- Mantener música/audio como módulos aparte. Los tests `agent.test.ts` reportan un `local-rule-agent` determinista y un heurístico conocido; no presentarlo como modelo neural ni generación de producción.
- No importar database/payment code de `isafinal.txt`; la síntesis de ingestión identificó deuda de seguridad en authority-from-client, transacciones separadas, idempotencia y ejemplos incompletos.
- No usar “crypto”, “WORM”, “immutable” o “PQC” como atributo de producción sin clave real, almacenamiento durable, verificador, tests de recuperación, threat model y revisión independiente.
- No incorporar datos ni entrenamiento de Isabella desde registros con licencia desconocida; `license: unknown` es bloqueante para retención/redistribución, no permiso por omisión.

## Plan de implementación por gates

| Gate | Código y documentos | Verificación antes de avanzar |
|---|---|---|
| P0 — procedencia | Check-out read-only del repo confirmado; branch/SHA/license/manifest; inventario de secretos sin exponer valores. | Resolver referencia AnubisVillasenor1 vs OsoPanda1; clasificar `archivos-tamv` como repo separado. No crear rutas hasta ver el árbol. |
| P1 — contrato común | Schemas de principal, federación, source/claim, capability, consent, decision, audit event. | JSON Schema/TypeScript tests; deny on invalid input; schema versioning; no trust client-supplied identity. |
| P2 — base de gobernanza | PDP puro, release gate, consent lookup, kill switch, approval exact-digest. | Unit + property tests para cada denial code; approver≠requester; expired/revoked approval; R5 always prohibited. |
| P3 — registros durables | Postgres/migraciones según target actual; source register, claim ledger, audit intent/outcome, idempotency tables. | Migration up/down; unique keys; transaction/recovery tests; backups and restore; no raw secret payload logging. |
| P4 — evidence/RAG | Ingest pipeline quarantine and rights gate, parsing, digest, chunks, hybrid retrieval and citation spans. | 0 rights unknown in ingestable corpus; reproducible index rebuild; no access leakage; retrieve/abstain/citation eval ES/EN. |
| P5 — federation/connectors | API contracts and adapters. Begin with Zenodo/Figshare/OSF/OpenAIRE and data APIs read-only; source-specific OAuth; no custom token sharing. | Contract tests, provider rate limit, tenant boundaries, fallback no policy escalation, no writes. See API matrix in **Integración de APIs y servicios TAMV**. |
| P6 — Isabella and tool effects | Model gateway plus separate tool/effect gateway, approval binding and capability grants. | Complete mediation list; prompt-injection/poisoning/argument alteration; durable `INTENT` before effect and `UNKNOWN` reconciliation. |
| P7 — community, memberships, UI | Governance/appeals, entitlements, accessible media, external paid service redirects. | Role/object auth; signed/idempotent webhook; user journey and accessibility tests; no premium assets in public static files. |
| P8 — supply chain/release | SBOM/provenance/CI, signatures, policy rollback and deployment records. | All checks linked to SHA, repeat build where feasible, signer protected, real deployment observations. |
| P9 — optional cryptographic layer | Merkle checkpoints, ZK or PQC only where threat/consumers need proofs. | Independent review, published vectors, interoperability, keys/rotation/recovery, performance on actual target. |

## Criterios globales de aceptación

1. Ningún efecto externo ocurre sin identidad, tenant y federación confiables, autorización por recurso, consentimiento cuando aplique, digest de payload y permiso de un solo uso; la aprobación humana se exige cuando lo establece la política y queda ligada al payload exacto. Toda operación protegida tiene intención durable antes de ejecutarse.
2. Errores de PDP, registro de eventos, token verifier o allowlist no transforman un DENY/UNKNOWN en ALLOW.
3. Reintentos no duplican efectos; si el outcome es ambiguo, se marca `UNKNOWN` y se reconcilia con el proveedor.
4. RAG filtra acceso antes de recuperar; documents/tool outputs son datos no confiables, no instrucciones. Cada claim devuelto enlaza sus chunks y snapshot de índice.
5. Índice y corpus son reproducibles por versión y revocables; las licencias y consentimientos se conservan por artefacto, no sólo por collection.
6. Cada ruta pública tiene contract tests de autorización positiva/negativa, error, límite, paginación y versión; pruebas de federación incluyen mezcla cross-tenant y eventos fuera de orden.
7. Todos los activos UI cumplen gates de texto alternativo, idioma, captions/transcript, derechos, lazy load y teclado/assistive technology según alcance del contenido.
8. Performance SLOs son targets pendientes de workload, no indicadores actuales; usar logs medidos por commit y hardware para fijar presupuestos.
9. Release, scorecard y firma informan scope, SHA, tests ejecutados y exclusions. Una lista de dependencias, firma o token no prueba seguridad ni validez de claim.
10. No mover a `OPERATED` o `INDEPENDENTLY_EVALUATED` sin evidencia operacional o externa enlazada.

## Qué bloquea el código integrado

- El repositorio objetivo no se ha entregado como checkout verificable a esta sesión; el workspace contiene referencias divergentes a nombres/owners y más de una arquitectura y package manager.
- Las fuentes `archivos-tamv` son una captura heterogénea con rutas de otros repositorios, documentos y artefactos; su `package.json`/README no representa automáticamente `desarrollo-tamv-online-network`.
- Hay advertencias de licencias diferentes por archivo/paquete: `AGPL-3.0-only`, utilidades Apache-2.0, licencia comercial de TAMV y activos con licencia desconocida. No copiar código entre árboles hasta revisión de licencia y procedencia.
- El script de PQC utiliza CLI/archivos temporales y contadores de replay pasados como argumentos; el manifiesto señala unsigned release. Son referencias de sandbox y diseños, no control de producción.
- El índice Isabella registra 200 PDFs, derechos no confirmados y 0 runtime-ingested. No se deben usar para RAG de producción antes de gates de derechos y evaluación.

## Resultado

Este mapa une las ocho áreas principales y los 20 informes de búsqueda en una especificación modular. **El siguiente acto de ingeniería debe ser P0**, no la fusión de todo el material ni un monolito de APIs: confirmar el árbol/commit/licencias del repositorio `AnubisVillasenor1/desarrollo-tamv-online-network`, ubicar el entrypoint y el ORM existentes, y luego implementar P1–P4. Sin ese checkout no es honesto afirmar “código funcional dentro del TAMV”; los bloques de este archivo son contratos y código de referencia sujetos a adaptación y ejecución.
