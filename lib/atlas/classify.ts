/**
 * Clasificador determinista del atlas vivo.
 *
 * Absorbe el clasificador por reglas de `tamv-core-atlas` (`classify.ts`):
 * puntúa cada categoría con pesos distintos según dónde aparece la palabra
 * clave (nombre > etiqueta > texto), devuelve la mejor categoría y una
 * confianza acotada, y nunca usa un modelo ni aleatoriedad.
 */
import {
  ATLAS_CATEGORIES,
  DEFAULT_ATLAS_CATEGORY_ID,
  atlasTokens,
  getAtlasCategory,
} from "./taxonomy.ts"

const WEIGHT_NAME = 3
const WEIGHT_TAG = 2
const WEIGHT_TEXT = 1
const MAX_REASONS = 10
const BASE_CONFIDENCE = 0.4
const CONFIDENCE_SPAN = 0.55
const MAX_CONFIDENCE = 0.95
const FALLBACK_CONFIDENCE = 0.3
const MIN_PREFIX_KEYWORD = 4

export interface AtlasClassificationInput {
  name: string
  description?: string
  tags?: readonly string[]
  stack?: readonly string[]
}

export interface AtlasClassification {
  category: string
  federationCode: string
  confidence: number
  reasons: string[]
}

function tokenMatches(token: string, keyword: string): boolean {
  if (token === keyword) return true
  return keyword.length >= MIN_PREFIX_KEYWORD && token.startsWith(keyword)
}

export function classifyAtlasItem(input: AtlasClassificationInput): AtlasClassification {
  const scores: Record<string, number> = {}
  const matched: Record<string, string[]> = {}

  const add = (categoryId: string, token: string, weight: number) => {
    scores[categoryId] = (scores[categoryId] ?? 0) + weight
    const list = matched[categoryId] ?? []
    if (!list.includes(token)) list.push(token)
    matched[categoryId] = list
  }

  const nameTokens = [...new Set(atlasTokens(input.name))]
  const tagTokens = [...new Set(atlasTokens((input.tags ?? []).join(" ")))]
  const textTokens = [...new Set(atlasTokens([input.description ?? "", ...(input.stack ?? [])].join(" ")))]

  for (const category of ATLAS_CATEGORIES) {
    for (const token of nameTokens) {
      if (category.keywords.some((keyword) => tokenMatches(token, keyword))) add(category.id, token, WEIGHT_NAME)
    }
    for (const token of tagTokens) {
      if (category.keywords.some((keyword) => tokenMatches(token, keyword))) add(category.id, token, WEIGHT_TAG)
    }
    for (const token of textTokens) {
      if (category.keywords.some((keyword) => tokenMatches(token, keyword))) add(category.id, token, WEIGHT_TEXT)
    }
  }

  const ranked = Object.entries(scores).sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
  if (ranked.length === 0) {
    return {
      category: DEFAULT_ATLAS_CATEGORY_ID,
      federationCode: federationCodeFor(DEFAULT_ATLAS_CATEGORY_ID),
      confidence: FALLBACK_CONFIDENCE,
      reasons: ["sin coincidencias"],
    }
  }

  const [bestId, bestScore] = ranked[0]
  const total = ranked.reduce((sum, [, value]) => sum + value, 0)
  const confidence = Math.round(Math.min(MAX_CONFIDENCE, BASE_CONFIDENCE + (bestScore / total) * CONFIDENCE_SPAN) * 100) / 100

  const reasons: string[] = []
  for (const [categoryId] of ranked) {
    for (const token of matched[categoryId] ?? []) {
      if (reasons.length >= MAX_REASONS) break
      reasons.push(`${token} → ${categoryId}`)
    }
    if (reasons.length >= MAX_REASONS) break
  }

  return {
    category: bestId,
    federationCode: federationCodeFor(bestId),
    confidence,
    reasons,
  }
}

export function federationCodeFor(categoryId: string): string {
  return getAtlasCategory(categoryId)?.federationCode ?? "F7"
}

/** Tokens de un slug de repositorio usados como etiquetas de relación. */
const RELATION_STOPWORDS = new Set([
  "tamv",
  "online",
  "tamvonline",
  "md",
  "x4",
  "de",
  "la",
  "el",
  "los",
  "las",
  "y",
  "e",
  "del",
  "the",
  "and",
  "this",
  "este",
  "network",
  "system",
  "suite",
  "web",
])

export function repositoryRelationTags(repository: string): string[] {
  const slug = repository.split("/").pop() ?? repository
  return [...new Set(atlasTokens(slug.replace(/\./gu, " ")))].filter(
    (token) => token.length >= 4 && !RELATION_STOPWORDS.has(token),
  )
}
