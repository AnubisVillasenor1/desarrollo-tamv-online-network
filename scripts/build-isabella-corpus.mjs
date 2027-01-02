#!/usr/bin/env node
/**
 * Construye el corpus local de ORION.
 *
 * Sólo indexa documentos versionados del repositorio. Cada entrada guarda ruta,
 * hash y texto; el índice es reproducible y verificable con `--check`.
 *
 * Uso:
 *   node scripts/build-isabella-corpus.mjs
 *   node scripts/build-isabella-corpus.mjs --check
 */
import { MAX_CORPUS_BYTES } from "../lib/isabella/corpus-limit.ts";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
export const CORPUS_PATH = "data/isabella/corpus.json";
const MAX_CHARS = 24_000;

const SOURCES = [
  { path: "README.md", tags: ["institucional", "vision", "estado"] },
  { path: "docs/history/unificacion-hub-2026-11-23.md", tags: ["federacion", "arquitectura", "historico"] },
  { path: "SECURITY.md", tags: ["seguridad", "divulgacion"] },
  // AGENTS.md is generated/rewritten by the installed Next.js toolchain; it is not stable, reviewed research content.
  { path: "CITATION.cff", tags: ["cita", "academia"] },
  { path: "docs/production/readiness-scorecard.md", tags: ["preparacion", "evidencia"] },
  { path: "docs/production/deployment-verification.md", tags: ["despliegue", "smoke"] },
  { path: "docs/production/adopted-capabilities.md", tags: ["skills", "adopcion", "isabella"] },
  { path: "docs/security/release-readiness.md", tags: ["release", "limites"] },
  { path: "docs/governance/agent-governance-notebook.md", tags: ["gobernanza", "agentes", "riesgo"] },
  { path: "docs/governance/operational-unification.md", tags: ["operacion", "incidentes", "evidencia"] },
  { path: "docs/governance/evolution-program.md", tags: ["evolucion", "gobernanza", "roadmap"] },
  { path: "docs/governance/manual-integridad-editorial.md", tags: ["integridad", "evidencia", "publicacion"] },
  { path: "docs/governance/latamv-v2-specification.md", tags: ["latamv", "politicas", "autorizacion"] },
  { path: "docs/architecture/isabella-governance-core.md", tags: ["isabella", "gobernanza", "politicas"] },
  { path: "docs/architecture/isabella-native-ml-runtime.md", tags: ["isabella", "ml", "privacidad"] },
  { path: "docs/architecture/isabella-unified-model.md", tags: ["isabella", "runtime", "arquitectura"] },
  { path: "docs/architecture/tamv-isabella-integration-contract.md", tags: ["isabella", "integracion", "api"] },
  { path: "docs/architecture/isabella-public-ask.md", tags: ["isabella", "consulta-publica", "idiomas", "api"] },
  { path: "docs/architecture/tamv-production-integration-v1.md", tags: ["integracion", "produccion", "contratos"] },
  { path: "docs/architecture/tamv-unified-stack-functional-roadmap-2026-11-28.md", tags: ["roadmap", "integracion", "arquitectura"] },
  { path: "docs/encyclopedia/00-prefacio-metodologia.md", tags: ["enciclopedia", "metodologia", "evidencia"] },
  { path: "docs/encyclopedia/01-taxonomia-del-ecosistema.md", tags: ["enciclopedia", "taxonomia", "ecosistema"] },
  { path: "docs/encyclopedia/03-proyectos-y-subproyectos.md", tags: ["enciclopedia", "proyectos", "ecosistema"] },
  { path: "docs/encyclopedia/04-modulos-tecnicos.md", tags: ["enciclopedia", "modulos", "arquitectura"] },
  { path: "docs/encyclopedia/05-gobernanza-identidad-seguridad.md", tags: ["enciclopedia", "gobernanza", "seguridad"] },
  { path: "docs/encyclopedia/06-ciencia-abierta-evidencia.md", tags: ["enciclopedia", "ciencia", "evidencia"] },
  { path: "docs/encyclopedia/09-matriz-trazabilidad.md", tags: ["enciclopedia", "trazabilidad", "evidencia"] },
  { path: "docs/encyclopedia/11-inventario-y-mantenimiento.md", tags: ["enciclopedia", "inventario", "mantenimiento"] },
  { path: "docs/encyclopedia/13-investigacion-y-protocolo-de-consolidacion.md", tags: ["enciclopedia", "investigacion", "protocolo"] },
  { path: "docs/encyclopedia/18-registro-de-integracion-y-reconciliacion.md", tags: ["enciclopedia", "integracion", "reconciliacion"] },
  { path: "docs/encyclopedia/19-secciones-pendientes-de-integracion.md", tags: ["enciclopedia", "brechas", "pendientes"] },
  { path: "docs/encyclopedia/21-sintesis-critica-literatura-y-requisitos.md", tags: ["enciclopedia", "investigacion", "requisitos"] },
  { path: "docs/presentation/tamv-executive-brief.md", tags: ["presentacion", "consejo"] },
  { path: "security/pqc-bridge/README.md", tags: ["pqc", "seguridad", "ingesta", "laboratorio"] },
  { path: "security/pqc-bridge/docs/TAMV-PQC-BRIDGE-INTEGRATION.md", tags: ["pqc", "integracion", "api", "gobernanza"] },
  { path: "security/pqc-bridge/docs/THREAT-MODEL.md", tags: ["pqc", "seguridad", "amenazas", "riesgo"] },
  { path: "security/pqc-bridge/docs/OPERATIONS-RUNBOOK.md", tags: ["pqc", "operacion", "runbook", "incidentes"] },
  { path: "data/isabella/capabilities.json", tags: ["isabella", "capacidades", "heptafederacion", "estado"], render: renderCapabilities },
  { path: "docs/isabella/heptafederacion.md", tags: ["isabella", "heptafederacion", "arquitectura"] },
  { path: "docs/isabella/nanolize.md", tags: ["isabella", "nanolize", "codigo", "verificacion"] },
  { path: "docs/community/preguntas-frecuentes.md", tags: ["preguntas", "tamv", "isabella", "ayuda"] },
  { path: "docs/community/foro-tamv.md", tags: ["foro", "comunidad", "reglas", "permisos"] },
  { path: "docs/community/governance-charter.md", tags: ["comunidad", "gobernanza"] },
  { path: "docs/community/research-integrity.md", tags: ["comunidad", "investigacion", "integridad"] },
  { path: "docs/architecture/community-forum-moderation.md", tags: ["foro", "moderacion"] },
  { path: "docs/architecture/ai-usage-billing-controls.md", tags: ["isabella", "ml", "costos", "gobernanza"] },
  { path: "docs/finance/stripe-readiness.md", tags: ["finanzas", "stripe", "billing", "suscripciones", "operacion"] },
  { path: "docs/finance/stripe-operational-playbook.md", tags: ["finanzas", "stripe", "billing", "suscripciones", "webhook", "connect", "operacion", "isabella"] },
  { path: "docs/architecture/tamv-agent-runtime-evolution.md", tags: ["isabella", "runtime", "agentes", "evolucion"] },
  { path: "docs/architecture/local-code-context-index.md", tags: ["isabella", "corpus", "busqueda", "procedencia"] },
  { path: "docs/architecture/technical-debt-register.md", tags: ["arquitectura", "brechas", "priorizacion"] },
  { path: "docs/architecture/dual-vertical-portal.md", tags: ["portal", "arquitectura", "experiencia"] },
  { path: "docs/architecture/institutional-research-federation-v1.md", tags: ["investigacion", "federacion", "evidencia"] },
  { path: "docs/architecture/ecosystem-federation-v1.md", tags: ["ecosistema", "federacion", "integracion"] },
  { path: "docs/architecture/hcu-legal-reasoning-map.md", tags: ["hcu", "razonamiento", "legal"] },
  { path: "docs/architecture/hcu-observatory-v2.md", tags: ["hcu", "observabilidad", "evidencia"] },
  { path: "docs/architecture/hcu-reconciliation.md", tags: ["hcu", "reconciliacion", "procedencia"] },
  { path: "docs/architecture/evidence-receipt-v1.md", tags: ["evidencia", "recibos", "integridad"] },
  { path: "docs/architecture/msr-v2.md", tags: ["msr", "ledger", "arquitectura"] },
  { path: "docs/architecture/isabella-svp-static-audit.md", tags: ["isabella", "auditoria", "verificacion"] },
  { path: "docs/architecture/orcid-oauth-config.md", tags: ["orcid", "oauth", "identidad"] },
  { path: "docs/governance/latamv-fast-policy-kernel.md", tags: ["gobernanza", "politicas", "kernel"] },
  { path: "docs/governance/latamv-heptafederated-native-governance.md", tags: ["gobernanza", "heptafederacion", "politicas"] },
  { path: "docs/governance/latamv-policy-signing-runbook.md", tags: ["gobernanza", "firmas", "operacion"] },
  { path: "docs/governance/skills-pack-v2-assessment.md", tags: ["habilidades", "evaluacion", "gobernanza"] },
  { path: "docs/governance/licensing-status.md", tags: ["licencias", "estado", "gobernanza"] },
  { path: "docs/research/SECTION_EVIDENCE_AND_CITATIONS.md", tags: ["investigacion", "citas", "evidencia"] },
  { path: "docs/research/TAMV-RESEARCH-TO-ENGINEERING-ROADMAP-v1.md", tags: ["investigacion", "ingenieria", "roadmap"] },
  { path: "docs/research/open-investigations-register.md", tags: ["investigacion", "pendientes", "evidencia"] },
  { path: "docs/research/review-record-contract.md", tags: ["investigacion", "revision", "contrato"] },
  { path: "docs/research/undermind/TAMV-Frontiers-Vol-II-public-evidence-dossier.md", tags: ["investigacion", "evidencia", "fuentes-publicas"] },
  { path: "docs/research/undermind/TAMV-literature-roadmap-v1.md", tags: ["investigacion", "literatura", "roadmap"] },
  { path: "docs/research/undermind/Etica-Web3-y-TAMV-literature-review.md", tags: ["investigacion", "etica", "revision-literaria"] },
  { path: "docs/research/undermind/TAMV-Dossier-Soberano-Unificado-Frontiers-Vol-II-v0.2.md", tags: ["investigacion", "dossier", "borrador"] },
  { path: "docs/research/undermind/TAMV_Frontiers_Vol_II_Manuscrito_ES_v0.1.0.md", tags: ["investigacion", "manuscrito", "borrador"] },
  { path: "docs/research/undermind/TAMV_Frontiers_Vol_II_Manuscript_EN_v0.1.1.md", tags: ["investigacion", "manuscript", "draft"] },
  { path: "docs/research/TAMV-MANUSCRITO-INVESTIGACION-v2.0.md", tags: ["investigacion", "manuscrito", "borrador"] },
  { path: "docs/overview/technical-reference.md", tags: ["referencia-tecnica", "arquitectura", "sistemas"] },
  { path: "docs/knowledge-base/tamv-project-encyclopedia.md", tags: ["conocimiento", "enciclopedia", "proyectos"] },
  { path: "docs/knowledge-base/ingestion-policy.md", tags: ["isabella", "corpus", "ingesta", "procedencia"] },
  { path: "docs/institutional/charter-and-cooperation.md", tags: ["institucional", "cooperacion", "gobernanza"] },
  { path: "docs/encyclopedia/02-federaciones-y-modelos-historicos.md", tags: ["enciclopedia", "federacion", "historia"] },
  { path: "docs/encyclopedia/07-librerias-estandares-plataformas.md", tags: ["enciclopedia", "estandares", "plataformas"] },
  { path: "docs/encyclopedia/08-registro-bibliografico.md", tags: ["enciclopedia", "bibliografia", "citas"] },
  { path: "docs/encyclopedia/10-guia-consulta-y-glosario.md", tags: ["enciclopedia", "consulta", "glosario"] },
  { path: "docs/encyclopedia/12-hcu-perfiles-y-reproducibilidad.md", tags: ["enciclopedia", "hcu", "reproducibilidad"] },
  { path: "docs/encyclopedia/14-exodo-brutal-manifiesto-latinoamericano.md", tags: ["enciclopedia", "manifiesto", "perspectiva-latinoamericana"] },
  { path: "docs/encyclopedia/15-reconciliacion-versiones-y-respaldo.md", tags: ["enciclopedia", "versiones", "respaldo"] },
  { path: "docs/encyclopedia/16-arquitectura-multiuniverso-conocimiento-abierto.md", tags: ["enciclopedia", "arquitectura", "conocimiento-abierto"] },
  { path: "docs/encyclopedia/17-investigacion-global-evidencia-arquitectura.md", tags: ["enciclopedia", "investigacion", "evidencia"] },
  { path: "docs/encyclopedia/20-anexos-no-canonicos-y-referencias.md", tags: ["enciclopedia", "referencias", "no-canonico"] },
  { path: "docs/encyclopedia/evidence/known-gaps.md", tags: ["enciclopedia", "brechas", "evidencia"] },
  { path: "docs/encyclopedia/evidence/downloads-metadata-inventory-2026-12-14.md", tags: ["inventario", "metadatos", "corpus"] },
  { path: "docs/encyclopedia/evidence/doi-reconciliation-audit-2026-12-02.md", tags: ["doi", "reconciliacion", "auditoria"] },
  { path: "docs/encyclopedia/public-access-and-sustainability.md", tags: ["acceso-abierto", "sostenibilidad", "enciclopedia"] },
  { path: "docs/knowledge-base/encyclopedia-extension-2026-12-04.md", tags: ["enciclopedia", "extension", "corpus"] },
  { path: "docs/strategy/evidence-driven-research-to-production.md", tags: ["investigacion", "produccion", "evidencia"] },
  { path: "docs/strategy/tamv-platform-excellence-roadmap.md", tags: ["roadmap", "plataforma", "calidad"] },
  { path: "docs/architecture/federation-reconciliation.md", tags: ["federacion", "arquitectura"] },
  { path: "docs/architecture/federation-canonical-registry-v2.md", tags: ["federacion", "registro", "adaptadores", "arquitectura"] },
  { path: "docs/architecture/citemesh-native-media-mesh-v1.md", tags: ["citemesh", "webrtc", "sfu", "multimedia", "seguridad"] },

  { path: "docs/architecture/federation-contract.md", tags: ["federacion", "contrato"] },
  { path: "GOVERNANCE.md", tags: ["gobernanza"] },
];

// Investigación de Undermind incorporada al índice de recuperación de Isabella/ORION.
// Solo se indexan informes de búsqueda y documentos técnicos seleccionados; archivos personales,
// PDFs sin bytes, metadatos bibliográficos masivos y manuscritos no aprobados quedan fuera.
const UNDERMIND_SOURCES = [
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/accessible-multimedia-web-experience-and-visual-storytelling.md",
    "tags": [
      "undermind",
      "research",
      "multimedia"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/arquitecturas-soberanas-gobernanza-ia-y-ecosistemas-digitales.md",
    "tags": [
      "undermind",
      "research",
      "sovereignty",
      "governance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/blockchain-architecture-and-scalability-prototypes-2022-2026.md",
    "tags": [
      "undermind",
      "research",
      "blockchain",
      "architecture"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/blockchain-interoperability-governance-auditability-and-recovery.md",
    "tags": [
      "undermind",
      "research",
      "blockchain",
      "interoperability"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/enciclopedia-tamv-trazabilidad-academica-y-consolidacion.md",
    "tags": [
      "undermind",
      "research",
      "encyclopedia",
      "provenance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/gobernanza-de-plataformas-comunitarias-y-soberania-digital-latinoamericana.md",
    "tags": [
      "undermind",
      "research",
      "community",
      "governance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/ia-confiable-agentes-y-seguridad-de-produccion.md",
    "tags": [
      "undermind",
      "research",
      "agents",
      "security"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/infraestructura-cientifica-abierta-procedencia-y-evaluacion-verificable.md",
    "tags": [
      "undermind",
      "research",
      "open-science",
      "provenance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/interoperabilidad-federada-identidad-y-contratos-de-api.md",
    "tags": [
      "undermind",
      "research",
      "federation",
      "api"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/isabella-native-llm-corpus-and-retrieval-architecture.md",
    "tags": [
      "undermind",
      "isabella",
      "ml",
      "retrieval"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/open-science-governance-and-transparent-ai-infrastructure.md",
    "tags": [
      "undermind",
      "research",
      "open-science",
      "ai-governance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/open-source-security-assessment-and-verifiable-software-provenance.md",
    "tags": [
      "undermind",
      "research",
      "security",
      "software-provenance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-encyclopedia-architecture-and-evidence-publishing.md",
    "tags": [
      "undermind",
      "research",
      "encyclopedia",
      "evidence"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-encyclopedia-evidence-audit-and-socio-technical-governance.md",
    "tags": [
      "undermind",
      "research",
      "audit",
      "governance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-open-knowledge-multi-universe-architecture.md",
    "tags": [
      "undermind",
      "research",
      "knowledge",
      "architecture"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-secure-encyclopedia-membership-and-knowledge-commons.md",
    "tags": [
      "undermind",
      "research",
      "encyclopedia",
      "security"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-verifiable-governance-and-reproducible-digital-twins.md",
    "tags": [
      "undermind",
      "research",
      "governance",
      "digital-twins"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/tamv-web-research-evidence-and-source-citations.md",
    "tags": [
      "undermind",
      "research",
      "citations",
      "evidence"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-applied/zero-knowledge-privacy-and-post-quantum-blockchain-prototypes.md",
    "tags": [
      "undermind",
      "research",
      "privacy",
      "pqc"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/blockchain-consensus-and-scaling-2022-2026.md",
    "tags": [
      "undermind",
      "research",
      "blockchain",
      "consensus"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/datos-bases-de-datos-contenidos-ia-y-afiliaciones.md",
    "tags": [
      "undermind",
      "research",
      "data-governance",
      "licensing"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/dual-licensing-governance-and-license-enforcement.md",
    "tags": [
      "undermind",
      "research",
      "licensing",
      "governance"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/etica-de-agentes-web3-y-tamv.md",
    "tags": [
      "undermind",
      "research",
      "web3",
      "ethics"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/frontiers-vol-ii-metaverse-ethics-web3-governance-and-legal-frameworks.md",
    "tags": [
      "undermind",
      "research",
      "metaverse",
      "ethics"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/latin-america-digital-sovereignty-ai-regulation-data-law-and-territorial-governance.md",
    "tags": [
      "undermind",
      "research",
      "latin-america",
      "digital-sovereignty"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/licencias-de-software-hibridas-y-compatibilidad.md",
    "tags": [
      "undermind",
      "research",
      "licensing",
      "software"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/tamv-quantum-feasibility.md",
    "tags": [
      "undermind",
      "research",
      "quantum",
      "feasibility"
    ]
  },
  {
    "path": "docs/research/undermind/deep-searches/workspace-licensing/tamv-y-soberania-digital.md",
    "tags": [
      "undermind",
      "research",
      "digital-sovereignty"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/Guía manual de integración de investigación TAMV.md",
    "tags": [
      "undermind",
      "research",
      "engineering",
      "workflow"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/Mapa-maestro-de-evidencia.md",
    "tags": [
      "undermind",
      "research",
      "evidence",
      "provenance"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/TAMV-literature-roadmap-v1.md",
    "tags": [
      "undermind",
      "research",
      "roadmap"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/investigacion-abierta/TAMV-multiuniverso-architecture-v1.md",
    "tags": [
      "undermind",
      "research",
      "architecture"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/investigacion-abierta/TAMV-section-evidence-v1.md",
    "tags": [
      "undermind",
      "research",
      "evidence"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/isabella-native-llm-corpus/CORPUS-200-READINESS.md",
    "tags": [
      "undermind",
      "isabella",
      "ml",
      "corpus"
    ]
  },
  {
    "path": "docs/research/undermind/source-documents/workspace-applied/TAMV_PQC_Bridge_Propuesta_Final_v1.1.md",
    "tags": [
      "undermind",
      "research",
      "pqc",
      "architecture"
    ]
  }
];
SOURCES.push(...UNDERMIND_SOURCES);

/** El registro de capacidades se indexa como texto: una sola fuente, sin copia que se desactualice. */
function renderCapabilities(raw) {
  const registry = JSON.parse(raw);
  const label = { implemented: "implementada", partial: "parcial", not_implemented: "no implementada" };
  const sections = registry.federations.map((federation) => {
    const items = registry.capabilities
      .filter((item) => item.federation === federation.id)
      .map((item) => `### ${item.name} (${label[item.status]})\nQué existe: ${item.exists}\nQué falta: ${item.gap}\nEvidencia: ${item.evidence.join(", ")}`);
    return `## Federación ${federation.id} ${federation.name}\n\n${items.join("\n\n")}`;
  });
  const total = (status) => registry.capabilities.filter((item) => item.status === status).length;
  return `# Capacidades de Isabella y su estado real\n\nRevisión ${registry.reviewedAt}. ${registry.semantics}\n\n`
    + `De ${registry.capabilities.length} capacidades: ${total("implemented")} implementadas, ${total("partial")} parciales y ${total("not_implemented")} no implementadas.\n\n${sections.join("\n\n")}\n`;
}

function titleOf(text, fallback) {
  const match = /^#\s+(.+)$/mu.exec(text);
  return match ? match[1].trim() : fallback;
}

function sectionSlug(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/giu, "-")
    .replace(/^-|-$/gu, "")
    .toLowerCase() || "seccion";
}

function chunkSection(section) {
  if (section.text.length <= MAX_CHARS) return [section];
  const chunks = [];
  let start = 0;
  while (start < section.text.length) {
    const hardEnd = Math.min(start + MAX_CHARS, section.text.length);
    let end = hardEnd;
    if (hardEnd < section.text.length) {
      const paragraphEnd = section.text.lastIndexOf("\n\n", hardEnd);
      const lineEnd = section.text.lastIndexOf("\n", hardEnd);
      const boundary = paragraphEnd > start + MAX_CHARS * 0.6 ? paragraphEnd : lineEnd;
      if (boundary > start + MAX_CHARS * 0.6) end = boundary;
    }
    const text = section.text.slice(start, end);
    if (!text) break;
    chunks.push({ ...section, text });
    start = end;
  }
  return chunks;
}

export function splitDocumentSections(text, fallbackTitle) {
  const normalized = text.replace(/\r\n/gu, "\n");
  const headings = [...normalized.matchAll(/^(#{1,4})\s+(.+)\s*$/gmu)];
  if (headings.length === 0) {
    return chunkSection({ title: titleOf(normalized, fallbackTitle), text: normalized.trim(), level: 0, slug: "documento" });
  }

  const sections = [];
  const preamble = normalized.slice(0, headings[0].index).trim();
  if (preamble.length >= 80) {
    sections.push(...chunkSection({ title: fallbackTitle, text: preamble, level: 0, slug: "introduccion" }));
  }

  const occurrences = new Map();
  headings.forEach((heading, index) => {
    const title = heading[2].trim();
    const start = heading.index;
    const end = index + 1 < headings.length ? headings[index + 1].index : normalized.length;
    const sectionText = normalized.slice(start, end).trim();
    const baseSlug = sectionSlug(title);
    const occurrence = (occurrences.get(baseSlug) ?? 0) + 1;
    occurrences.set(baseSlug, occurrence);
    sections.push(...chunkSection({
      title,
      text: sectionText,
      level: heading[1].length,
      slug: occurrence === 1 ? baseSlug : `${baseSlug}-${occurrence}`,
    }));
  });
  return sections;
}

export function buildCorpus(projectRoot = root) {
  const documents = [];
  const sourceManifest = [];
  for (const source of SOURCES) {
    const absolute = join(projectRoot, source.path);
    if (!existsSync(absolute)) continue;
    const raw = readFileSync(absolute, "utf8").replace(/\r\n/gu, "\n");
    const text = source.render ? source.render(raw) : raw;
    sourceManifest.push({
      path: source.path,
      sha256: createHash("sha256").update(text, "utf8").digest("hex"),
      byteLength: Buffer.byteLength(text, "utf8"),
      tags: source.tags,
    });
    const sourceSlug = source.path.replace(/[^a-z0-9]+/giu, "-").replace(/^-|-$/gu, "").toLowerCase();
    // El título del archivo se conserva: al citar una sección, el contexto del
    // documento completo sigue disponible para la recuperación.
    const sourceTitle = titleOf(text, source.path);
    const sections = splitDocumentSections(text, sourceTitle);
    const slugCounts = new Map();
    for (const section of sections) {
      const part = (slugCounts.get(section.slug) ?? 0) + 1;
      slugCounts.set(section.slug, part);
      const slug = sections.filter((candidate) => candidate.slug === section.slug).length > 1
        ? `${section.slug}-part-${String(part).padStart(3, "0")}`
        : section.slug;
      documents.push({
        id: `doc:${sourceSlug}:${slug}`,
        title: section.title,
        documentTitle: sourceTitle,
        path: source.path,
        sectionLevel: section.level,
        text: section.text,
        tags: source.tags,
        sha256: createHash("sha256").update(section.text, "utf8").digest("hex"),
        verified: true,
      });
    }
  }
  documents.sort((left, right) => left.id.localeCompare(right.id));
  sourceManifest.sort((left, right) => left.path.localeCompare(right.path));
  return {
    schemaVersion: 2,
    semantics: "Índice reproducible de secciones de documentos versionados. verified y sha256 sólo acreditan integridad respecto del archivo local; no verifican la verdad de sus afirmaciones ni evidencia de producción.",
    sourceManifest,
    documents,
  };
}

function main() {
  const check = process.argv.includes("--check");
  const corpus = buildCorpus();
  if (corpus.documents.length === 0) {
    process.stderr.write("No se encontró ningún documento para indexar.\n");
    process.exitCode = 1;
    return;
  }
  const serialized = `${JSON.stringify(corpus, null, 2)}\n`;
  if (Buffer.byteLength(serialized) > MAX_CORPUS_BYTES) {
    throw new Error("ORION corpus exceeds the runtime byte limit.");
  }
  const target = join(root, CORPUS_PATH);
  if (check) {
    const current = existsSync(target) ? readFileSync(target, "utf8") : "";
    if (current !== serialized) {
      let detail = { reason: "byte-for-byte mismatch" };
      try {
        const stored = JSON.parse(current);
        const storedManifest = Array.isArray(stored.sourceManifest) ? stored.sourceManifest : [];
        const expectedManifest = corpus.sourceManifest;
        const storedManifestByPath = new Map(storedManifest.map((entry) => [entry.path, entry]));
        const expectedManifestByPath = new Map(expectedManifest.map((entry) => [entry.path, entry]));
        const manifestPaths = [...new Set([...storedManifestByPath.keys(), ...expectedManifestByPath.keys()])];
        const changedSources = manifestPaths.filter((sourcePath) =>
          JSON.stringify(storedManifestByPath.get(sourcePath) ?? null) !==
          JSON.stringify(expectedManifestByPath.get(sourcePath) ?? null)
        );
        const storedDocuments = Array.isArray(stored.documents) ? stored.documents : [];
        const storedDocumentsById = new Map(storedDocuments.map((document) => [document.id, document]));
        const expectedDocumentsById = new Map(corpus.documents.map((document) => [document.id, document]));
        const documentIds = [...new Set([...storedDocumentsById.keys(), ...expectedDocumentsById.keys()])];
        const changedDocuments = documentIds.filter((id) =>
          JSON.stringify(storedDocumentsById.get(id) ?? null) !==
          JSON.stringify(expectedDocumentsById.get(id) ?? null)
        );
        const changedPaths = [...new Set(changedDocuments.map((id) =>
          storedDocumentsById.get(id)?.path ?? expectedDocumentsById.get(id)?.path ?? "(unknown)"
        ))];
        detail = {
          reason: "byte-for-byte mismatch",
          storedDocumentCount: storedDocuments.length,
          expectedDocumentCount: corpus.documents.length,
          storedSourceCount: storedManifest.length,
          expectedSourceCount: expectedManifest.length,
          manifestOrderMatches: storedManifest.map((entry) => entry.path).join("\\n") === expectedManifest.map((entry) => entry.path).join("\\n"),
          documentOrderMatches: storedDocuments.map((document) => document.id).join("\\n") === corpus.documents.map((document) => document.id).join("\\n"),
          changedSources: changedSources.slice(0, 30),
          changedDocumentCount: changedDocuments.length,
          changedDocumentPaths: changedPaths.slice(0, 30),
          missingDocumentIds: documentIds.filter((id) => storedDocumentsById.has(id) && !expectedDocumentsById.has(id)).slice(0, 15),
          absentDocumentIds: documentIds.filter((id) => !storedDocumentsById.has(id) && expectedDocumentsById.has(id)).slice(0, 15),
        };
      } catch (error) {
        detail = {
          reason: "unable to inspect committed corpus",
          error: error instanceof Error ? error.message : "invalid JSON",
        };
      }
      process.stderr.write("El corpus está desactualizado. Ejecuta: pnpm isabella:corpus\\n");
      process.stderr.write(JSON.stringify(detail, null, 2) + "\\n");
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`Corpus actualizado: ${corpus.documents.length} documentos.\n`);
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, serialized, "utf8");
  process.stdout.write(`Corpus escrito: ${CORPUS_PATH} (${corpus.documents.length} documentos).\n`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
