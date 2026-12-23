export type TrkiStatus = "specified" | "partial" | "implemented" | "not_implemented";

export interface TrkiSubsystem {
  id: string; // S01..S24
  name: string;
  federation: "F1"|"F2"|"F3"|"F4"|"F5"|"F6"|"F7";
  plane: "identity-governance"|"knowledge-data"|"intelligence-crypto"|"federation-operation";
  responsibility: string;
  status: TrkiStatus;
  tamvMapping: string; // existing TAMV surface or "none"
}

export const TRKI_FEDERATIONS = [
  { id: "F1", name: "Identidad/Gobernanza", focus: "identity, policy, audit, safety" },
  { id: "F2", name: "Catálogo/Citas", focus: "catalog, documents, citations" },
  { id: "F3", name: "Bóveda/Ledger/Datos", focus: "files, datasets, bookpi/msr storage" },
  { id: "F4", name: "Conocimiento/IA", focus: "knowledge graph, vectors, Isabella research" },
  { id: "F5", name: "Colaboración/Privacidad", focus: "groups, collections, consent, review" },
  { id: "F6", name: "Analítica/Integridad", focus: "analytics, integrity monitoring" },
  { id: "F7", name: "Federación/Sync/Export", focus: "federation gateway, island mode, export" },
] as const;

export const TRKI_SUBSYSTEMS: TrkiSubsystem[] = [
  { id:"S01", name:"Identity", federation:"F1", plane:"identity-governance", responsibility:"OAuth2/OIDC/MFA/autorización", status:"partial", tamvMapping:"auth/session routes + lib/auth/* (no OIDC/PKCE TRKI completo)" },
  { id:"S02", name:"Research Catalog", federation:"F2", plane:"knowledge-data", responsibility:"Catálogo científico/búsqueda", status:"specified", tamvMapping:"none (contrato TRKI)" },
  { id:"S03", name:"Document Engine", federation:"F2", plane:"knowledge-data", responsibility:"Documentos/versionado/metadatos", status:"partial", tamvMapping:"lib/content/* + app routes documentales existentes (no TRKI schema)" },
  { id:"S04", name:"File Vault", federation:"F3", plane:"knowledge-data", responsibility:"Archivos/integridad/versionado", status:"partial", tamvMapping:"storage/upload routes existentes; sin vault TRKI completo" },
  { id:"S05", name:"Knowledge Graph", federation:"F4", plane:"knowledge-data", responsibility:"Relaciones semánticas/evidencia", status:"specified", tamvMapping:"none" },
  { id:"S06", name:"Groups", federation:"F5", plane:"federation-operation", responsibility:"Colaboración/roles", status:"partial", tamvMapping:"lib/groups/*, app/api/groups" },
  { id:"S07", name:"Collections", federation:"F5", plane:"federation-operation", responsibility:"Colecciones jerárquicas", status:"specified", tamvMapping:"none" },
  { id:"S08", name:"Citation Engine", federation:"F2", plane:"knowledge-data", responsibility:"DOI/CSL/citas", status:"specified", tamvMapping:"none" },
  { id:"S09", name:"Research Analytics", federation:"F6", plane:"federation-operation", responsibility:"Métricas/impacto", status:"partial", tamvMapping:"lib/observability/* (genérico, no research analytics)" },
  { id:"S10", name:"Isabella Research Intelligence", federation:"F4", plane:"intelligence-crypto", responsibility:"Análisis/verificación documental asistida", status:"partial", tamvMapping:"lib/isabella/* (cognitive/mission/HAAL) - sin verificación documental conectada" },
  { id:"S11", name:"Federation Gateway", federation:"F7", plane:"federation-operation", responsibility:"Conectores externos científicos", status:"specified", tamvMapping:"none" },
  { id:"S12", name:"LATAMV Governance", federation:"F1", plane:"identity-governance", responsibility:"GOV controls/auditoría", status:"partial", tamvMapping:"lib/governance/*, lib/audit/*, policy/gates" },
  { id:"S13", name:"Watermark Engine (TAMV-IW)", federation:"F1", plane:"intelligence-crypto", responsibility:"Marca de agua/identificación de artefactos", status:"specified", tamvMapping:"none (no implementar esteganografía engañosa)" },
  { id:"S14", name:"Crypto Signer", federation:"F1", plane:"intelligence-crypto", responsibility:"Firmas/integridad (Ed25519/SHA-256/512 según caso)", status:"partial", tamvMapping:"lib/security/*, scripts/secure-envelope, docs crypto" },
  { id:"S15", name:"Policy Gate CROWN", federation:"F1", plane:"identity-governance", responsibility:"Fail-closed allow=identity×authority×policy×evidence×safety", status:"partial", tamvMapping:"lib/governance/crown.ts, policy gates, HAAL policy" },
  { id:"S16", name:"BookPI Ledger", federation:"F3", plane:"identity-governance", responsibility:"Append-only hash-chained evidence", status:"partial", tamvMapping:"lib/ledger/*, lib/bookpi/*, mission/HAAL journals" },
  { id:"S17", name:"MSR v2 Receipts", federation:"F3", plane:"identity-governance", responsibility:"Recibos/federación de evidencia", status:"partial", tamvMapping:"lib/msr/*, services/msr-*, migrations 0061/0062" },
  { id:"S18", name:"Vector Indexer", federation:"F4", plane:"knowledge-data", responsibility:"Embeddings/indexación semántica", status:"specified", tamvMapping:"none (pgvector no integrado)" },
  { id:"S19", name:"Semantic Matcher", federation:"F4", plane:"intelligence-crypto", responsibility:"Deduplicación/contradicciones", status:"specified", tamvMapping:"none" },
  { id:"S20", name:"Provenance Chain", federation:"F3", plane:"knowledge-data", responsibility:"Linaje de metadatos/transformaciones", status:"partial", tamvMapping:"provenance docs + evidence/hash chains parciales" },
  { id:"S21", name:"Island Mode Sync", federation:"F7", plane:"federation-operation", responsibility:"Offline-first/reconciliación", status:"specified", tamvMapping:"docs/roadmap; no runtime" },
  { id:"S22", name:"Edge Core Bridge", federation:"F7", plane:"federation-operation", responsibility:"Telemetría nodos edge F1-F7", status:"specified", tamvMapping:"edge/edge-core, edge/msr-f (parcial, no telemetría TRKI)" },
  { id:"S23", name:"License Enforcer", federation:"F1", plane:"identity-governance", responsibility:"Cumplimiento licencia triple híbrida", status:"partial", tamvMapping:"LICENSE/NOTICE/docs; no enforcer runtime" },
  { id:"S24", name:"Incident TIME UP", federation:"F1", plane:"identity-governance", responsibility:"Protocolo de incidente/autocontención", status:"specified", tamvMapping:"docs/ops/time-up; no runtime autónomo" },
];

export function buildTrkiContract() {
  const counts = TRKI_SUBSYSTEMS.reduce((acc, s) => { acc[s.status] = (acc[s.status]||0)+1; return acc; }, {} as Record<string, number>);
  return {
    schema: "tamv.trki.contract.v1",
    status: "specified",
    version: "2.2.0-spec",
    date: "2026-12-22",
    note: "Contrato de consolidación TRKI para TAMV. Especificación y mapeo honesto: no implica implementación completa ni despliegue productivo. La capa HyperCore es transversal (optimización gobernada), no autoridad.",
    principles: [
      "SPECIFIED != IMPLEMENTED != TESTED != INTEGRATED != DEPLOYED != CERTIFIED",
      "HyperCore acelera; CROWN autoriza; Veritas verifica; BookPI registra.",
      "Fail-closed ante identidad/política/evidencia/verificador ausente.",
      "No afirmar soporte criptográfico sin implementación/verificación real.",
    ],
    federations: TRKI_FEDERATIONS,
    hypercore: {
      role: "transversal-execution-layer",
      notSubsystem: true,
      requiredOrder: ["authn","tenant+scopes","crown","consent","risk","hypercore_mode","authorized_cache","retrieval","execution_cpu_gpu","veritas","final_authz","bookpi_msr_receipt","delivery"],
      computePolicy: { cpu: "orchestration/governance/audit/db/api/cache/light tasks", gpu_nvidia: "heavy ML/tensor/multimodal when measured and integrated", apple_silicon: "local dev/light tests only" }
    },
    subsystems: TRKI_SUBSYSTEMS,
    summary: { total: TRKI_SUBSYSTEMS.length, byStatus: counts }
  };
}
