import chapterRegistry from "../../docs/encyclopedia/evidence/chapter-registry.json" with { type: "json" }

type ReaderMetadata = {
  slug: string
  titleEn: string
  description: string
}

export type CanonicalChapter = {
  id: string
  file: string
  title: string
  titleEn: string
  description: string
  slug: string
}

// Non-canonical display metadata is keyed by the canonical chapter number.
// File names, IDs and Spanish titles come exclusively from chapter-registry.json.
const readerMetadata: Record<string, ReaderMetadata> = {
  "00": { slug: "00-prefacio-metodologia", titleEn: "Preface and methodology", description: "Alcance, atribución, clasificación de evidencia y límites de las afirmaciones." },
  "01": { slug: "01-taxonomia-del-ecosistema", titleEn: "Ecosystem taxonomy", description: "Mapa conceptual de áreas, componentes y relaciones documentadas." },
  "02": { slug: "02-federaciones-y-modelos-historicos", titleEn: "Federations and historical maps", description: "Ámbitos federativos, variantes históricas y reconciliación del HCU." },
  "03": { slug: "03-proyectos-y-subproyectos", titleEn: "Projects and subprojects", description: "Repositorios, módulos relacionados y límites de integración." },
  "04": { slug: "04-modulos-tecnicos", titleEn: "Technical modules", description: "Aplicación, APIs, HCU, Isabella, MSR y contratos técnicos." },
  "05": { slug: "05-gobernanza-identidad-seguridad", titleEn: "Governance, identity and security", description: "Principios, controles propuestos, privacidad y límites de madurez." },
  "06": { slug: "06-ciencia-abierta-evidencia", titleEn: "Open science and evidence", description: "Procedencia, identificadores académicos, datos y evidencia verificable." },
  "07": { slug: "07-librerias-estandares-plataformas", titleEn: "Libraries, standards and platforms", description: "Dependencias, normas externas y servicios de investigación." },
  "08": { slug: "08-registro-bibliografico", titleEn: "Bibliographic register", description: "Corpus BibTeX y referencias seleccionadas con sus límites." },
  "09": { slug: "09-matriz-trazabilidad", titleEn: "Traceability matrix", description: "Afirmaciones, fuentes, estado, límites y tareas de cierre." },
  "10": { slug: "10-guia-consulta-glosario", titleEn: "Reader guide and glossary", description: "Rutas por perfil, preguntas frecuentes y vocabulario controlado." },
  "11": { slug: "11-inventario-mantenimiento", titleEn: "Inventory and maintenance", description: "Fuentes de verdad, actualización y control de cambios." },
  "12": { slug: "12-taxonomias-alternativas", titleEn: "Alternative taxonomies", description: "Modelos no canónicos y reglas de adopción." },
  "13": { slug: "13-investigacion-consolidacion", titleEn: "Research and consolidation", description: "Método para incorporar literatura, estándares y fuentes externas." },
  "14": { slug: "14-exodo-brutal", titleEn: "Éxodo Brutal — Latin American manifesto", description: "Memoria cultural y testimonio programático con límites explícitos." },
  "15": { slug: "15-reconciliacion-versiones-respaldo", titleEn: "Reconciliation, versions and backups", description: "Procedencia, conflictos, versiones y cierre verificable." },
  "16": { slug: "16-arquitectura-multiuniverso-conocimiento-abierto", titleEn: "Open knowledge multi-universe architecture", description: "Arquitectura federada, procedencia, FAIR/CARE, simulación reproducible y hoja de ruta verificable." },
  "17": { slug: "17-hcu-perfiles-reproducibilidad", titleEn: "HCU: graph profiles and reproducibility", description: "Semilla histórica, perfil federativo sintético, reproducibilidad de la simulación y límites declarados." },
  "18": { slug: "18-registro-integracion", titleEn: "Integration and reconciliation register", description: "Decisiones de fusión, numeración, conflictos abiertos y mapa de integración." },
  "19": { slug: "19-secciones-pendientes", titleEn: "Sections pending integration", description: "Secciones heredadas aún no revisadas contra la evidencia. No canónicas." },
  "20": { slug: "20-anexos-no-canonicos", titleEn: "Citations, references and non-canonical annexes", description: "Referencias, citas y material de investigación íntegro, marcado como no canónico." },
  "21": { slug: "21-federacion-fuentes-externas-y-contratos", titleEn: "Federation, external sources and imported contracts", description: "Registro de fusión controlada, manifiestos de nodo, heartbeat y contratos OpenAPI de referencia." },
  "22": { slug: "22-fusion-repos-externos-lovable-y-registro", titleEn: "External Lovable/docs repo fusion and registry", description: "Inventario observado de repos externos, exclusiones de seguridad y registro máquina-legible." },
  "23": { slug: "23-korima-codex-y-corpus-institucional", titleEn: "KORIMA CODEX and UTAMV institutional corpus", description: "Mapa de manifiestos, reglamentos, ética y lineamientos encontrados en fuentes públicas y reglas de adopción." },
  "24": { slug: "24-gobernanza-integral-ia-dominios-i-vi", titleEn: "Integral AI governance (Domains I and VI)", description: "Candados, contrato de acción, gates de ciclo de vida y mapeo a controles TAMV existentes." },
}

const canonical = chapterRegistry.canonical

if (canonical.length !== chapterRegistry.canonicalCount) {
  throw new Error("ENCYCLOPEDIA_REGISTRY_COUNT_MISMATCH")
}

export const canonicalChapters: CanonicalChapter[] = canonical.map((entry) => {
  const metadata = readerMetadata[entry.number]
  if (!metadata) throw new Error("ENCYCLOPEDIA_READER_METADATA_MISSING:" + entry.number)
  return {
    id: entry.number,
    file: entry.file,
    title: entry.title,
    titleEn: metadata.titleEn,
    description: metadata.description,
    slug: metadata.slug,
  }
})

if (new Set(canonicalChapters.map((chapter) => chapter.id)).size !== canonicalChapters.length) {
  throw new Error("ENCYCLOPEDIA_DUPLICATE_CHAPTER_ID")
}
if (new Set(canonicalChapters.map((chapter) => chapter.slug)).size !== canonicalChapters.length) {
  throw new Error("ENCYCLOPEDIA_DUPLICATE_CHAPTER_SLUG")
}
if (new Set(canonicalChapters.map((chapter) => chapter.file)).size !== canonicalChapters.length) {
  throw new Error("ENCYCLOPEDIA_DUPLICATE_CHAPTER_FILE")
}

export const chapterSlugs: Record<string, string> = Object.fromEntries(
  canonicalChapters.map(({ id, slug }) => [id, slug]),
)
