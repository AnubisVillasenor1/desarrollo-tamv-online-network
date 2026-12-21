"use client"

import { useMemo, useState } from "react"
import { ArrowUpRight, Search } from "lucide-react"

import styles from "@/app/archivo/archive.module.css"
import { filterDocuments, formatTextSize, type ArchiveDocument } from "@/lib/archive/document-archive"
import type { Locale } from "@/lib/i18n"

export interface ExplorerDocument extends ArchiveDocument {
  sourceUrl: string
  federationCodes: string[]
}

export interface ExplorerCategory {
  id: string
  nameEs: string
  nameEn: string
  federationCodes: string[]
}

const PAGE_SIZE = 30

export function DocumentArchiveExplorer({
  documents,
  categories,
  locale,
}: {
  documents: ExplorerDocument[]
  categories: ExplorerCategory[]
  locale: Locale
}) {
  const english = locale === "en"
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)
  const [onlyCanonical, setOnlyCanonical] = useState(false)
  const [visible, setVisible] = useState(PAGE_SIZE)

  const results = useMemo(
    () => filterDocuments(documents, { q: query, category, onlyCanonical }),
    [documents, query, category, onlyCanonical],
  )
  const shown = results.slice(0, visible)
  const categoryNames = useMemo(
    () => new Map(categories.map((item) => [item.id, english ? item.nameEn : item.nameEs])),
    [categories, english],
  )

  function resetPaging<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value)
      setVisible(PAGE_SIZE)
    }
  }

  return (
    <div>
      <div className={styles.controls}>
        <div className={styles.searchRow}>
          <div className={styles.searchField}>
            <label className="sr-only" htmlFor="archive-search">
              {english ? "Search the documentary archive" : "Buscar en el archivo documental"}
            </label>
            <Search className={styles.searchIcon} aria-hidden="true" />
            <input
              id="archive-search"
              className={styles.searchInput}
              type="search"
              value={query}
              onChange={(event) => resetPaging(setQuery)(event.target.value)}
              placeholder={
                english
                  ? "Title, file or keyword (e.g. isabella, federación, despliegue)"
                  : "Título, archivo o palabra clave (p. ej. isabella, federación, despliegue)"
              }
              autoComplete="off"
              spellCheck={false}
              maxLength={120}
            />
          </div>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={onlyCanonical}
              onChange={(event) => resetPaging(setOnlyCanonical)(event.target.checked)}
            />
            <span>{english ? "Only substantial candidates" : "Sólo candidatos sustantivos"}</span>
          </label>
        </div>

        <div className={styles.chips} role="group" aria-label={english ? "Filter by category" : "Filtrar por categoría"}>
          <button
            type="button"
            className={styles.chip}
            aria-pressed={category === null}
            onClick={() => resetPaging(setCategory)(null)}
          >
            {english ? "All" : "Todas"}
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.chip}
              aria-pressed={category === item.id}
              onClick={() => resetPaging(setCategory)(item.id)}
            >
              {english ? item.nameEn : item.nameEs}
            </button>
          ))}
        </div>

        <p className={styles.count} aria-live="polite">
          {english
            ? `${results.length} of ${documents.length} indexed files match.`
            : `${results.length} de ${documents.length} archivos indexados coinciden.`}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className={styles.empty}>
          {english
            ? "No indexed document matches that search. Try a shorter term or clear the category."
            : "Ningún documento indexado coincide con esa búsqueda. Prueba un término más corto o quita la categoría."}
        </p>
      ) : (
        <ul className={styles.list}>
          {shown.map((document) => (
            <li key={document.id} className={styles.item}>
              <div>
                <h3 className={styles.itemTitle}>{document.title}</h3>
                <span className={styles.itemFile}>
                  {document.file} · {document.kind}
                </span>
                <div className={styles.meta}>
                  <span>{categoryNames.get(document.category) ?? document.category}</span>
                  <span>
                    {english
                      ? `${formatTextSize(document.textChars)} characters of text`
                      : `${formatTextSize(document.textChars)} caracteres de texto`}
                  </span>
                  <span>{document.federationCodes.join(" · ")}</span>
                  {document.placeholder ? (
                    <span className={styles.flag}>{english ? "Empty or placeholder" : "Vacío o marcador"}</span>
                  ) : null}
                  {document.duplicateGroup ? (
                    <span className={styles.flag}>
                      {english ? `Duplicate group ${document.duplicateGroup}` : `Grupo duplicado ${document.duplicateGroup}`}
                    </span>
                  ) : null}
                </div>
              </div>
              <a className={styles.link} href={document.sourceUrl} target="_blank" rel="noopener noreferrer">
                {english ? "Open in GitHub" : "Abrir en GitHub"}
                <ArrowUpRight width={16} height={16} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}

      {results.length > shown.length ? (
        <button type="button" className={styles.more} onClick={() => setVisible((value) => value + PAGE_SIZE)}>
          {english
            ? `Show ${Math.min(PAGE_SIZE, results.length - shown.length)} more`
            : `Mostrar ${Math.min(PAGE_SIZE, results.length - shown.length)} más`}
        </button>
      ) : null}
    </div>
  )
}
