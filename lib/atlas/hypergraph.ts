/**
 * Atlas Cognitivo — hipergrafo validable (cierre del parcial e2e local).
 * Hiperaristas dirigidas entre dominios con supuestos y límites de
 * evidencia explícitos; validación determinista y recorrido BFS.
 * Nada aquí afirma evidencia empírica: cada hiperarista declara su límite.
 */
export interface HyperNode { id: string; label: string; domain: string }
export interface HyperEdge {
  id: string; from: string[]; to: string[]; relation: string;
  assumption: string; evidenceLimit: string;
}
export interface Hypergraph { schema: "tamv-atlas-hypergraph/v1"; nodes: HyperNode[]; edges: HyperEdge[] }

export const ATLAS_COGNITIVO_GRAPH: Hypergraph = {
  schema: "tamv-atlas-hypergraph/v1",
  nodes: [
    { id: "gobernanza", label: "Gobernanza LATAMV", domain: "gobernanza" },
    { id: "isabella", label: "Isabella Villaseñor AI", domain: "runtime" },
    { id: "bookpi", label: "BookPI / MSR", domain: "evidencia" },
    { id: "foro", label: "Comunidad y foro", domain: "comunidad" },
    { id: "utamv", label: "UTAMV (academia y ciencia abierta)", domain: "educacion" },
    { id: "rdm", label: "RDM Digital Hub Nodo Cero", domain: "territorio" },
    { id: "nexus", label: "Nexus (7 federaciones)", domain: "federacion" },
  ],
  edges: [
    { id: "e-gob-isa", from: ["gobernanza"], to: ["isabella"], relation: "gobierna", assumption: "políticas fail-closed vigentes", evidenceLimit: "sin certificación externa" },
    { id: "e-isa-bookpi", from: ["isabella"], to: ["bookpi"], relation: "registra evidencia en", assumption: "ledger local verificable", evidenceLimit: "sin anclaje externo con sello de tiempo" },
    { id: "e-foro-nexus", from: ["foro"], to: ["nexus"], relation: "alimenta", assumption: "participación comunitaria real", evidenceLimit: "presencia multiusuario no operativa" },
    { id: "e-utamv-rdm", from: ["utamv", "rdm"], to: ["foro"], relation: "convoca en", assumption: "UTAMV sin RVOE, academia abierta", evidenceLimit: "sin títulos ni cédulas estatales" },
    { id: "e-nexus-gob", from: ["nexus"], to: ["gobernanza"], relation: "se federa bajo", assumption: "modelo heptafederado de 7 federaciones", evidenceLimit: "federación distribuida no desplegada" },
  ],
};

export function validateHypergraph(graph: Hypergraph): string[] {
  const errors: string[] = [];
  if (graph.schema !== "tamv-atlas-hypergraph/v1") errors.push("schema inesperado");
  const ids = new Set<string>();
  for (const node of graph.nodes) {
    if (ids.has(node.id)) errors.push(`nodo duplicado: ${node.id}`);
    ids.add(node.id);
    if (!node.label.trim() || !node.domain.trim()) errors.push(`nodo incompleto: ${node.id}`);
  }
  const edgeIds = new Set<string>();
  for (const edge of graph.edges) {
    if (edgeIds.has(edge.id)) errors.push(`hiperarista duplicada: ${edge.id}`);
    edgeIds.add(edge.id);
    if (!edge.from.length || !edge.to.length) errors.push(`hiperarista vacía: ${edge.id}`);
    for (const ref of [...edge.from, ...edge.to]) if (!ids.has(ref)) errors.push(`referencia inexistente ${ref} en ${edge.id}`);
    if (!edge.assumption.trim()) errors.push(`sin supuesto explícito: ${edge.id}`);
    if (!edge.evidenceLimit.trim()) errors.push(`sin límite de evidencia: ${edge.id}`);
  }
  return errors;
}

export function reachableFrom(graph: Hypergraph, start: string, maxDepth = 4): string[] {
  const seen = new Set<string>([start]);
  let frontier = [start];
  for (let depth = 0; depth < maxDepth && frontier.length; depth += 1) {
    const next: string[] = [];
    for (const edge of graph.edges) {
      if (edge.from.some((f) => frontier.includes(f))) {
        for (const target of edge.to) if (!seen.has(target)) { seen.add(target); next.push(target); }
      }
    }
    frontier = next;
  }
  return [...seen].sort();
}

export function hypergraphSummary(graph: Hypergraph = ATLAS_COGNITIVO_GRAPH) {
  return {
    schema: graph.schema, nodes: graph.nodes.length, hyperedges: graph.edges.length,
    errors: validateHypergraph(graph),
    note: "Hipergrafo declarativo validado localmente; no prueba evidencia empírica ni despliegue.",
  };
}
