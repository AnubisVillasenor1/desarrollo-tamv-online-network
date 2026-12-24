/**
 * Ciencia abierta - reconciliación declarativa de metadatos FAIR/POSI/PID y
 * regla de evidencia `strictly-wins` (04_02 y 04_04 de la Librería Maestra).
 *
 * Reconciliación con lo existente:
 * - Los esquemas de PID y el catálogo de licencias se importan de
 *   `lib/standard/taxonomy.ts`; no se crea un segundo catálogo.
 * - No duplica el evaluador del Estándar TAMV de Integridad Abierta ni el
 *   pipeline HCU; sólo aporta un contrato determinista de reconciliación.
 *
 * Límites honestos:
 * - No consulta Zenodo, ORCID, OpenAIRE, OSF, Figshare ni ningún índice.
 * - No resuelve PIDs, no emite DOI/ORCID/ISNI ni certifica indexaciones.
 * - No valida la veracidad de una afirmación ni sustituye revisión humana.
 * - `operationalVerification: "UNVERIFIED"`, `legalCompliance: "UNVERIFIED"`.
 */

import {
  PID_SCHEMES,
  getLicenseInfo,
  type PidScheme,
} from "../standard/taxonomy.ts";
import {
  canonicalDigest,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";

export const OPEN_SCIENCE_SCHEMA = "TAMV-OPEN-SCIENCE-RECONCILIATION-V1" as const;

export const OPEN_SCIENCE_LIMITS = {
  operationalVerification: "UNVERIFIED",
  legalCompliance: "UNVERIFIED",
  fetchesExternalServices: false,
  resolvesIdentifiers: false,
  issuesPersistentIdentifiers: false,
  certifiesIndexing: false,
  certifiesCompliance: false,
  verifiesTruthOfClaims: false,
  storesPersonalData: false,
} as const;

export const FAIR_PRINCIPLES = ["Findable", "Accessible", "Interoperable", "Reusable"] as const;
export type FairPrinciple = (typeof FAIR_PRINCIPLES)[number];

export const POSI_DIMENSIONS = ["Governance", "Sustainability", "Trust"] as const;
export type PosiDimension = (typeof POSI_DIMENSIONS)[number];

export const EVIDENCE_SCALE_E0_E7 = ["E0", "E1", "E2", "E3", "E4", "E5", "E6", "E7"] as const;
export type EvidenceLevelE0E7 = (typeof EVIDENCE_SCALE_E0_E7)[number];

export const THLF_UNREVIEWED_STATE = "UNREVIEWED_DO_NOT_DISTRIBUTE" as const;
export const STRICT_EVIDENCE_RULE = "strictly-wins" as const;
export const OPEN_SCIENCE_SOURCE_STANDARD = "lib/standard/taxonomy.ts" as const;

export const OPEN_SCIENCE_CLAIM_STATUSES = [
  "CONSISTENT",
  "RESOLVED_STRICTLY_WINS",
  "UNREVIEWED_CONFLICT",
] as const;
export type OpenScienceClaimStatus = (typeof OPEN_SCIENCE_CLAIM_STATUSES)[number];

const SLUG = /^[a-z0-9][a-z0-9._-]{2,95}$/u;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,39}$/u;
const PID_VALUE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{2,159}$/u;

export interface OpenScienceRecordInput {
  id: string;
  title: string;
  version: string;
  pid: { scheme: PidScheme; value: string };
  license: string;
  fair: readonly FairPrinciple[];
  posi: readonly PosiDimension[];
  reviewStatus: "UNREVIEWED" | "REVIEWED";
  evidenceRefs: readonly string[];
}

export interface OpenScienceRecordValidation {
  schema: typeof OPEN_SCIENCE_SCHEMA;
  valid: boolean;
  distributable: boolean;
  status: "REVIEWED_METADATA_COMPLETE" | typeof THLF_UNREVIEWED_STATE;
  reasons: string[];
  summary: {
    id: string | null;
    version: string | null;
    pidScheme: PidScheme | null;
    pidDigest: string | null;
    license: string | null;
    licenseKnown: boolean;
    fairComplete: boolean;
    posiComplete: boolean;
    reviewStatus: "UNREVIEWED" | "REVIEWED" | null;
    evidenceRefCount: number;
    hasLicensingAmbiguity: boolean;
    pidValueValid: boolean;
    titlePresent: boolean;
  };
  digest: string;
  limits: typeof OPEN_SCIENCE_LIMITS;
}

/**
 * Valida metadatos mínimos de un registro de ciencia abierta. Cualquier
 * ambigüedad de licencia o revisión pendiente bloquea la distribución
 * (`UNREVIEWED_DO_NOT_DISTRIBUTE`). No consulta el PID ni lo resuelve.
 */
export function validateOpenScienceRecord(raw: unknown): OpenScienceRecordValidation {
  const input = requireRecord("openScienceRecord", raw) as unknown as OpenScienceRecordInput;
  const reasons: string[] = [];

  let id: string | null = null;
  try {
    id = requireString("id", input.id, 96);
    if (!SLUG.test(id)) {
      reasons.push("id: slug local inválido");
    }
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "id inválido");
  }
  let title: string | null = null;
  try {
    title = requireString("title", input.title, 400);
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "title inválido");
  }
  let version: string | null = null;
  try {
    version = requireString("version", input.version, 40);
    if (!VERSION.test(version)) reasons.push("version: identificador de versión inválido");
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "version inválida");
  }

  let pidScheme: PidScheme | null = null;
  let pidDigest: string | null = null;
  let pidValueValid = false;
  try {
    const pid = requireRecord("pid", input.pid);
    if (typeof pid.scheme === "string" && (PID_SCHEMES as readonly string[]).includes(pid.scheme)) {
      pidScheme = pid.scheme as PidScheme;
    } else {
      reasons.push(`pid.scheme: esquema no reconocido por el estándar (${PID_SCHEMES.join("|")})`);
    }
    const value = requireString("pid.value", pid.value, 160);
    if (!PID_VALUE.test(value)) {
      reasons.push("pid.value: formato de identificador inválido");
    } else {
      pidValueValid = true;
      // Se devuelve sólo el digest del identificador, nunca el valor completo.
      pidDigest = canonicalDigest("TAMV-OPEN-SCIENCE-PID-V1", { scheme: pidScheme ?? "other", value });
    }
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "pid inválido");
  }

  let license: string | null = null;
  let licenseKnown = false;
  try {
    license = requireString("license", input.license, 80);
    const info = getLicenseInfo(license);
    licenseKnown = info !== null;
    if (!info) reasons.push("license: licencia no reconocida; estado UNREVIEWED_DO_NOT_DISTRIBUTE");
    else if (!info.osiApproved && info.kind === "software") {
      reasons.push("license: licencia no aprobada por OSI para software; requiere revisión humana");
    }
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "license inválida");
  }

  const fair = Array.isArray(input.fair) ? input.fair : [];
  const posi = Array.isArray(input.posi) ? input.posi : [];
  const fairComplete = FAIR_PRINCIPLES.every((principle) => fair.includes(principle));
  const posiComplete = POSI_DIMENSIONS.every((dimension) => posi.includes(dimension));
  if (!Array.isArray(input.fair)) reasons.push("fair: arreglo obligatorio");
  else if (!fairComplete) reasons.push("fair: faltan principios FAIR obligatorios");
  if (!Array.isArray(input.posi)) reasons.push("posi: arreglo obligatorio");
  else if (!posiComplete) reasons.push("posi: faltan dimensiones POSI obligatorias");

  const reviewStatus = input.reviewStatus === "REVIEWED" || input.reviewStatus === "UNREVIEWED"
    ? input.reviewStatus
    : null;
  if (reviewStatus !== "REVIEWED" && reviewStatus !== "UNREVIEWED") {
    reasons.push("reviewStatus: UNREVIEWED|REVIEWED obligatorio");
  }
  const evidenceRefs = Array.isArray(input.evidenceRefs) ? input.evidenceRefs : null;
  let evidenceRefCount = 0;
  if (!evidenceRefs) {
    reasons.push("evidenceRefs: arreglo obligatorio");
  } else {
    for (const [index, ref] of evidenceRefs.entries()) {
      try {
        requireString(`evidenceRefs[${index}]`, ref, 160);
        if (!SLUG.test(ref) && !/^sha256:[0-9a-f]{64}$/u.test(ref) && !PID_VALUE.test(ref)) {
          reasons.push(`evidenceRefs[${index}]: referencia inválida`);
        } else {
          evidenceRefCount += 1;
        }
      } catch (error) {
        reasons.push(error instanceof Error ? error.message : `evidenceRefs[${index}] inválida`);
      }
    }
    if (evidenceRefs.length === 0) reasons.push("evidenceRefs: al menos una referencia obligatoria");
  }

  const valid = reasons.length === 0;
  const distributable = valid && reviewStatus === "REVIEWED" && licenseKnown && fairComplete && posiComplete && evidenceRefCount > 0;
  const hasLicensingAmbiguity = !licenseKnown || (license !== null && getLicenseInfo(license)?.osiApproved === false && getLicenseInfo(license)?.kind === "software");
  const body = {
    valid,
    distributable,
    status: distributable ? ("REVIEWED_METADATA_COMPLETE" as const) : THLF_UNREVIEWED_STATE,
    reasons,
    summary: {
      id,
      version,
      pidScheme,
      pidDigest,
      license,
      licenseKnown,
      fairComplete,
      posiComplete,
      reviewStatus,
      evidenceRefCount,
      hasLicensingAmbiguity,
      pidValueValid,
      titlePresent: title !== null,
    },
  };
  return {
    schema: OPEN_SCIENCE_SCHEMA,
    ...body,
    digest: canonicalDigest("TAMV-OPEN-SCIENCE-RECORD-V1", body),
    limits: OPEN_SCIENCE_LIMITS,
  };
}

export interface EvidenceClaimInput {
  id: string;
  statement: string;
  evidenceLevel: EvidenceLevelE0E7;
  artifactRef?: string | null;
}

export interface ReconciledClaim {
  id: string;
  status: OpenScienceClaimStatus;
  selectedEvidenceLevel: EvidenceLevelE0E7 | null;
  selectedStatementDigest: string | null;
  selectedArtifactDigest: string | null;
  claimCount: number;
  distributable: boolean;
  reasons: string[];
}

export interface EvidenceReconciliation {
  schema: typeof OPEN_SCIENCE_SCHEMA;
  rule: typeof STRICT_EVIDENCE_RULE;
  noElevation: true;
  claims: ReconciledClaim[];
  unresolvedCount: number;
  digest: string;
  limits: typeof OPEN_SCIENCE_LIMITS;
}

const LEVEL_RANK: Readonly<Record<EvidenceLevelE0E7, number>> = {
  E0: 0, E1: 1, E2: 2, E3: 3, E4: 4, E5: 5, E6: 6, E7: 7,
};

function claimDigest(value: unknown): string {
  return canonicalDigest("TAMV-OPEN-SCIENCE-CLAIM-V1", value);
}

/**
 * Reconcilia afirmaciones con el mismo `id`.
 * - Declaraciones idénticas: consistentes; se conserva el nivel más alto.
 * - Declaraciones en conflicto: gana el nivel estrictamente mayor (E3+ con
 *   artefacto) sólo si es único; en empate o evidencia < E3 el conflicto queda
 *   `UNREVIEWED_CONFLICT` y no distribuible.
 */
export function reconcileEvidenceClaims(raw: unknown): EvidenceReconciliation {
  const input = requireRecord("evidenceReconciliation", raw);
  if (!Array.isArray(input.claims)) throw new Error("claims: arreglo obligatorio");
  if (input.claims.length === 0) throw new Error("claims: al menos una afirmación obligatoria");

  interface EligibleClaim {
    id: string;
    statementDigest: string;
    level: EvidenceLevelE0E7;
    rank: number;
    artifactDigest: string | null;
    reasons: string[];
  }
  const groups = new Map<string, EligibleClaim[]>();
  for (const [index, rawClaim] of input.claims.entries()) {
    const claim = requireRecord(`claims[${index}]`, rawClaim) as unknown as EvidenceClaimInput;
    const id = requireString(`claims[${index}].id`, claim.id, 96);
    if (!SLUG.test(id)) throw new Error(`claims[${index}].id: slug inválido`);
    const statement = requireString(`claims[${index}].statement`, claim.statement, 2000);
    if (!(EVIDENCE_SCALE_E0_E7 as readonly string[]).includes(claim.evidenceLevel)) {
      throw new Error(`claims[${index}].evidenceLevel: valor E0-E7 obligatorio`);
    }
    const level = claim.evidenceLevel;
    const rank = LEVEL_RANK[level];
    const artifactRef = claim.artifactRef === undefined || claim.artifactRef === null
      ? null
      : requireString(`claims[${index}].artifactRef`, claim.artifactRef, 160);
    const reasons: string[] = [];
    if (rank >= LEVEL_RANK.E3 && artifactRef === null) {
      reasons.push("E3+ exige artifactRef (no se permite elevar evidencia sin artefacto)");
    }
    const artifactDigest = artifactRef === null ? null : canonicalDigest("TAMV-OPEN-SCIENCE-ARTIFACT-V1", { artifactRef });
    const entry: EligibleClaim = {
      id,
      statementDigest: claimDigest({ statement }),
      level,
      rank,
      artifactDigest,
      reasons,
    };
    const bucket = groups.get(id) ?? [];
    bucket.push(entry);
    groups.set(id, bucket);
  }

  const claims: ReconciledClaim[] = [];
  for (const id of [...groups.keys()].sort()) {
    const group = (groups.get(id) ?? []).slice().sort((a, b) =>
      a.statementDigest.localeCompare(b.statementDigest) ||
      b.rank - a.rank ||
      (a.artifactDigest ?? "").localeCompare(b.artifactDigest ?? ""),
    );
    const eligible = group.filter((item) => item.reasons.length === 0);
    const distinctStatements = new Set(group.map((item) => item.statementDigest));
    const rejectedReasons = group.flatMap((item) => item.reasons);
    let status: OpenScienceClaimStatus;
    let selected: EligibleClaim | null = null;
    const reasons: string[] = [];

    if (eligible.length === 0) {
      status = "UNREVIEWED_CONFLICT";
      reasons.push("ninguna afirmación elegible", ...rejectedReasons);
    } else {
      const maxRank = Math.max(...eligible.map((item) => item.rank));
      const top = eligible.filter((item) => item.rank === maxRank);
      if (distinctStatements.size === 1) {
        status = "CONSISTENT";
        selected = top[0];
        if (rejectedReasons.length > 0) reasons.push(...rejectedReasons);
      } else if (top.length === 1 && maxRank >= LEVEL_RANK.E3) {
        status = "RESOLVED_STRICTLY_WINS";
        selected = top[0];
      } else {
        status = "UNREVIEWED_CONFLICT";
        reasons.push("conflicto sin evidencia estrictamente superior E3+");
      }
    }

    claims.push({
      id,
      status,
      selectedEvidenceLevel: selected?.level ?? null,
      selectedStatementDigest: selected?.statementDigest ?? null,
      selectedArtifactDigest: selected?.artifactDigest ?? null,
      claimCount: group.length,
      distributable: status !== "UNREVIEWED_CONFLICT",
      reasons,
    });
  }

  const body = {
    rule: STRICT_EVIDENCE_RULE,
    noElevation: true as const,
    claims,
    unresolvedCount: claims.filter((claim) => claim.status === "UNREVIEWED_CONFLICT").length,
  };
  return {
    schema: OPEN_SCIENCE_SCHEMA,
    ...body,
    digest: canonicalDigest("TAMV-OPEN-SCIENCE-RECONCILIATION-V1", body),
    limits: OPEN_SCIENCE_LIMITS,
  };
}
