// Registro de guías de audio por sección.
//
// Cada entrada es un guion breve de ORIENTACIÓN (qué es la sección, cómo
// recorrerla y qué límites declara). No sustituye al texto visible de la
// página: complementa la descripción que ya se lee con el botón
// "Escuchar descripción". Los guiones sólo repiten afirmaciones que la propia
// página ya declara; no añaden capacidades, certificaciones ni cifras nuevas.
//
// Se reproducen con la síntesis de voz del navegador (SpeechSynthesis), de modo
// que no hay archivos de audio que alojar ni derechos de grabación que revisar.
//
// Mantén este archivo sin dependencias: los tests lo importan directamente.

export type SectionAudioLocale = "es" | "en"

export type SectionAudioGuideScript = {
  /** Nombre corto de la sección, usado para etiquetas accesibles. */
  label: { es: string; en: string }
  es: string
  en: string
}

/** Rutas exactas (sin barra final ni query). */
export const SECTION_AUDIO_GUIDES: Record<string, SectionAudioGuideScript> = {
  "/origenes": {
    label: { es: "Orígenes", en: "Origins" },
    es: "Guía de Orígenes. Esta página cuenta la historia humana detrás de TAMV a través del testimonio personal de su fundador, Edwin Oswaldo Castillo Trejo, conocido como Anubis Villaseñor. Más adelante encontrarás una biografía, una trayectoria rastreable de la arquitectura a los registros públicos, los identificadores y perfiles públicos, y una selección de registros técnicos y de investigación. La página aclara que un reconocimiento honorífico no es lo mismo que un grado académico.",
    en: "Origins guide. This page tells the human story behind TAMV through the personal testimony of its founder, Edwin Oswaldo Castillo Trejo, known as Anubis Villaseñor. Further down you will find a biography, a traceable path from architecture to public records, public identifiers and profiles, and a selection of technical and research records. The page makes clear that an honorary recognition is not the same as an academic degree.",
  },
  "/quienes-somos": {
    label: { es: "Quiénes somos", en: "Who we are" },
    es: "Guía de Quiénes somos. TAMV es una iniciativa mexicana independiente que conecta investigación, software, comunidades digitales y memoria territorial viva. La página recorre cinco apartados numerados y un cierre: por qué existe TAMV, siete principios de operación, el fundador y su legado, la cooperación y la afiliación, y la protección y la confianza. Su ambición se mide por la capacidad útil, la evidencia transparente y la autonomía que ayuda a construir.",
    en: "Who we are guide. TAMV is an independent Mexican initiative connecting research, software, digital communities and living territorial memory. The page walks through five numbered parts and a closing: why TAMV exists, seven operating principles, the founder and legacy, cooperation and affiliation, and protection and trust. Its ambition is measured by useful capability, transparent evidence and the autonomy it helps build.",
  },
  "/latamv": {
    label: { es: "LATAMV 2.0", en: "LATAMV 2.0" },
    es: "Guía de LATAMV 2.0. LATAMV es el nombre del marco y sistema de gobernanza de TAMV. Su especificación pública describe un evaluador local determinista de reglas constitucionales y no define una expansión oficial letra por letra del nombre. La página presenta la gobernanza como un conjunto de reglas explícitas, un prototipo con sus límites a la vista, una forma consistente de nombrar el sistema y una nota de alcance: especificación no es certificación.",
    en: "LATAMV 2.0 guide. LATAMV is the name of TAMV's governance framework and system. Its public specification describes a deterministic local evaluator of constitutional rules and does not define an official letter-by-letter expansion of the name. The page presents governance as a set of explicit rules, a prototype with its limits in view, a consistent way to name the system and a scope note: specification is not certification.",
  },
  "/guia": {
    label: { es: "Guía de inicio", en: "Start guide" },
    es: "Guía de inicio. Esta página es el recorrido de orientación de TAMV Online Network. Explica qué es el proyecto, qué puedes explorar hoy, cómo interpretar los estados y las evidencias, y dónde dar tu siguiente paso. Si es tu primera visita, léela completa antes de abrir otras secciones.",
    en: "Start guide. This page is the orientation route for TAMV Online Network. It explains what the project is, what you can explore today, how to read statuses and evidence, and where to take your next step. If this is your first visit, read it in full before opening other sections.",
  },
  "/arquitectura": {
    label: { es: "Arquitectura y madurez", en: "Architecture and maturity" },
    es: "Guía de arquitectura y madurez. Aquí encontrarás una lectura trazable de los documentos Isabella Cero proporcionados. Mientras avanzas, distingue siempre entre lo que está especificado y lo que está implementado: los límites del runtime actual se muestran de forma explícita.",
    en: "Architecture and maturity guide. Here you will find a traceable reading of the supplied Isabella Cero documents. As you go, always tell apart what is specified from what is implemented: the limits of the current runtime are shown explicitly.",
  },
  "/arquitectura/cuantica": {
    label: { es: "Preparación post-cuántica", en: "Post-quantum readiness" },
    es: "Guía de preparación post-cuántica. Esta sección evalúa la arquitectura frente a la criptografía post-cuántica. Su idea central es consolidar el núcleo y separar la criptografía post-cuántica del ruido sobre computación cuántica. Lee primero el alcance declarado de la evaluación y después sus conclusiones.",
    en: "Post-quantum readiness guide. This section assesses the architecture against post-quantum cryptography. Its central idea is to consolidate the core and to separate post-quantum cryptography from quantum hype. Read the declared scope of the assessment first, then its conclusions.",
  },
  "/atlas": {
    label: { es: "Atlas visual", en: "Visual atlas" },
    es: "Guía del atlas visual. Es un índice visual del proyecto con movimiento, placas, grafos y mapas. Antes de interpretar cualquier pieza, fíjate en su etiqueta: cada una declara si es una metáfora, un esquema o una medición real.",
    en: "Visual atlas guide. This is a visual index of the project with motion, plates, graphs and maps. Before interpreting any piece, check its label: each one declares whether it is a metaphor, a schematic or a real measurement.",
  },
  "/auditoria-creator": {
    label: { es: "Auditoría Creator Intelligence", en: "Creator Intelligence audit" },
    es: "Guía de auditoría de Creator Intelligence. Esta página presenta el registro de auditoría de una página de Creator Intelligence. La parte superior es un resumen para auditores y reguladores: qué paso de inteligencia artificial se ejecutó, bajo qué política, quién lo aprobó y qué se decidió. La parte inferior reúne el detalle criptográfico para ingeniería.",
    en: "Creator Intelligence audit guide. This page presents the audit record of a Creator Intelligence page. The upper part is a summary for auditors and regulators: which AI step ran, under which policy, who approved it and what was decided. The lower part holds the cryptographic detail for engineers.",
  },
  "/citemesh": {
    label: { es: "CiteMesh", en: "CiteMesh" },
    es: "Guía de CiteMesh. CiteMesh es la red federada de medios: salas autenticadas de audio y vídeo, servidores SFU WebRTC regionales, relays entre nodos y adaptación de calidad según métricas reales del navegador. El acceso a las salas requiere iniciar sesión.",
    en: "CiteMesh guide. CiteMesh is the federated media network: authenticated audio and video rooms, regional WebRTC SFU servers, relays between nodes and quality adaptation based on real browser metrics. Access to the rooms requires signing in.",
  },
  "/citemesh/monitoring": {
    label: { es: "Observabilidad de CiteMesh", en: "CiteMesh observability" },
    es: "Guía de observabilidad de CiteMesh. Muestra la red en tiempo real con evidencia medida: señales de vida firmadas, estado de los nodos por región, enlaces entre servidores SFU, y percentiles de latencia, jitter, pérdida y ancho de banda calculados a partir de muestras guardadas.",
    en: "CiteMesh observability guide. It shows the network in real time with measured evidence: signed heartbeats, node status by region, links between SFU servers, and latency, jitter, loss and bandwidth percentiles computed from stored samples.",
  },
  "/comunidad": {
    label: { es: "Community Devs", en: "Community Devs" },
    es: "Guía de Community Devs. Es un espacio práctico para desarrolladores, arquitectos de software, diseñadores, estudiantes y creadores independientes. Puedes descubrir proyectos, aportar talento y presentar tu propio trabajo. Explora primero lo que ya existe y luego elige dónde contribuir.",
    en: "Community Devs guide. This is a practical space for developers, software architects, designers, students and independent creators. You can discover projects, contribute talent and present your own work. Explore what already exists first, then choose where to contribute.",
  },
  "/comunidad/estado": {
    label: { es: "Estado de la comunidad", en: "Community status" },
    es: "Guía del estado de la comunidad. Presenta el estado de los siete grupos canónicos de trabajo, construido con artefactos y sondas. Una condición en verde significa únicamente lo que dice su mensaje: no es certificación, auditoría externa ni autorización de producción.",
    en: "Community status guide. It presents the status of the seven canonical working groups, built from artifacts and probes. A green condition means only what its message says: it is not certification, external audit or production authorization.",
  },
  "/comunidad/modulos": {
    label: { es: "Módulos comunitarios", en: "Community modules" },
    es: "Guía de módulos comunitarios. Indica qué existe, qué sólo está declarado y qué bloquea a cada módulo. El estado verificado nunca supera al declarado: si falta un archivo o una prueba, la etiqueta baja. No equivale a un despliegue, una certificación ni un acuerdo de nivel de servicio.",
    en: "Community modules guide. It shows what exists, what is only declared and what blocks each module. A verified state never exceeds the declared one: if a file or a test is missing, the label goes down. It is not a deployment, a certification or a service level agreement.",
  },
  "/comunidad/proponer": {
    label: { es: "Proponer un proyecto abierto", en: "Propose an open project" },
    es: "Guía para proponer un proyecto abierto. Se usa el formulario público estructurado de GitHub para proponer un repositorio al catálogo comunitario de TAMV. Las personas mantenedoras revisan cada propuesta, de modo que la inclusión no es automática.",
    en: "Guide to proposing an open project. You use the structured public GitHub form to propose a repository to the TAMV community catalogue. Maintainers review each submission, so inclusion is not automatic.",
  },
  "/cuenta": {
    label: { es: "Cuenta TAMV", en: "TAMV account" },
    es: "Guía de la cuenta TAMV. Hay dos modalidades y una sola identidad: tu nombre, tu rol TRI y tu ORCID. La modalidad gratuita sirve para participar y la modalidad premium para investigar a fondo. El registro y el acceso se realizan aquí, en el portal real.",
    en: "TAMV account guide. There are two modes and a single identity: your name, your TRI role and your ORCID. The free mode is for taking part and the premium mode is for researching in depth. Registration and sign-in happen here, on the real portal.",
  },
  "/desarrolladores": {
    label: { es: "Desarrolladores", en: "Developers" },
    es: "Guía para desarrolladores. El camino sugerido tiene cuatro pasos: empezar con datos públicos versionados, inspeccionar el grafo exploratorio HCU, reproducir una solicitud y elegir una contribución acotada. No necesitas adoptar toda la arquitectura de TAMV para mejorar una parte verificable.",
    en: "Developer guide. The suggested path has four steps: start with public versioned data, inspect the exploratory HCU graph, reproduce a request, and choose a focused contribution. You do not need to adopt the whole TAMV architecture to improve a verifiable part.",
  },
  "/desarrolladores/independiente": {
    label: { es: "Desarrollador independiente", en: "Independent developer" },
    es: "Guía del módulo de desarrollador independiente. Está pensado para quien contribuye por cuenta propia. Permite sellar un comprobante de evidencia, compartirlo con revisión humana y verificar su integridad sin subir archivos. No contiene promesas de pago.",
    en: "Independent developer module guide. It is meant for people who contribute on their own. It lets you seal an evidence receipt, share it with human review and verify its integrity without uploading files. It contains no payment promises.",
  },
  "/docs/orcid-integration": {
    label: { es: "Integración con ORCID", en: "ORCID integration" },
    es: "Guía de la integración con ORCID. TAMV vincula identificadores ORCID autenticados, los muestra según las guías de ORCID y puede depositar obras cuando se solicita. Esta integración no certifica identidad, afiliación ni autoría.",
    en: "ORCID integration guide. TAMV links authenticated ORCID iDs, displays them according to ORCID guidelines and can deposit works on request. This integration does not certify identity, affiliation or authorship.",
  },
  "/ecosistema": {
    label: { es: "Ecosistema", en: "Ecosystem" },
    es: "Guía del ecosistema. Consulta los metadatos públicos de GitHub de cada repositorio catalogado. El tablero separa tres cosas que conviene no confundir: la disponibilidad del código fuente, la salud de la aplicación desplegada y la interoperabilidad real.",
    en: "Ecosystem guide. Check the public GitHub metadata of each catalogued repository. The dashboard separates three things that should not be confused: source availability, the health of the deployed application and real interoperability.",
  },
  "/enciclopedia": {
    label: { es: "Enciclopedia de conocimiento", en: "Knowledge encyclopedia" },
    es: "Guía de la enciclopedia de conocimiento. Explora el ecosistema documentado, los contratos técnicos, las fuentes de investigación y las brechas conocidas. Al leer cada afirmación, distingue entre lo que declara el proyecto, el código observado, las pruebas reproducidas y la evidencia de despliegue.",
    en: "Knowledge encyclopedia guide. Explore the documented ecosystem, technical contracts, research sources and known gaps. When reading each claim, tell apart what the project declares, the observed code, the reproduced tests and the deployment evidence.",
  },
  "/estandar": {
    label: { es: "Estándar público", en: "Public standard" },
    es: "Guía del estándar público. Es una declaración única para clasificar un sujeto, exponer su recaudación, describir su publicación y acotar sus afirmaciones de certificación. El evaluador revisa estructura y coherencia; nunca certifica la verdad.",
    en: "Public standard guide. It is a single declaration to classify a subject, expose its funding, describe its publication and bound its certification claims. The evaluator checks structure and consistency; it never certifies truth.",
  },
  "/estudio": {
    label: { es: "Estudio e investigación", en: "Study and research" },
    es: "Guía de estudio e investigación. Es un espacio para investigadores, auditores, universidades y aliados institucionales que necesitan estudiar el modelo documentado, consultar fuentes y examinar interfaces públicas. Prioriza la evidencia, el contexto y la trazabilidad.",
    en: "Study and research guide. This is a space for researchers, auditors, universities and institutional partners who need to study the documented model, consult sources and examine public interfaces. It prioritizes evidence, context and traceability.",
  },
  "/estudio/biblioteca": {
    label: { es: "Biblioteca de investigación", en: "Research library" },
    es: "Guía de la biblioteca de investigación. Es un índice de dos espacios de trabajo de Undermind. Conserva metadatos y enlaces de origen, pero no republica los PDF de los artículos: para leer un artículo completo, sigue el enlace hacia su fuente.",
    en: "Research library guide. It is an index of two Undermind workspaces. It keeps metadata and source links but does not republish the article PDFs: to read a full paper, follow the link to its source.",
  },
  "/excelencia": {
    label: { es: "Excelencia académica UTAMV", en: "UTAMV academic excellence" },
    es: "Guía de excelencia académica de UTAMV. La mejora académica no se anuncia: se opera. Cuatro pilares convierten el principio rector del documento maestro, que la evidencia precede a la afirmación, en práctica diaria, y un sistema documental sostiene a todos.",
    en: "UTAMV academic excellence guide. Academic improvement is not announced: it is operated. Four pillars turn the master document's guiding principle, that evidence precedes the claim, into daily practice, and a documentation system supports them all.",
  },
  "/formacion": {
    label: { es: "Ruta formativa", en: "Learning path" },
    es: "Guía de la ruta formativa. Son cinco módulos orientados a entregables prácticos: identidad profesional, portafolio, startup y conversaciones con inversionistas. La ruta va del perfil de desarrollador a un pitch con evidencia.",
    en: "Learning path guide. There are five modules built around practical deliverables: professional identity, portfolio, startup and investor conversations. The path runs from a developer profile to an evidence-based pitch.",
  },
  "/fuentes": {
    label: { es: "Registro de fuentes", en: "Source register" },
    es: "Guía del registro de fuentes y procedencia. Los repositorios fuente se conectan como referencias y no se fusionan a ciegas. Cada integración debe conservar su propósito, licencia, madurez, commit y revisión independiente.",
    en: "Source register and provenance guide. Source repositories are connected as references and are not blindly merged. Each integration must preserve its purpose, license, maturity, commit and independent review.",
  },
  "/gobernanza": {
    label: { es: "Gobernanza y participación", en: "Governance and participation" },
    es: "Guía de gobernanza y participación. La idea central es que la confianza requiere reglas visibles. Las políticas separan las decisiones editoriales, la privacidad, el consentimiento, la revisión externa, el reconocimiento académico y las introducciones de financiamiento.",
    en: "Governance and participation guide. The central idea is that trust needs visible rules. The policies separate editorial decisions, privacy, consent, external review, academic recognition and funding introductions.",
  },
  "/hcu": {
    label: { es: "Observatorio HCU", en: "HCU observatory" },
    es: "Guía del observatorio HCU. Es un único campo tridimensional en perspectiva que integra el grafo público y el perfil de simulación de siete federaciones. Se conservan los espacios de nombres, los estados de evidencia y los supuestos sintéticos. La geometría es descriptiva: no es causal ni predictiva.",
    en: "HCU observatory guide. It is a single perspective-projected three-dimensional field that combines the public graph and the seven-federation simulation profile. Namespaces, evidence states and synthetic assumptions are preserved. The geometry is descriptive: it is neither causal nor predictive.",
  },
  "/hcu/razonamiento-juridico": {
    label: { es: "Razonamiento jurídico HCU", en: "HCU legal reasoning" },
    es: "Guía del observatorio de razonamiento jurídico. Es una vista HCU para inspeccionar la estructura de un argumento con procedencia explícita. El grafo incluido es una plantilla neutral y no reconstruye ninguna sentencia concreta. Verifica cada relación contra su fuente.",
    en: "Legal reasoning observatory guide. It is an HCU view for inspecting the structure of an argument with explicit provenance. The included graph is a neutral template and does not reconstruct any specific ruling. Verify every link against its source.",
  },
  "/institucionalizacion": {
    label: { es: "Hoja de ruta institucional", en: "Institutional roadmap" },
    es: "Guía de la hoja de ruta institucional. Los ingresos futuros por membresías podrían contribuir a la formalización jurídica y a consolidar TAMV como organización de investigación duradera, si los recursos, la gobernanza y la revisión profesional lo permiten. Es una hoja de ruta: no afirma que la constitución legal ni un identificador ROR ya existan.",
    en: "Institutional roadmap guide. Future membership revenue could help fund legal formalization and consolidate TAMV as a lasting research organization, if resources, governance and professional review make it viable. It is a roadmap: it does not claim that legal incorporation or a ROR ID already exists.",
  },
  "/investigacion": {
    label: { es: "Investigación y preguntas abiertas", en: "Research and open questions" },
    es: "Guía de investigación y preguntas abiertas. Explora temas editoriales bilingües, identifica qué evidencia se necesita y registra tu interés de forma privada. Un tema no es una convocatoria ni una promesa de publicación.",
    en: "Research and open questions guide. Browse bilingual editorial topics, identify what evidence is needed and register your interest privately. A topic is not a call for papers or a promise of publication.",
  },
  "/investigacion/publicaciones": {
    label: { es: "Publicaciones", en: "Publications" },
    es: "Guía de publicaciones. Solo aparecen registros publicados, públicos y compartidos con consentimiento de autoría. Es una estantería editorial, no una revista con revisión por pares.",
    en: "Publications guide. Only records that are published, public and shared with author consent appear here. It is an editorial shelf, not a peer-reviewed journal.",
  },
  "/investigadores": {
    label: { es: "Directorio de investigación", en: "Researcher directory" },
    es: "Guía del directorio de investigación. Solo aparecen perfiles cuyos titulares activaron la publicación. Los identificadores se muestran tal como fueron declarados, y el directorio no certifica ni la identidad ni la afiliación.",
    en: "Researcher directory guide. Only profiles whose owners opted in are listed. Identifiers are shown as declared, and the directory certifies neither identity nor affiliation.",
  },
  "/isabella": {
    label: { es: "Isabella AI", en: "Isabella AI" },
    es: "Guía de Isabella AI. Isabella Villaseñor AI es un sistema federado de inteligencia artificial gobernada: un prototipo en evolución, no certificado para producción. La página presenta los informes Genesis versión 4.3.3 y el caso de estudio TINA tal como están documentados, con sus cifras, bloqueos y contradicciones intactos.",
    en: "Isabella AI guide. Isabella Villaseñor AI is a federated governed AI system: a prototype in evolution, not certified for production. The page presents the Genesis version 4.3.3 reports and the TINA case study as documented, with their figures, blockers and contradictions intact.",
  },
  "/isabella/console": {
    label: { es: "Consola de Isabella", en: "Isabella console" },
    es: "Guía de la consola de Isabella. Es una consola autenticada de TAMV con consentimiento explícito. Las solicitudes requieren una política LATAMV firmada y vigente antes de acceder a un modelo externo.",
    en: "Isabella console guide. It is an authenticated TAMV console with explicit consent. Requests require an active, signed LATAMV policy before any external model is accessed.",
  },
  "/logros": {
    label: { es: "Logros e insignias", en: "Achievements and badges" },
    es: "Guía de logros e insignias. Son veinte insignias y cero atajos. El reconocimiento se calcula con hechos que la aplicación puede observar; no se otorgan insignias por visitar, por preguntar a un modelo ni por afirmaciones que no se pueden verificar.",
    en: "Achievements and badges guide. There are twenty badges and zero shortcuts. Recognition is computed from facts the application can observe; no badges are granted for visiting, for asking a model or for unverifiable claims.",
  },
  "/marketplace": {
    label: { es: "Marketplace", en: "Marketplace" },
    es: "Guía del marketplace. Explora las capacidades documentadas en TAMV: herramientas, skills, grupos de API, módulos de aplicación y extensiones nativas. Cada ficha distingue un registro de catálogo de un producto desplegado o disponible comercialmente.",
    en: "Marketplace guide. Explore the capabilities documented across TAMV: tools, skills, API groups, application modules and native extensions. Each record distinguishes a catalogue entry from a deployed or commercially available product.",
  },
  "/mcp": {
    label: { es: "Model Context Protocol", en: "Model Context Protocol" },
    es: "Guía del Model Context Protocol de TAMV con alphaXiv. Es una integración de servidor para que clientes de inteligencia artificial autorizados descubran artículos, inspeccionen fuentes y organicen literatura. Las credenciales permanecen en el servidor y la disponibilidad depende de la configuración del runtime.",
    en: "TAMV and alphaXiv Model Context Protocol guide. It is a server-side integration that lets authorized AI clients discover papers, inspect sources and organize literature. Credentials stay on the server and availability depends on the runtime configuration.",
  },
  "/membresias": {
    label: { es: "Membresías", en: "Memberships" },
    es: "Guía de membresías. Es una ruta concreta para desarrolladores y organizaciones: colaborar, documentar evidencias, fortalecer un perfil profesional y preparar una startup o un proyecto para conversar con aliados e inversionistas. El acceso es mensual.",
    en: "Memberships guide. It is a concrete path for developers and organizations: contribute, document evidence, strengthen a professional profile and prepare a startup or project for conversations with partners and investors. Access is monthly.",
  },
  "/multiverso": {
    label: { es: "Multiuniverso de conocimiento", en: "Knowledge multiverse" },
    es: "Guía del multiuniverso de conocimiento. Es un mapa de solo lectura, legible por máquinas, de registros versionados. Explora afirmaciones, citas, repositorios públicos y semillas HCU sin confundir catalogación con validación.",
    en: "Knowledge multiverse guide. It is a read-only, machine-readable map of versioned records. Browse claims, citations, public repositories and distinct HCU seeds without confusing cataloguing with validation.",
  },
  "/proyectos": {
    label: { es: "Proyectos y módulos", en: "Projects and modules" },
    es: "Guía de proyectos y módulos. Cada registro separa propósito, madurez, fuente, licencia y límites. Aparecer en el catálogo no implica un servicio desplegado ni una auditoría independiente.",
    en: "Projects and modules guide. Each record separates purpose, maturity, source, license and limits. Being listed in the catalogue does not imply a deployed service or an independent audit.",
  },
  "/soberania-digital": {
    label: { es: "Soberanía digital", en: "Digital sovereignty" },
    es: "Guía de soberanía digital. Esta sección trata la soberanía como una práctica verificable dentro de la protección soberana y la gobernanza de inteligencia artificial. Empieza por el alcance declarado del marco y continúa con sus componentes.",
    en: "Digital sovereignty guide. This section treats sovereignty as a verifiable practice within sovereign protection and AI governance. Start with the declared scope of the framework and continue with its components.",
  },
  "/unete": {
    label: { es: "Únete", en: "Join" },
    es: "Guía para unirte. Formar parte de TAMV no es llenar un formulario y esperar: es entrar por una puerta concreta, con un rol TRI, una primera evidencia y un registro. Hay cuatro puertas de entrada y un mismo estándar. Elige la tuya.",
    en: "Join guide. Joining TAMV is not filling in a form and waiting: it is entering through a concrete door, with a TRI role, a first piece of evidence and a record. There are four doors in and one standard. Choose yours.",
  },
  "/utamv": {
    label: { es: "Documento maestro UTAMV", en: "UTAMV master document" },
    es: "Guía del documento maestro de UTAMV. Es el documento de integración institucional y académica de UTAMV Campus Online, versión 3.0. Es un borrador interno de trabajo: ninguna afirmación es un resultado verificado ni certificado conforme a TQAF-10 mientras el sello figure como No emitido.",
    en: "UTAMV master document guide. It is the institutional and academic integration document of UTAMV Campus Online, version 3.0. It is an internal working draft: no claim is a verified or certified TQAF-10 output while the seal reads Not issued.",
  },
  "/apoyar": {
    label: { es: "Apoyar el proyecto", en: "Support the project" },
    es: "Guía para apoyar el proyecto. TAMV Online Network es una iniciativa independiente. Las aportaciones deben ser transparentes, voluntarias y vinculadas a un propósito claro: sostener la investigación, la documentación, las herramientas digitales y el trabajo comunitario.",
    en: "Support the project guide. TAMV Online Network is an independent initiative. Contributions should be transparent, voluntary and tied to a clear purpose: sustaining research, documentation, digital tools and community work.",
  },
  "/alianzas": {
    label: { es: "Alianzas y adhesión", en: "Alliances and adhesion" },
    es: "Guía de alianzas y adhesión institucional. Explica cómo una institución o un colectivo puede revisar, auditar o sumarse al proyecto. Este sitio no muestra convenios que no estén firmados.",
    en: "Alliances and institutional adhesion guide. It explains how an institution or collective can review, audit or join the project. This site does not show agreements that have not been signed.",
  },
}

/** Rutas dinámicas: se evalúan después de las exactas. */
const PATTERN_GUIDES: Array<{ test: RegExp; script: SectionAudioGuideScript }> = [
  {
    test: /^\/proyectos\/[^/]+$/,
    script: {
      label: { es: "Ficha de proyecto", en: "Project record" },
      es: "Guía de ficha de proyecto. Esta ficha separa el propósito, la madurez, la fuente, la licencia y los límites del proyecto. Que aparezca aquí no implica un servicio desplegado ni una auditoría independiente.",
      en: "Project record guide. This record separates the project's purpose, maturity, source, license and limits. Being listed here does not imply a deployed service or an independent audit.",
    },
  },
  {
    test: /^\/investigacion\/[^/]+$/,
    script: {
      label: { es: "Tema de investigación", en: "Research topic" },
      es: "Guía de tema de investigación. Esta página presenta una pregunta de investigación abierta. Un tema editorial no es una convocatoria ni una promesa de publicación.",
      en: "Research topic guide. This page presents an open research question. An editorial topic is not a call for papers or a promise of publication.",
    },
  },
  {
    test: /^\/citemesh\/rooms\/[^/]+$/,
    script: {
      label: { es: "Sala en tiempo real", en: "Real-time room" },
      es: "Guía de sala en tiempo real. El navegador mide la ruta hacia las regiones disponibles y selecciona un servidor SFU activo. La credencial de sala es temporal.",
      en: "Real-time room guide. The browser measures the route to the available regions and selects a live SFU server. The room credential is temporary.",
    },
  },
]

function normalizePath(pathname: string): string {
  const withoutQuery = pathname.split(/[?#]/)[0] ?? ""
  const trimmed = withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, "") : withoutQuery
  return trimmed || "/"
}

/** Devuelve el guion registrado para una ruta, o `null` si no hay ninguno. */
export function findSectionAudioGuide(pathname: string | null | undefined): SectionAudioGuideScript | null {
  if (!pathname) return null
  const path = normalizePath(pathname)
  const exact = SECTION_AUDIO_GUIDES[path]
  if (exact) return exact
  return PATTERN_GUIDES.find((entry) => entry.test.test(path))?.script ?? null
}

/** Número de rutas exactas con guía de audio (usado por los tests y los informes). */
export function countRegisteredAudioGuides(): number {
  return Object.keys(SECTION_AUDIO_GUIDES).length
}
