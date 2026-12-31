"use client"

import { searchKey } from "@/lib/encyclopedia/search"
import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowDownToLine, ArrowUpRight, BookOpen, Search } from "lucide-react"
import type { Locale } from "@/lib/i18n"

export type Chapter = { id: string; title: string; description: string; href: string }
export const chapters: Chapter[] = [
  { id: "00", title: "Prefacio y metodología", description: "Alcance, atribución, clasificación de evidencia y límites de las afirmaciones.", href: "00-prefacio-metodologia.md" },
  { id: "01", title: "Taxonomía del ecosistema", description: "Mapa conceptual de áreas, componentes y relaciones documentadas.", href: "01-taxonomia-del-ecosistema.md" },
  { id: "02", title: "Federaciones y mapas históricos", description: "Ámbitos federativos, variantes históricas y reconciliación del HCU.", href: "02-federaciones-y-modelos-historicos.md" },
  { id: "03", title: "Proyectos y subproyectos", description: "Repositorios, módulos relacionados y límites de integración.", href: "03-proyectos-y-subproyectos.md" },
  { id: "04", title: "Módulos técnicos", description: "Aplicación, APIs, HCU, Isabella, MSR y contratos técnicos.", href: "04-modulos-tecnicos.md" },
  { id: "05", title: "Gobernanza, identidad y seguridad", description: "Principios, controles propuestos, privacidad y límites de madurez.", href: "05-gobernanza-identidad-seguridad.md" },
  { id: "06", title: "Ciencia abierta y evidencia", description: "Procedencia, identificadores académicos, datos y evidencia verificable.", href: "06-ciencia-abierta-evidencia.md" },
  { id: "07", title: "Librerías, estándares y plataformas", description: "Dependencias, normas externas y servicios de investigación.", href: "07-librerias-estandares-plataformas.md" },
  { id: "08", title: "Registro bibliográfico", description: "Corpus BibTeX y referencias seleccionadas con sus límites.", href: "08-registro-bibliografico.md" },
  { id: "09", title: "Matriz de trazabilidad", description: "Afirmaciones, fuentes, estado, límites y tareas de cierre.", href: "09-matriz-trazabilidad.md" },
  { id: "10", title: "Guía de consulta y glosario", description: "Rutas por perfil, preguntas frecuentes y vocabulario controlado.", href: "10-guia-consulta-y-glosario.md" },
  { id: "11", title: "Inventario y mantenimiento", description: "Fuentes de verdad, actualización y control de cambios.", href: "11-inventario-y-mantenimiento.md" },
  { id: "12", title: "Taxonomías alternativas", description: "Modelos no canónicos y reglas de adopción.", href: "12-propuestas-documentales-no-canonicas.md" },
  { id: "13", title: "Investigación y consolidación", description: "Método para incorporar literatura, estándares y fuentes externas.", href: "13-investigacion-y-protocolo-de-consolidacion.md" },
  { id: "14", title: "Éxodo Brutal — manifiesto latinoamericano", description: "Memoria cultural y testimonio programático con límites explícitos.", href: "14-exodo-brutal-manifiesto-latinoamericano.md" },
  { id: "15", title: "Reconciliación, versiones y respaldos", description: "Procedencia, conflictos, versiones y cierre verificable.", href: "15-reconciliacion-versiones-y-respaldo.md" },
  { id: "16", title: "Arquitectura multiuniverso de conocimiento abierto", description: "Arquitectura federada, procedencia, FAIR/CARE, simulación reproducible y hoja de ruta verificable.", href: "16-arquitectura-multiuniverso-conocimiento-abierto.md" },
  { id: "17", title: "HCU: perfiles de grafo y reproducibilidad", description: "Semilla histórica, perfil federativo sintético y reproducibilidad de la simulación con límites declarados.", href: "12-hcu-perfiles-y-reproducibilidad.md" },
  { id: "18", title: "Registro de integración y reconciliación", description: "Decisiones de fusión, numeración y conflictos abiertos.", href: "18-registro-de-integracion-y-reconciliacion.md" },
  { id: "19", title: "Secciones pendientes de integración", description: "Secciones heredadas aún no revisadas. No canónicas.", href: "19-secciones-pendientes-de-integracion.md" },
  { id: "20", title: "Citas, referencias y anexos no canónicos", description: "Referencias, citas y material de investigación íntegro, marcado como no canónico.", href: "20-anexos-no-canonicos-y-referencias.md" },
  { id: "21", title: "Federación, fuentes externas y contratos importados", description: "Registro de fusión controlada, manifiestos de nodo, heartbeat y contratos OpenAPI de referencia.", href: "21-federacion-fuentes-externas-y-contratos.md" },
  { id: "22", title: "Fusión de repos externos Lovable/docs y registro", description: "Inventario observado de repos externos, exclusiones de seguridad y registro máquina-legible.", href: "22-fusion-repos-externos-lovable-y-registro.md" },
  { id: "23", title: "KORIMA CODEX y corpus institucional UTAMV", description: "Mapa de manifiestos, reglamentos, ética y lineamientos encontrados en fuentes públicas y reglas de adopción.", href: "23-korima-codex-y-corpus-institucional.md" },
  { id: "24", title: "Gobernanza integral de IA (Dominios I y VI)", description: "Candados, contrato de acción, gates de ciclo de vida y mapeo a controles TAMV existentes.", href: "24-gobernanza-integral-ia-dominios-i-vi.md" },
]

export const CHAPTER_SLUGS: Record<string, string> = {
  "00": "00-prefacio-metodologia", "01": "01-taxonomia-del-ecosistema", "02": "02-federaciones-y-modelos-historicos",
  "03": "03-proyectos-y-subproyectos", "04": "04-modulos-tecnicos", "05": "05-gobernanza-identidad-seguridad",
  "06": "06-ciencia-abierta-evidencia", "07": "07-librerias-estandares-plataformas", "08": "08-registro-bibliografico",
  "09": "09-matriz-trazabilidad", "10": "10-guia-consulta-glosario", "11": "11-inventario-mantenimiento",
  "12": "12-taxonomias-alternativas", "13": "13-investigacion-consolidacion", "14": "14-exodo-brutal",
  "15": "15-reconciliacion-versiones-respaldo", "16": "16-arquitectura-multiuniverso-conocimiento-abierto", "17": "17-hcu-perfiles-reproducibilidad", "18": "18-registro-integracion", "19": "19-secciones-pendientes", "20": "20-anexos-no-canonicos",
  "21": "21-federacion-fuentes-externas-y-contratos",
  "22": "22-fusion-repos-externos-lovable-y-registro",
  "23": "23-korima-codex-y-corpus-institucional",
  "24": "24-gobernanza-integral-ia-dominios-i-vi",
}
const GITHUB_DOCS = "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/docs/encyclopedia/"
export const groups = [
  { id: "foundations", ids: ["00", "01", "02", "03"], titleEs: "Fundamentos y mapa del ecosistema", titleEn: "Foundations and ecosystem map", descriptionEs: "Identidad, alcance y estructura de los espacios de conocimiento.", descriptionEn: "Identity, scope, and structure of the knowledge spaces." },
  { id: "architecture", ids: ["04", "05", "07", "11", "12", "17", "21", "22", "23", "24"], titleEs: "Arquitectura, módulos y gobernanza", titleEn: "Architecture, modules and governance", descriptionEs: "Sistemas técnicos, seguridad, estándares y modelos alternativos.", descriptionEn: "Technical systems, security, standards, and alternative models." },
  { id: "research", ids: ["06", "08", "09", "13", "20"], titleEs: "Investigación, fuentes y trazabilidad", titleEn: "Research, sources and traceability", descriptionEs: "Métodos, bibliografía, afirmaciones y protocolos de consolidación.", descriptionEn: "Methods, bibliography, claims, and consolidation protocols." },
  { id: "memory", ids: ["10", "14", "15", "16", "18", "19"], titleEs: "Memoria, reconciliación y futuro", titleEn: "Memory, reconciliation and the future", descriptionEs: "Guía de consulta, memoria, versiones y arquitectura de conocimiento abierto.", descriptionEn: "Reader guide, memory, versions, and open knowledge architecture." },
] as const

export function EncyclopediaLibrary({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [query, setQuery] = useState("")
  const [activeGroup, setActiveGroup] = useState<"all" | "methods" | "governance" | "technical">("all")
  const filtered = useMemo(() => chapters.filter((chapter) => {
    const text = searchKey(chapter.id + " " + chapter.title + " " + chapter.description)
    const matchesQuery = text.includes(searchKey(query))
    const matchesGroup = activeGroup === "all"
      || (activeGroup === "methods" && ["00", "06", "08", "09", "10", "13", "16"].includes(chapter.id))
      || (activeGroup === "governance" && ["05", "12", "14", "15", "23", "24"].includes(chapter.id))
      || (activeGroup === "technical" && ["01", "02", "03", "04", "07", "11", "21", "22", "23", "24"].includes(chapter.id))
    return matchesQuery && matchesGroup
  }), [query, activeGroup, english])

  return <div className="encyclopedia-library">
    <div className="encyclopedia-library-toolbar">
      <label className="encyclopedia-search">
        <Search aria-hidden="true" />
        <span className="sr-only">{english ? "Search encyclopedia chapters" : "Buscar capítulos de la enciclopedia"}</span>
        <input type="search" maxLength={120} aria-label={english ? "Search chapters" : "Buscar capítulos"} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? "Search concepts, evidence, governance…" : "Buscar conceptos, evidencia, gobernanza…"} />
      </label>
      <div className="encyclopedia-filters" role="group" aria-label={english ? "Filter chapters" : "Filtrar capítulos"}>
        {([
          ["all", english ? "All chapters" : "Todos"],
          ["methods", english ? "Research" : "Investigación"],
          ["governance", english ? "Governance" : "Gobernanza"],
          ["technical", english ? "Technical" : "Técnico"],
        ] as const).map(([id, label]) => <button key={id} type="button" className={activeGroup === id ? "is-active" : ""} aria-pressed={activeGroup === id} onClick={() => setActiveGroup(id)}>{label}</button>)}
      </div>
    </div>
    <p className="encyclopedia-results" aria-live="polite">{english ? "Showing" : "Mostrando"} <strong>{filtered.length}</strong> {english ? "of" : "de"} {chapters.length} {english ? "chapters" : "capítulos"}</p>
    {groups.map((group) => {
      const groupChapters = filtered.filter((chapter) => (group.ids as readonly string[]).includes(chapter.id))
      if (groupChapters.length === 0) return null
      return <section className="encyclopedia-chapter-group" key={group.id} aria-labelledby={`encyclopedia-group-${group.id}`}>
        <header className="encyclopedia-chapter-group__heading">
          <p className="eyebrow">{english ? "THEMATIC COLLECTION" : "COLECCIÓN TEMÁTICA"}</p>
          <h3 id={`encyclopedia-group-${group.id}`}>{english ? group.titleEn : group.titleEs}</h3>
          <p>{english ? group.descriptionEn : group.descriptionEs}</p>
        </header>
        <div className="membership-grid encyclopedia-chapter-grid">
          {groupChapters.map((chapter) => <article className={`membership-card encyclopedia-chapter-card${chapter.id === "14" ? " encyclopedia-chapter-card--featured" : ""}`} key={chapter.id}>
            <span className="encyclopedia-chapter-number">{chapter.id}</span>
            <p className="eyebrow">{chapter.id === "14" ? (english ? "LATIN AMERICAN MANIFESTO" : "MANIFIESTO LATINOAMERICANO") : (english ? "CHAPTER" : "CAPÍTULO")} {chapter.id}</p>
            <h3>{chapter.title}</h3>
            <p>{chapter.description}</p>
            {chapter.id === "14" && <p className="encyclopedia-exodo-note">{english ? "A cultural and programmatic text, presented separately from empirical and technical evidence." : "Un texto cultural y programático, diferenciado de la evidencia empírica y técnica."}</p>}
            <div className="encyclopedia-card-actions">
              <Link className="text-link" href={`/enciclopedia/${CHAPTER_SLUGS[chapter.id]}`}>{english ? "Read online" : "Leer en línea"} <ArrowUpRight aria-hidden="true" /></Link>
              <a className="encyclopedia-source-link" href={GITHUB_DOCS + chapter.href} target="_blank" rel="noopener noreferrer" title={english ? "View source Markdown on GitHub" : "Ver Markdown fuente en GitHub"}><ArrowDownToLine aria-hidden="true" /> {english ? "Source" : "Fuente"}</a>
            </div>
          </article>)}
        </div>
      </section>
    })}
    {filtered.length === 0 && <p className="empty-state">{english ? "No chapters match this search. Try another term or reset the filters." : "Ningún capítulo coincide con la búsqueda. Prueba otro término o limpia los filtros."}</p>}
    <p className="encyclopedia-source-note"><BookOpen aria-hidden="true" /> {english ? "The online reader is served by the same repository as the application. The original Markdown remains available for audit and version control." : "El lector en línea usa el mismo repositorio que la aplicación. El Markdown original sigue disponible para auditoría y control de versiones."}</p>
  </div>
}
