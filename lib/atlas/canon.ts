/**
 * Consistencia canónica del atlas vivo.
 *
 * Absorbe `canon-consistency.ts` de `heptafederate-heart`: agrupa documentos
 * por identificador de contenido derivado del título y reporta contradicciones
 * (mismo `contentId`, hash de texto distinto) y cúmulos (etiquetas compartidas).
 * No decide cuál versión es correcta: señala la deuda para revisión humana.
 */
import { domainDigest, sha256Hex } from "../msr/v2/canonical.ts"

export const CANON_REPORT_SCHEMA = "tamv-canon-consistency/v1" as const

export interface CanonDocumentInput {
  id: string
  title: string
  textSha256?: string
  textChars?: number
  category?: string
  tags?: readonly string[]
}

export interface CanonEntry {
  id: string
  title: string
  contentId: string
  hash: string
  textChars: number
  category: string
  tags: string[]
}

export interface CanonContradiction {
  contentId: string
  entries: CanonEntry[]
}

export interface CanonCluster {
  label: string
  members: CanonEntry[]
}

export interface CanonReport {
  schema: typeof CANON_REPORT_SCHEMA
  generatedAt: string
  totalDocs: number
  totalTextChars: number
  entries: CanonEntry[]
  contradictions: CanonContradiction[]
  clusters: CanonCluster[]
  digest: string
}

/** Identificador estable de contenido a partir del título (absorbe `contentIdFromTitle`). */
export function canonContentId(title: string): string {
  return title
    .replace(/·.*$/u, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
}

function hashFor(document: CanonDocumentInput): string {
  if (typeof document.textSha256 === "string" && /^[0-9a-f]{64}$/u.test(document.textSha256)) {
    return document.textSha256
  }
  return sha256Hex(`${document.id}:${document.title}:${document.textChars ?? 0}`)
}

export function buildCanonReport(
  documents: readonly CanonDocumentInput[],
  generatedAt: string = new Date().toISOString(),
): CanonReport {
  const entries: CanonEntry[] = documents
    .map((document) => ({
      id: document.id,
      title: document.title,
      contentId: canonContentId(document.title || document.id),
      hash: hashFor(document),
      textChars: document.textChars ?? 0,
      category: document.category ?? "sin-categoria",
      tags: [...new Set([document.category ?? "sin-categoria", ...(document.tags ?? [])].filter(Boolean))],
    }))
    .sort((left, right) => left.title.localeCompare(right.title, "es") || left.id.localeCompare(right.id))

  const byContentId = new Map<string, CanonEntry[]>()
  for (const entry of entries) {
    const list = byContentId.get(entry.contentId) ?? []
    list.push(entry)
    byContentId.set(entry.contentId, list)
  }

  const contradictions: CanonContradiction[] = []
  for (const [contentId, list] of [...byContentId.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    if (list.length < 2) continue
    if (new Set(list.map((entry) => entry.hash)).size > 1) contradictions.push({ contentId, entries: list })
  }

  const byTag = new Map<string, CanonEntry[]>()
  for (const entry of entries) {
    for (const tag of entry.tags) {
      const list = byTag.get(tag) ?? []
      list.push(entry)
      byTag.set(tag, list)
    }
  }

  const clusters: CanonCluster[] = [...byTag.entries()]
    .filter(([, members]) => members.length >= 2)
    .map(([label, members]) => ({ label, members }))
    .sort((left, right) => right.members.length - left.members.length || left.label.localeCompare(right.label))

  const totalTextChars = entries.reduce((sum, entry) => sum + entry.textChars, 0)
  const digest = domainDigest("canon-consistency.report", CANON_REPORT_SCHEMA, {
    totalDocs: entries.length,
    totalTextChars,
    contradictions: contradictions.map((contradiction) => ({
      contentId: contradiction.contentId,
      hashes: contradiction.entries.map((entry) => entry.hash).sort(),
    })),
    clusters: clusters.map((cluster) => ({ label: cluster.label, size: cluster.members.length })),
  })

  return {
    schema: CANON_REPORT_SCHEMA,
    generatedAt,
    totalDocs: entries.length,
    totalTextChars,
    entries,
    contradictions,
    clusters,
    digest,
  }
}

/** Valida la coherencia interna del reporte; lista vacía = publicable. */
export function validateCanonReport(report: CanonReport): string[] {
  const errors: string[] = []
  if (report.schema !== CANON_REPORT_SCHEMA) errors.push(`canon: schema inesperado (${String(report.schema)}).`)
  if (report.totalDocs !== (report.entries?.length ?? 0)) errors.push("canon.totalDocs: no coincide con entries.")
  const totalTextChars = (report.entries ?? []).reduce((sum, entry) => sum + entry.textChars, 0)
  if (report.totalTextChars !== totalTextChars) errors.push("canon.totalTextChars: no coincide con entries.")
  for (const contradiction of report.contradictions ?? []) {
    if ((contradiction.entries?.length ?? 0) < 2) errors.push(`canon.${contradiction.contentId}: contradicción con menos de dos entradas.`)
    if (new Set(contradiction.entries.map((entry) => entry.hash)).size < 2) {
      errors.push(`canon.${contradiction.contentId}: contradicción sin hashes distintos.`)
    }
  }
  if (!/^sha256:[0-9a-f]{64}$/u.test(report.digest ?? "")) errors.push("canon.digest: digest inválido.")
  return errors
}
