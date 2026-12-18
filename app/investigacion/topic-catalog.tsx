"use client"

import { useEffect, useState } from "react"
import type { Locale } from "@/lib/i18n"
import { TamvResearchTopics, type TamvResearchTopic } from "@/components/tamv-research-topics"

type LocalizedText = { es: string; en: string }
type TopicRecord = {
  id: string
  slug: string
  area: string
  title: LocalizedText
  question: LocalizedText
  contributors: LocalizedText
  formats: LocalizedText
  modes: Array<"join" | "cocreate" | "publish" | "funding">
}

function isLocalizedText(value: unknown): value is LocalizedText {
  if (!value || typeof value !== "object") return false
  const text = value as Record<string, unknown>
  return typeof text.es === "string" && text.es.length > 0 && text.es.length <= 2_000
    && typeof text.en === "string" && text.en.length > 0 && text.en.length <= 2_000
}

function isTopicRecord(value: unknown): value is TopicRecord {
  if (!value || typeof value !== "object") return false
  const topic = value as Record<string, unknown>
  return typeof topic.id === "string" && topic.id.length > 0 && topic.id.length <= 120
    && typeof topic.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic.slug) && topic.slug.length <= 160
    && typeof topic.area === "string" && topic.area.length > 0 && topic.area.length <= 160
    && isLocalizedText(topic.title)
    && isLocalizedText(topic.question)
    && isLocalizedText(topic.contributors)
    && isLocalizedText(topic.formats)
    && Array.isArray(topic.modes)
    && topic.modes.length <= 4
    && new Set(topic.modes).size === topic.modes.length
    && topic.modes.every((mode) => mode === "join" || mode === "cocreate" || mode === "publish" || mode === "funding")
}

function toResearchTopic(record: TopicRecord): TamvResearchTopic {
  return {
    id: record.id,
    slug: record.slug,
    area: record.area,
    titleEs: record.title.es,
    titleEn: record.title.en,
    questionEs: record.question.es,
    questionEn: record.question.en,
    contributorsEs: record.contributors.es,
    contributorsEn: record.contributors.en,
    formatEs: record.formats.es,
    formatEn: record.formats.en,
    modes: record.modes,
  }
}

/**
 * Loads the editorial catalog independently from the federated search and
 * renders it through TamvResearchTopics. If the catalog API is unavailable
 * it says so and offers a retry instead of showing simulated records.
 */
export function ResearchTopicCatalog({ locale = "es" }: { locale?: Locale }) {
  const english = locale === "en"
  const [topics, setTopics] = useState<TamvResearchTopic[] | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2_500)
    setTopics(null)
    setUnavailable(false)

    async function loadTopics() {
      try {
        const response = await fetch("/api/v1/research/topics", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        })
        const body: unknown = await response.json().catch(() => null)
        if (!response.ok || !body || typeof body !== "object") throw new Error("catalog_unavailable")
        const payload = body as Record<string, unknown>
        if (payload.version !== "1.0" || !Array.isArray(payload.records) || payload.records.length > 250 || !payload.records.every(isTopicRecord)) {
          throw new Error("catalog_invalid")
        }
        if (active) setTopics(payload.records.map(toResearchTopic))
      } catch {
        if (active) {
          setTopics(null)
          setUnavailable(true)
        }
      } finally {
        clearTimeout(timer)
      }
    }

    void loadTopics()
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [attempt, locale])

  if (unavailable) {
    return <section className="section research-topics-section"><div className="container">
      <div className="federated-search-state" role="status">
        <p>{english
          ? "The editorial catalog is temporarily unavailable. Public research search below remains available and does not show simulated catalog records."
          : "El catálogo editorial no está disponible temporalmente. La búsqueda pública de investigación sigue disponible y no muestra registros simulados del catálogo."}</p>
        <button className="button button-copper" type="button" onClick={() => setAttempt((value) => value + 1)}>{english ? "Retry catalog" : "Reintentar catálogo"}</button>
      </div>
    </div></section>
  }
  if (topics === null) {
    return <section className="section research-topics-section"><div className="container">
      <div className="federated-search-state" role="status">{english ? "Loading the editorial catalog…" : "Cargando el catálogo editorial…"}</div>
    </div></section>
  }

  return <TamvResearchTopics topics={topics} locale={locale} />
}
