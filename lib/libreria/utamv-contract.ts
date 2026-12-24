/**
 * Contrato académico UTAMV Campus Online (Librería Maestra, 05_01 y 05_03).
 *
 * Reconciliación explícita con `lib/utamv/catalog.ts`: este módulo no crea un
 * segundo catálogo de cursos ni duplica programas; valida planes de estudio
 * contra los cursos ya registrados y modela la metodología 4L / SDMD y la
 * revisión humana firmada.
 *
 * Límites honestos:
 * - No inscribe estudiantes, no cobra, no emite títulos, créditos ni cédulas.
 * - No afirma RVOE, acreditación estatal ni reconocimiento oficial.
 * - No almacena datos personales: sólo acepta referencias seudónimas.
 * - `operationalVerification: "UNVERIFIED"` y `legalCompliance: "UNVERIFIED"`.
 */

import type { KeyObject } from "node:crypto";

import {
  UTAMV_CATALOG_STATUS,
  UTAMV_COURSES,
  UTAMV_PROGRAM_STATS,
  type UtamvCourseSummary,
  type UtamvLevel,
} from "../utamv/catalog.ts";
import {
  canonicalDigest,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";
import { signCanonicalPayload, verifyCanonicalSignature } from "./crypto.ts";

export const UTAMV_LIBRARY_SCHEMA = "TAMV-UTAMV-CONTRACT-V1" as const;

export const UTAMV_LIBRARY_LIMITS = {
  operationalVerification: "UNVERIFIED",
  legalCompliance: "UNVERIFIED",
  grantsCredential: false,
  issuesStateDegree: false,
  claimsLiveEnrollment: false,
  claimsRvoe: false,
  storesPersonalData: false,
  chargesTuition: false,
} as const;

export const UTAMV_METHODOLOGY_4L = ["Learn", "Link", "Live", "Lead"] as const;
export const UTAMV_METHODOLOGY_4L_DETAIL: Readonly<Record<(typeof UTAMV_METHODOLOGY_4L)[number], string>> = {
  Learn: "Adquisición algorítmica y conceptual de fundamentos.",
  Link: "Vinculación intermodular con pares y proyectos vivos.",
  Live: "Implementación en entornos simulados o del gemelo territorial.",
  Lead: "Auditoría de resultados, gobernanza y liderazgo comunitario.",
};

export const UTAMV_SDMD_PRINCIPLES = [
  "unidades_modulares_autocontenidas",
  "artefactos_verificables",
  "pipelines_ci_cd_pedagogicos",
] as const;

export const UTAMV_AI_DIRECTIVES = [
  "auditabilidad_de_pesos_y_sesgos",
  "privacidad_estudiantil_sin_entrenamiento_comercial_externo",
  "supervision_humana_activa_con_firma",
  "residencia_local_en_nodo_cero",
] as const;

const PSEUDO_REF = /^[a-z0-9][a-z0-9._:-]{3,95}$/iu;
const PERIOD = /^\d{4}-(?:Q[1-4]|S[12])$/u;
const DIGEST = /^(?:sha256:)?[0-9a-f]{64}$/u;

function requirePseudoRef(name: string, value: unknown): string {
  const text = requireString(name, value, 96);
  if (text.includes("@") || !PSEUDO_REF.test(text)) {
    throw new Error(`${name}: referencia seudónima obligatoria (sin correo ni datos personales)`);
  }
  return text;
}

function requireIso(name: string, value: unknown): string {
  const text = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(text))) throw new Error(`${name}: marca ISO inválida`);
  return text;
}

function findCourse(slug: string): UtamvCourseSummary {
  const course = UTAMV_COURSES.find((item) => item.slug === slug);
  if (!course) throw new Error(`courseSlug: curso no registrado en el catálogo UTAMV (${slug.slice(0, 64)})`);
  return course;
}

export interface UtamvCatalogSummary {
  schema: typeof UTAMV_LIBRARY_SCHEMA;
  catalogStatus: string;
  catalogNote: string;
  courseCount: number;
  totalHours: number;
  levels: readonly UtamvLevel[];
  courseSlugs: readonly string[];
  digest: string;
  limits: typeof UTAMV_LIBRARY_LIMITS;
}

/** Resume el catálogo existente sin copiarlo ni reinterpretar sus cifras. */
export function summarizeUtamvCatalog(): UtamvCatalogSummary {
  const body = {
    catalogStatus: UTAMV_CATALOG_STATUS.label,
    catalogNote: UTAMV_CATALOG_STATUS.note,
    courseCount: UTAMV_PROGRAM_STATS.courseCount,
    totalHours: UTAMV_PROGRAM_STATS.totalHours,
    levels: [...UTAMV_PROGRAM_STATS.levels],
    courseSlugs: UTAMV_COURSES.map((course) => course.slug),
  };
  return {
    schema: UTAMV_LIBRARY_SCHEMA,
    ...body,
    digest: canonicalDigest("TAMV-UTAMV-CATALOG-V1", body),
    limits: UTAMV_LIBRARY_LIMITS,
  };
}

export interface UtamvModuleEvidence {
  moduleTitle: string;
  artifactDigest: string;
}

export interface UtamvCoursePlanInput {
  courseSlug: string;
  period: string;
  learnerRef: string;
  mentorRef: string;
  modules: UtamvModuleEvidence[];
}

export interface UtamvCoursePlan {
  schema: typeof UTAMV_LIBRARY_SCHEMA;
  valid: boolean;
  errors: string[];
  courseSlug: string;
  courseTitle: string;
  level: UtamvLevel;
  hours: number;
  period: string;
  learnerRef: string;
  mentorRef: string;
  modulesCount: number;
  methodology: {
    framework: "4L_SDMD";
    phases: readonly string[];
    sdmd: readonly string[];
    aiDirectives: readonly string[];
  };
  status: "declared_plan";
  requiresHumanMentorReview: true;
  grantsCredential: false;
  operationalVerification: "UNVERIFIED";
  digest: string;
  limits: typeof UTAMV_LIBRARY_LIMITS;
}

/**
 * Valida un plan declarativo contra el catálogo existente: el curso debe
 * existir, periodo y referencias deben ser válidos y cada módulo del catálogo
 * debe tener un artefacto con digest SHA-256. No ejecuta el curso ni acredita
 * aprendizaje.
 */
export function buildUtamvCoursePlan(raw: unknown): UtamvCoursePlan {
  const input = requireRecord("utamvCoursePlan", raw) as unknown as UtamvCoursePlanInput;
  const courseSlug = requireString("courseSlug", input.courseSlug, 96);
  const course = findCourse(courseSlug);
  const period = requireString("period", input.period, 16);
  if (!PERIOD.test(period)) throw new Error("period: formato esperado AAAA-Qn o AAAA-Sn");
  const learnerRef = requirePseudoRef("learnerRef", input.learnerRef);
  const mentorRef = requirePseudoRef("mentorRef", input.mentorRef);
  if (learnerRef.toLowerCase() === mentorRef.toLowerCase()) {
    throw new Error("mentorRef: debe ser distinto de learnerRef");
  }
  if (!Array.isArray(input.modules)) throw new Error("modules: arreglo obligatorio");

  const errors: string[] = [];
  const expectedTitles = new Set(course.moduleTitles);
  const seenTitles = new Set<string>();
  const seenDigests = new Set<string>();
  const modules: UtamvModuleEvidence[] = [];
  for (const [index, rawModule] of input.modules.entries()) {
    const record = requireRecord(`modules[${index}]`, rawModule);
    const moduleTitle = requireString(`modules[${index}].moduleTitle`, record.moduleTitle, 160);
    const artifactDigest = requireString(`modules[${index}].artifactDigest`, record.artifactDigest, 80);
    if (!expectedTitles.has(moduleTitle)) errors.push(`modules[${index}]: módulo fuera del catálogo (${moduleTitle})`);
    if (seenTitles.has(moduleTitle)) errors.push(`modules[${index}]: módulo duplicado (${moduleTitle})`);
    if (!DIGEST.test(artifactDigest)) errors.push(`modules[${index}].artifactDigest: SHA-256 hexadecimal obligatorio`);
    if (seenDigests.has(artifactDigest)) errors.push(`modules[${index}].artifactDigest: artefacto repetido`);
    seenTitles.add(moduleTitle);
    seenDigests.add(artifactDigest);
    modules.push({ moduleTitle, artifactDigest });
  }
  for (const title of course.moduleTitles) {
    if (!seenTitles.has(title)) errors.push(`módulo del catálogo sin evidencia: ${title}`);
  }
  if (input.modules.length !== course.moduleTitles.length) {
    errors.push(`modules: se esperaban ${course.moduleTitles.length} artefactos y hay ${input.modules.length}`);
  }

  const body = {
    courseSlug: course.slug,
    courseTitle: course.title,
    level: course.level,
    hours: course.hours,
    period,
    learnerRef,
    mentorRef,
    modules,
    valid: errors.length === 0,
  };
  return {
    schema: UTAMV_LIBRARY_SCHEMA,
    valid: errors.length === 0,
    errors,
    courseSlug: course.slug,
    courseTitle: course.title,
    level: course.level,
    hours: course.hours,
    period,
    learnerRef,
    mentorRef,
    modulesCount: modules.length,
    methodology: {
      framework: "4L_SDMD",
      phases: [...UTAMV_METHODOLOGY_4L],
      sdmd: [...UTAMV_SDMD_PRINCIPLES],
      aiDirectives: [...UTAMV_AI_DIRECTIVES],
    },
    status: "declared_plan",
    requiresHumanMentorReview: true,
    grantsCredential: false,
    operationalVerification: "UNVERIFIED",
    digest: canonicalDigest(UTAMV_LIBRARY_SCHEMA, body),
    limits: UTAMV_LIBRARY_LIMITS,
  };
}

export interface UtamvMentorReview {
  planDigest: string;
  mentorRef: string;
  decision: "approve" | "reject";
  reviewedAt: string;
  humanConfirmed: true;
}

const MENTOR_REVIEW_DOMAIN = "TAMV-UTAMV-MENTOR-REVIEW-V1" as const;

function validateMentorReview(raw: unknown): UtamvMentorReview {
  const input = requireRecord("utamvMentorReview", raw);
  const planDigest = requireString("planDigest", input.planDigest, 128);
  if (!planDigest.startsWith("sha256:") || planDigest.length !== 71) {
    throw new Error("planDigest: digest canónico sha256: obligatorio");
  }
  const mentorRef = requirePseudoRef("mentorRef", input.mentorRef);
  if (input.decision !== "approve" && input.decision !== "reject") {
    throw new Error("decision: approve|reject obligatorio");
  }
  const reviewedAt = requireIso("reviewedAt", input.reviewedAt);
  if (input.humanConfirmed !== true) throw new Error("humanConfirmed: confirmación humana explícita obligatoria");
  return { planDigest, mentorRef, decision: input.decision, reviewedAt, humanConfirmed: true };
}

/** Firma una revisión humana de mentor con Ed25519 (la clave la aporta el llamador). */
export function signUtamvMentorReview(privateKey: KeyObject, rawReview: unknown): string {
  return signCanonicalPayload(privateKey, MENTOR_REVIEW_DOMAIN, validateMentorReview(rawReview));
}

export interface UtamvMentorReviewVerification {
  approved: boolean;
  reasons: string[];
  issuesCredential: false;
  requiresInstitutionalValidation: true;
  operationalVerification: "UNVERIFIED";
}

/** Verifica la firma humana; nunca emite credencial ni título académico. */
export function verifyUtamvMentorReview(
  publicKey: KeyObject,
  rawReview: unknown,
  signature: unknown,
): UtamvMentorReviewVerification {
  let review: UtamvMentorReview;
  try {
    review = validateMentorReview(rawReview);
  } catch (error) {
    return {
      approved: false,
      reasons: [error instanceof Error ? error.message : "revisión de mentor inválida"],
      issuesCredential: false,
      requiresInstitutionalValidation: true,
      operationalVerification: "UNVERIFIED",
    };
  }
  const validSignature = verifyCanonicalSignature(publicKey, MENTOR_REVIEW_DOMAIN, review, signature);
  const reasons: string[] = [];
  if (!validSignature) reasons.push("firma Ed25519 de revisión humana inválida");
  if (review.decision !== "approve") reasons.push("decisión de mentor no aprobatoria");
  return {
    approved: reasons.length === 0,
    reasons,
    issuesCredential: false,
    requiresInstitutionalValidation: true,
    operationalVerification: "UNVERIFIED",
  };
}
