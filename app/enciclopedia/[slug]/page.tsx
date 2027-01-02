import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import { ArrowLeft, ArrowUpRight, BookOpen, FileText, ListTree } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { resolveLocale } from "@/lib/i18n"

import { canonicalChapters as chapters } from "@/lib/encyclopedia/chapter-data"

const GITHUB_DOCS = "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/docs/encyclopedia/"

export async function generateStaticParams() {
  return chapters.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const chapter = chapters.find((item) => item.slug === slug)
  if (!chapter) return { title: "Capítulo no encontrado | Enciclopedia TAMV" }
  return { title: chapter.title, description: chapter.description, openGraph: { title: chapter.title, description: chapter.description, type: "article" } }
}


type TocItem = { id: string; text: string; level: number }

function createHeadingId(text: string, seen: Map<string, number>): string {
  const base = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-") || "seccion"
  const count = seen.get(base) ?? 0
  seen.set(base, count + 1)
  return count === 0 ? base : base + "-" + (count + 1)
}

function extractTableOfContents(source: string): TocItem[] {
  const seen = new Map<string, number>()
  const items: TocItem[] = []
  let inCodeFence = false
  for (const line of source.replace(/\r\n/g, "\n").split("\n")) {
    if (/^\s*\x60\x60\x60/.test(line)) {
      inCodeFence = !inCodeFence
      continue
    }
    if (inCodeFence) continue
    const match = line.match(/^(#{1,6})\s+(.+)$/)
    if (!match) continue
    const text = match[2].replace(/\s+#+\s*$/, "").trim()
    const id = createHeadingId(text, seen)
    const level = match[1].length
    if (level >= 2 && level <= 4) items.push({ id, text, level })
  }
  return items
}

function inlineMarkdown(source: string): ReactNode[] {
  const token = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  return source.split(token).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (link) {
      const [, label, rawHref] = link
      const href = rawHref.trim()
      if (href.startsWith("#")) return <a key={index} href={href}>{label}</a>
      if (/^https?:\/\//i.test(href)) return <a key={index} href={href} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight aria-hidden="true" /></a>
      if (!/^[a-z][a-z\d+.-]*:/i.test(href) && !href.startsWith("//")) {
        const path = href.replace(/^\.\//, "").replace(/^\//, "")
        return <a key={index} href={GITHUB_DOCS + path} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight aria-hidden="true" /></a>
      }
      return <span key={index}>{label}</span>
    }
    return part
  })
}

function MarkdownDocument({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n")
  const blocks: ReactNode[] = []
  const seenHeadingIds = new Map<string, number>()
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim()) { index++; continue }
    if (line.startsWith("```")) {
      const language = line.slice(3).trim()
      const code: string[] = []
      index++
      while (index < lines.length && !lines[index].startsWith("```")) code.push(lines[index++])
      if (index < lines.length) index++
      blocks.push(<pre key={blocks.length} data-language={language || undefined}><code>{code.join("\n")}</code></pre>)
      continue
    }
    if (/^---+\s*$/.test(line)) { blocks.push(<hr key={blocks.length} />); index++; continue }
    if (/^#{1,6}\s/.test(line)) {
      const level = line.match(/^#+/)?.[0].length ?? 2
      const text = line.replace(/^#{1,6}\s+/, "").replace(/\s+#+\s*$/, "").trim()
      const content = inlineMarkdown(text)
      const id = createHeadingId(text, seenHeadingIds)
      if (level === 1) blocks.push(<h1 id={id} key={blocks.length}>{content}</h1>)
      else if (level === 2) blocks.push(<h2 id={id} key={blocks.length}>{content}</h2>)
      else if (level === 3) blocks.push(<h3 id={id} key={blocks.length}>{content}</h3>)
      else blocks.push(<h4 id={id} key={blocks.length}>{content}</h4>)
      index++
      continue
    }
    if (line.startsWith("|") && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      const parseCells = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim())
      const headers = parseCells(line)
      index += 2
      const rows: string[][] = []
      while (index < lines.length && lines[index].trim().startsWith("|")) rows.push(parseCells(lines[index++]))
      blocks.push(<div className="encyclopedia-table-scroll" key={blocks.length}><table><thead><tr>{headers.map((cell, i) => <th key={i}>{inlineMarkdown(cell)}</th>)}</tr></thead><tbody>{rows.map((row, r) => <tr key={r}>{headers.map((_, c) => <td key={c}>{inlineMarkdown(row[c] ?? "")}</td>)}</tr>)}</tbody></table></div>)
      continue
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*[-*+]\s+/, ""))
      blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{inlineMarkdown(item)}</li>)}</ul>)
      continue
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) items.push(lines[index++].replace(/^\s*\d+\.\s+/, ""))
      blocks.push(<ol key={blocks.length}>{items.map((item, i) => <li key={i}>{inlineMarkdown(item)}</li>)}</ol>)
      continue
    }
    if (line.startsWith(">")) {
      const quote: string[] = []
      while (index < lines.length && lines[index].startsWith(">")) quote.push(lines[index++].replace(/^>\s?/, ""))
      blocks.push(<blockquote key={blocks.length}>{quote.map((part, i) => <p key={i}>{inlineMarkdown(part)}</p>)}</blockquote>)
      continue
    }
    const paragraph = [line.trim()]
    index++
    while (index < lines.length && lines[index].trim() && !/^(#{1,6}\s|\`\`\`|---+\s*$|\s*[-*+]\s+|\s*\d+\.\s+|>)/.test(lines[index]) && !(lines[index].startsWith("|") && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1]))) paragraph.push(lines[index++].trim())
    blocks.push(<p key={blocks.length}>{inlineMarkdown(paragraph.join(" "))}</p>)
  }
  return <div className="encyclopedia-prose">{blocks}</div>
}

export default async function EncyclopediaChapterPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> }) {
  const [{ slug }, search] = await Promise.all([params, searchParams])
  const chapterIndex = chapters.findIndex((item) => item.slug === slug)
  const chapter = chapters[chapterIndex]
  if (!chapter) notFound()
  let source: string
  try {
    source = await readFile(join(process.cwd(), "docs", "encyclopedia", chapter.file), "utf8")
  } catch {
    notFound()
  }
  const locale = resolveLocale(search.lang)
  const english = locale === "en"
  const title = english ? chapter.titleEn : chapter.title
  const previous = chapters[chapterIndex - 1]
  const next = chapters[chapterIndex + 1]
  const tableOfContents = extractTableOfContents(source!)
  return <TamvAppShell locale={locale}>
    <div className="encyclopedia-reader">
      <div className="container">
        <nav className="encyclopedia-reader-topbar" aria-label={english ? "Encyclopedia navigation" : "Navegación de la enciclopedia"}>
          <Link href="/enciclopedia" className="encyclopedia-back-link"><ArrowLeft aria-hidden="true" /> {english ? "All chapters" : "Todos los capítulos"}</Link>
          <LanguageSwitch pathname={`/enciclopedia/${slug}`} locale={locale} />
        </nav>
        <header className="encyclopedia-reader-header">
          <p className="eyebrow"><BookOpen aria-hidden="true" /> {english ? "TAMV KNOWLEDGE ENCYCLOPEDIA" : "ENCICLOPEDIA DE CONOCIMIENTO TAMV"} / {chapter.id}</p>
          <h1>{title}</h1>
          <p>{chapter.description}</p>
          <div className="encyclopedia-reader-meta"><span><FileText aria-hidden="true" /> Markdown versioned with the repository</span><a href={GITHUB_DOCS + chapter.file} target="_blank" rel="noopener noreferrer">{english ? "Inspect source file" : "Inspeccionar archivo fuente"} <ArrowUpRight aria-hidden="true" /></a></div>
        </header>
        <div className="encyclopedia-reader-layout">
          <aside className="encyclopedia-reader-toc" aria-label={english ? "Chapter contents" : "Índice del capítulo"}>
            <p className="eyebrow"><ListTree aria-hidden="true" /> {english ? "IN THIS CHAPTER" : "EN ESTE CAPÍTULO"}</p>
            <strong>{english ? "Contents" : "Contenido"}</strong>
            {tableOfContents.length === 0 ? <p>{english ? "This chapter has no subheadings." : "Este capítulo no contiene subtítulos."}</p> : <nav><ol>{tableOfContents.map((item) => <li key={item.id} className={`is-level-${item.level}`}><a href={`#${item.id}`}>{item.text}</a></li>)}</ol></nav>}
            <div className="encyclopedia-reader-toc__note"><FileText aria-hidden="true" /><span>{english ? "Versioned source, citations and limitations remain available for review." : "La fuente versionada, las citas y los límites permanecen disponibles para revisión."}</span></div>
          </aside>
          <article className="encyclopedia-reader-document"><MarkdownDocument source={source!} /></article>
        </div>
        <section className="encyclopedia-citation-card" aria-labelledby="encyclopedia-citation-title">
          <div><p className="eyebrow">{english ? "CITATION & PROVENANCE" : "CITA Y PROCEDENCIA"}</p><h2 id="encyclopedia-citation-title">{english ? "Suggested citation" : "Cita sugerida"}</h2><p>{english ? "TAMV Online Network. (2026). " : "TAMV Online Network. (2026). "}<em>{title}</em>{english ? ` (Chapter ${chapter.id}). TAMV Knowledge Encyclopedia.` : ` (capítulo ${chapter.id}). Enciclopedia de conocimiento TAMV.`}</p><p className="encyclopedia-citation-card__note">{english ? "Repository version. No DOI is assigned to this chapter in this release. Cite the exact revision used in your work." : "Versión de repositorio. Este capítulo no tiene DOI asignado en esta edición. Cita la revisión exacta que utilizaste en tu trabajo."}</p></div>
          <a className="knowledge-action knowledge-action--dark" href={GITHUB_DOCS + chapter.file} target="_blank" rel="noopener noreferrer">{english ? "Inspect source and revision" : "Consultar fuente y revisión"} <ArrowUpRight aria-hidden="true" /></a>
        </section>
        <nav className="encyclopedia-chapter-pagination" aria-label={english ? "Adjacent chapters" : "Capítulos adyacentes"}>
          {previous ? <Link href={`/enciclopedia/${previous.slug}`} className="encyclopedia-page-step"><span>{english ? "PREVIOUS CHAPTER" : "CAPÍTULO ANTERIOR"}</span><strong>{previous.id} · {english ? previous.titleEn : previous.title}</strong></Link> : <span />}
          {next ? <Link href={`/enciclopedia/${next.slug}`} className="encyclopedia-page-step is-next"><span>{english ? "NEXT CHAPTER" : "SIGUIENTE CAPÍTULO"}</span><strong>{next.id} · {english ? next.titleEn : next.title}</strong></Link> : <Link href="/enciclopedia" className="encyclopedia-page-step is-next"><span>{english ? "END OF CONTENTS" : "FIN DEL ÍNDICE"}</span><strong>{english ? "Return to library" : "Volver a la biblioteca"}</strong></Link>}
        </nav>
      </div>
    </div>
  </TamvAppShell>
}
