/**
 * Taxonomía del atlas vivo TAMV.
 *
 * Absorbe la taxonomía de clasificación de `tamv-core-atlas` y la alinea con
 * las siete federaciones canónicas del perfil operativo v2. Cada categoría
 * declara su código federativo y las palabras clave (normalizadas, sin
 * diacríticos) que usa el clasificador determinista.
 */
import type { CanonicalFederationCode } from "../federation/canonical-registry.ts"

export const ATLAS_TAXONOMY_SCHEMA = "tamv-atlas-taxonomy/v1" as const

export const DEFAULT_ATLAS_CATEGORY_ID = "experimental" as const

export interface AtlasCategory {
  id: string
  nameEs: string
  nameEn: string
  federationCode: CanonicalFederationCode
  /** Palabras clave en minúsculas y sin diacríticos; se comparan por token. */
  keywords: readonly string[]
}

export const ATLAS_CATEGORIES: readonly AtlasCategory[] = Object.freeze([
  {
    id: "identidad",
    nameEs: "Identidad y soberanía",
    nameEn: "Identity and sovereignty",
    federationCode: "F1",
    keywords: [
      "identidad",
      "identity",
      "soberania",
      "sovereignty",
      "sovereign",
      "auth",
      "sesion",
      "session",
      "cuenta",
      "account",
      "credencial",
      "credential",
      "passkey",
      "did",
      "wallet",
    ],
  },
  {
    id: "gobernanza",
    nameEs: "Gobernanza y políticas",
    nameEn: "Governance and policy",
    federationCode: "F2",
    keywords: [
      "gobernanza",
      "governance",
      "politica",
      "policy",
      "consentimiento",
      "consent",
      "legal",
      "compliance",
      "licencia",
      "license",
      "etica",
      "ethics",
      "estatuto",
      "charter",
      "auditoria",
      "audit",
    ],
  },
  {
    id: "infraestructura",
    nameEs: "Cómputo e infraestructura",
    nameEn: "Compute and infrastructure",
    federationCode: "F3",
    keywords: [
      "infraestructura",
      "infrastructure",
      "compute",
      "docker",
      "kubernetes",
      "deploy",
      "deployment",
      "despliegue",
      "vercel",
      "runtime",
      "server",
      "servidor",
      "pipeline",
      "api",
      "backend",
      "edge",
      "orchestrator",
      "orquestador",
      "quantum",
      "cuantica",
      "quantum-system",
    ],
  },
  {
    id: "conocimiento",
    nameEs: "Conocimiento y memoria",
    nameEn: "Knowledge and memory",
    federationCode: "F4",
    keywords: [
      "atlas",
      "conocimiento",
      "knowledge",
      "grafo",
      "graph",
      "documentacion",
      "documentation",
      "docs",
      "archivo",
      "archive",
      "wiki",
      "enciclopedia",
      "encyclopedia",
      "memoria",
      "memory",
      "biblioteca",
      "library",
      "corpus",
      "documental",
      "verified",
      "trust",
      "datos",
      "data",
    ],
  },
  {
    id: "sistemas-cognitivos",
    nameEs: "Sistemas cognitivos",
    nameEn: "Cognitive systems",
    federationCode: "F5",
    keywords: [
      "isabella",
      "ia",
      "ai",
      "llm",
      "modelo",
      "model",
      "ml",
      "neural",
      "cognitivo",
      "cognitive",
      "investigacion",
      "research",
      "engine",
      "motor",
      "agente",
      "agent",
      "sentient",
      "tina",
    ],
  },
  {
    id: "red-economia",
    nameEs: "Red y economía",
    nameEn: "Network and economy",
    federationCode: "F6",
    keywords: [
      "economia",
      "economy",
      "msr",
      "blockchain",
      "ledger",
      "token",
      "hcu",
      "pago",
      "payment",
      "billing",
      "mercado",
      "marketplace",
      "federacion",
      "federacion-tamv",
      "federation",
      "federated",
      "federate",
      "heptafederate",
      "mesh",
      "malla",
      "hepta",
      "frontier",
      "civilized",
      "red",
    ],
  },
  {
    id: "aplicaciones",
    nameEs: "Aplicaciones e interacción",
    nameEn: "Applications and interaction",
    federationCode: "F7",
    keywords: [
      "app",
      "web",
      "weboficial",
      "webinstitucional",
      "tamvweb",
      "frontend",
      "portal",
      "foro",
      "forum",
      "comunidad",
      "community",
      "interaccion",
      "interaction",
      "xr",
      "3d",
      "render",
      "visual",
      "media",
      "medios",
      "juego",
      "game",
      "ui",
      "metaverso",
      "metaverse",
      "multiverso",
      "multiverse",
      "universe",
      "nexus",
      "horizon",
      "nextgen",
      "institucional",
      "plataforma",
      "platform",
      "hub",
      "curso",
      "musica",
      "desarrollo",
      "ecosistema",
      "ecosystem",
    ],
  },
  {
    id: "experimental",
    nameEs: "Prototipos y experimentos",
    nameEn: "Prototypes and experiments",
    federationCode: "F7",
    keywords: [
      "experimento",
      "experiment",
      "prototipo",
      "prototype",
      "prueba",
      "test",
      "demo",
      "sandbox",
      "lovable",
      "analiza",
    ],
  },
])

const CATEGORY_BY_ID = new Map(ATLAS_CATEGORIES.map((category) => [category.id, category]))

export const VALID_FEDERATION_CODES = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const

export function getAtlasCategory(id: string): AtlasCategory | undefined {
  return CATEGORY_BY_ID.get(id)
}

export function normalizeAtlasText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim()
}

export function atlasTokens(value: string): string[] {
  return normalizeAtlasText(value)
    .split(/[^a-z0-9]+/u)
    .filter((token) => token.length > 0)
}

/** Valida la coherencia de una taxonomía antes de usarla para publicar. */
export function validateAtlasTaxonomy(categories: readonly AtlasCategory[] = ATLAS_CATEGORIES): string[] {
  const errors: string[] = []
  if (!Array.isArray(categories) || categories.length === 0) {
    return ["taxonomy: debe declarar al menos una categoría."]
  }
  const seen = new Set<string>()
  const validCodes = new Set<string>(VALID_FEDERATION_CODES)
  for (const category of categories) {
    if (!/^[a-z0-9][a-z0-9-]{0,63}$/u.test(category.id)) errors.push(`taxonomy.${category.id}: id inválido.`)
    if (seen.has(category.id)) errors.push(`taxonomy.${category.id}: id duplicado.`)
    seen.add(category.id)
    if (!category.nameEs || !category.nameEn) errors.push(`taxonomy.${category.id}: faltan nombres es/en.`)
    if (!validCodes.has(category.federationCode)) {
      errors.push(`taxonomy.${category.id}: federación desconocida (${category.federationCode}).`)
    }
    if (!Array.isArray(category.keywords) || category.keywords.length === 0) {
      errors.push(`taxonomy.${category.id}: sin palabras clave.`)
    }
    for (const keyword of category.keywords ?? []) {
      if (keyword !== normalizeAtlasText(keyword)) {
        errors.push(`taxonomy.${category.id}: palabra clave no normalizada (${keyword}).`)
      }
      if (/\s/u.test(keyword)) {
        errors.push(`taxonomy.${category.id}: palabra clave con espacios (${keyword}).`)
      }
    }
  }
  return errors
}
