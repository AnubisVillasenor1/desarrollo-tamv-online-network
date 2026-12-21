"use client"

import { useMemo, useState } from "react"

import type { LiveAtlas } from "@/lib/atlas/live-atlas"
import type { Locale } from "@/lib/i18n"
import styles from "./live-atlas-panel.module.css"

const ALL = "all"

export function LiveAtlasPanel({ atlas, locale }: { atlas: LiveAtlas; locale: Locale }) {
  const english = locale === "en"
  const [category, setCategory] = useState<string>(ALL)
  const [query, setQuery] = useState("")

  const categoryName = (id: string) => {
    const found = atlas.categories.find((item) => item.id === id)
    if (!found) return id
    return english ? found.nameEn : found.nameEs
  }

  const visibleCategories = atlas.categories.filter((item) => item.repositories > 0)

  const filteredNodes = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return atlas.nodes.filter((node) => {
      if (category !== ALL && node.category !== category) return false
      if (!needle) return true
      return `${node.label} ${node.repository} ${node.category} ${node.tags.join(" ")}`.toLowerCase().includes(needle)
    })
  }, [atlas.nodes, category, query])

  const degree = useMemo(() => {
    const counts = new Map<string, number>()
    for (const edge of atlas.edges) {
      counts.set(edge.from, (counts.get(edge.from) ?? 0) + 1)
      counts.set(edge.to, (counts.get(edge.to) ?? 0) + 1)
    }
    return counts
  }, [atlas.edges])

  const figures = [
    {
      value: String(atlas.summary.repositories),
      label: english ? "repositories in the public catalogue" : "repositorios del catálogo público",
    },
    {
      value: String(atlas.summary.classifiedRepositories),
      label: english ? "classified into a TAMV federation" : "clasificados en una federación TAMV",
    },
    {
      value: String(atlas.summary.edges),
      label: english ? "weighted relations by shared tags" : "relaciones ponderadas por etiquetas compartidas",
    },
    {
      value: String(atlas.summary.contradictions),
      label: english ? "canonical debts detected in the archive" : "deudas canónicas detectadas en el archivo",
    },
  ]

  return (
    <div className={styles.panel}>
      <dl className={styles.figure}>
        {figures.map((figure) => (
          <div key={figure.label} className={styles.figureItem}>
            <dt className={styles.figureLabel}>{figure.label}</dt>
            <dd className={styles.figureValue}>{figure.value}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.controls}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{english ? "Filter repositories" : "Filtrar repositorios"}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={english ? "isabella, atlas, docs…" : "isabella, atlas, docs…"}
            className={styles.input}
          />
        </label>
        <div className={styles.chips} role="group" aria-label={english ? "Atlas categories" : "Categorías del atlas"}>
          <button
            type="button"
            className={category === ALL ? styles.chipActive : styles.chip}
            aria-pressed={category === ALL}
            onClick={() => setCategory(ALL)}
          >
            {english ? "All" : "Todas"} ({atlas.nodes.length})
          </button>
          {visibleCategories.map((item) => (
            <button
              key={item.id}
              type="button"
              className={category === item.id ? styles.chipActive : styles.chip}
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {english ? item.nameEn : item.nameEs} ({item.repositories})
            </button>
          ))}
        </div>
      </div>

      <p className={styles.count} aria-live="polite">
        {english
          ? `${filteredNodes.length} repositories shown · ${atlas.summary.edges} relations · ${atlas.summary.clusters} clusters`
          : `${filteredNodes.length} repositorios mostrados · ${atlas.summary.edges} relaciones · ${atlas.summary.clusters} cúmulos`}
      </p>

      {filteredNodes.length === 0 ? (
        <p className={styles.empty}>{english ? "No repository matches this filter." : "Ningún repositorio coincide con este filtro."}</p>
      ) : (
        <ul className={styles.nodes}>
          {filteredNodes.map((node) => (
            <li key={node.id} className={styles.node}>
              <div className={styles.nodeHead}>
                <a className={styles.nodeLink} href={node.url} target="_blank" rel="noopener noreferrer">
                  {node.label}
                </a>
                <span className={styles.badge}>{node.federationCode}</span>
              </div>
              <p className={styles.nodeMeta}>
                {categoryName(node.category)} · {english ? "confidence" : "confianza"} {Math.round(node.confidence * 100)}%
                {degree.get(node.id) ? ` · ${degree.get(node.id)} ${english ? "relations" : "relaciones"}` : ""}
              </p>
              {node.tags.length > 0 ? (
                <p className={styles.tags}>
                  {node.tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <section className={styles.canon} aria-labelledby="live-atlas-canon">
        <h3 id="live-atlas-canon" className={styles.canonTitle}>
          {english ? "Canonical debt detected" : "Deuda canónica detectada"}
        </h3>
        <p className={styles.canonNote}>
          {english
            ? "Documents whose normalised title is identical but whose extracted text differs. The atlas flags the debt; it does not decide which version is correct."
            : "Documentos cuyo título normalizado coincide pero cuyo texto extraído difiere. El atlas señala la deuda; no decide cuál versión es correcta."}
        </p>
        {atlas.canon.contradictions.length === 0 ? (
          <p className={styles.empty}>{english ? "No contradiction detected." : "No se detectaron contradicciones."}</p>
        ) : (
          <ul className={styles.canonList}>
            {atlas.canon.contradictions.slice(0, 8).map((contradiction) => (
              <li key={contradiction.contentId} className={styles.canonItem}>
                <span className={styles.canonId}>{contradiction.contentId}</span>
                <span className={styles.canonFiles}>
                  {contradiction.members.map((member) => member.file ?? member.id).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        )}
        {atlas.canon.contradictions.length > 8 ? (
          <p className={styles.canonNote}>
            {english
              ? `… and ${atlas.canon.contradictions.length - 8} more in the full API payload.`
              : `… y ${atlas.canon.contradictions.length - 8} más en la carga completa de la API.`}
          </p>
        ) : null}
      </section>
    </div>
  )
}
