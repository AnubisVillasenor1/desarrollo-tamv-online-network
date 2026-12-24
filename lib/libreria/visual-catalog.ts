/**
 * Reconciliación entre el catálogo visual documental de 24 activos
 * (`01_CATALOGO_MAESTRO_24_ACTIVOS_VISUALES_Y_MANIFIESTO_PROCEDENCIA`) y el
 * catálogo visual ya renderizable del repositorio (`lib/visuals/catalog.ts`).
 *
 * Límites honestos:
 * - No genera, renderiza ni registra obras nuevas.
 * - Los 24 activos documentales son inventario de procedencia en estado
 *   `documented_not_rendered`; no se declaran implementados ni sustituyen al
 *   catálogo existente de videos, placas, grafos y mapas mentales.
 * - `operationalVerification: "UNVERIFIED"`.
 */

import { videos, plates, graphs, mindMaps } from "../visuals/catalog.ts";
import { canonicalDigest } from "../governance/canonical-json.ts";

export const VISUAL_CATALOG_RECONCILIATION_SCHEMA = "TAMV-VISUAL-CATALOG-RECONCILIATION-V1" as const;
export const DOCUMENTARY_VISUAL_SOURCE_ID = "01_CATALOGO_MAESTRO_24_ACTIVOS_VISUALES_Y_MANIFIESTO_PROCEDENCIA.txt" as const;

export const VISUAL_LIBRARY_LIMITS = {
  operationalVerification: "UNVERIFIED",
  rendersAssets: false,
  createsAssets: false,
  grantsIntellectualProperty: false,
  certifiesProvenance: false,
  thirdPartyAssetsIncluded: false,
} as const;

export type DocumentaryVisualBlock = "A" | "B" | "C";

export interface DocumentaryVisualAsset {
  readonly code: string;
  readonly ord: number;
  readonly block: DocumentaryVisualBlock;
  readonly name: string;
  readonly status: "documented_not_rendered";
  readonly operationalVerification: "UNVERIFIED";
}

function asset(
  ord: number,
  block: DocumentaryVisualBlock,
  code: string,
  name: string,
): DocumentaryVisualAsset {
  return { code, ord, block, name, status: "documented_not_rendered", operationalVerification: "UNVERIFIED" };
}

export const DOCUMENTARY_VISUAL_ASSETS: readonly DocumentaryVisualAsset[] = [
  // Bloque A: TAMV Online Network y malla heptafederada (8)
  asset(1, "A", "TAMV-VEC-001", "Núcleo de malla soberana heptagonal"),
  asset(2, "A", "TAMV-BAD-002", "Suite de identidad científica soberana"),
  asset(3, "A", "TAMV-CRD-003", "Tarjeta de certificado raíz soberano CROWN"),
  asset(4, "A", "TAMV-CRD-004", "Contenedor de identidad persistente BookPI"),
  asset(5, "A", "TAMV-CRD-005", "Activo de atestación del Tribunal Jurídico Global"),
  asset(6, "A", "TAMV-CRD-006", "Tarjeta de interfaz del Protocol Gateway transnacional"),
  asset(7, "A", "TAMV-CRD-007", "Pizarra maestra del ciclo de vida (LCM)"),
  asset(8, "A", "TAMV-SYS-008", "Esquema de elevación arquitectónica de Nodo Cero"),
  // Bloque B: Isabella Cero / Isabella Villaseñor AI (8)
  asset(9, "B", "ISA-EMB-001", "Emblema primario «Time To Wake Up»"),
  asset(10, "B", "ISA-NOD-002", "Mapa de arquitectura del runtime pentanodal"),
  asset(11, "B", "ISA-PIP-003", "Pipeline de ingesta y preprocesamiento cognitivo (L01-L03)"),
  asset(12, "B", "ISA-PIP-004", "Pipeline de destilación semántica y mapeo de grafo (L04-L07)"),
  asset(13, "B", "ISA-PIP-005", "Pipeline de motor de inferencia y núcleo de verificación (L08-L10)"),
  asset(14, "B", "ISA-PIP-006", "Pipeline de salida y despliegue soberano (L11-L14)"),
  asset(15, "B", "ISA-SIG-007", "Sello de firma vectorial cognitiva de Isabella"),
  asset(16, "B", "ISA-LOG-008", "Interfaz monolítica cognitiva unificada"),
  // Bloque C: líneas de producto y extensiones académicas (8)
  asset(17, "C", "APL-PAG-001", "Lienzo maestro de audio de Play & Go"),
  asset(18, "C", "APL-PAG-002", "Consola de control DSP Tone.js de Play & Go"),
  asset(19, "C", "APL-XCL-001", "Insignia núcleo de XTRIME VIP CLUB / Xclusive"),
  asset(20, "C", "APL-XCL-002", "Tarjeta de soberanía y privacidad ARCO de XTRIME"),
  asset(21, "C", "APL-XCL-003", "Llave criptográfica de membresía VIP de XTRIME"),
  asset(22, "C", "APL-HUB-001", "Elevación del Centro de Innovación RDM Digital Hub"),
  asset(23, "C", "APL-HUB-002", "Topografía de red de UTAMV Campus Online"),
  asset(24, "C", "APL-HUB-003", "Plano maestro del ecosistema soberano"),
];

export function findDocumentaryVisualAsset(code: string): DocumentaryVisualAsset {
  const found = DOCUMENTARY_VISUAL_ASSETS.find((item) => item.code === code);
  if (!found) throw new Error(`visual-catalog: activo documental no registrado ${String(code).slice(0, 80)}`);
  return found;
}

export function listDocumentaryVisualAssets(block?: DocumentaryVisualBlock): readonly DocumentaryVisualAsset[] {
  if (block === undefined) return DOCUMENTARY_VISUAL_ASSETS;
  if (block !== "A" && block !== "B" && block !== "C") {
    throw new Error("visual-catalog: bloque documental inválido");
  }
  return DOCUMENTARY_VISUAL_ASSETS.filter((item) => item.block === block);
}

export interface VisualCatalogReconciliation {
  schema: typeof VISUAL_CATALOG_RECONCILIATION_SCHEMA;
  documentarySource: typeof DOCUMENTARY_VISUAL_SOURCE_ID;
  documentaryAssets: number;
  documentaryByBlock: Record<DocumentaryVisualBlock, number>;
  existingCatalog: {
    videos: number;
    plates: number;
    graphs: number;
    mindMaps: number;
    total: number;
    sources: readonly string[];
  };
  overlapCount: number;
  separateCatalogs: true;
  coherent: boolean;
  issues: string[];
  digest: string;
  limits: typeof VISUAL_LIBRARY_LIMITS;
}

/**
 * Contrasta ambos catálogos sin fusionarlos. Un desacuerdo de conteos o un
 * identificador compartido marcan `coherent: false`; nunca se inventan activos
 * para cuadrar cifras.
 */
export function reconcileVisualCatalog(): VisualCatalogReconciliation {
  const documentaryByBlock: Record<DocumentaryVisualBlock, number> = { A: 0, B: 0, C: 0 };
  const documentaryCodes = new Set<string>();
  const issues: string[] = [];

  for (const item of DOCUMENTARY_VISUAL_ASSETS) {
    documentaryByBlock[item.block] += 1;
    if (documentaryCodes.has(item.code)) issues.push(`código documental duplicado: ${item.code}`);
    documentaryCodes.add(item.code);
    if (item.operationalVerification !== "UNVERIFIED") {
      issues.push(`${item.code}: operationalVerification debe permanecer UNVERIFIED`);
    }
    if (item.status !== "documented_not_rendered") {
      issues.push(`${item.code}: estado documental inesperado`);
    }
  }

  const expectedBlockCounts: Record<DocumentaryVisualBlock, number> = { A: 8, B: 8, C: 8 };
  for (const block of ["A", "B", "C"] as const) {
    if (documentaryByBlock[block] !== expectedBlockCounts[block]) {
      issues.push(`bloque ${block}: se esperaban ${expectedBlockCounts[block]} activos y hay ${documentaryByBlock[block]}`);
    }
  }
  if (DOCUMENTARY_VISUAL_ASSETS.length !== 24) {
    issues.push(`catálogo documental: se esperaban 24 activos y hay ${DOCUMENTARY_VISUAL_ASSETS.length}`);
  }

  const existingIds = new Set<string>([
    ...videos.map((item) => item.id),
    ...plates.map((item) => item.id),
    ...graphs.map((item) => item.id),
    ...mindMaps.map((item) => item.id),
  ]);
  const overlapCount = [...documentaryCodes].filter((code) => existingIds.has(code)).length;
  if (overlapCount > 0) issues.push(`catálogos solapados en ${overlapCount} identificadores`);

  const existingCatalog = {
    videos: videos.length,
    plates: plates.length,
    graphs: graphs.length,
    mindMaps: mindMaps.length,
    total: videos.length + plates.length + graphs.length + mindMaps.length,
    sources: [
      "lib/visuals/catalog.ts#videos",
      "lib/visuals/catalog.ts#plates",
      "lib/visuals/catalog.ts#graphs",
      "lib/visuals/catalog.ts#mindMaps",
    ],
  };
  if (existingCatalog.total === 0) issues.push("catálogo visual existente vacío: no hay nada que reconciliar");

  const body = {
    schema: VISUAL_CATALOG_RECONCILIATION_SCHEMA,
    documentarySource: DOCUMENTARY_VISUAL_SOURCE_ID,
    documentaryAssets: DOCUMENTARY_VISUAL_ASSETS.length,
    documentaryByBlock,
    existingCatalog,
    overlapCount,
    separateCatalogs: true as const,
    coherent: issues.length === 0,
    issues,
  };
  return {
    ...body,
    digest: canonicalDigest(VISUAL_CATALOG_RECONCILIATION_SCHEMA, body),
    limits: VISUAL_LIBRARY_LIMITS,
  };
}
