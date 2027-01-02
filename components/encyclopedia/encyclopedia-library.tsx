"use client"

import { searchKey } from "@/lib/encyclopedia/search"
import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowDownToLine, ArrowUpRight, BookOpen, Search } from "lucide-react"
import type { Locale } from "@/lib/i18n"

import { canonicalChapters, chapterSlugs } from "@/lib/encyclopedia/chapter-data"

export type Chapter = { id: string; title: string; description: string; href: string }
export const chapters: Chapter[] = canonicalChapters.map(({ id, title, description, file }) => ({
  id,
  title,
  description,
  href: file,
}))
export const CHAPTER_SLUGS: Record<string, string> = chapterSlugs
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
