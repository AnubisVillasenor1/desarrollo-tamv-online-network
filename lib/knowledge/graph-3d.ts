// Layout y proyección puros para la constelación 3D del grafo público de
// conocimiento. Sin dependencias de DOM: el componente de canvas y las pruebas
// comparten exactamente la misma geometría.

export type KnowledgeGraphNode = {
  "@id": string
  "@type": string
  name?: string
  description?: string
  url?: string
  status?: string
  limitation?: string
  [key: string]: unknown
}

export type KnowledgeGraphRelation = KnowledgeGraphNode & {
  subject?: string
  predicate?: string
  object?: string
}

export type Graph3DCluster = {
  type: string
  color: string
  count: number
  center: { x: number; y: number; z: number }
}

export type Graph3DNode = {
  id: string
  type: string
  label: string
  x: number
  y: number
  z: number
  radius: number
  color: string
  clusterIndex: number
  phase: number
  degree: number
  angle: number
  orbit: number
  wobble: number
}

export type Graph3DEdge = {
  id: string
  source: string
  target: string
  predicate: string
}

export type Graph3DLayout = {
  nodes: Graph3DNode[]
  edges: Graph3DEdge[]
  clusters: Graph3DCluster[]
  truncated: number
}

export type Graph3DCamera = { rx: number; ry: number; zoom: number }
export type Graph3DViewport = { width: number; height: number }
export type Graph3DScreenNode = { id: string; sx: number; sy: number; screenRadius: number; depth: number }

export const KNOWLEDGE_TYPE_ORDER = [
  "tamv:Claim",
  "tamv:BibliographicRecord",
  "tamv:RepositoryRecord",
  "tamv:ExternalDiscoveryRecord",
  "tamv:HcuModel",
  "tamv:HcuAtom",
  "tamv:InternalSource",
  "tamv:ExternalReference",
] as const

export const KNOWLEDGE_TYPE_COLORS: Record<string, string> = {
  "tamv:Claim": "#6fe0d3",
  "tamv:BibliographicRecord": "#86baff",
  "tamv:RepositoryRecord": "#edca79",
  "tamv:ExternalDiscoveryRecord": "#e68eac",
  "tamv:HcuModel": "#b5a0f0",
  "tamv:HcuAtom": "#8bd1a6",
  "tamv:InternalSource": "#f0b18d",
  "tamv:ExternalReference": "#9fd8ff",
}

const FALLBACK_COLORS = ["#6fe0d3", "#86baff", "#edca79", "#e68eac", "#b5a0f0", "#8bd1a6", "#f0b18d", "#9fd8ff"]
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const CLUSTER_RADIUS = 252
const MAX_LAYOUT_NODES = 220

export function knowledgeTypeColor(type: string, index = 0): string {
  return KNOWLEDGE_TYPE_COLORS[type] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length]
}

export function knowledgeTypeRank(type: string): number {
  const index = (KNOWLEDGE_TYPE_ORDER as readonly string[]).indexOf(type)
  return index === -1 ? KNOWLEDGE_TYPE_ORDER.length : index
}

export function clampGraph3DZoom(zoom: number): number {
  return Math.min(2.6, Math.max(0.55, zoom))
}

export function cycleGraph3DNodeId(ids: string[], currentId: string | null, direction: 1 | -1): string | null {
  if (!ids.length) return null
  const currentIndex = currentId ? ids.indexOf(currentId) : -1
  if (currentIndex === -1) return direction > 0 ? ids[0] : ids[ids.length - 1]
  return ids[(currentIndex + direction + ids.length) % ids.length]
}

export function buildKnowledgeGraph3DLayout(
  nodes: KnowledgeGraphNode[],
  relations: KnowledgeGraphRelation[],
  options: { maxNodes?: number } = {},
): Graph3DLayout {
  const maxNodes = Math.max(1, options.maxNodes ?? MAX_LAYOUT_NODES)
  const nodeIds = new Set(nodes.map((node) => node["@id"]))
  const degree = new Map<string, number>()
  const validRelations = relations.filter((relation) => {
    const subject = relation.subject
    const object = relation.object
    if (!subject || !object || !nodeIds.has(subject) || !nodeIds.has(object)) return false
    degree.set(subject, (degree.get(subject) ?? 0) + 1)
    degree.set(object, (degree.get(object) ?? 0) + 1)
    return true
  })

  const ranked = [...nodes].sort((a, b) => {
    const typeDelta = knowledgeTypeRank(a["@type"]) - knowledgeTypeRank(b["@type"])
    if (typeDelta !== 0) return typeDelta
    const degreeDelta = (degree.get(b["@id"]) ?? 0) - (degree.get(a["@id"]) ?? 0)
    if (degreeDelta !== 0) return degreeDelta
    return String(a.name ?? a["@id"]).localeCompare(String(b.name ?? b["@id"]))
  })
  // Al recortar grafos grandes se conserva un presupuesto por tipo y se
  // eligen primero las relaciones de mayor grado con ambos extremos: si solo
  // se ordenara por tipo, el límite podría dejar fuera todos los destinos y
  // la constelación quedaría sin aristas o dominada por una sola capa.
  let selected: KnowledgeGraphNode[]
  if (ranked.length <= maxNodes) {
    selected = ranked
  } else {
    const typeCounts = new Map<string, number>()
    for (const node of nodes) typeCounts.set(node["@type"], (typeCounts.get(node["@type"]) ?? 0) + 1)
    const typeCap = new Map<string, number>()
    for (const [type, count] of typeCounts) {
      typeCap.set(type, Math.max(2, Math.ceil((maxNodes * count) / Math.max(1, nodes.length))))
    }
    const nodeById = new Map(nodes.map((node) => [node["@id"], node]))
    const chosen = new Set<string>()
    const chosenByType = new Map<string, number>()
    const canAdd = (node: KnowledgeGraphNode) =>
      chosen.size < maxNodes && (chosenByType.get(node["@type"]) ?? 0) < (typeCap.get(node["@type"]) ?? maxNodes)
    const add = (id: string) => {
      const node = nodeById.get(id)
      if (!node || chosen.has(id) || !canAdd(node)) return false
      chosen.add(id)
      chosenByType.set(node["@type"], (chosenByType.get(node["@type"]) ?? 0) + 1)
      return true
    }
    const orderedRelations = [...validRelations].sort((a, b) => {
      const scoreA = (degree.get(a.subject ?? "") ?? 0) + (degree.get(a.object ?? "") ?? 0)
      const scoreB = (degree.get(b.subject ?? "") ?? 0) + (degree.get(b.object ?? "") ?? 0)
      return scoreB - scoreA || String(a["@id"]).localeCompare(String(b["@id"]))
    })
    for (const relation of orderedRelations) {
      if (chosen.size >= maxNodes) break
      const subject = relation.subject ?? ""
      const object = relation.object ?? ""
      const subjectNode = nodeById.get(subject)
      const objectNode = nodeById.get(object)
      if (!subjectNode || !objectNode) continue
      const subjectNew = !chosen.has(subject)
      const objectNew = !chosen.has(object)
      const needed = (subjectNew ? 1 : 0) + (objectNew ? 1 : 0)
      if (chosen.size + needed > maxNodes) continue
      if (subjectNew && !canAdd(subjectNode)) continue
      if (objectNew && !canAdd(objectNode)) continue
      add(subject)
      add(object)
    }
    for (const node of ranked) {
      if (chosen.size >= maxNodes) break
      add(node["@id"])
    }
    selected = ranked.filter((node) => chosen.has(node["@id"]))
  }
  const truncated = ranked.length - selected.length

  const types: string[] = []
  for (const node of selected) {
    if (!types.includes(node["@type"])) types.push(node["@type"])
  }
  types.sort((a, b) => knowledgeTypeRank(a) - knowledgeTypeRank(b) || a.localeCompare(b))

  const clusterCount = Math.max(types.length, 1)
  const clusters: Graph3DCluster[] = types.map((type, index) => {
    const phi = Math.acos(-1 + (2 * index + 1) / clusterCount)
    const theta = Math.sqrt(clusterCount * Math.PI) * phi
    return {
      type,
      color: knowledgeTypeColor(type, index),
      count: 0,
      center: {
        x: CLUSTER_RADIUS * Math.sin(phi) * Math.cos(theta),
        y: CLUSTER_RADIUS * Math.cos(phi) * 0.72,
        z: CLUSTER_RADIUS * Math.sin(phi) * Math.sin(theta),
      },
    }
  })
  const clusterByType = new Map(clusters.map((cluster, index) => [cluster.type, { cluster, index }]))
  const localIndexByType = new Map<string, number>()

  const layoutNodes: Graph3DNode[] = selected.map((node, index) => {
    const entry = clusterByType.get(node["@type"]) ?? { cluster: clusters[0], index: 0 }
    const localIndex = localIndexByType.get(node["@type"]) ?? 0
    localIndexByType.set(node["@type"], localIndex + 1)
    entry.cluster.count += 1
    const orbit = 30 + (localIndex % 4) * 11
    const angle = localIndex * GOLDEN_ANGLE + entry.index * 0.7
    const nodeDegree = degree.get(node["@id"]) ?? 0
    return {
      id: node["@id"],
      type: node["@type"],
      label: String(node.name ?? node["@id"]),
      x: entry.cluster.center.x + Math.cos(angle) * orbit,
      y: entry.cluster.center.y + Math.sin(angle * 1.3) * orbit * 0.55,
      z: entry.cluster.center.z + Math.sin(angle) * orbit,
      radius: 4.2 + Math.min(nodeDegree, 10) * 0.55 + (node["@type"] === "tamv:Claim" ? 0.8 : 0),
      color: entry.cluster.color,
      clusterIndex: entry.index,
      phase: (index * 0.83) % (Math.PI * 2),
      degree: nodeDegree,
      angle,
      orbit,
      wobble: 0.6 + (localIndex % 4) * 0.18,
    }
  })

  const layoutIds = new Set(layoutNodes.map((node) => node.id))
  const edges: Graph3DEdge[] = validRelations
    .filter((relation) => layoutIds.has(relation.subject ?? "") && layoutIds.has(relation.object ?? ""))
    .map((relation) => ({
      id: relation["@id"],
      source: relation.subject ?? "",
      target: relation.object ?? "",
      predicate: relation.predicate ?? "",
    }))

  return { nodes: layoutNodes, edges, clusters, truncated }
}

export function projectGraph3DPoint(
  x: number,
  y: number,
  z: number,
  camera: Graph3DCamera,
  viewport: Graph3DViewport,
  radius = 0,
) {
  const sceneScale = Math.max(0.42, Math.min(viewport.width / 1100, viewport.height / 640, 1.1))
  const wx = x * sceneScale
  const wy = y * sceneScale
  const wz = z * sceneScale
  const cy = Math.cos(camera.ry)
  const sy = Math.sin(camera.ry)
  const ca = Math.cos(camera.rx)
  const sa = Math.sin(camera.rx)
  const x1 = wx * cy - wz * sy
  const z1 = wz * cy + wx * sy
  const y2 = wy * ca - z1 * sa
  const z2 = z1 * ca + wy * sa
  const fov = 760
  const perspective = fov / (fov + z2)
  return {
    x: viewport.width / 2 + x1 * perspective * camera.zoom,
    y: viewport.height / 2 + y2 * perspective * camera.zoom,
    depth: z2,
    perspective,
    radius: Math.max(1.2, radius * sceneScale * perspective * camera.zoom),
  }
}

export function pickGraph3DNode(screenNodes: Graph3DScreenNode[], point: { x: number; y: number }): string | null {
  let closest: Graph3DScreenNode | null = null
  let closestDistance = Number.POSITIVE_INFINITY
  for (const node of screenNodes) {
    const distance = Math.hypot(node.sx - point.x, node.sy - point.y)
    const threshold = Math.max(11, node.screenRadius + 6)
    if (distance <= threshold && distance < closestDistance) {
      closest = node
      closestDistance = distance
    }
  }
  return closest?.id ?? null
}
