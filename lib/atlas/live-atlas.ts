/**
 * Atlas vivo TAMV — composición determinista y pura.
 *
 * Absorbe la tubería de `tamv-core-atlas` (clasificar → relacionar → redactar
 * → publicar) y la aplica a registros que ya existen en este repositorio:
 * el catálogo de repositorios públicos y el índice del archivo documental.
 *
 * No consulta la red, no escribe disco y no certifica nada: describe cómo se
 * clasifican y relacionan los registros y qué deuda canónica detecta.
 */
import { domainDigest } from "../msr/v2/canonical.ts"
import { buildCanonReport } from "./canon.ts"
import { classifyAtlasItem, federationCodeFor, repositoryRelationTags } from "./classify.ts"
import { buildRelationGraph, validateRelationGraph, type AtlasRelationEdge } from "./relate.ts"
import { scanForSecrets } from "./redact.ts"
import {
  ATLAS_CATEGORIES,
  ATLAS_TAXONOMY_SCHEMA,
  VALID_FEDERATION_CODES,
  validateAtlasTaxonomy,
} from "./taxonomy.ts"

export const LIVE_ATLAS_SCHEMA = "tamv-live-atlas/v1" as const

export const LIVE_ATLAS_STATEMENT =
  "Atlas vivo derivado del catálogo público de repositorios y del índice del archivo documental de TAMV. " +
  "Clasifica por reglas, relaciona por etiquetas compartidas y señala deuda canónica. " +
  "No audita el código de los repositorios, no certifica licencias y no implica integración en ejecución."

const MAX_CANON_ENTRIES = 100
const MAX_CLUSTERS = 60

export interface LiveAtlasRepositoryInput {
  repository: string
  url: string
  defaultBranch?: string
  sizeKiB?: number
  catalogStatus?: string
  auditStatus?: string
}

export interface LiveAtlasRepositoryCatalog {
  snapshotDate?: string
  formalFederationRepositories?: readonly LiveAtlasRepositoryInput[]
  publicDiscoveryCandidates?: readonly LiveAtlasRepositoryInput[]
}

export interface LiveAtlasDocumentInput {
  id: string
  file?: string
  title: string
  category?: string
  textChars?: number
  textSha256?: string
}

export interface LiveAtlasArchiveInput {
  snapshotDate?: string
  documents: readonly LiveAtlasDocumentInput[]
  categories?: readonly {
    id: string
    nameEs: string
    nameEn: string
    federationCodes?: readonly string[]
  }[]
}

export interface LiveAtlasSources {
  repositoryCatalog: string
  documentArchive: string
  archiveRepository: string | null
  archiveCommit: string | null
}

export interface LiveAtlasNode {
  id: string
  kind: "repository"
  label: string
  repository: string
  url: string
  defaultBranch: string
  category: string
  federationCode: string
  confidence: number
  reasons: string[]
  tags: string[]
  contractStatus: string
}

export interface LiveAtlasCategorySummary {
  id: string
  nameEs: string
  nameEn: string
  federationCode: string
  repositories: number
}

export interface LiveAtlasArchiveCategory {
  id: string
  nameEs: string
  nameEn: string
  federationCodes: string[]
  documents: number
}

export interface LiveAtlasCanonSummary {
  totalDocs: number
  totalTextChars: number
  digest: string
  contradictions: Array<{ contentId: string; members: Array<{ id: string; file: string | null; hash: string }> }>
  clusters: Array<{ label: string; size: number }>
  omittedEntries: number
}

export interface LiveAtlasSummary {
  repositories: number
  formalRepositories: number
  discoveredRepositories: number
  classifiedRepositories: number
  experimentalRepositories: number
  edges: number
  documents: number
  documentCategories: number
  contradictions: number
  clusters: number
  secretHits: number
}

export interface LiveAtlas {
  schema: typeof LIVE_ATLAS_SCHEMA
  snapshotDate: string
  generatedAt: string
  statement: string
  sources: LiveAtlasSources
  taxonomy: {
    schema: typeof ATLAS_TAXONOMY_SCHEMA
    categories: Array<{ id: string; nameEs: string; nameEn: string; federationCode: string }>
  }
  nodes: LiveAtlasNode[]
  edges: AtlasRelationEdge[]
  categories: LiveAtlasCategorySummary[]
  archiveCategories: LiveAtlasArchiveCategory[]
  canon: LiveAtlasCanonSummary
  redaction: { scanned: number; hits: number; kinds: string[] }
  summary: LiveAtlasSummary
  digest: string
}

export interface BuildLiveAtlasInput {
  generatedAt: string
  repositoryCatalog: LiveAtlasRepositoryCatalog
  archive: LiveAtlasArchiveInput
  sources: LiveAtlasSources
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
}

function mergeRepositories(catalog: LiveAtlasRepositoryCatalog): Array<{ repo: LiveAtlasRepositoryInput; formal: boolean }> {
  const byName = new Map<string, { repo: LiveAtlasRepositoryInput; formal: boolean }>()
  for (const repo of catalog.formalFederationRepositories ?? []) {
    if (!repo?.repository) continue
    byName.set(repo.repository, { repo, formal: true })
  }
  for (const repo of catalog.publicDiscoveryCandidates ?? []) {
    if (!repo?.repository || byName.has(repo.repository)) continue
    byName.set(repo.repository, { repo, formal: false })
  }
  return [...byName.values()].sort((left, right) => left.repo.repository.localeCompare(right.repo.repository))
}

export function buildLiveAtlas(input: BuildLiveAtlasInput): LiveAtlas {
  const merged = mergeRepositories(input.repositoryCatalog)

  const nodes: LiveAtlasNode[] = merged.map(({ repo, formal }) => {
    const slug = repo.repository.split("/").pop() ?? repo.repository
    const classification = classifyAtlasItem({ name: slug.replace(/[._-]+/gu, " ") })
    return {
      id: slugify(slug),
      kind: "repository",
      label: slug,
      repository: repo.repository,
      url: repo.url,
      defaultBranch: repo.defaultBranch ?? "main",
      category: classification.category,
      federationCode: classification.federationCode,
      confidence: classification.confidence,
      reasons: classification.reasons,
      tags: repositoryRelationTags(repo.repository),
      contractStatus: formal
        ? "named_in_ecosystem_federation_contract"
        : (repo.catalogStatus ?? "discovered_by_public_search"),
    }
  })

  const graph = buildRelationGraph(
    nodes.map((node) => ({ id: node.id, label: node.label, category: node.category, tags: node.tags })),
  )

  const documents = input.archive.documents ?? []
  const canonReport = buildCanonReport(
    documents.map((document) => ({
      id: document.id,
      title: document.title || document.id,
      textSha256: document.textSha256,
      textChars: document.textChars,
      category: document.category,
    })),
    input.generatedAt,
  )
  const fileById = new Map(documents.map((document) => [document.id, document.file ?? null]))

  const archiveCategories: LiveAtlasArchiveCategory[] = (input.archive.categories ?? []).map((category) => ({
    id: category.id,
    nameEs: category.nameEs,
    nameEn: category.nameEn,
    federationCodes: [...(category.federationCodes ?? [])],
    documents: documents.filter((document) => document.category === category.id).length,
  }))

  const categories: LiveAtlasCategorySummary[] = ATLAS_CATEGORIES.map((category) => ({
    id: category.id,
    nameEs: category.nameEs,
    nameEn: category.nameEn,
    federationCode: category.federationCode,
    repositories: nodes.filter((node) => node.category === category.id).length,
  }))

  const canon: LiveAtlasCanonSummary = {
    totalDocs: canonReport.totalDocs,
    totalTextChars: canonReport.totalTextChars,
    digest: canonReport.digest,
    contradictions: canonReport.contradictions.slice(0, MAX_CANON_ENTRIES).map((contradiction) => ({
      contentId: contradiction.contentId,
      members: contradiction.entries.map((entry) => ({
        id: entry.id,
        file: fileById.get(entry.id) ?? null,
        hash: entry.hash,
      })),
    })),
    clusters: canonReport.clusters.slice(0, MAX_CLUSTERS).map((cluster) => ({
      label: cluster.label,
      size: cluster.members.length,
    })),
    omittedEntries: Math.max(0, canonReport.contradictions.length - MAX_CANON_ENTRIES),
  }

  const summaryBase: LiveAtlasSummary = {
    repositories: nodes.length,
    formalRepositories: merged.filter((entry) => entry.formal).length,
    discoveredRepositories: merged.filter((entry) => !entry.formal).length,
    classifiedRepositories: nodes.filter((node) => node.category !== "experimental").length,
    experimentalRepositories: nodes.filter((node) => node.category === "experimental").length,
    edges: graph.edges.length,
    documents: documents.length,
    documentCategories: archiveCategories.length,
    contradictions: canonReport.contradictions.length,
    clusters: canonReport.clusters.length,
    secretHits: 0,
  }

  const redaction = scanForSecrets({ nodes, edges: graph.edges, archiveCategories })
  const summary: LiveAtlasSummary = { ...summaryBase, secretHits: redaction.hits }

  const digest = domainDigest("live-atlas.snapshot", LIVE_ATLAS_SCHEMA, {
    snapshotDate: input.sources,
    nodes: nodes.map((node) => ({ id: node.id, category: node.category, confidence: node.confidence, tags: node.tags })),
    edges: graph.edges.map((edge) => ({ from: edge.from, to: edge.to, weight: edge.weight })),
    canonDigest: canon.digest,
    summary,
  })

  return {
    schema: LIVE_ATLAS_SCHEMA,
    snapshotDate:
      input.repositoryCatalog.snapshotDate ?? input.archive.snapshotDate ?? input.generatedAt.slice(0, 10),
    generatedAt: input.generatedAt,
    statement: LIVE_ATLAS_STATEMENT,
    sources: input.sources,
    taxonomy: {
      schema: ATLAS_TAXONOMY_SCHEMA,
      categories: ATLAS_CATEGORIES.map((category) => ({
        id: category.id,
        nameEs: category.nameEs,
        nameEn: category.nameEn,
        federationCode: category.federationCode,
      })),
    },
    nodes,
    edges: graph.edges,
    categories,
    archiveCategories,
    canon,
    redaction: { scanned: redaction.scanned, hits: redaction.hits, kinds: redaction.kinds },
    summary,
    digest,
  }
}

/** Valida la coherencia interna del atlas; lista vacía = publicable. */
export function validateLiveAtlas(atlas: LiveAtlas): string[] {
  const errors: string[] = []
  if (atlas.schema !== LIVE_ATLAS_SCHEMA) errors.push(`atlas: schema inesperado (${String(atlas.schema)}).`)
  if (typeof atlas.statement !== "string" || atlas.statement.length < 40) {
    errors.push("atlas.statement: falta la declaración de alcance.")
  }
  errors.push(...validateAtlasTaxonomy(ATLAS_CATEGORIES))

  const validCodes = new Set<string>(VALID_FEDERATION_CODES)
  const nodeIds = new Set<string>()
  for (const node of atlas.nodes ?? []) {
    if (nodeIds.has(node.id)) errors.push(`atlas.nodes: id duplicado (${node.id}).`)
    nodeIds.add(node.id)
    if (!/^https:\/\/github\.com\//u.test(node.url ?? "")) errors.push(`atlas.${node.id}: url no apunta a GitHub.`)
    if (!validCodes.has(node.federationCode)) errors.push(`atlas.${node.id}: federación desconocida (${node.federationCode}).`)
    if (!(node.confidence >= 0 && node.confidence <= 1)) errors.push(`atlas.${node.id}: confianza fuera de rango.`)
    if (node.federationCode !== federationCodeFor(node.category)) {
      errors.push(`atlas.${node.id}: el código federativo no corresponde a la categoría.`)
    }
  }

  errors.push(...validateRelationGraph({ schema: "tamv-atlas-relations/v1", threshold: 2, nodes: atlas.nodes.map((n) => ({ id: n.id, label: n.label, category: n.category })), edges: atlas.edges }))

  const summary = atlas.summary
  if (summary) {
    if (summary.repositories !== atlas.nodes.length) errors.push("atlas.summary.repositories: no coincide con nodes.")
    if (summary.edges !== atlas.edges.length) errors.push("atlas.summary.edges: no coincide con edges.")
    if (summary.formalRepositories + summary.discoveredRepositories !== atlas.nodes.length) {
      errors.push("atlas.summary: formal + discovered no coincide con nodes.")
    }
    if (summary.contradictions < atlas.canon.contradictions.length) {
      errors.push("atlas.summary.contradictions: menor que las contradicciones publicadas.")
    }
    if (summary.secretHits !== 0 || atlas.redaction.hits !== 0) {
      errors.push("atlas.redaction: el atlas contiene cadenas con forma de credencial.")
    }
  }
  if (!/^sha256:[0-9a-f]{64}$/u.test(atlas.digest ?? "")) errors.push("atlas.digest: digest inválido.")
  return errors
}
