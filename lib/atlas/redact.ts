/**
 * Guarda de redacción del atlas vivo.
 *
 * Absorbe la capa `redact.ts` de `tamv-core-atlas`: detecta credenciales con
 * forma conocida (PAT de GitHub, claves AWS, claves `sk-`, JWT, claves PEM y
 * asignaciones genéricas de secreto) antes de publicar cualquier artefacto.
 * Los patrones se construyen de nuevo en cada uso para no arrastrar `lastIndex`.
 */

export interface AtlasSecretPattern {
  name: string
  build: () => RegExp
}

export const ATLAS_SECRET_PATTERNS: readonly AtlasSecretPattern[] = Object.freeze([
  { name: "aws-access-key", build: () => /AKIA[0-9A-Z]{16}/gu },
  { name: "github-pat-classic", build: () => /ghp_[A-Za-z0-9]{36,}/gu },
  { name: "github-pat-fine", build: () => /github_pat_[A-Za-z0-9_]{70,}/gu },
  { name: "openai-key", build: () => /sk-[A-Za-z0-9]{32,}/gu },
  { name: "jwt", build: () => /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/gu },
  { name: "pem-private-key", build: () => /-----BEGIN [A-Z ]+PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+PRIVATE KEY-----/gu },
  {
    name: "generic-secret-assignment",
    build: () => /\b(api[_-]?key|secret|token|password)\b\s*[:=]\s*["'][^"'\n]{8,}["']/giu,
  },
])

export interface RedactionResult {
  text: string
  hits: Record<string, number>
  total: number
}

/** Sustituye cada coincidencia por `[REDACTED:<patrón>]`; idempotente. */
export function redactSecrets(text: string): RedactionResult {
  let out = text
  const hits: Record<string, number> = {}
  let total = 0
  for (const pattern of ATLAS_SECRET_PATTERNS) {
    const matches = out.match(pattern.build())
    if (matches && matches.length > 0) {
      hits[pattern.name] = matches.length
      total += matches.length
      out = out.replace(pattern.build(), `[REDACTED:${pattern.name}]`)
    }
  }
  return { text: out, hits, total }
}

function walkStrings(value: unknown, visit: (text: string) => void, depth = 0): void {
  if (depth > 32 || value === null || value === undefined) return
  if (typeof value === "string") {
    visit(value)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) walkStrings(item, visit, depth + 1)
    return
  }
  if (typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) walkStrings(item, visit, depth + 1)
  }
}

export interface SecretScanResult {
  /** Número de cadenas inspeccionadas. */
  scanned: number
  /** Total de coincidencias con forma de credencial. */
  hits: number
  /** Patrones distintos encontrados, ordenados. */
  kinds: string[]
}

/** Recorre un valor JSON y cuenta coincidencias con forma de credencial. */
export function scanForSecrets(value: unknown): SecretScanResult {
  const kinds = new Set<string>()
  let scanned = 0
  let hits = 0
  walkStrings(value, (text) => {
    scanned += 1
    for (const pattern of ATLAS_SECRET_PATTERNS) {
      const matches = text.match(pattern.build())
      if (matches && matches.length > 0) {
        kinds.add(pattern.name)
        hits += matches.length
      }
    }
  })
  return { scanned, hits, kinds: [...kinds].sort() }
}

/** Devuelve una copia del valor con todas las cadenas redactadas. */
export function redactValue<T>(value: T): { value: T; hits: number } {
  let hits = 0
  const transform = (input: unknown): unknown => {
    if (typeof input === "string") {
      const result = redactSecrets(input)
      hits += result.total
      return result.text
    }
    if (Array.isArray(input)) return input.map(transform)
    if (input && typeof input === "object") {
      const out: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(input as Record<string, unknown>)) out[key] = transform(item)
      return out
    }
    return input
  }
  return { value: transform(value) as T, hits }
}
