/**
 * Capa de "Pulso" del mapa HCU: eventos reales de TAMV y del proyecto de la
 * persona, anclados a nodos del grafo.
 *
 * Módulo puro (sin navegador, base de datos ni red) para poder probarse en Node.
 * Principios de honestidad:
 *  - un evento sólo se ancla de forma "explicit" cuando el registro de origen
 *    nombra el átomo (choques, ejecuciones, edición de átomos propios);
 *  - el anclaje "keyword" es una heurística léxica y se etiqueta como tal;
 *  - un evento sin coincidencia queda "none": se lista, pero no se dibuja en el
 *    mapa ni se le inventa una posición;
 *  - el calor visual indica actividad registrada reciente, no impacto ni causalidad.
 */

export type HcuActivitySource = "tamv" | "project"

export type HcuActivityKind =
  | "publication" // propuesta publicada
  | "research" // proyecto de investigación público
  | "forum" // conversación pública del foro
  | "model" // átomo/relación del modelo HCU creado o actualizado
  | "proposal" // evento del ciclo editorial de la propuesta propia
  | "simulation" // ejecución HCU propia
  | "shock" // choque HCU propio

export type HcuActivityEvent = {
  id: string
  source: HcuActivitySource
  kind: HcuActivityKind
  /** Marca temporal ISO-8601. */
  at: string
  titleEs: string
  titleEn: string
  /** Texto adicional usado sólo para el anclaje léxico (no se muestra). */
  hint?: string
  /** Ruta interna a la que lleva el evento. Nunca una URL externa. */
  href?: string
  /** Ids de átomos nombrados por el registro de origen (sin prefijo de perfil). */
  atomIds?: string[]
  /** Proyecto propio al que pertenece (id de propuesta). */
  projectId?: string
  /** Peso relativo 0.2–3 para el calor visual. */
  weight?: number
}

export type HcuAnchorKind = "explicit" | "keyword" | "none"

export type HcuAnchoredEvent = HcuActivityEvent & {
  timeMs: number
  anchor: HcuAnchorKind
  /** Id de nodo en el grafo mostrado (con prefijo de perfil) o "". */
  atomId: string
  domainId: string
  /** Número de términos compartidos (sólo anclaje léxico). */
  score: number
}

export type AnchorGraph = {
  domains: Array<{ id: string; nameEs: string; nameEn: string; descriptionEs?: string; descriptionEn?: string }>
  atoms: Array<{ id: string; domainId: string; nameEs: string; nameEn: string; descriptionEs?: string; descriptionEn?: string }>
}

const STOPWORDS = new Set([
  "para", "como", "con", "del", "las", "los", "una", "uno", "unos", "unas", "por", "que", "sus", "este", "esta", "esto", "entre", "sobre",
  "desde", "hacia", "hasta", "sin", "ante", "bajo", "tras", "mas", "pero", "sino", "also", "the", "and", "for", "with", "from", "into",
  "that", "this", "these", "those", "over", "under", "about", "their", "your", "are", "was", "were", "has", "have", "not", "but",
])

export function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

export function tokenize(value: string): string[] {
  const seen = new Set<string>()
  for (const raw of normalizeText(value).split(/[^a-z0-9]+/)) {
    if (raw.length < 4 || STOPWORDS.has(raw)) continue
    // Raíz tosca para que "ciberseguridad"/"ciberseguridades" y plurales coincidan.
    seen.add(raw.length > 6 ? raw.slice(0, raw.length - 1) : raw)
  }
  return [...seen]
}

function overlap(eventTokens: string[], target: Set<string>): number {
  let count = 0
  for (const token of eventTokens) if (target.has(token)) count += 1
  return count
}

const PROFILE_PREFIXES = ["public:", "federation:"]

/** Quita el prefijo de perfil ("public:", "federation:") de un id de nodo. */
export function rawNodeId(id: string): string {
  for (const prefix of PROFILE_PREFIXES) if (id.startsWith(prefix)) return id.slice(prefix.length)
  return id
}

export function anchorEvents(events: readonly HcuActivityEvent[], graph: AnchorGraph): HcuAnchoredEvent[] {
  const atomsByRaw = new Map<string, Array<AnchorGraph["atoms"][number]>>()
  for (const atom of graph.atoms) {
    const raw = rawNodeId(atom.id)
    const list = atomsByRaw.get(raw) ?? []
    list.push(atom)
    atomsByRaw.set(raw, list)
  }
  const atomTokens = graph.atoms.map((atom) => ({
    atom,
    name: new Set(tokenize(`${atom.nameEs} ${atom.nameEn}`)),
    description: new Set(tokenize(`${atom.descriptionEs ?? ""} ${atom.descriptionEn ?? ""}`)),
  }))
  const domainTokens = graph.domains.map((domain) => ({
    domain,
    name: new Set(tokenize(`${domain.nameEs} ${domain.nameEn}`)),
    description: new Set(tokenize(`${domain.descriptionEs ?? ""} ${domain.descriptionEn ?? ""}`)),
  }))

  const result: HcuAnchoredEvent[] = []
  for (const event of events) {
    const timeMs = Date.parse(event.at)
    if (!Number.isFinite(timeMs)) continue

    let anchored: Pick<HcuAnchoredEvent, "anchor" | "atomId" | "domainId" | "score"> = { anchor: "none", atomId: "", domainId: "", score: 0 }

    const explicit = (event.atomIds ?? []).flatMap((id) => atomsByRaw.get(rawNodeId(id)) ?? [])
    if (explicit.length > 0) {
      // Si el id existe en ambos perfiles, gana el grafo público (dato de la base).
      const chosen = explicit.find((atom) => atom.id.startsWith("public:")) ?? explicit[0]
      anchored = { anchor: "explicit", atomId: chosen.id, domainId: chosen.domainId, score: 0 }
    } else {
      const tokens = tokenize(`${event.titleEs} ${event.titleEn} ${event.hint ?? ""}`)
      if (tokens.length > 0) {
        let best: { atomId: string; domainId: string; score: number } | null = null
        for (const entry of atomTokens) {
          const score = overlap(tokens, entry.name) * 2 + overlap(tokens, entry.description)
          if (score < 2) continue
          if (!best || score > best.score || (score === best.score && entry.atom.id < best.atomId)) {
            best = { atomId: entry.atom.id, domainId: entry.atom.domainId, score }
          }
        }
        if (best) {
          anchored = { anchor: "keyword", atomId: best.atomId, domainId: best.domainId, score: best.score }
        } else {
          let bestDomain: { domainId: string; score: number } | null = null
          for (const entry of domainTokens) {
            const score = overlap(tokens, entry.name) * 2 + overlap(tokens, entry.description)
            if (score < 2) continue
            if (!bestDomain || score > bestDomain.score || (score === bestDomain.score && entry.domain.id < bestDomain.domainId)) {
              bestDomain = { domainId: entry.domain.id, score }
            }
          }
          if (bestDomain) anchored = { anchor: "keyword", atomId: "", domainId: bestDomain.domainId, score: bestDomain.score }
        }
      }
    }
    result.push({ ...event, timeMs, ...anchored })
  }
  return result.sort((left, right) => left.timeMs - right.timeMs || left.id.localeCompare(right.id))
}

export type HeatEntry = { heat: number; count: number; lastMs: number; projectHeat: number; tamvHeat: number }

/**
 * Calor por nodo con decaimiento exponencial. Sólo cuentan los eventos ya
 * ocurridos respecto de `cursorMs` y dentro de `windowMs`. Si hay un atomId, el
 * calor va al átomo; si sólo hay dominio, al dominio.
 */
export function heatByNode(
  events: readonly HcuAnchoredEvent[],
  cursorMs: number,
  options: { windowMs: number; halfLifeMs?: number } = { windowMs: 90 * 86_400_000 },
): Map<string, HeatEntry> {
  const halfLife = options.halfLifeMs ?? Math.max(86_400_000, options.windowMs / 4)
  const heat = new Map<string, HeatEntry>()
  for (const event of events) {
    if (event.anchor === "none") continue
    if (event.timeMs > cursorMs || event.timeMs < cursorMs - options.windowMs) continue
    const key = event.atomId || event.domainId
    if (!key) continue
    const age = cursorMs - event.timeMs
    const value = (event.weight ?? 1) * Math.pow(0.5, age / halfLife)
    const entry = heat.get(key) ?? { heat: 0, count: 0, lastMs: 0, projectHeat: 0, tamvHeat: 0 }
    entry.heat += value
    entry.count += 1
    entry.lastMs = Math.max(entry.lastMs, event.timeMs)
    if (event.source === "project") entry.projectHeat += value
    else entry.tamvHeat += value
    heat.set(key, entry)
  }
  return heat
}

export type TimelineBucket = { startMs: number; endMs: number; tamv: number; project: number }

/** Histograma de actividad para el control de línea de tiempo. */
export function timelineBuckets(events: readonly HcuActivityEvent[], startMs: number, endMs: number, buckets = 36): TimelineBucket[] {
  const count = Math.max(1, Math.trunc(buckets))
  const span = Math.max(1, endMs - startMs)
  const width = span / count
  const result: TimelineBucket[] = Array.from({ length: count }, (_, index) => ({ startMs: startMs + index * width, endMs: startMs + (index + 1) * width, tamv: 0, project: 0 }))
  for (const event of events) {
    const timeMs = Date.parse(event.at)
    if (!Number.isFinite(timeMs) || timeMs < startMs || timeMs > endMs) continue
    const index = Math.min(count - 1, Math.floor((timeMs - startMs) / width))
    if (event.source === "project") result[index].project += 1
    else result[index].tamv += 1
  }
  return result
}

export const HCU_WINDOWS = [
  { id: "30d", days: 30, es: "30 días", en: "30 days" },
  { id: "90d", days: 90, es: "90 días", en: "90 days" },
  { id: "365d", days: 365, es: "1 año", en: "1 year" },
] as const
export type HcuWindowId = (typeof HCU_WINDOWS)[number]["id"]

/** Posición del cursor (0–1) → instante dentro de [now − window, now]. */
export function cursorToMs(fraction: number, nowMs: number, windowMs: number): number {
  const bounded = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 1))
  return nowMs - windowMs + bounded * windowMs
}

const SAFE_HREF = /^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/?#[\]]*$/

/** Sólo rutas internas; rechaza esquemas, "//" y barras invertidas. */
export function safeInternalHref(value: string | undefined): string | undefined {
  if (!value || value.startsWith("//") || value.includes("\\") || !SAFE_HREF.test(value)) return undefined
  return value
}

export const HCU_ACTIVITY_LIMITS = { events: 200, titleLength: 160 } as const

/** Normaliza y acota eventos recibidos (de la API) antes de usarlos en la interfaz. */
export function sanitizeActivityEvents(input: unknown): HcuActivityEvent[] {
  if (!Array.isArray(input)) return []
  const kinds = new Set<HcuActivityKind>(["publication", "research", "forum", "model", "proposal", "simulation", "shock"])
  const out: HcuActivityEvent[] = []
  for (const raw of input.slice(0, HCU_ACTIVITY_LIMITS.events)) {
    if (!raw || typeof raw !== "object") continue
    const item = raw as Record<string, unknown>
    const id = typeof item.id === "string" ? item.id.slice(0, 120) : ""
    const at = typeof item.at === "string" ? item.at : ""
    const titleEs = typeof item.titleEs === "string" ? item.titleEs.slice(0, HCU_ACTIVITY_LIMITS.titleLength) : ""
    const titleEn = typeof item.titleEn === "string" ? item.titleEn.slice(0, HCU_ACTIVITY_LIMITS.titleLength) : titleEs
    if (!id || !Number.isFinite(Date.parse(at)) || !titleEs) continue
    if (item.source !== "tamv" && item.source !== "project") continue
    if (typeof item.kind !== "string" || !kinds.has(item.kind as HcuActivityKind)) continue
    const weight = typeof item.weight === "number" && Number.isFinite(item.weight) ? Math.min(3, Math.max(0.2, item.weight)) : 1
    out.push({
      id,
      source: item.source,
      kind: item.kind as HcuActivityKind,
      at,
      titleEs,
      titleEn,
      hint: typeof item.hint === "string" ? item.hint.slice(0, 400) : undefined,
      href: safeInternalHref(typeof item.href === "string" ? item.href : undefined),
      atomIds: Array.isArray(item.atomIds) ? item.atomIds.filter((value): value is string => typeof value === "string").slice(0, 8).map((value) => value.slice(0, 120)) : undefined,
      projectId: typeof item.projectId === "string" ? item.projectId.slice(0, 120) : undefined,
      weight,
    })
  }
  return out
}

/** Hash estable de texto → [0, 1). Sirve para dar a cada evento un ángulo propio. */
export function unitHash(text: string): number {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 100000) / 100000
}