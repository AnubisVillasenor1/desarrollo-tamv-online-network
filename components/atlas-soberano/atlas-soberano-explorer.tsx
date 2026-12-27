"use client"

import { useMemo, useState } from "react"
import { ArrowUpRight, Search } from "lucide-react"

import styles from "@/app/atlas-soberano/atlas-soberano.module.css"
import type { Locale } from "@/lib/i18n"

export interface ExplorerProject {
  slug: string
  titulo: string
  subtitulo: string
  descripcion: string
  limites: string
  madurez: "core" | "active" | "alpha"
  categoria: "architecture" | "ai" | "academia" | "territory"
  urlFuente: string | null
}

export interface ExplorerRepo {
  owner: string
  name: string
  fullName: string
  url: string
  description: string
  language: string
  stars: number
  epoch: string
  license: string | null
  updatedAt: string
}

export interface ExplorerFunction {
  area: string
  funcion: string
  estado: string
  evidencia: string
}

type Tab = "proyectos" | "repositorios" | "funciones"

const PAGE_SIZE = 9

const CATEGORY_LABELS: Record<ExplorerProject["categoria"], { es: string; en: string }> = {
  architecture: { es: "Arquitectura", en: "Architecture" },
  ai: { es: "Inteligencia artificial", en: "Artificial intelligence" },
  academia: { es: "Academia", en: "Academia" },
  territory: { es: "Territorio", en: "Territory" },
}

export function AtlasSoberanoExplorer({
  projects,
  repos,
  functions,
  locale,
}: {
  projects: ExplorerProject[]
  repos: ExplorerRepo[]
  functions: ExplorerFunction[]
  locale: Locale
}) {
  const english = locale === "en"
  const [tab, setTab] = useState<Tab>("proyectos")
  const [query, setQuery] = useState("")
  const [primaryFilter, setPrimaryFilter] = useState("all")
  const [secondaryFilter, setSecondaryFilter] = useState("all")
  const [visible, setVisible] = useState(PAGE_SIZE)

  const languages = useMemo(() => {
    const counts = new Map<string, number>()
    for (const repo of repos) counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  }, [repos])

  const functionStates = useMemo(
    () => [...new Set(functions.map((f) => f.estado))].sort((a, b) => a.localeCompare(b)),
    [functions],
  )

  function changeTab(next: Tab) {
    setTab(next)
    setPrimaryFilter("all")
    setSecondaryFilter("all")
    setVisible(PAGE_SIZE)
  }

  function changeQuery(value: string) {
    setQuery(value)
    setVisible(PAGE_SIZE)
  }

  const normalized = query.trim().toLowerCase()

  const filteredProjects = useMemo(
    () =>
      projects.filter((p) => {
        const matchesQuery =
          !normalized ||
          [p.titulo, p.subtitulo, p.descripcion, p.slug, p.limites].some((field) =>
            field.toLowerCase().includes(normalized),
          )
        const matchesCategory = primaryFilter === "all" || p.categoria === primaryFilter
        const matchesMaturity = secondaryFilter === "all" || p.madurez === secondaryFilter
        return matchesQuery && matchesCategory && matchesMaturity
      }),
    [projects, normalized, primaryFilter, secondaryFilter],
  )

  const filteredRepos = useMemo(
    () =>
      repos.filter((r) => {
        const matchesQuery =
          !normalized ||
          [r.name, r.description, r.language, r.owner, r.fullName].some((field) =>
            field.toLowerCase().includes(normalized),
          )
        const matchesOwner = primaryFilter === "all" || r.owner === primaryFilter
        const matchesLanguage = secondaryFilter === "all" || r.language === secondaryFilter
        return matchesQuery && matchesOwner && matchesLanguage
      }),
    [repos, normalized, primaryFilter, secondaryFilter],
  )

  const filteredFunctions = useMemo(
    () =>
      functions.filter((f) => {
        const matchesQuery =
          !normalized ||
          [f.area, f.funcion, f.evidencia, f.estado].some((field) => field.toLowerCase().includes(normalized))
        const matchesArea = primaryFilter === "all" || f.area === primaryFilter
        const matchesState = secondaryFilter === "all" || f.estado === secondaryFilter
        return matchesQuery && matchesArea && matchesState
      }),
    [functions, normalized, primaryFilter, secondaryFilter],
  )

  const areas = useMemo(
    () => [...new Set(functions.map((f) => f.area))].sort((a, b) => a.localeCompare(b)),
    [functions],
  )

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "proyectos", label: english ? "Projects" : "Proyectos", count: projects.length },
    { id: "repositorios", label: english ? "Repositories" : "Repositorios", count: repos.length },
    { id: "funciones", label: english ? "Functions" : "Funciones", count: functions.length },
  ]

  const currentCount =
    tab === "proyectos" ? filteredProjects.length : tab === "repositorios" ? filteredRepos.length : filteredFunctions.length

  const maturityLabel: Record<ExplorerProject["madurez"], string> = {
    core: english ? "core" : "núcleo",
    active: english ? "active" : "activo",
    alpha: "alpha",
  }

  return (
    <div>
      <div className={styles.controls}>
        <div className={styles.tabs} role="tablist" aria-label={english ? "Unified dataset" : "Conjunto de datos unificado"}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`atlas-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="atlas-panel"
              className={styles.tab}
              onClick={() => changeTab(item.id)}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        <div className={styles.filters}>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="atlas-query">
              {english ? "Search" : "Buscar"}
            </label>
            <div style={{ position: "relative" }}>
              <Search
                aria-hidden="true"
                size={16}
                style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted-ink)" }}
              />
              <input
                id="atlas-query"
                className={styles.input}
                style={{ paddingLeft: 36 }}
                type="search"
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder={
                  tab === "funciones"
                    ? english
                      ? "Area, function or evidence"
                      : "Área, función o evidencia"
                    : english
                      ? "Name, language or keyword"
                      : "Nombre, lenguaje o palabra clave"
                }
                autoComplete="off"
                spellCheck={false}
                maxLength={120}
              />
            </div>
          </div>

          {tab === "proyectos" && (
            <>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-category">
                  {english ? "Category" : "Categoría"}
                </label>
                <select
                  id="atlas-category"
                  className={styles.select}
                  value={primaryFilter}
                  onChange={(event) => {
                    setPrimaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todas"}</option>
                  {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {english ? label.en : label.es}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-maturity">
                  {english ? "Maturity" : "Madurez"}
                </label>
                <select
                  id="atlas-maturity"
                  className={styles.select}
                  value={secondaryFilter}
                  onChange={(event) => {
                    setSecondaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todas"}</option>
                  <option value="core">{english ? "core" : "núcleo"}</option>
                  <option value="active">{english ? "active" : "activo"}</option>
                  <option value="alpha">alpha</option>
                </select>
              </div>
            </>
          )}

          {tab === "repositorios" && (
            <>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-owner">
                  {english ? "Owner" : "Cuenta"}
                </label>
                <select
                  id="atlas-owner"
                  className={styles.select}
                  value={primaryFilter}
                  onChange={(event) => {
                    setPrimaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todas"}</option>
                  <option value="OsoPanda1">OsoPanda1</option>
                  <option value="AnubisVillasenor1">AnubisVillasenor1</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-language">
                  {english ? "Language" : "Lenguaje"}
                </label>
                <select
                  id="atlas-language"
                  className={styles.select}
                  value={secondaryFilter}
                  onChange={(event) => {
                    setSecondaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todos"}</option>
                  {languages.map(([language, count]) => (
                    <option key={language} value={language}>
                      {language} ({count})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {tab === "funciones" && (
            <>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-area">
                  {english ? "Area" : "Área"}
                </label>
                <select
                  id="atlas-area"
                  className={styles.select}
                  value={primaryFilter}
                  onChange={(event) => {
                    setPrimaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todas"}</option>
                  {areas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.fieldLabel} htmlFor="atlas-state">
                  {english ? "Declared status" : "Estado declarado"}
                </label>
                <select
                  id="atlas-state"
                  className={styles.select}
                  value={secondaryFilter}
                  onChange={(event) => {
                    setSecondaryFilter(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">{english ? "All" : "Todos"}</option>
                  {functionStates.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      <p className={styles.count} role="status" aria-live="polite">
        {english
          ? `Showing ${Math.min(visible, currentCount)} of ${currentCount} matching records.`
          : `Mostrando ${Math.min(visible, currentCount)} de ${currentCount} registros que coinciden.`}
      </p>

      <div id="atlas-panel" role="tabpanel" aria-labelledby={`atlas-tab-${tab}`}>
        {tab === "proyectos" && (
          <ul className={styles.list}>
            {filteredProjects.slice(0, visible).map((project) => (
              <li key={project.slug} className={styles.card}>
                <div className={styles.cardHead}>
                  <h3 className={styles.cardTitle}>{project.titulo}</h3>
                  <span
                    className={`${styles.badge} ${
                      project.madurez === "core"
                        ? styles.badgeCore
                        : project.madurez === "active"
                          ? styles.badgeActive
                          : styles.badgeAlpha
                    }`}
                  >
                    {maturityLabel[project.madurez]}
                  </span>
                </div>
                <p className={styles.cardSub}>
                  {project.subtitulo} · {(english ? CATEGORY_LABELS[project.categoria].en : CATEGORY_LABELS[project.categoria].es)}
                </p>
                <p className={styles.cardBody}>{project.descripcion}</p>
                <p className={styles.cardMeta}>
                  <strong>{english ? "Limits:" : "Límites:"}</strong> {project.limites}
                </p>
                {project.urlFuente && (
                  <p className={styles.cardMeta}>
                    <a className={styles.link} href={project.urlFuente} target="_blank" rel="noreferrer noopener">
                      {english ? "Source" : "Fuente"} <ArrowUpRight size={13} aria-hidden="true" style={{ display: "inline" }} />
                    </a>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        {tab === "repositorios" && (
          <ul className={styles.list}>
            {filteredRepos.slice(0, visible).map((repo) => (
              <li key={repo.fullName} className={styles.card}>
                <div className={styles.cardHead}>
                  <h3 className={styles.cardTitle} style={{ fontSize: "1.05rem", wordBreak: "break-word" }}>
                    {repo.name}
                  </h3>
                  <span className={`${styles.badge} ${styles.badgeMuted}`}>{repo.language}</span>
                </div>
                <p className={styles.cardSub}>{repo.owner}</p>
                <p className={styles.cardBody}>{repo.description || (english ? "No description." : "Sin descripción.")}</p>
                <p className={styles.cardMeta}>
                  {repo.stars} ★ · {repo.epoch} · {repo.license ?? (english ? "no declared license" : "sin licencia declarada")}
                </p>
                <p className={styles.cardMeta}>
                  <a className={styles.link} href={repo.url} target="_blank" rel="noreferrer noopener">
                    GitHub <ArrowUpRight size={13} aria-hidden="true" style={{ display: "inline" }} />
                  </a>
                </p>
              </li>
            ))}
          </ul>
        )}

        {tab === "funciones" && (
          <ul className={styles.list}>
            {filteredFunctions.slice(0, visible).map((fn, index) => (
              <li key={`${fn.area}-${fn.funcion}-${index}`} className={styles.card}>
                <div className={styles.cardHead}>
                  <h3 className={styles.cardTitle} style={{ fontSize: "1.02rem" }}>
                    {fn.funcion}
                  </h3>
                </div>
                <p className={styles.cardSub}>{fn.area}</p>
                <p className={styles.cardMeta}>
                  <strong>{english ? "Declared status:" : "Estado declarado:"}</strong> {fn.estado}
                </p>
                <p className={styles.cardBody}>{fn.evidencia}</p>
              </li>
            ))}
          </ul>
        )}

        {currentCount > visible && (
          <div className={styles.more}>
            <button type="button" className={`${styles.button} ${styles.buttonSecondary}`} onClick={() => setVisible((v) => v + PAGE_SIZE)}>
              {english ? "Show more" : "Mostrar más"}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
