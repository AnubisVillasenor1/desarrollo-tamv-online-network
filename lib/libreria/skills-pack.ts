/**
 * tamv-pack — catálogo auditable de 41 habilidades (Manual Operativo Nodo Cero,
 * sección 4). Los cuatro módulos son contratos declarativos para producción
 * creativa, audio, crecimiento y plataforma soberana.
 *
 * Límites honestos:
 * - No ejecuta modelos generativos, DAW, renderizado ni campañas reales.
 * - Valida contratos de entrada, evidencia y la leyenda obligatoria de salida.
 * - `operationalVerification: "UNVERIFIED"`: no hay despliegue ni certificación.
 */

import { canonicalDigest, canonicalJson, requireRecord, requireString } from "../governance/canonical-json.ts";
import { signCanonicalPayload, verifyCanonicalSignature } from "./crypto.ts";

export const TAMV_PACK_SCHEMA = "TAMV-PACK-41-V1" as const;
export const TAMV_PACK_LIMITS = {
  grantsAuthority: false,
  legalCompliance: "UNVERIFIED",
  operationalVerification: "UNVERIFIED",
  actualMediaRenderExecution: false,
} as const;

/** Leyenda obligatoria al pie (grafía exacta del manual operativo). */
export const TAMV_PACK_MANDATORY_LEGEND =
  "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses" as const;

export const TAMV_PACK_MODULES = [
  "tamv-creator-os",
  "tamv-audio-intelligence",
  "tamv-growth-engine",
  "tamv-sovereign-platform",
] as const;
export type TamvPackModule = (typeof TAMV_PACK_MODULES)[number];

export const TAMV_PACK_MODULE_COUNTS: Readonly<Record<TamvPackModule, number>> = {
  "tamv-creator-os": 11,
  "tamv-audio-intelligence": 10,
  "tamv-growth-engine": 10,
  "tamv-sovereign-platform": 10,
};

export const TAMV_PACK_TOTAL_SKILLS = 41 as const;

export interface TamvPackSkill {
  readonly id: string;
  readonly module: TamvPackModule;
  readonly ordinal: number;
  readonly name: string;
  readonly capability: string;
  readonly requiredInputs: readonly string[];
  readonly evidenceRequired: readonly string[];
  readonly operationalVerification: "UNVERIFIED";
}

function skill(
  module: TamvPackModule,
  ordinal: number,
  slug: string,
  name: string,
  capability: string,
  requiredInputs: readonly string[],
  evidenceRequired: readonly string[],
): TamvPackSkill {
  const prefix = {
    "tamv-creator-os": "creator-os",
    "tamv-audio-intelligence": "audio-intelligence",
    "tamv-growth-engine": "growth-engine",
    "tamv-sovereign-platform": "sovereign-platform",
  }[module];
  return {
    id: `tamv-pack/${prefix}/${String(ordinal).padStart(2, "0")}-${slug}`,
    module,
    ordinal,
    name,
    capability,
    requiredInputs,
    evidenceRequired,
    operationalVerification: "UNVERIFIED",
  };
}

const COMMON_EVIDENCE = ["sourceRef", "artifactDigest"] as const;

export const TAMV_PACK_SKILLS: readonly TamvPackSkill[] = [
  // tamv-creator-os (11)
  skill("tamv-creator-os", 1, "workflow", "Gestión de flujos de trabajo de contenido", "Modela y versiona un flujo editorial reproducible.", ["workflowId", "steps"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 2, "creative-versioning", "Control de versiones creativas", "Registra linajes de versiones sin sobrescritura silenciosa.", ["projectId", "versionRef"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 3, "script-synthesis", "Síntesis de guiones técnicos", "Estructura guiones con fuentes verificables y trazabilidad.", ["topic", "audience", "durationMin"], [...COMMON_EVIDENCE, "sources"]),
  skill("tamv-creator-os", 4, "media-metadata", "Sincronización de metadatos de medios", "Normaliza y reconcilia metadatos de piezas audiovisuales.", ["assetId", "metadata"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 5, "multitenant-packaging", "Empaquetado multi-inquilino", "Empaqueta entregables aislados por inquilino y versión.", ["tenantId", "packageRef"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 6, "headless-render", "Renderizado headless de capas gráficas", "Prepara capas deterministas para render posterior; no renderiza aquí.", ["compositionRef", "layers"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 7, "regional-palettes", "Gestión de paletas cromáticas regionales", "Aplica paletas documentadas con contraste declarado.", ["paletteId", "region"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 8, "territorial-render", "Orquestación de render territorial", "Coordina variantes territoriales de una misma pieza.", ["territoryId", "renderPlan"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 9, "verified-prompts", "Control de prompts verificados", "Versiona prompts con límites, fuente y propósito explícitos.", ["promptId", "promptDigest"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 10, "plugin-profiling", "Perfilado de plugins", "Documenta capacidades, permisos y riesgos de un plugin.", ["pluginId", "manifest"], [...COMMON_EVIDENCE]),
  skill("tamv-creator-os", 11, "library-indexing", "Indexación de bibliotecas", "Genera un índice consultable con digests de procedencia.", ["libraryId", "items"], [...COMMON_EVIDENCE]),

  // tamv-audio-intelligence (10)
  skill("tamv-audio-intelligence", 1, "envelope-analysis", "Análisis de envolventes acústicas", "Resume ataque, sostenimiento y caída de una fuente sonora.", ["assetId", "envelopeRef"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 2, "historical-restoration", "Restauración algorítmica de fonogramas históricos", "Planifica restauración preservando original y evidencia.", ["assetId", "degradationReport"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 3, "stereo-separation", "Separación de pistas estéreo", "Declara separación de canales y control de fase.", ["assetId", "channelMap"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 4, "contextual-eq", "Ecualización contextual reactiva", "Define curvas de ecualización acotadas por contexto.", ["assetId", "contextProfile"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 5, "ebu-r128-volume", "Detección de anomalías de volumen EBU R128", "Verifica métricas integradas y picos declarados.", ["assetId", "loudnessReport"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 6, "binaural-encoding", "Codificación binaural para entornos inmersivos", "Registra parámetros espaciales y compatibilidad estéreo.", ["assetId", "spatialProfile"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 7, "radio-voice-normalization", "Normalización dinámica de voz radial", "Acota dinámica de voz para emisión sin alterar evidencia.", ["assetId", "voiceProfile"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 8, "radio-time-marking", "Marcado temporal para radio digital", "Alinea marcas temporales con programación y archivo.", ["assetId", "cueSheet"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 9, "phase-noise-removal", "Remoción de ruido de fase", "Declara perfil de ruido y preserva copia original.", ["assetId", "noiseProfile"], [...COMMON_EVIDENCE]),
  skill("tamv-audio-intelligence", 10, "transient-alignment", "Alineación de transitorios", "Documenta desfases y correcciones sin recortes ocultos.", ["assetId", "transientMap"], [...COMMON_EVIDENCE]),

  // tamv-growth-engine (10)
  skill("tamv-growth-engine", 1, "audience-modeling", "Modelado predictivo de audiencia regional", "Declara supuestos, cohortes y límites de la predicción.", ["region", "cohortData"], [...COMMON_EVIDENCE, "modelCard"]),
  skill("tamv-growth-engine", 2, "community-interactions", "Análisis de interacciones de comunidad en Nodo Cero", "Resume interacciones agregadas sin reidentificar personas.", ["period", "aggregateMetrics"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 3, "local-sponsor-optimization", "Optimización de pauta para patrocinadores locales", "Propone pauta con trazabilidad y sin dark patterns.", ["sponsorRef", "placementPlan"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 4, "ux-ab-testing", "Pruebas A/B automatizadas para UX", "Exige hipótesis, métrica, muestra y criterio de parada.", ["experimentId", "hypothesis", "metric"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 5, "retention-scoring", "Scoring de retención comunitaria", "Calcula indicadores explicables sin perfiles emocionales punitivos.", ["period", "retentionSignals"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 6, "multi-touch-attribution", "Atribución multi-toque de consumo cultural", "Documenta modelo de atribución y ponderaciones.", ["journeyRef", "touchpoints"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 7, "feedback-semantics", "Análisis semántico de retroalimentación de usuarios", "Agrupa comentarios con citas anonimizadas y sin PII.", ["feedbackRef", "taxonomy"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 8, "campaign-routing", "Enrutamiento dinámico de campañas", "Define reglas deterministas y límites de frecuencia.", ["campaignId", "routingRules"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 9, "federated-metrics", "Agregación federada de métricas", "Combina agregados con umbral mínimo y sin identificadores.", ["federation", "aggregateDigests"], [...COMMON_EVIDENCE]),
  skill("tamv-growth-engine", 10, "territorial-impact", "Proyecciones de impacto territorial", "Declara escenarios, fuentes e incertidumbre.", ["territoryId", "indicators"], [...COMMON_EVIDENCE, "scenarioAssumptions"]),

  // tamv-sovereign-platform (10)
  skill("tamv-sovereign-platform", 1, "local-contracts", "Despliegue de contratos locales en infraestructura propia", "Valida contrato, entorno y rollback antes de desplegar.", ["contractId", "environment"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 2, "crypto-signing", "Firma criptográfica de contenidos", "Firma con clave inyectada y digest canónico verificable.", ["contentDigest", "signerRef"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 3, "storage-redundancy", "Monitoreo de redundancia de almacenamiento", "Reporta réplicas y riesgos sin exponer credenciales.", ["storeId", "replicationState"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 4, "network-integrity", "Validación de integridad de red", "Verifica digests y enlaces de cadena sin mutar estado.", ["networkSnapshot", "chainDigest"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 5, "civic-identity", "Gestión de identidad cívica digital", "Emite recibos verificables con consentimiento y minimización.", ["subjectRef", "scope", "consentRef"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 6, "edge-load-balancing", "Balanceo de carga al borde en Hidalgo", "Define política de enrutamiento y capacidad observada.", ["edgePool", "capacityReport"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 7, "sovereign-gateway", "Protección de API Gateway soberano", "Aplica allowlist, rate limits y validación de esquema.", ["routePolicy", "requestProfile"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 8, "ddos-mitigation", "Mitigación de denegación de servicio (DDoS)", "Registra señales, umbrales y acciones de contención.", ["incidentRef", "trafficSignals"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 9, "vault-encryption", "Cifrado de bóveda en reposo", "Cifra con AES-256-GCM y clave aportada por el entorno.", ["vaultRef", "encryptionReport"], [...COMMON_EVIDENCE]),
  skill("tamv-sovereign-platform", 10, "intercampus-federation", "Federación de identidades inter-campus", "Valida confianza, alcance y revocación entre campus.", ["campusRef", "trustBundle"], [...COMMON_EVIDENCE]),
];

export interface TamvPackValidation {
  valid: boolean;
  errors: string[];
  counts: Record<TamvPackModule, number>;
  total: number;
  digest: string;
  limits: typeof TAMV_PACK_LIMITS;
}

function isModuleName(value: unknown): value is TamvPackModule {
  return typeof value === "string" && (TAMV_PACK_MODULES as readonly string[]).includes(value);
}

export function validateTamvPack(raw: unknown = TAMV_PACK_SKILLS): TamvPackValidation {
  const errors: string[] = [];
  if (!Array.isArray(raw)) {
    return {
      valid: false,
      errors: ["skills: arreglo de 41 habilidades obligatorio"],
      counts: { "tamv-creator-os": 0, "tamv-audio-intelligence": 0, "tamv-growth-engine": 0, "tamv-sovereign-platform": 0 },
      total: 0,
      digest: canonicalDigest(TAMV_PACK_SCHEMA, { valid: false }),
      limits: TAMV_PACK_LIMITS,
    };
  }
  const ids = new Set<string>();
  const counts: Record<TamvPackModule, number> = {
    "tamv-creator-os": 0,
    "tamv-audio-intelligence": 0,
    "tamv-growth-engine": 0,
    "tamv-sovereign-platform": 0,
  };
  for (const [index, item] of raw.entries()) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      errors.push(`skills[${index}]: objeto obligatorio`);
      continue;
    }
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id : "";
    if (!id.startsWith("tamv-pack/") || ids.has(id)) errors.push(`skills[${index}].id inválido o duplicado`);
    ids.add(id);
    if (!isModuleName(record.module)) {
      errors.push(`skills[${index}].module inválido`);
      continue;
    }
    counts[record.module] += 1;
    if (record.operationalVerification !== "UNVERIFIED") errors.push(`${id}: operationalVerification debe ser UNVERIFIED`);
    for (const field of ["name", "capability"] as const) {
      if (typeof record[field] !== "string" || (record[field] as string).trim().length < 4) {
        errors.push(`${id}.${field}: descripción obligatoria`);
      }
    }
    if (!Array.isArray(record.requiredInputs) || record.requiredInputs.length === 0) errors.push(`${id}.requiredInputs obligatorio`);
    if (!Array.isArray(record.evidenceRequired) || record.evidenceRequired.length === 0) errors.push(`${id}.evidenceRequired obligatorio`);
  }
  for (const moduleName of TAMV_PACK_MODULES) {
    if (counts[moduleName] !== TAMV_PACK_MODULE_COUNTS[moduleName]) {
      errors.push(`${moduleName}: se esperaban ${TAMV_PACK_MODULE_COUNTS[moduleName]} habilidades y hay ${counts[moduleName]}`);
    }
  }
  if (raw.length !== TAMV_PACK_TOTAL_SKILLS) errors.push(`total: se esperaban ${TAMV_PACK_TOTAL_SKILLS} habilidades y hay ${raw.length}`);
  const body = { schema: TAMV_PACK_SCHEMA, counts, total: raw.length, ids: [...ids].sort() };
  return {
    valid: errors.length === 0,
    errors,
    counts,
    total: raw.length,
    digest: canonicalDigest(TAMV_PACK_SCHEMA, body),
    limits: TAMV_PACK_LIMITS,
  };
}

export function findTamvPackSkill(skillId: string): TamvPackSkill {
  const found = TAMV_PACK_SKILLS.find((item) => item.id === skillId);
  if (!found) throw new Error(`tamv-pack: habilidad no registrada ${String(skillId).slice(0, 80)}`);
  return found;
}

export interface TamvPackContractCheckInput {
  skillId: string;
  inputs: Record<string, unknown>;
  evidence: Record<string, unknown>;
}

export interface TamvPackContractCheckResult {
  allowed: boolean;
  skillId: string;
  module: TamvPackModule | null;
  reasons: string[];
  contractDigest: string;
  operationalVerification: "UNVERIFIED";
  grantsAuthority: false;
}

/**
 * Valida que un artefacto declare entradas y evidencia mínimas del skill.
 * No ejecuta el skill ni acredita calidad del resultado real.
 */
export function checkTamvPackSkillContract(raw: unknown): TamvPackContractCheckResult {
  const input = requireRecord("tamvPackInput", raw) as unknown as TamvPackContractCheckInput;
  const skillId = requireString("skillId", input.skillId, 160);
  const found = findTamvPackSkill(skillId);
  const inputs = requireRecord("inputs", input.inputs);
  const evidence = requireRecord("evidence", input.evidence);
  const reasons: string[] = [];
  for (const key of found.requiredInputs) {
    const value = inputs[key];
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) {
      reasons.push(`input obligatorio ausente: ${key}`);
    }
  }
  for (const key of found.evidenceRequired) {
    const value = evidence[key];
    if (typeof value !== "string" || value.trim().length < 4) {
      reasons.push(`evidencia obligatoria ausente: ${key}`);
    }
  }
  const body = {
    skillId,
    module: found.module,
    providedInputs: Object.keys(inputs).sort(),
    evidenceKeys: Object.keys(evidence).sort(),
    allowed: reasons.length === 0,
  };
  return {
    allowed: reasons.length === 0,
    skillId,
    module: found.module,
    reasons,
    contractDigest: canonicalDigest("TAMV-PACK-CONTRACT-V1", body),
    operationalVerification: "UNVERIFIED",
    grantsAuthority: false,
  };
}

export interface TamvPackArtifactInput {
  skillId: string;
  title: string;
  body: string;
  generatedAt: string;
  footerOverride?: string;
}

export interface TamvPackArtifact {
  skillId: string;
  content: string;
  legend: typeof TAMV_PACK_MANDATORY_LEGEND;
  legendAtFoot: true;
  digest: string;
  operationalVerification: "UNVERIFIED";
}

/** Añade imperativamente la leyenda al pie; ignora cualquier intento de sustituirla. */
export function finalizeTamvPackArtifact(raw: unknown): TamvPackArtifact {
  const input = requireRecord("tamvPackArtifact", raw) as unknown as TamvPackArtifactInput;
  const skillId = requireString("skillId", input.skillId, 160);
  findTamvPackSkill(skillId);
  const title = requireString("title", input.title, 256);
  const body = requireString("body", input.body, 2_000_000);
  const generatedAt = requireString("generatedAt", input.generatedAt, 64);
  if (!Number.isFinite(Date.parse(generatedAt))) throw new Error("generatedAt: marca ISO inválida");
  if (input.footerOverride !== undefined && input.footerOverride !== TAMV_PACK_MANDATORY_LEGEND) {
    throw new Error("footerOverride: no se permite sustituir la leyenda obligatoria");
  }
  const content = `${title}\n\n${body}\n\n${TAMV_PACK_MANDATORY_LEGEND}`;
  return {
    skillId,
    content,
    legend: TAMV_PACK_MANDATORY_LEGEND,
    legendAtFoot: true,
    digest: canonicalDigest("TAMV-PACK-ARTIFACT-V1", { skillId, title, body, generatedAt, legend: TAMV_PACK_MANDATORY_LEGEND }),
    operationalVerification: "UNVERIFIED",
  };
}

/** Firma de evidencia de artefacto; la clave privada la aporta el firmador. */
export function signTamvPackArtifact(privateKey: unknown, artifact: TamvPackArtifact): string {
  return signCanonicalPayload(privateKey as never, "TAMV-PACK-ARTIFACT-SIGNATURE-V1", {
    skillId: artifact.skillId,
    digest: artifact.digest,
  });
}

export function verifyTamvPackArtifactSignature(
  publicKey: unknown,
  artifact: TamvPackArtifact,
  signature: unknown,
): boolean {
  return verifyCanonicalSignature(
    publicKey as never,
    "TAMV-PACK-ARTIFACT-SIGNATURE-V1",
    { skillId: artifact.skillId, digest: artifact.digest },
    signature,
  );
}

/** Canonicaliza el catálogo para evidencia reproducible. */
export function tamvPackCatalogDigest(): string {
  return canonicalDigest("TAMV-PACK-CATALOG-V1", TAMV_PACK_SKILLS.map((item) => canonicalJson(item)));
}
