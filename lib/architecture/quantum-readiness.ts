export type Bilingual = { es: string; en: string }

export const QUANTUM_ASSESSMENT = {
  id: "TAMV-ARQ-PQC",
  version: "1.0",
  status: "public-draft" as const,
  reviewDate: "2026-11-28",
  title: {
    es: "Arquitectura funcional y migración post-cuántica",
    en: "Functional architecture and post-quantum migration",
  },
  scope: {
    es: "Lectura pública del informe de arquitectura entregado el 28 de noviembre de 2026: qué módulos conviene consolidar primero, qué significa preparar criptografía post-cuántica y qué sigue siendo simulación o investigación.",
    en: "Public reading of the architecture report delivered on 28 November 2026: which modules should be consolidated first, what preparing post-quantum cryptography means, and what remains simulation or research.",
  },
  statusNote: {
    es: "Borrador público. No es una auditoría del código, no certifica cumplimiento FIPS ni NIST y no declara ninguna capacidad cuántica, PQC o de producción como operativa. La revisión es estática sobre los documentos y fragmentos entregados.",
    en: "Public draft. It is not a code audit, it does not certify FIPS or NIST compliance, and it does not declare any quantum, PQC, or production capability operational. The review is static, based on the supplied documents and fragments.",
  },
  standards: {
    es: "FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) y FIPS 205 (SLH-DSA). NIST IR 8547 es final desde el 27 de octubre de 2026; la migración es un plan de inventario y retiro gradual.",
    en: "FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), and FIPS 205 (SLH-DSA). NIST IR 8547 is final since 27 October 2026; migration is a gradual inventory and retirement plan.",
  },
}

export const VERIFICATION_LEVELS: { id: string; title: Bilingual; evidence: Bilingual; insufficient: Bilingual }[] = [
  {
    id: "declared",
    title: { es: "Declarado", en: "Declared" },
    evidence: {
      es: "Requisito, responsable, interfaz, modelo de amenaza y criterio de aceptación.",
      en: "Requirement, owner, interface, threat model, and acceptance criterion.",
    },
    insufficient: {
      es: "Un diagrama, el nombre de un módulo o una promesa de marketing.",
      en: "A diagram, a module name, or a marketing promise.",
    },
  },
  {
    id: "implemented",
    title: { es: "Implementado", en: "Implemented" },
    evidence: {
      es: "Código fijado a un commit, instrucciones de ejecución y pruebas locales.",
      en: "Code pinned to a commit, run instructions, and local tests.",
    },
    insufficient: {
      es: "Una captura de pantalla o un README sin ejecución reproducible.",
      en: "A screenshot or a README without a reproducible run.",
    },
  },
  {
    id: "tested",
    title: { es: "Probado", en: "Tested" },
    evidence: {
      es: "CI reproducible, integración con dependencias reales, pruebas negativas y resultados guardados.",
      en: "Reproducible CI, integration with real dependencies, negative tests, and stored results.",
    },
    insufficient: {
      es: "Que compile una sola vez en una laptop.",
      en: "That it compiles once on a laptop.",
    },
  },
  {
    id: "deployed",
    title: { es: "Desplegado", en: "Deployed" },
    evidence: {
      es: "Entorno controlado, métricas, rollback, incidentes y responsables de operación.",
      en: "Controlled environment, metrics, rollback, incidents, and operations owners.",
    },
    insufficient: {
      es: "Simuladores o mocks rotulados como reales.",
      en: "Simulators or mocks labeled as real.",
    },
  },
  {
    id: "verified",
    title: { es: "Verificado externamente", en: "Externally verified" },
    evidence: {
      es: "Revisión independiente, respuesta a incidentes, copias y restauración, gestión de claves y operación sostenida.",
      en: "Independent review, incident response, backup and restoration, key management, and sustained operation.",
    },
    insufficient: {
      es: "Un porcentaje de readiness o una firma válida aislada.",
      en: "A readiness percentage or an isolated valid signature.",
    },
  },
]

export const TARGET_ARCHITECTURE: { id: string; name: Bilingual; role: Bilingual; boundary: Bilingual }[] = [
  {
    id: "auth",
    name: { es: "Autenticación y sesión", en: "Authentication and session" },
    role: { es: "Verifica principal, tenant, scopes y clasificación desde claims confiables.", en: "Verifies principal, tenant, scopes, and classification from trusted claims." },
    boundary: { es: "Un tipo TypeScript no valida identidad en tiempo de ejecución.", en: "A TypeScript type does not validate identity at runtime." },
  },
  {
    id: "crown",
    name: { es: "CROWN · política versionada", en: "CROWN · versioned policy" },
    role: { es: "Produce allow, deny o needs_review con motivo y evidencia consultada.", en: "Produces allow, deny, or needs_review with a reason and the evidence consulted." },
    boundary: { es: "Selecciona un perfil de reglas; no decide qué ley prevalece ni declara cumplimiento.", en: "Selects a rule profile; it does not decide which law prevails or declare compliance." },
  },
  {
    id: "isabella",
    name: { es: "Isabella · orquestación", en: "Isabella · orchestration" },
    role: { es: "Propone, explica y usa herramientas permitidas.", en: "Proposes, explains, and uses permitted tools." },
    boundary: { es: "No concede autoridad ni ejecuta acciones de impacto por sí sola.", en: "It grants no authority and executes no high-impact action by itself." },
  },
  {
    id: "asams",
    name: { es: "ASAMS · activos", en: "ASAMS · assets" },
    role: { es: "Inventario, dependencias, exposición externa y hallazgos con propietario.", en: "Inventory, dependencies, external exposure, and findings with an owner." },
    boundary: { es: "El escaneo activo exige permisos documentados.", en: "Active scanning requires documented permission." },
  },
  {
    id: "soar",
    name: { es: "SOAR defensivo", en: "Defensive SOAR" },
    role: { es: "Enriquecimiento, simulación, cuarentena reversible y recuperación.", en: "Enrichment, simulation, reversible quarantine, and recovery." },
    boundary: { es: "Sin contraataque, explotación ni propagación; efectos amplios requieren aprobación humana.", en: "No counterattack, exploitation, or propagation; broad effects require human approval." },
  },
  {
    id: "tjg",
    name: { es: "TJG / TPG / LCM", en: "TJG / TPG / LCM" },
    role: { es: "Redacción, procedencia y asistencia delimitadas.", en: "Bounded redaction, provenance, and assistance." },
    boundary: { es: "LCM no autoriza ni rebaja controles.", en: "LCM does not authorize or lower controls." },
  },
  {
    id: "outbox",
    name: { es: "Outbox transaccional", en: "Transactional outbox" },
    role: { es: "Persiste el evento y la clave de idempotencia antes de confirmar al cliente.", en: "Persists the event and idempotency key before confirming to the client." },
    boundary: { es: "Una cola perdida es desconocido o incompleto, no cumplido.", en: "A lost queue is unknown or incomplete, not fulfilled." },
  },
  {
    id: "bookpi",
    name: { es: "BookPI · evidencia", en: "BookPI · evidence" },
    role: { es: "Registro minimizado, versionado y firmado con clave distinta de la de administración.", en: "Minimized, versioned record signed with a key separate from the administration key." },
    boundary: { es: "Un hash detecta alteraciones bajo supuestos; no prueba que el evento fuera verdadero.", en: "A hash detects tampering under assumptions; it does not prove the event was true." },
  },
  {
    id: "tpva",
    name: { es: "TPVA · releases", en: "TPVA · releases" },
    role: { es: "Pruebas de CI/CD, SBOM, procedencia y evidencia de release.", en: "CI/CD tests, SBOM, provenance, and release evidence." },
    boundary: { es: "No sustituye una revisión independiente del código.", en: "It does not replace an independent code review." },
  },
  {
    id: "crypto",
    name: { es: "Gateway cripto-ágil", en: "Crypto-agile gateway" },
    role: { es: "Interfaces versionadas para firma, claves y migración PQC.", en: "Versioned interfaces for signing, keys, and PQC migration." },
    boundary: { es: "PQC se ejecuta en hardware clásico; no requiere una QPU.", en: "PQC runs on classical hardware; it does not require a QPU." },
  },
  {
    id: "quantum-lab",
    name: { es: "Quantum R&D aislado", en: "Isolated quantum R&D" },
    role: { es: "Datos sintéticos, sin autoridad de decisión, apagado por defecto.", en: "Synthetic data, no decision authority, off by default." },
    boundary: { es: "Un simulador debe etiquetarse siempre como simulador.", en: "A simulator must always be labeled as a simulator." },
  },
  {
    id: "aegis",
    name: { es: "AEGIS-KINETA · OT", en: "AEGIS-KINETA · OT" },
    role: { es: "Piloto ciberfísico separado, solo con sensores, actuadores y proceso real.", en: "Separate cyber-physical pilot, only with sensors, actuators, and a real process." },
    boundary: { es: "La parada segura vive en un controlador independiente del LLM y del SOAR.", en: "Safe stop lives in a controller independent of the LLM and SOAR." },
  },
]

export type ModuleStatus = "mvp" | "sandbox" | "defer" | "exclude"

export const MODULE_DECISIONS: { module: string; decision: Bilingual; condition: Bilingual; status: ModuleStatus }[] = [
  {
    module: "QIS v2.1",
    decision: { es: "Integrarlo como interfaz de identidad e integridad sobre el servicio de claves existente.", en: "Integrate it as an identity and integrity interface over the existing key service." },
    condition: { es: "Firma verificable ligada a una clave, rotación, revocación y pruebas de clave comprometida.", en: "Verifiable signature bound to a key, rotation, revocation, and compromised-key tests." },
    status: "mvp",
  },
  {
    module: "Isabella Quantum Core",
    decision: { es: "Sacarlo del plano operativo y dejarlo como sandbox de investigación.", en: "Remove it from the operational plane and keep it as a research sandbox." },
    condition: { es: "Ventaja medida en una tarea real contra baselines clásicos fuertes, con costo total y hardware.", en: "Measured advantage on a real task against strong classical baselines, including total cost and hardware." },
    status: "sandbox",
  },
  {
    module: "LATAMV / CROWN",
    decision: { es: "Mantenerlo como motor determinista de políticas y autorizaciones versionadas.", en: "Keep it as a deterministic engine for versioned policies and authorizations." },
    condition: { es: "Cada regla con jurisdicción, fuente vigente, propietario, versión, prueba y revisión legal.", en: "Each rule with jurisdiction, current source, owner, version, test, and legal review." },
    status: "mvp",
  },
  {
    module: "ASAMS",
    decision: { es: "Priorizar inventario de activos, dependencias, exposición externa y hallazgos.", en: "Prioritize asset inventory, dependencies, external exposure, and findings." },
    condition: { es: "Cobertura demostrable de activos propios y conectores autorizados.", en: "Demonstrable coverage of owned assets and authorized connectors." },
    status: "mvp",
  },
  {
    module: "SOAR-QX / QHTN",
    decision: { es: "Implementar SOAR defensivo con cuarentena reversible y recuperación.", en: "Implement defensive SOAR with reversible quarantine and recovery." },
    condition: { es: "Playbooks ensayados y aprobación humana para efectos amplios.", en: "Rehearsed playbooks and human approval for broad effects." },
    status: "mvp",
  },
  {
    module: "BookPI / IGDS / TPVA",
    decision: { es: "Unificar firma, procedencia, eventos y evidencia de release sin duplicar ledgers.", en: "Unify signing, provenance, events, and release evidence without duplicating ledgers." },
    condition: { es: "Pruebas de alteración, omisión, replay, pérdida de cola y restauración desde copia.", en: "Tests for tampering, omission, replay, queue loss, and restore from backup." },
    status: "mvp",
  },
  {
    module: "TJG / TPG / LCM",
    decision: { es: "Conservarlos como funciones delimitadas de redacción, procedencia y asistencia.", en: "Keep them as bounded redaction, provenance, and assistance functions." },
    condition: { es: "Reglas deterministas; LCM no autoriza ni rebaja controles.", en: "Deterministic rules; LCM does not authorize or lower controls." },
    status: "mvp",
  },
  {
    module: "AEGIS-KINETA",
    decision: { es: "Posponer hasta identificar instalación, sensores, actuadores y peligro concreto.", en: "Defer until an installation, sensors, actuators, and a concrete hazard are identified." },
    condition: { es: "Seguridad funcional, límites del fabricante, enclavamientos independientes y rollback físico.", en: "Functional safety, manufacturer limits, independent interlocks, and physical rollback." },
    status: "defer",
  },
  {
    module: "Fabric / «PBFT»",
    decision: { es: "No incluir en el MVP. Fabric 3.0 usa SmartBFT, no «PBFT» como nombre de implementación.", en: "Do not include in the MVP. Fabric 3.0 uses SmartBFT, not “PBFT” as an implementation name." },
    condition: { es: "Solo si varias organizaciones independientes deben validar y gobernar el mismo registro.", en: "Only if several independent organizations must validate and govern the same record." },
    status: "exclude",
  },
  {
    module: "Pasaporte ZK / soulbound",
    decision: { es: "Posponer; empezar con atestaciones firmadas y divulgación selectiva.", en: "Defer; start with signed attestations and selective disclosure." },
    condition: { es: "Definir emisor, revocación, confianza e interoperabilidad.", en: "Define issuer, revocation, trust, and interoperability." },
    status: "defer",
  },
  {
    module: "NIS2 / privacidad diferencial / autosostenibilidad",
    decision: { es: "No presentarlos como capacidades ya integradas.", en: "Do not present them as already integrated capabilities." },
    condition: { es: "Determinar aplicabilidad, fuente de datos, utilidad, presupuesto de privacidad y responsable.", en: "Determine applicability, data source, utility, privacy budget, and owner." },
    status: "defer",
  },
]

export const CRYPTO_RULES: { claim: Bilingual; correction: Bilingual }[] = [
  {
    claim: { es: "«Firma cuántica» o QIS como protección post-cuántica.", en: "“Quantum signature” or QIS as post-quantum protection." },
    correction: { es: "ECDSA P-256 con SHA-256 es una firma clásica válida hoy, no una firma post-cuántica. QIS puede conservarse como nombre de producto solo si la interfaz explica la diferencia.", en: "ECDSA P-256 with SHA-256 is a classical signature valid today, not a post-quantum signature. QIS may remain a product name only if the interface explains the difference." },
  },
  {
    claim: { es: "Un QID calculado como hash de una clave pública identifica a la persona.", en: "A QID computed as a hash of a public key identifies the person." },
    correction: { es: "Es una huella de esa clave. Si el par de claves se regenera en cada login, la huella cambia y no sirve como identidad estable. Hacen falta enrolamiento verificable y una clave de firma de larga duración.", en: "It is a fingerprint of that key. If the key pair is regenerated at every login, the fingerprint changes and cannot serve as a stable identity. Verifiable enrollment and a long-lived signing key are required." },
  },
  {
    claim: { es: "Tres booleanos (anubis_sentinel, isabella, dekateotl) en un JSON constituyen quórum.", en: "Three booleans (anubis_sentinel, isabella, dekateotl) in a JSON constitute a quorum." },
    correction: { es: "No hay quórum criptográfico si el mismo cliente puede enviarlos. Un 3-de-3 real exige tres aprobadores independientes, claves distintas, registro de quién aprobó qué, expiración, revocación y rechazo de replay.", en: "There is no cryptographic quorum if the same client can send them. A real 3-of-3 requires three independent approvers, different keys, a record of who approved what, expiry, revocation, and replay rejection." },
  },
  {
    claim: { es: "PBKDF2 con 210 000 iteraciones es suficiente para contraseñas.", en: "PBKDF2 with 210,000 iterations is sufficient for passwords." },
    correction: { es: "Está por debajo de la recomendación actual de OWASP para PBKDF2-HMAC-SHA-256 (600 000) cuando se necesita ese algoritmo. OWASP prefiere Argon2id cuando el entorno lo permite. Usar sal única por cuenta y parámetros actualizables.", en: "It is below the current OWASP recommendation for PBKDF2-HMAC-SHA-256 (600,000) when that algorithm is required. OWASP prefers Argon2id where the environment allows it. Use a unique per-account salt and updatable parameters." },
  },
  {
    claim: { es: "Guardar claves privadas de firma en localStorage.", en: "Storing private signing keys in localStorage." },
    correction: { es: "No debe hacerse. Separar autenticación de cuenta, autorización de acciones y firma de artefactos; usar un almacén administrado o HSM cuando el riesgo lo justifique.", en: "It must not be done. Separate account authentication, action authorization, and artifact signing; use a managed store or HSM when risk justifies it." },
  },
  {
    claim: { es: "HMAC-SHA-256 es una firma pública.", en: "HMAC-SHA-256 is a public signature." },
    correction: { es: "Es un MAC simétrico. Debe rotularse como integridad interna, no como firma pública, y no reutilizar el secreto de autenticación para otros dominios.", en: "It is a symmetric MAC. It must be labeled internal integrity, not a public signature, and must not reuse the authentication secret across domains." },
  },
]

export const PQC_ROUTE: { name: string; use: Bilingual; boundary: Bilingual }[] = [
  {
    name: "ML-KEM-768",
    use: { es: "Intercambio de claves en una ruta piloto; el secreto se usa después con cifrado simétrico autenticado.", en: "Key exchange on a pilot path; the secret is then used with authenticated symmetric encryption." },
    boundary: { es: "Es un KEM, no un cifrador de documentos.", en: "It is a KEM, not a document cipher." },
  },
  {
    name: "ML-DSA-65",
    use: { es: "Firmas de releases, políticas y evidencia con validez a largo plazo.", en: "Signatures for releases, policies, and long-lived evidence." },
    boundary: { es: "Requiere implementación real con vectores conocidos, rotación e interoperabilidad; no stubs deterministas.", en: "Requires a real implementation with known vectors, rotation, and interoperability; not deterministic stubs." },
  },
  {
    name: "SLH-DSA",
    use: { es: "Alternativa basada en hashes cuando el tamaño y el rendimiento son aceptables.", en: "Hash-based alternative when size and performance are acceptable." },
    boundary: { es: "No es un reemplazo universal de ML-DSA.", en: "It is not a universal replacement for ML-DSA." },
  },
  {
    name: "Compatibilidad clásica",
    use: { es: "Conservar temporalmente algoritmos clásicos donde clientes o proveedores aún los requieran, con formato y retiro explícitos.", en: "Temporarily keep classical algorithms where clients or providers still require them, with explicit format and retirement." },
    boundary: { es: "Sin degradación silenciosa ni «combinador híbrido» propio.", en: "No silent downgrade and no home-made “hybrid combiner”." },
  },
  {
    name: "Inventario criptográfico",
    use: { es: "Registrar algoritmos, bibliotecas, certificados, claves, dependencias, protocolos, responsables y vida útil de los datos antes de migrar.", en: "Record algorithms, libraries, certificates, keys, dependencies, protocols, owners, and data lifetime before migrating." },
    boundary: { es: "Priorizar primero los datos cuya confidencialidad deba durar muchos años.", en: "Prioritize data whose confidentiality must last many years." },
  },
]

export const QUANTUM_TECH: { tech: string; maturity: Bilingual; recommendation: Bilingual }[] = [
  {
    tech: "PQC en hardware clásico",
    maturity: { es: "Estándares NIST publicados; la migración e interoperabilidad siguen requiriendo pruebas.", en: "NIST standards published; migration and interoperability still require testing." },
    recommendation: { es: "Sí: implementar por etapas en identidad, firmas y canales relevantes.", en: "Yes: implement in stages across identity, signatures, and relevant channels." },
  },
  {
    tech: "QAOA / VQE / QML",
    maturity: { es: "Métodos reales de investigación, sin ventaja operativa general demostrada para ciberseguridad.", en: "Real research methods, without a demonstrated general operational advantage for cybersecurity." },
    recommendation: { es: "Sandbox; no influye en detección ni autorización hasta superar benchmarks clásicos.", en: "Sandbox; it does not influence detection or authorization until it beats classical benchmarks." },
  },
  {
    tech: "QKD",
    maturity: { es: "Despliegues y demostraciones existen, pero es una solución de enlaces físicos específicos.", en: "Deployments and demonstrations exist, but it is a solution for specific physical links." },
    recommendation: { es: "No para el MVP. Evaluar solo para un enlace fijo con confidencialidad extrema y caso económico claro.", en: "Not for the MVP. Evaluate only for a fixed link with extreme confidentiality and a clear economic case." },
  },
  {
    tech: "QRNG",
    maturity: { es: "Fuente física de entropía opcional; no sustituye el diseño de claves, KDF o gestión de secretos.", en: "Optional physical entropy source; it does not replace key design, KDF, or secret management." },
    recommendation: { es: "No requerida: usar el CSPRNG del sistema operativo y medir cualquier QRNG añadido.", en: "Not required: use the operating system CSPRNG and measure any added QRNG." },
  },
  {
    tech: "Sensores cuánticos",
    maturity: { es: "Tecnología de nicho para mediciones físicas especializadas.", en: "Niche technology for specialized physical measurements." },
    recommendation: { es: "No asumir ventaja para ESP32, IMU, cámaras o telemetría ordinaria.", en: "Do not assume an advantage for ESP32, IMU, cameras, or ordinary telemetry." },
  },
  {
    tech: "ZK / credenciales verificables",
    maturity: { es: "Útiles para declaraciones concretas con divulgación mínima; requieren confianza del emisor, revocación y compatibilidad.", en: "Useful for specific claims with minimal disclosure; they require issuer trust, revocation, and compatibility." },
    recommendation: { es: "Posponer la capa ZK general; definir primero una afirmación verificable concreta.", en: "Defer the general ZK layer; first define one concrete verifiable claim." },
  },
]

export const EVIDENCE_RULES: { title: Bilingual; rule: Bilingual }[] = [
  {
    title: { es: "Hash no es inmutabilidad", en: "A hash is not immutability" },
    rule: { es: "Un hash o árbol de Merkle hace detectables ciertas alteraciones bajo supuestos, pero no vuelve el almacenamiento absolutamente inmutable ni prueba que el evento original fuera verdadero.", en: "A hash or Merkle tree makes certain tampering detectable under assumptions, but it does not make storage absolutely immutable or prove the original event was true." },
  },
  {
    title: { es: "Separar dato personal de evidencia", en: "Separate personal data from evidence" },
    rule: { es: "Mantener el mínimo de información, conservar datos sensibles fuera de un registro append-only y dejar en el registro una referencia verificable y una política de retención.", en: "Keep the minimum information, store sensitive data outside an append-only record, and leave a verifiable reference and retention policy in the record." },
  },
  {
    title: { es: "Registrar los huecos", en: "Record the gaps" },
    rule: { es: "Un heartbeat ausente significa «desconocido o incompleto», no «cumplido». Un evento de seguridad registrado mucho después no protege si la cola pudo alterarse antes.", en: "A missing heartbeat means “unknown or incomplete”, not “fulfilled”. A security event logged much later does not protect if the queue could be altered first." },
  },
  {
    title: { es: "Clave de firma separada", en: "Separate signing key" },
    rule: { es: "La firma o el anclaje deben usar una clave distinta de la clave de administración de la aplicación, con recuperación y prueba de restauración externas.", en: "Signing or anchoring must use a key separate from the application administration key, with external recovery and restore testing." },
  },
]

export const DEFENSE_PIPELINE: Bilingual[] = [
  { es: "Evaluar", en: "Assess" },
  { es: "Planificar", en: "Plan" },
  { es: "Simular", en: "Dry-run" },
  { es: "Aprobar", en: "Approve" },
  { es: "Ejecutar", en: "Execute" },
  { es: "Verificar", en: "Verify" },
  { es: "Revertir", en: "Roll back" },
]

export const P0_BLOCKERS: { id: string; priority: string; finding: Bilingual; effect: Bilingual; fix: Bilingual }[] = [
  {
    id: "P0-1",
    priority: "P0",
    finding: { es: "El bridge v6 toma scopes, tenantId y dataClassification del JSON y concede quantum:execute por defecto, incluido «*».", en: "The v6 bridge takes scopes, tenantId, and dataClassification from JSON and grants quantum:execute by default, including “*”." },
    effect: { es: "El proceso puede autoconcederse autoridad si recibe entrada no confiable.", en: "The process can grant itself authority if it receives untrusted input." },
    fix: { es: "Autenticar en el gateway y derivar principal, tenant, scopes y clasificación de claims verificados; el worker solo recibe una tarea interna ya autorizada.", en: "Authenticate at the gateway and derive principal, tenant, scopes, and classification from verified claims; the worker only receives an already-authorized internal task." },
  },
  {
    id: "P0-2",
    priority: "P0",
    finding: { es: "El pool se crea, pero el fragmento no llama a quantumService.initialize().", en: "The pool is created, but the fragment never calls quantumService.initialize()." },
    effect: { es: "Sin workers, los trabajos se quedan en cola y el timeout no empieza hasta que un worker recibe el trabajo.", en: "Without workers, jobs stay queued and the timeout does not start until a worker receives the job." },
    fix: { es: "Iniciar el pool al arrancar, esperar una señal de worker listo y fallar el health check si no hay workers; probar shutdown y reinicio.", en: "Start the pool on boot, wait for a worker-ready signal, and fail the health check if there are no workers; test shutdown and restart." },
  },
  {
    id: "P0-3",
    priority: "P0",
    finding: { es: "El worker hereda ...process.env del servidor.", en: "The worker inherits ...process.env from the server." },
    effect: { es: "Puede recibir credenciales de base de datos, proveedor o claves que no necesita.", en: "It may receive database, provider, or key credentials it does not need." },
    fix: { es: "Pasar una lista permitida mínima de variables; el worker no debe recibir secretos HSM, tokens de usuario ni credenciales de nube.", en: "Pass a minimal allowlist of variables; the worker must not receive HSM secrets, user tokens, or cloud credentials." },
  },
  {
    id: "P0-4",
    priority: "P0",
    finding: { es: "MemoryIdempotencyStore es local y se consulta antes de autorizar; la clave es solo tenant + requestId.", en: "MemoryIdempotencyStore is local and checked before authorization; the key is only tenant + requestId." },
    effect: { es: "No sobrevive reinicios, permite carreras entre réplicas y puede devolver un resultado anterior a otro principal o a un payload distinto.", en: "It does not survive restarts, allows races between replicas, and may return a previous result to another principal or a different payload." },
    fix: { es: "Autorizar primero; persistir atómicamente la clave de idempotencia, el principal y el hash de la solicitud; rechazar la reutilización del mismo ID con contenido distinto.", en: "Authorize first; atomically persist the idempotency key, principal, and request hash; reject reuse of the same ID with different content." },
  },
  {
    id: "P0-5",
    priority: "P0",
    finding: { es: "Los fragmentos v6 y v4 están pegados en un mismo archivo; el v4 consulta REPOS aunque declara REPOSITORIES y lee stdin hasta EOF.", en: "The v6 and v4 fragments are pasted into one file; v4 reads REPOS while declaring REPOSITORIES and reads stdin until EOF." },
    effect: { es: "El v4 falla por nombre no definido y no es compatible con el pool stdio descrito.", en: "v4 fails on an undefined name and is incompatible with the described stdio pool." },
    fix: { es: "Mantener un solo entrypoint v6; mover v4 a un archivo histórico separado o retirarlo.", en: "Keep a single v6 entrypoint; move v4 to a separate historical file or remove it." },
  },
]

export const ACCEPTANCE_GATES: { gate: Bilingual; deliverable: Bilingual; exit: Bilingual }[] = [
  {
    gate: { es: "0. Congelar y medir", en: "0. Freeze and measure" },
    deliverable: { es: "Repo y commit canónicos, inventario de activos, amenazas, dependencias y responsables.", en: "Canonical repo and commit, asset inventory, threats, dependencies, and owners." },
    exit: { es: "Build limpio, CI reproducible y discrepancias de readiness resueltas con evidencia.", en: "Clean build, reproducible CI, and readiness discrepancies resolved with evidence." },
  },
  {
    gate: { es: "1. Núcleo seguro", en: "1. Secure core" },
    deliverable: { es: "Autenticación, roles, CROWN, API modular, gestor de secretos y logs mínimos.", en: "Authentication, roles, CROWN, modular API, secret manager, and minimal logs." },
    exit: { es: "Pruebas negativas de permisos, fail-closed comprobado y ninguna decisión depende de guardianes simulados.", en: "Negative permission tests, proven fail-closed behavior, and no decision depends on simulated guardians." },
  },
  {
    gate: { es: "2. Evidencia", en: "2. Evidence" },
    deliverable: { es: "Outbox, BookPI/IGDS, evidencia TPVA, SBOM y releases firmados.", en: "Outbox, BookPI/IGDS, TPVA evidence, SBOM, and signed releases." },
    exit: { es: "Pruebas de omisión, replay, alteración, pérdida de cola, restauración y redacción de PII.", en: "Tests for omission, replay, tampering, queue loss, restore, and PII redaction." },
  },
  {
    gate: { es: "3. PQC piloto", en: "3. PQC pilot" },
    deliverable: { es: "Inventario criptográfico y pilotos ML-KEM/ML-DSA en uno o dos límites de confianza.", en: "Crypto inventory and ML-KEM/ML-DSA pilots at one or two trust boundaries." },
    exit: { es: "Interoperabilidad con clientes reales, tamaño, latencia y CPU medidos, rechazo de downgrade y rollback ensayado.", en: "Interoperability with real clients, measured size, latency and CPU, downgrade rejection, and rehearsed rollback." },
  },
  {
    gate: { es: "4. SOAR defensivo", en: "4. Defensive SOAR" },
    deliverable: { es: "Un playbook reversible para un activo propio y un modo dry-run.", en: "One reversible playbook for an owned asset and a dry-run mode." },
    exit: { es: "Cero acciones no autorizadas en pruebas adversariales; aprobación, idempotencia y reversión demostradas.", en: "Zero unauthorized actions in adversarial tests; approval, idempotency, and rollback demonstrated." },
  },
  {
    gate: { es: "5. AEGIS opcional", en: "5. Optional AEGIS" },
    deliverable: { es: "Piloto ciberfísico con proceso y sensores definidos.", en: "Cyber-physical pilot with a defined process and sensors." },
    exit: { es: "Cero violaciones de invariantes de seguridad en simulación y hardware-in-the-loop; revisión del responsable OT.", en: "Zero safety-invariant violations in simulation and hardware-in-the-loop; OT owner review." },
  },
  {
    gate: { es: "6. Quantum R&D opcional", en: "6. Optional quantum R&D" },
    deliverable: { es: "Benchmark QAOA/QML de un caso de uso, separado del plano productivo.", en: "QAOA/QML benchmark for one use case, separate from the production plane." },
    exit: { es: "Baseline clásico fuerte, resultados reproducibles y beneficio medido; si no, permanecer apagado.", en: "Strong classical baseline, reproducible results, and measured benefit; otherwise stay off." },
  },
]

export const JURISDICTION_UPDATES: { jurisdiction: Bilingual; update: Bilingual; effect: Bilingual }[] = [
  {
    jurisdiction: { es: "Estados Unidos", en: "United States" },
    update: { es: "La Executive Order 14110 fue revocada por la EO 14148 el 20 de enero de 2025.", en: "Executive Order 14110 was revoked by EO 14148 on 20 January 2025." },
    effect: { es: "No debe aparecer como marco vigente de un «US-pack».", en: "It must not appear as the current framework of a “US pack”." },
  },
  {
    jurisdiction: { es: "México", en: "Mexico" },
    update: { es: "La nueva LFPDPPP se publicó en el DOF el 20 de marzo de 2025.", en: "The new LFPDPPP was published in the DOF on 20 March 2025." },
    effect: { es: "La matriz debe usar el texto vigente y registrar su versión.", en: "The matrix must use the current text and record its version." },
  },
  {
    jurisdiction: { es: "Unión Europea", en: "European Union" },
    update: { es: "El AI Act tiene texto consolidado al 27 de julio de 2026 y fue modificado por el Reglamento 2026/1744.", en: "The AI Act has a consolidated text as of 27 July 2026 and was amended by Regulation 2026/1744." },
    effect: { es: "Fechas y obligaciones dependen de la clasificación y el contexto; ninguna tabla universal infiere aplicabilidad solo por país.", en: "Dates and obligations depend on classification and context; no universal table infers applicability by country alone." },
  },
]

export const REFERENCES: { id: string; citation: string; doi: string }[] = [
  { id: "Mal24b", citation: "S. Malektaji and C. Mouradian, “From Standards to Systems: A Crypto-Agility Framework for Post-Quantum Cryptography Migration in Enterprise and Internet Infrastructure,” Cybersecurity Advances, Dec. 2024.", doi: "10.68556/4zeb5n32" },
  { id: "Nat24", citation: "C. Näther et al., “Migrating Software Systems Toward Post-Quantum Cryptography — A Systematic Literature Review,” IEEE Access, vol. 12, 2024.", doi: "10.1109/ACCESS.2024.3450306" },
  { id: "Bri22", citation: "R. A. Bridges et al., “Testing SOAR Tools in Use,” Computers & Security, vol. 129, 2022.", doi: "10.1016/j.cose.2023.103201" },
  { id: "Seg23", citation: "M. Segovia-Ferreira et al., “A Survey on Cyber-Resilience Approaches for Cyber-Physical Systems,” ACM Computing Surveys, vol. 56, 2023.", doi: "10.1145/3652953" },
  { id: "Gup26", citation: "A. Gupta and S. Mittal, “Hybrid Classical–Post-Quantum Migration Framework for Brownfield SCADA Environments,” IEEE Access, vol. 14, 2026.", doi: "10.1109/ACCESS.2026.3689813" },
  { id: "Abb23", citation: "A. Abbas et al., “Challenges and opportunities in quantum optimization,” Nature Reviews Physics, vol. 6, 2023.", doi: "10.1038/s42254-024-00770-9" },
  { id: "Gil26", citation: "S. A. Gillani et al., “How Quantum Is the Advantage? A Fair, Calibration- and Noise-Aware Benchmark … for Network Intrusion Detection,” arXiv, 2026.", doi: "10.48550/arXiv.2608.18155" },
  { id: "Ala19", citation: "M. Alam, A. Ash-Saki, and S. Ghosh, “Analysis of Quantum Approximate Optimization Algorithm under Realistic Noise in Superconducting Qubits,” arXiv, 2019.", doi: "10.48550/arXiv.1907.09631" },
  { id: "Aqu25", citation: "N. Aquina et al., “A critical analysis of deployed use cases for quantum key distribution and comparison with post-quantum cryptography,” EPJ Quantum Technology, vol. 12, 2025.", doi: "10.1140/epjqt/s40507-025-00350-5" },
  { id: "Nwe26", citation: "L. Nweke and P. Yeng, “Compliance-as-Code for AI-Driven Identity Systems: Clause-to-Control Traceability and Machine-Readable Evidence,” IEEE Access, vol. 14, 2026.", doi: "10.1109/ACCESS.2026.3665991" },
  { id: "Pac20b", citation: "R. Paccagnella et al., “Logging to the Danger Zone: Race Condition Attacks and Defenses on System Audit Frameworks,” 2020.", doi: "10.1145/3372297.3417862" },
  { id: "Maz24b", citation: "C. Mazzocca et al., “A Survey on Decentralized Identifiers and Verifiable Credentials,” IEEE Communications Surveys & Tutorials, vol. 27, 2024.", doi: "10.1109/COMST.2025.3543197" },
  { id: "Fla24", citation: "A. Flamini et al., “On Cryptographic Mechanisms for the Selective Disclosure of Verifiable Credentials,” arXiv, 2024.", doi: "10.48550/arXiv.2401.08196" },
  { id: "Nat24b", citation: "National Institute of Standards and Technology, FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA) and NIST IR 8547 (final, 27 October 2026).", doi: "10.6028/NIST.FIPS.203" },
]

export const LIMITS: Bilingual[] = [
  {
    es: "No se ejecutó el código de los adjuntos ni una integración contra un repositorio de producción; la revisión es estática.",
    en: "The attachment code and an integration against a production repository were not executed; the review is static.",
  },
  {
    es: "Los stubs deterministas de ML-KEM, ML-DSA y SLH-DSA son MOCK, no PQC implementada, y no deben etiquetarse como REAL_SOFTWARE_PQC.",
    en: "The deterministic ML-KEM, ML-DSA, and SLH-DSA stubs are MOCK, not implemented PQC, and must not be labeled REAL_SOFTWARE_PQC.",
  },
  {
    es: "Los proveedores default.qubit, lightning.qubit y qiskit.aer son simuladores; no hay ruta de hardware cuántico físico.",
    en: "The default.qubit, lightning.qubit, and qiskit.aer providers are simulators; there is no physical quantum hardware path.",
  },
  {
    es: "Una firma válida, un hash o un commit prueban hechos técnicos acotados; no acreditan certificación FIPS, cumplimiento legal ni seguridad total.",
    en: "A valid signature, a hash, or a commit proves bounded technical facts; it does not establish FIPS certification, legal compliance, or total security.",
  },
  {
    es: "La arquitectura recomendada reduce duplicación y superficie de ataque; no demuestra por sí sola interoperabilidad, disponibilidad ni valor operativo.",
    en: "The recommended architecture reduces duplication and attack surface; it does not by itself demonstrate interoperability, availability, or operational value.",
  },
  {
    es: "Este documento no reemplaza una auditoría técnica, jurídica, social ni de impacto del proyecto.",
    en: "This document does not replace a technical, legal, social, or impact audit of the project.",
  },
]

/**
 * Inventario criptográfico anclado al repositorio (escaneo estático
 * 2026-12-17 sobre lib/, app/ y components/ en *.ts/*.tsx, excluyendo este
 * archivo). Cada entrada "implemented" cita archivos reales donde la
 * primitiva se usa; el test de contrato verifica que esos archivos existen
 * y contienen el token declarado, para que el inventario no derive a texto
 * fijo. Lo que no se pudo medir se declara "not-measured", no se estima.
 *
 * Relación con el resto del sistema: la identidad y el ledger MSR/BookPI
 * firman hoy con Ed25519 (clásico, vulnerable a Shor si existiera una CRQC);
 * CROWN decide políticas y no aporta criptografía propia más allá de hashes
 * SHA-256 de recibos. Ninguna ruta de la app principal implementa ML-KEM,
 * ML-DSA ni SLH-DSA: el verificador MSR los rechaza (fail-closed).
 *
 * Conexión prevista con la calculadora on-spend (PR #34, no presente en esta
 * rama; no duplicarla aquí): debe consumir CRYPTO_INVENTORY y
 * moscaMigrationMargin con sus propios insumos declarados (vida útil del
 * dato, años de migración, supuesto de CRQC), en vez de redefinir clases de
 * exposición o la desigualdad de planificación.
 */
export type CryptoExposure =
  | "shor-broken-if-crqc"
  | "grover-reduced"
  | "declared-unsupported"
  | "not-detected"
  | "not-measured"

export type CryptoInventoryStatus =
  | "implemented"
  | "declared-unsupported"
  | "not-detected-in-scan"
  | "not-measured"

export interface CryptoInventoryEntry {
  id: string
  primitive: string
  use: Bilingual
  exposure: CryptoExposure
  status: CryptoInventoryStatus
  /** Archivos del repo que evidencian el uso; vacío solo si no se midió. */
  evidencePaths: string[]
  /** Token que debe aparecer en al menos un archivo de evidencia. */
  evidenceToken: string | null
  migrationTarget: Bilingual
}

export const CRYPTO_INVENTORY_SCAN = {
  date: "2026-12-17",
  scope: {
    es: "Escaneo estático de lib/, app/ y components/ (*.ts/*.tsx), excluyendo este archivo. No cubre dependencias (better-auth, jose), TLS del proveedor ni services/isabella ni security/pqc-bridge (laboratorio no conectado al tráfico de la app).",
    en: "Static scan of lib/, app/, and components/ (*.ts/*.tsx), excluding this file. It does not cover dependencies (better-auth, jose), provider TLS, services/isabella, or security/pqc-bridge (a lab not wired into app traffic).",
  },
} as const

export const CRYPTO_INVENTORY: CryptoInventoryEntry[] = [
  {
    id: "ed25519",
    primitive: "Ed25519",
    use: { es: "Firma de identidad MSR, votos de federación, recibos y puerta de políticas Isabella/CROWN.", en: "MSR identity signing, federation votes, receipts, and the Isabella/CROWN policy gate." },
    exposure: "shor-broken-if-crqc",
    status: "implemented",
    evidencePaths: ["lib/msr/codec.ts", "lib/msr/v2/crypto.ts", "lib/governance/isabella-policy-gate.ts"],
    evidenceToken: "ed25519",
    migrationTarget: { es: "ML-DSA-65 declarado pero no implementado; el verificador MSR lo rechaza hoy (fail-closed).", en: "ML-DSA-65 declared but not implemented; the MSR verifier rejects it today (fail-closed)." },
  },
  {
    id: "rsa-rs256",
    primitive: "RSA RS256 (≥2048 bits)",
    use: { es: "Firma de tokens TAMV Pass.", en: "TAMV Pass token signing." },
    exposure: "shor-broken-if-crqc",
    status: "implemented",
    evidencePaths: ["lib/tamv-pass/tokens.ts", "lib/tamv-pass/verifier.ts"],
    evidenceToken: "RS256",
    migrationTarget: { es: "Sin ruta PQC declarada para TAMV Pass; requiere decisión de formato y rotación de claves.", en: "No declared PQC path for TAMV Pass; requires a format and key-rotation decision." },
  },
  {
    id: "sha-256",
    primitive: "SHA-256",
    use: { es: "Hash canónico de ledger MSR/BookPI, recibos CROWN y procedencia.", en: "Canonical hashing for the MSR/BookPI ledger, CROWN receipts, and provenance." },
    exposure: "grover-reduced",
    status: "implemented",
    evidencePaths: ["lib/msr/v2/canonical.ts", "lib/governance/decision-receipt.ts"],
    evidenceToken: "sha256",
    migrationTarget: { es: "Sin migración urgente por Grover (cota teórica ~128 bits de preimagen); vigilar colisiones y formato versionado.", en: "No urgent Grover-driven migration (theoretical ~128-bit preimage bound); watch collisions and versioned formats." },
  },
  {
    id: "sha-512",
    primitive: "SHA-512",
    use: { es: "Huella del CLA de colaboradores e inventarios de auditoría.", en: "Collaborator CLA fingerprint and audit inventories." },
    exposure: "grover-reduced",
    status: "implemented",
    evidencePaths: ["lib/collaboration/cla.ts"],
    evidenceToken: "sha512",
    migrationTarget: { es: "Sin migración urgente por Grover (cota teórica ~256 bits de preimagen).", en: "No urgent Grover-driven migration (theoretical ~256-bit preimage bound)." },
  },
  {
    id: "hmac-sha-256",
    primitive: "HMAC-SHA-256",
    use: { es: "MAC simétrico de webhooks y pruebas internas; no es firma pública.", en: "Symmetric MAC for webhooks and internal proofs; not a public signature." },
    exposure: "grover-reduced",
    status: "implemented",
    evidencePaths: ["lib/billing/signature.ts", "lib/account-policy-proof.ts"],
    evidenceToken: "createHmac",
    migrationTarget: { es: "Rotación de secretos y separación de dominios; Grover no lo rompe como a la criptografía asimétrica clásica.", en: "Secret rotation and domain separation; Grover does not break it the way Shor breaks classical asymmetric crypto." },
  },
  {
    id: "aes-256-gcm",
    primitive: "AES-256-GCM",
    use: { es: "Cifrado autenticado de tokens ORCID y PAT.", en: "Authenticated encryption of ORCID and PAT tokens." },
    exposure: "grover-reduced",
    status: "implemented",
    evidencePaths: ["lib/pat/crypto.ts", "lib/orcid/token-crypto.ts"],
    evidenceToken: "aes-256-gcm",
    migrationTarget: { es: "Sin migración urgente por Grover (cota teórica ~128 bits); la clave de envoltura sí depende de gestión de secretos.", en: "No urgent Grover-driven migration (theoretical ~128-bit bound); the wrapping key still depends on secret management." },
  },
  {
    id: "x25519-ecdh",
    primitive: "X25519 / ECDH / ECDSA P-256",
    use: { es: "No detectado en el escaneo de la app principal; el texto sobre ECDSA P-256 de este informe describe fragmentos entregados, no este repo.", en: "Not detected in the main-app scan; this report's ECDSA P-256 text describes supplied fragments, not this repo." },
    exposure: "not-detected",
    status: "not-detected-in-scan",
    evidencePaths: [],
    evidenceToken: null,
    migrationTarget: { es: "Si aparece intercambio de claves clásico, el destino es ML-KEM-768 en piloto medido.", en: "If classical key exchange appears, the target is a measured ML-KEM-768 pilot." },
  },
  {
    id: "ml-dsa-slh-dsa",
    primitive: "ML-DSA-65/87 · SLH-DSA-SHA2-128s",
    use: { es: "Declarados como no soportados en MSR v2; el verificador los rechaza.", en: "Declared unsupported in MSR v2; the verifier rejects them." },
    exposure: "declared-unsupported",
    status: "declared-unsupported",
    evidencePaths: ["lib/msr/v2/crypto.ts"],
    evidenceToken: "DECLARED_UNSUPPORTED_SCHEMES",
    migrationTarget: { es: "Implementación mantenida con vectores conocidos antes de aceptarlos; hoy aceptarlos sería fail-open.", en: "A maintained implementation with known-answer vectors before accepting them; accepting them today would be fail-open." },
  },
  {
    id: "ml-kem",
    primitive: "ML-KEM-768",
    use: { es: "Ruta piloto especificada en este informe; sin implementación en la app principal.", en: "Pilot route specified in this report; no implementation in the main app." },
    exposure: "declared-unsupported",
    status: "declared-unsupported",
    evidencePaths: ["lib/architecture/quantum-readiness.ts"],
    evidenceToken: "ML-KEM-768",
    migrationTarget: { es: "Piloto en un límite de confianza con interoperabilidad y rechazo de downgrade medidos.", en: "Pilot at one trust boundary with measured interoperability and downgrade rejection." },
  },
  {
    id: "password-hashing",
    primitive: "Hash de contraseñas (better-auth)",
    use: { es: "Delegado a better-auth; el algoritmo y sus parámetros no están fijados en el código revisado de este repo.", en: "Delegated to better-auth; the algorithm and parameters are not pinned in the reviewed code of this repo." },
    exposure: "not-measured",
    status: "not-measured",
    evidencePaths: ["lib/auth.ts"],
    evidenceToken: "emailAndPassword",
    migrationTarget: { es: "Medir algoritmo/parámetros reales antes de afirmar nada; no se declara Argon2id ni PBKDF2 sin evidencia.", en: "Measure the real algorithm/parameters before claiming anything; neither Argon2id nor PBKDF2 is claimed without evidence." },
  },
  {
    id: "transport-tls",
    primitive: "TLS / transporte del proveedor",
    use: { es: "Terminación TLS y grupos de intercambio del proveedor de despliegue: fuera del escaneo.", en: "Deployment provider TLS termination and key-exchange groups: outside the scan." },
    exposure: "not-measured",
    status: "not-measured",
    evidencePaths: [],
    evidenceToken: null,
    migrationTarget: { es: "Inventariar con el proveedor (grupos híbridos PQC ofrecidos) antes de declarar postura de transporte.", en: "Inventory with the provider (offered hybrid PQC groups) before declaring a transport posture." },
  },
]

export function summarizeCryptoInventory(
  entries: readonly CryptoInventoryEntry[] = CRYPTO_INVENTORY,
): Record<CryptoExposure, number> {
  const summary: Record<CryptoExposure, number> = {
    "shor-broken-if-crqc": 0,
    "grover-reduced": 0,
    "declared-unsupported": 0,
    "not-detected": 0,
    "not-measured": 0,
  }
  for (const entry of entries) summary[entry.exposure] += 1
  return summary
}

/**
 * Cota teórica de Grover para búsqueda de preimagen: n bits clásicos rinden
 * ~n/2 bits frente a un adversario cuántico ideal. Es una heurística de
 * planificación con supuestos fuertes (oráculo ideal, sin costos de
 * corrección de errores ni de memoria), no una medición ni una predicción.
 */
export function groverEffectivePreimageBits(classicalBits: number): number {
  if (!Number.isSafeInteger(classicalBits) || classicalBits <= 0) {
    throw new RangeError("classicalBits must be a positive safe integer")
  }
  return classicalBits / 2
}

export interface MoscaInputs {
  /** Años que el dato debe seguir confidencial/íntegro. */
  dataShelfLifeYears: number
  /** Años que tomaría migrar el sistema. */
  migrationYears: number
  /** Supuesto declarado de años hasta una CRQC; TAMV no lo predice. */
  yearsUntilCrqcAssumption: number
}

/**
 * Desigualdad de planificación de Mosca: si vida útil + migración supera el
 * supuesto de llegada de una CRQC, ya se está tarde para ese dato. Es una
 * heurística de decisión con insumos declarados por quien la usa; no estima
 * ninguna fecha de CRQC y un margen positivo no certifica seguridad.
 * Fail-closed: insumos no finitos o negativos lanzan RangeError.
 */
export function moscaMigrationMargin(inputs: MoscaInputs): {
  marginYears: number
  atRisk: boolean
  heuristic: true
} {
  const values = [inputs.dataShelfLifeYears, inputs.migrationYears, inputs.yearsUntilCrqcAssumption]
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new RangeError("Mosca inputs must be finite and non-negative")
  }
  const marginYears =
    inputs.yearsUntilCrqcAssumption - (inputs.dataShelfLifeYears + inputs.migrationYears)
  return { marginYears, atRisk: marginYears < 0, heuristic: true }
}
