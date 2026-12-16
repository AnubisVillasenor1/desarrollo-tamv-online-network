import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Search } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { PageIntro } from "@/components/shared/page-intro"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { localizedMetadata } from "@/lib/seo"
import { localizedPath, resolveLocale } from "@/lib/i18n"
import referencesData from "@/research/undermind/library/references-index.json"
import "./library.css"

type SearchParams = Promise<{ lang?: string; q?: string; source?: string; page?: string }>
type ResearchReference = {
  cite_key: string
  title: string
  year: string
  venue: string
  authors: string
  doi: string | null
  doi_url: string | null
  pdf_available: string
  workspace_id: string
  source: "curated_folder_membership" | "top_20_ranked_deep_search_results"
  folder_paths: string[]
  undermind_source_urls: string[]
}

const references = referencesData as ResearchReference[]
const PAGE_SIZE = 25
const WORKSPACE_LIBRARY = "35383148-1cf7-4662-8e78-a2ce27051a53"
const WORKSPACE_RESEARCH = "5a993225-4386-4dcd-918d-518f6c8ad5e4"

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return localizedMetadata("/estudio/biblioteca", locale, english
    ? { title: "TAMV Research Library | Evidence and provenance", description: "Search the imported Undermind bibliography and inspect citation metadata, DOI links and provenance." }
    : { title: "Biblioteca de investigación TAMV | Evidencia y procedencia", description: "Busca la bibliografía importada desde Undermind y consulta metadatos, DOI y procedencia de las referencias." })
}

function pageHref(page: number, query: string, source: string, locale: "es" | "en") {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (source !== "all") params.set("source", source)
  if (locale === "en") params.set("lang", "en")
  params.set("page", String(page))
  return `/estudio/biblioteca?${params.toString()}`
}

export default async function ResearchLibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const locale = resolveLocale(params.lang)
  const english = locale === "en"
  const query = (params.q ?? "").trim().slice(0, 160)
  const source = ["curated", "deep-search"].includes(params.source ?? "") ? params.source! : "all"
  const requestedPage = Number.parseInt(params.page ?? "1", 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const normalizedQuery = query.toLocaleLowerCase(english ? "en-US" : "es-MX")
  const filtered = references.filter((item) => {
    if (source === "curated" && item.source !== "curated_folder_membership") return false
    if (source === "deep-search" && item.source !== "top_20_ranked_deep_search_results") return false
    if (!normalizedQuery) return true
    const searchable = [
      item.cite_key, item.title, item.year, item.venue, item.authors, item.doi ?? "",
      ...item.folder_paths,
    ].join(" ").toLocaleLowerCase(english ? "en-US" : "es-MX")
    return searchable.includes(normalizedQuery)
  }).sort((a, b) => {
    const yearA = Number.parseInt(a.year, 10)
    const yearB = Number.parseInt(b.year, 10)
    if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) return yearB - yearA
    return a.title.localeCompare(b.title, english ? "en" : "es")
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const doiCount = references.filter((item) => item.doi).length
  const curatedCount = references.filter((item) => item.source === "curated_folder_membership").length
  const rankedCount = references.filter((item) => item.source === "top_20_ranked_deep_search_results").length

  return <TamvAppShell locale={locale} vertical="study">
    <PageIntro
      number="02"
      eyebrow={english ? "OPEN RESEARCH · IMPORTED KNOWLEDGE" : "INVESTIGACIÓN ABIERTA · CONOCIMIENTO IMPORTADO"}
      title={english ? "Research library." : "Biblioteca de investigación."}
      accent={english ? "Searchable, traceable, and explicitly scoped." : "Consultable, rastreable y con alcance explícito."}
      description={english
        ? "An indexed export of two Undermind workspaces. Metadata and source links are preserved; paper PDFs are not republished by this catalogue."
        : "Un índice de dos espacios de trabajo de Undermind. Se conservan metadatos y enlaces de origen; este catálogo no republica los PDF de los artículos."}
      locale={locale}
      actions={<LanguageSwitch pathname="/estudio/biblioteca" locale={locale} />}
    />
    <section className="section">
      <div className="container">
        <section className="undermind-academic-scope" aria-labelledby="undermind-academic-scope-title">
          <p className="undermind-scope-eyebrow">{english ? "RESEARCH PROGRAMME · CUT-OFF 15 DECEMBER 2026" : "PROGRAMA DE INVESTIGACIÓN · CORTE AL 15 DE DICIEMBRE DE 2026"}</p>
          <h2 id="undermind-academic-scope-title">{english ? "What the research repository is for" : "Qué es y para qué sirve investigacion-integral"}</h2>
          <p>{english
            ? "`investigacion-integral` is the interdisciplinary research core for the scientific, technical and sociopolitical foundations of TAMV and Isabella. It connects literature searches, scholarly records, available full texts and synthesis documents to questions of architecture, security, governance, interoperability, provenance and evaluation. Its purpose is to support decisions, expose gaps and distinguish evidence-backed conclusions from proposals—not simply to accumulate citations."
            : "`investigacion-integral` es el núcleo de investigación interdisciplinaria sobre las bases científicas, técnicas y sociopolíticas de TAMV e Isabella. Conecta búsquedas bibliográficas, registros académicos, textos completos disponibles y documentos de síntesis con preguntas de arquitectura, seguridad, gobernanza, interoperabilidad, procedencia y evaluación. Su propósito es fundamentar decisiones, identificar vacíos y diferenciar las conclusiones respaldadas por evidencia de las propuestas; no solo acumular citas."}</p>
          <div className="undermind-research-lines">
            <article><span>01</span><h3>{english ? "Blockchain" : "Blockchain"}</h3><p>{english ? "Scalability, consensus, privacy, zero-knowledge proofs, interoperability and recovery." : "Escalabilidad, consenso, privacidad, pruebas de conocimiento cero, interoperabilidad y recuperación."}</p></article>
            <article><span>02</span><h3>{english ? "Federation" : "Federación"}</h3><p>{english ? "Identity, API contracts, provenance and software security." : "Identidad, contratos de API, procedencia y seguridad de software."}</p></article>
            <article><span>03</span><h3>{english ? "Community governance" : "Gobernanza comunitaria"}</h3><p>{english ? "Cooperative platforms and digital sovereignty, including Latin American contexts." : "Plataformas cooperativas y soberanía digital, con atención a los contextos latinoamericanos."}</p></article>
            <article><span>04</span><h3>{english ? "AI, agents and governance" : "IA, agentes y gobernanza"}</h3><p>{english ? "Security, authorization, evaluation and auditing of agentic systems." : "Seguridad, autorización, evaluación y auditoría de sistemas agénticos."}</p></article>
            <article><span>05</span><h3>{english ? "Open research" : "Investigación abierta"}</h3><p>{english ? "Evidence publishing, reproducibility, FAIR/CARE and knowledge governance." : "Publicación de evidencia, reproducibilidad, FAIR/CARE y gobernanza del conocimiento."}</p></article>
            <article><span>06</span><h3>{english ? "Isabella corpus" : "Corpus Isabella"}</h3><p>{english ? "Corpus organisation, information retrieval and native LLM architecture." : "Organización del corpus, recuperación de información y arquitectura de un LLM nativo."}</p></article>
          </div>
          <p>{english
            ? "At this cut-off the main research workspace contains 19 completed deep searches, a master evidence map, a literature roadmap and documents for architecture and corpus readiness. A complementary workspace holds nine searches on hybrid licensing, intellectual property and governance. Reference counts describe records, not necessarily unique works; search results overlap, and inclusion does not imply full-text review."
            : "Al corte indicado, el espacio principal reúne 19 búsquedas profundas completadas, un mapa maestro de evidencia, una hoja de ruta y documentos de arquitectura y preparación del corpus. El espacio complementario contiene nueve búsquedas sobre licenciamiento híbrido, propiedad intelectual y gobernanza. Las cifras describen registros, no necesariamente obras únicas: las búsquedas se solapan y la inclusión no implica lectura del texto completo."}</p>
          <aside className="undermind-scope-rule">
            <strong>{english ? "Evidence rule" : "Criterio de evidencia"}</strong>
            <p>{english
              ? "Keep the chain source → claim → method → context → limitation → implication visible. Distinguish empirical studies from conceptual proposals, formal results from implementation tests, and preprints from peer-reviewed publications. This collection is a developing research base, not an exhaustive systematic review, a technical audit of TAMV or a certification of its results."
              : "Mantener visible la cadena fuente → afirmación → método → contexto → limitación → implicación. Distinguir estudios empíricos de propuestas conceptuales, resultados formales de pruebas de implementación y preprints de publicaciones revisadas por pares. Esta colección es una base de investigación en desarrollo, no una revisión sistemática exhaustiva, una auditoría técnica de TAMV ni una certificación de resultados."}</p>
          </aside>
        </section>
        <div className="undermind-library-intro">
          <Link className="undermind-library-back" href={localizedPath("/estudio", locale)}><ArrowLeft aria-hidden="true" /> {english ? "Back to Study & Research" : "Volver a Estudio e Investigación"}</Link>
          <div className="undermind-library-stats" aria-label={english ? "Catalogue statistics" : "Estadísticas del catálogo"}>
            <article><span>{english ? "Reference records" : "Registros bibliográficos"}</span><strong>{references.length.toLocaleString(english ? "en-US" : "es-MX")}</strong></article>
            <article><span>{english ? "With DOI" : "Con DOI"}</span><strong>{doiCount.toLocaleString(english ? "en-US" : "es-MX")}</strong></article>
            <article><span>{english ? "Curated folder records" : "Registros en carpetas"}</span><strong>{curatedCount.toLocaleString(english ? "en-US" : "es-MX")}</strong></article>
            <article><span>{english ? "Deep-search highlights" : "Resultados destacados"}</span><strong>{rankedCount.toLocaleString(english ? "en-US" : "es-MX")}</strong></article>
          </div>
          <form method="get" action="/estudio/biblioteca" className="undermind-library-search">
            <label className="undermind-library-query">
              <span>{english ? "Search titles, authors, DOI or cite key" : "Buscar títulos, autoría, DOI o clave de cita"}</span>
              <input type="search" name="q" maxLength={160} defaultValue={query} placeholder={english ? "e.g. research software, Wilkinson, Wil16…" : "p. ej., software científico, Wilkinson, Wil16…"} />
            </label>
            <label>
              <span>{english ? "Collection" : "Colección"}</span>
              <select name="source" defaultValue={source}>
                <option value="all">{english ? "All records" : "Todos los registros"}</option>
                <option value="curated">{english ? "Curated folder library" : "Biblioteca de carpetas"}</option>
                <option value="deep-search">{english ? "Deep-search highlights" : "Destacados de búsquedas"}</option>
              </select>
            </label>
            {english ? <input type="hidden" name="lang" value="en" /> : null}
            <button type="submit"><Search aria-hidden="true" /> {english ? "Search" : "Buscar"}</button>
          </form>
          <p className="undermind-library-result-count" aria-live="polite">
            {english
              ? `Showing ${filtered.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length} matching records.`
              : `Mostrando ${filtered.length ? (safePage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(safePage * PAGE_SIZE, filtered.length)} de ${filtered.length} registros coincidentes.`}
          </p>
        </div>

        {visible.length ? <div className="undermind-library-results">
          {visible.map((item) => {
            const sourceUrl = item.undermind_source_urls[0] ?? `https://app.undermind.ai/projects/${item.workspace_id}`
            const isCurated = item.source === "curated_folder_membership"
            return <article className="undermind-library-card" key={item.workspace_id + ":" + item.cite_key}>
              <div className="undermind-library-card-top">
                <span className="undermind-library-cite-key">{item.cite_key}</span>
                <span className="undermind-library-year">{item.year}</span>
              </div>
              <h2>{item.title}</h2>
              {item.authors ? <p className="undermind-library-authors">{item.authors}</p> : null}
              <p className="undermind-library-venue">{item.venue || (english ? "Publication venue not captured" : "Medio de publicación no capturado")}</p>
              <div className="undermind-library-card-footer">
                <span className={isCurated ? "undermind-library-source source-curated" : "undermind-library-source source-ranked"}>
                  {isCurated
                    ? (english ? "Curated folder library" : "Biblioteca de carpetas")
                    : (english ? "Deep-search highlight" : "Resultado destacado de búsqueda")}
                </span>
                <span className="undermind-library-pdf">
                  {item.pdf_available === "yes"
                    ? (english ? "PDF listed in Undermind" : "PDF listado en Undermind")
                    : item.pdf_available === "pending"
                      ? (english ? "PDF status pending" : "PDF pendiente")
                      : (english ? "No PDF listed" : "Sin PDF listado")}
                </span>
              </div>
              <div className="undermind-library-links">
                {item.doi_url ? <a href={item.doi_url} target="_blank" rel="noopener noreferrer">{english ? "Open DOI" : "Abrir DOI"} <ArrowUpRight aria-hidden="true" /></a> : <span>{english ? "No DOI in imported metadata" : "Sin DOI en los metadatos importados"}</span>}
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{english ? "Source in Undermind" : "Origen en Undermind"} <ArrowUpRight aria-hidden="true" /></a>
              </div>
            </article>
          })}
        </div> : <div className="undermind-library-empty">
          <BookOpen aria-hidden="true" />
          <h2>{english ? "No references found" : "No se encontraron referencias"}</h2>
          <p>{english ? "Try another title, author, DOI or cite key." : "Prueba otro título, autor, DOI o clave de cita."}</p>
        </div>}

        <nav className="undermind-library-pagination" aria-label={english ? "Catalogue pages" : "Páginas del catálogo"}>
          {safePage > 1
            ? <Link href={pageHref(safePage - 1, query, source, locale)}><ArrowLeft aria-hidden="true" /> {english ? "Previous" : "Anterior"}</Link>
            : <span />}
          <span>{english ? `Page ${safePage} of ${totalPages}` : `Página ${safePage} de ${totalPages}`}</span>
          {safePage < totalPages
            ? <Link href={pageHref(safePage + 1, query, source, locale)}>{english ? "Next" : "Siguiente"} <ArrowRight aria-hidden="true" /></Link>
            : <span />}
        </nav>
        <aside className="undermind-library-caveat">
          <strong>{english ? "Scope and integrity note" : "Nota de alcance e integridad"}</strong>
          <p>{english
            ? "Records from the two workspaces are kept workspace-scoped because cite keys are not globally unique. Search-result coverage includes the top 20 references exposed in standard detail for each completed deep search; the 476 curated folder references are fully indexed. PDF availability is a source-system status, not a grant of redistribution rights."
            : "Los registros conservan su espacio de origen porque las claves de cita no son globalmente únicas. La cobertura de resultados incluye las primeras 20 referencias expuestas en el modo estándar de cada búsqueda terminada; las 476 referencias curadas en carpetas están indexadas. La disponibilidad de PDF es un estado del sistema fuente, no una licencia de redistribución."}</p>
          <p>{english ? "The source workspace may require an authenticated Undermind session." : "El espacio de origen puede requerir una sesión autenticada de Undermind."}</p>
          <p className="undermind-library-workspaces">
            <a href={`https://app.undermind.ai/projects/${WORKSPACE_LIBRARY}`} target="_blank" rel="noopener noreferrer">{english ? "Research workspace" : "Espacio de investigación"} <ArrowUpRight aria-hidden="true" /></a>
            <a href={`https://app.undermind.ai/projects/${WORKSPACE_RESEARCH}`} target="_blank" rel="noopener noreferrer">{english ? "Licensing and governance workspace" : "Espacio de licenciamiento y gobernanza"} <ArrowUpRight aria-hidden="true" /></a>
          </p>
        </aside>
      </div>
    </section>
  </TamvAppShell>
}
