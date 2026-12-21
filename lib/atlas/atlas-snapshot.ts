import archiveJson from "@/data/archive/documentacion-total-tamv-online.v1.json"
import repositoryCatalogJson from "@/docs/encyclopedia/evidence/related-public-repositories.json"
import {
  buildLiveAtlas,
  validateLiveAtlas,
  type LiveAtlas,
  type LiveAtlasArchiveInput,
  type LiveAtlasRepositoryCatalog,
} from "./live-atlas"

export interface LiveAtlasSnapshot {
  atlas: LiveAtlas
  errors: string[]
}

let cached: LiveAtlasSnapshot | null = null

/**
 * Construye una sola vez por proceso el atlas vivo a partir de los registros
 * versionados del repositorio. `generatedAt` se deriva de la fecha del
 * snapshot para que el payload y su ETag sean deterministas.
 */
export function getLiveAtlasSnapshot(): LiveAtlasSnapshot {
  if (cached) return cached
  const archive = archiveJson as unknown as LiveAtlasArchiveInput & {
    snapshotDate?: string
    source?: { repository?: string; commit?: string }
  }
  const catalog = repositoryCatalogJson as unknown as LiveAtlasRepositoryCatalog
  const atlas = buildLiveAtlas({
    generatedAt: `${archive.snapshotDate ?? "2026-12-01"}T00:00:00.000Z`,
    repositoryCatalog: catalog,
    archive,
    sources: {
      repositoryCatalog: "docs/encyclopedia/evidence/related-public-repositories.json",
      documentArchive: "data/archive/documentacion-total-tamv-online.v1.json",
      archiveRepository: archive.source?.repository ?? null,
      archiveCommit: archive.source?.commit ?? null,
    },
  })
  cached = { atlas, errors: validateLiveAtlas(atlas) }
  return cached
}
