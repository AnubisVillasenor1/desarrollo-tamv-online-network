export type SectionAudioLocale = "es" | "en"
export type SectionAudioGuideScript = { label: { es: string; en: string }; es: string; en: string }

const labels: Record<string, { es: string; en: string }> = {
  "/origenes": { es: "Orígenes", en: "Origins" },
  "/quienes-somos": { es: "Quiénes somos", en: "Who we are" },
  "/latamv": { es: "LATAMV 2.0", en: "LATAMV 2.0" },
  "/guia": { es: "Guía de inicio", en: "Start guide" },
  "/arquitectura": { es: "Arquitectura y madurez", en: "Architecture and maturity" },
  "/arquitectura/cuantica": { es: "Preparación post-cuántica", en: "Post-quantum readiness" },
  "/atlas": { es: "Atlas visual", en: "Visual atlas" },
  "/auditoria-creator": { es: "Auditoría Creator Intelligence", en: "Creator Intelligence audit" },
  "/citemesh": { es: "CiteMesh", en: "CiteMesh" },
  "/citemesh/monitoring": { es: "Observabilidad de CiteMesh", en: "CiteMesh observability" },
  "/comunidad": { es: "Community Devs", en: "Community Devs" },
  "/comunidad/estado": { es: "Estado de la comunidad", en: "Community status" },
  "/comunidad/modulos": { es: "Módulos comunitarios", en: "Community modules" },
  "/comunidad/proponer": { es: "Proponer una contribución", en: "Propose a contribution" },
  "/cuenta": { es: "Cuenta", en: "Account" },
  "/desarrolladores": { es: "Desarrolladores", en: "Developers" },
  "/desarrolladores/independiente": { es: "Desarrollo independiente", en: "Independent development" },
  "/docs/orcid-integration": { es: "Integración ORCID", en: "ORCID integration" },
  "/ecosistema": { es: "Ecosistema TAMV", en: "TAMV ecosystem" },
  "/enciclopedia": { es: "Enciclopedia", en: "Encyclopedia" },
  "/estandar": { es: "Estándar", en: "Standard" },
  "/estudio": { es: "Estudio", en: "Studio" },
  "/estudio/biblioteca": { es: "Biblioteca", en: "Library" },
  "/excelencia": { es: "Excelencia", en: "Excellence" },
  "/formacion": { es: "Formación", en: "Learning" },
  "/fuentes": { es: "Fuentes", en: "Sources" },
  "/gobernanza": { es: "Gobernanza", en: "Governance" },
  "/hcu": { es: "HCU", en: "HCU" },
  "/hcu/razonamiento-juridico": { es: "Razonamiento jurídico", en: "Legal reasoning" },
  "/institucionalizacion": { es: "Institucionalización", en: "Institutionalization" },
  "/investigacion": { es: "Investigación", en: "Research" },
  "/investigacion/publicaciones": { es: "Publicaciones", en: "Publications" },
  "/investigadores": { es: "Investigadores", en: "Researchers" },
  "/isabella": { es: "Isabella AI", en: "Isabella AI" },
  "/isabella/console": { es: "Consola de Isabella", en: "Isabella console" },
  "/logros": { es: "Logros e insignias", en: "Achievements and badges" },
  "/marketplace": { es: "Marketplace", en: "Marketplace" },
  "/mcp": { es: "Model Context Protocol", en: "Model Context Protocol" },
  "/membresias": { es: "Membresías", en: "Memberships" },
  "/multiverso": { es: "Multiuniverso de conocimiento", en: "Knowledge multiverse" },
  "/proyectos": { es: "Proyectos y módulos", en: "Projects and modules" },
  "/soberania-digital": { es: "Soberanía digital", en: "Digital sovereignty" },
  "/unete": { es: "Únete", en: "Join" },
  "/utamv": { es: "Documento maestro UTAMV", en: "UTAMV master document" },
  "/apoyar": { es: "Apoyar el proyecto", en: "Support the project" },
  "/alianzas": { es: "Alianzas y adhesión", en: "Alliances and adhesion" },
}

const specific: Record<string, { es: string; en: string }> = {
  "/origenes": {
    es: "Esta página cuenta la historia humana detrás de TAMV mediante el testimonio de su fundador. Después encontrarás biografía, trayectoria, identificadores públicos y registros técnicos. Distingue los reconocimientos honoríficos de los grados académicos oficiales.",
    en: "This page tells the human story behind TAMV through its founder's testimony. Further down you will find a biography, project history, public identifiers and technical records. Distinguish honorary recognition from formal academic degrees.",
  },
  "/quienes-somos": {
    es: "TAMV es una iniciativa mexicana independiente que conecta investigación, software, comunidades digitales y memoria territorial viva. Recorre sus principios, propósito, cooperación, afiliación y compromisos de protección. La ambición se mide por capacidad útil y evidencia transparente.",
    en: "TAMV is an independent Mexican initiative connecting research, software, digital communities and living territorial memory. Explore its principles, purpose, cooperation, affiliation and protection commitments. Its ambition is measured by useful capability and transparent evidence.",
  },
  "/latamv": {
    es: "LATAMV es el nombre del marco y sistema de gobernanza de TAMV. Su especificación pública describe un evaluador local determinista de reglas y no define una expansión oficial letra por letra. Lee el alcance y los límites: una especificación no equivale a certificación.",
    en: "LATAMV is the name of TAMV's governance framework and system. Its public specification describes a deterministic local rule evaluator and does not define an official letter-by-letter expansion. Read the scope and limits: a specification is not certification.",
  },
}
const makeGuide = (path: string, label: { es: string; en: string }): SectionAudioGuideScript => {
  const details = specific[path]
  return {
    label,
    es: `Guía de ${label.es}. ${details?.es ?? `Esta sección de TAMV presenta información sobre ${label.es.toLowerCase()}. Revisa el propósito, las fuentes, el estado declarado y los límites de cada capacidad. Distingue siempre entre documentación, implementación comprobada y disponibilidad productiva; la presencia en el catálogo no constituye por sí sola evidencia de despliegue.`}`,
    en: `${label.en} guide. ${details?.en ?? `This TAMV section presents information about ${label.en.toLowerCase()}. Review the purpose, sources, stated status and limits of each capability. Always distinguish documentation, verified implementation and production availability; catalogue presence alone is not evidence of deployment.`}`,
  }
}
export const SECTION_AUDIO_GUIDES: Record<string, SectionAudioGuideScript> = Object.fromEntries(Object.entries(labels).map(([path, label]) => [path, makeGuide(path, label)]))
const patterns: Array<{ test: RegExp; script: SectionAudioGuideScript }> = [
  { test: /^\/proyectos\/[^/]+$/, script: { label: { es: "Ficha de proyecto", en: "Project record" }, es: "Guía de ficha de proyecto. Esta ficha separa propósito, madurez, fuente, licencia y límites. La presencia en el catálogo no implica que el servicio esté desplegado ni que exista una auditoría independiente.", en: "Project record guide. This record separates purpose, maturity, source, license and limits. Being listed in the catalogue does not imply that a service is deployed or independently audited." } },
  { test: /^\/investigacion\/[^/]+$/, script: { label: { es: "Tema de investigación", en: "Research topic" }, es: "Guía de tema de investigación. Esta página presenta una pregunta de investigación abierta. Un tema editorial no es una convocatoria formal ni una promesa de publicación. Revisa fuentes, alcance y límites antes de extraer conclusiones.", en: "Research topic guide. This page presents an open research question. An editorial topic is not a formal call for papers or a promise of publication. Review sources, scope and limitations before drawing conclusions." } },
  { test: /^\/citemesh\/rooms\/[^/]+$/, script: { label: { es: "Sala en tiempo real", en: "Real-time room" }, es: "Guía de sala en tiempo real. La aplicación debe comprobar la disponibilidad de las regiones y seleccionar un servidor activo. Las credenciales de sala son temporales; no compartas enlaces privados ni tokens de acceso.", en: "Real-time room guide. The application should check regional availability and select an active server. Room credentials are temporary; do not share private links or access tokens." } },
]
function normalizePath(pathname: string): string {
  const path = pathname.split(/[?#]/)[0] ?? ""
  return path.length > 1 ? path.replace(/\/+$/, "") : path || "/"
}
export function findSectionAudioGuide(pathname: string | null | undefined): SectionAudioGuideScript | null {
  if (!pathname) return null
  const path = normalizePath(pathname)
  return SECTION_AUDIO_GUIDES[path] ?? patterns.find((entry) => entry.test.test(path))?.script ?? null
}
export function countRegisteredAudioGuides(): number { return Object.keys(SECTION_AUDIO_GUIDES).length }
