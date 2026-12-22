/**
 * Grafo de relaciones del atlas vivo.
 *
 * Absorbe la capa `relate.ts` de `tamv-core-atlas`: construye aristas
 * ponderadas entre nodos por etiquetas y stack compartidos, con umbral para
 * evitar ruido. El resultado es determinista (orden estable).
 */

export const ATLAS_RELATE_SCHEMA = "tamv-atlas-relations/v1" as const
export const ATLAS_EDGE_THRESHOLD = 2
const TAG_WEIGHT = 2
const STACK_WEIGHT = 1
const MAX_EDGE_REASONS = 10

export interface AtlasRelateNode {
  id: string
  label: string
  category: string
  tags?: readonly string[]
  stack?: readonly string[]
}

export interface AtlasRelationEdge {
  from: string
  to: string
  type: "related"
  weight: number
  reasons: string[]
}

export interface AtlasRelationGraph {
  schema: typeof ATLAS_RELATE_SCHEMA
  threshold: number
  nodes: Array<{ id: string; label: string; category: string }>
  edges: AtlasRelationEdge[]
}

function lowerSet(values: readonly string[] | undefined): Set<string> {
  return new Set((values ?? []).map((value) => value.toLowerCase()))
}

export function buildRelationGraph(
  nodes: readonly AtlasRelateNode[],
  threshold: number = ATLAS_EDGE_THRESHOLD,
): AtlasRelationGraph {
  const outNodes = nodes.map((node) => ({ id: node.id, label: node.label, category: node.category }))
  const edges: AtlasRelationEdge[] = []

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const left = nodes[i]
      const right = nodes[j]
      const leftTags = lowerSet(left.tags)
      const rightTags = lowerSet(right.tags)
      const sharedTags = [...leftTags].filter((tag) => rightTags.has(tag)).sort()
      const leftStack = lowerSet(left.stack)
      const rightStack = lowerSet(right.stack)
      const sharedStack = [...leftStack].filter((item) => rightStack.has(item)).sort()
      const weight = sharedTags.length * TAG_WEIGHT + sharedStack.length * STACK_WEIGHT
      if (weight >= threshold) {
        edges.push({
          from: left.id,
          to: right.id,
          type: "related",
          weight,
          reasons: [
            ...sharedTags.map((tag) => `tag:${tag}`),
            ...sharedStack.map((item) => `stack:${item}`),
          ].slice(0, MAX_EDGE_REASONS),
        })
      }
    }
  }

  edges.sort((left, right) => right.weight - left.weight || left.from.localeCompare(right.from) || left.to.localeCompare(right.to))

  return { schema: ATLAS_RELATE_SCHEMA, threshold, nodes: outNodes, edges }
}

/** Valida que toda arista apunte a nodos declarados y que los ids no se repitan. */
export function validateRelationGraph(graph: AtlasRelationGraph): string[] {
  const errors: string[] = []
  if (graph.schema !== ATLAS_RELATE_SCHEMA) errors.push(`relate: schema inesperado (${String(graph.schema)}).`)
  const ids = new Set<string>()
  for (const node of graph.nodes ?? []) {
    if (ids.has(node.id)) errors.push(`relate: nodo duplicado (${node.id}).`)
    ids.add(node.id)
  }
  for (const edge of graph.edges ?? []) {
    if (!ids.has(edge.from)) errors.push(`relate: arista con origen inexistente (${edge.from}).`)
    if (!ids.has(edge.to)) errors.push(`relate: arista con destino inexistente (${edge.to}).`)
    if (!Number.isInteger(edge.weight) || edge.weight < graph.threshold) {
      errors.push(`relate: arista bajo el umbral (${edge.from} → ${edge.to}).`)
    }
  }
  return errors
}
