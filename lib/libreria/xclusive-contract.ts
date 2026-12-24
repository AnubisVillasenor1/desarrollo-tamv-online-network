/**
 * Xclusive (XTRIME VIP CLUB) - contrato de identidad visual, leyenda y
 * solicitudes de derechos ARCO (Manual Operativo Nodo Cero, 05_03 sección 6).
 *
 * Límites honestos:
 * - No renderiza la identidad visual ni emite credenciales.
 * - No opera un panel ARCO, no verifica identidades ni borra datos reales.
 * - No asesora jurídicamente ni certifica cumplimiento de LFPDPPP/GDPR:
 *   `legalCompliance: "UNVERIFIED"`.
 * - No lee, almacena ni devuelve datos personales: sólo recibos con
 *   compromisos (digests) y referencias seudónimas.
 * - `operationalVerification: "UNVERIFIED"`.
 */

import type { KeyObject } from "node:crypto";

import {
  canonicalDigest,
  canonicalJson,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";
import {
  AES_256_KEY_BYTES,
  signCanonicalPayload,
  verifyCanonicalSignature,
  aes256GcmEncrypt,
  aes256GcmDecrypt,
  type AesGcmEnvelope,
} from "./crypto.ts";

export const XCLUSIVE_SCHEMA = "TAMV-XCLUSIVE-CONTRACT-V1" as const;

export const XCLUSIVE_LIMITS = {
  operationalVerification: "UNVERIFIED",
  legalCompliance: "UNVERIFIED",
  rendersVisualIdentity: false,
  grantsLegalAdvice: false,
  executesDataDeletion: false,
  readsPersonalData: false,
  verifiesIdentityDocuments: false,
} as const;

export const XCLUSIVE_LEGEND = "El paraiso prohibido." as const;

export const XCLUSIVE_PALETTE = {
  cherryWine: "#581845",
  burgundy: "#800020",
  carbonBlack: "#0A0A0C",
} as const;

export const XCLUSIVE_VISUAL_RULES = {
  palette: XCLUSIVE_PALETTE,
  geometry: {
    triangles: "equilateral_isosceles",
    maxStrokePx: 1,
    concentricBalanceCircles: true,
  },
  florals: {
    roses2d: true,
    thorns: true,
    monochromeOrNeutral: true,
    saturatedGradients: false,
  },
  legend: XCLUSIVE_LEGEND,
  legendRequiredInEveryHeader: true,
} as const;

export interface XclusiveVisualSpec {
  palette: { cherryWine: string; burgundy: string; carbonBlack: string };
  geometry: { triangles: string; maxStrokePx: number; concentricBalanceCircles: boolean };
  florals: { roses2d: boolean; thorns: boolean; monochromeOrNeutral: boolean; saturatedGradients: boolean };
  legend: string;
}

export function defaultXclusiveVisualSpec(): XclusiveVisualSpec {
  return {
    palette: { ...XCLUSIVE_PALETTE },
    geometry: { ...XCLUSIVE_VISUAL_RULES.geometry },
    florals: { ...XCLUSIVE_VISUAL_RULES.florals },
    legend: XCLUSIVE_LEGEND,
  };
}

export interface XclusiveVisualValidation {
  schema: typeof XCLUSIVE_SCHEMA;
  valid: boolean;
  errors: string[];
  legend: typeof XCLUSIVE_LEGEND;
  rules: typeof XCLUSIVE_VISUAL_RULES;
  digest: string;
  limits: typeof XCLUSIVE_LIMITS;
}

/** Valida la dirección artística declarada; no dibuja ni certifica autoría. */
export function validateXclusiveVisualSpec(raw: unknown): XclusiveVisualValidation {
  const input = requireRecord("xclusiveVisual", raw);
  const palette = requireRecord("xclusiveVisual.palette", input.palette);
  const geometry = requireRecord("xclusiveVisual.geometry", input.geometry);
  const florals = requireRecord("xclusiveVisual.florals", input.florals);
  const errors: string[] = [];

  for (const [key, expected] of Object.entries(XCLUSIVE_PALETTE)) {
    if (palette[key] !== expected) errors.push(`palette.${key}: se requiere ${expected}`);
  }
  if (geometry.triangles !== "equilateral_isosceles") {
    errors.push("geometry.triangles: se requiere equilateral_isosceles");
  }
  if (typeof geometry.maxStrokePx !== "number" || !(geometry.maxStrokePx > 0 && geometry.maxStrokePx <= 1)) {
    errors.push("geometry.maxStrokePx: debe ser > 0 y <= 1");
  }
  if (geometry.concentricBalanceCircles !== true) {
    errors.push("geometry.concentricBalanceCircles: obligatorio");
  }
  if (florals.roses2d !== true) errors.push("florals.roses2d: obligatorio");
  if (florals.thorns !== true) errors.push("florals.thorns: obligatorio");
  if (florals.monochromeOrNeutral !== true) errors.push("florals.monochromeOrNeutral: obligatorio");
  if (florals.saturatedGradients !== false) errors.push("florals.saturatedGradients: prohibidos");
  if (input.legend !== XCLUSIVE_LEGEND) {
    errors.push(`legend: toda cabecera debe mostrar exactamente «${XCLUSIVE_LEGEND}»`);
  }

  const body = {
    valid: errors.length === 0,
    errors,
    checked: {
      palette: {
        cherryWine: typeof palette.cherryWine === "string" ? palette.cherryWine : null,
        burgundy: typeof palette.burgundy === "string" ? palette.burgundy : null,
        carbonBlack: typeof palette.carbonBlack === "string" ? palette.carbonBlack : null,
      },
      triangles: typeof geometry.triangles === "string" ? geometry.triangles : null,
      maxStrokePx: typeof geometry.maxStrokePx === "number" ? geometry.maxStrokePx : null,
      concentricBalanceCircles: geometry.concentricBalanceCircles === true,
      roses2d: florals.roses2d === true,
      thorns: florals.thorns === true,
      monochromeOrNeutral: florals.monochromeOrNeutral === true,
      saturatedGradients: florals.saturatedGradients === true,
      legend: typeof input.legend === "string" ? input.legend.slice(0, 64) : null,
    },
  };
  return {
    schema: XCLUSIVE_SCHEMA,
    valid: errors.length === 0,
    errors,
    legend: XCLUSIVE_LEGEND,
    rules: XCLUSIVE_VISUAL_RULES,
    digest: canonicalDigest("TAMV-XCLUSIVE-VISUAL-V1", body),
    limits: XCLUSIVE_LIMITS,
  };
}

/* ------------------------------ Derechos ARCO ------------------------------ */

export const ARCO_RIGHTS = ["ACCESO", "RECTIFICACION", "CANCELACION", "OPOSICION"] as const;
export type ArcoRight = (typeof ARCO_RIGHTS)[number];

export const ARCO_SCOPES = [
  "membership_metadata",
  "consumption_records",
  "biometric_templates",
  "telemetry",
] as const;
export type ArcoScope = (typeof ARCO_SCOPES)[number];

export interface ArcoRequestInput {
  right: ArcoRight;
  scope: ArcoScope;
  subjectRef: string;
  requestedAt: string;
  confirmed: true;
}

export interface ArcoRequestReceipt {
  schema: "TAMV-XCLUSIVE-ARCO-RECEIPT-V1";
  requestId: string;
  right: ArcoRight;
  scope: ArcoScope;
  requestedAt: string;
  subjectCommitment: string;
  status: "RECEIVED";
  requiresHumanReview: true;
  exercisesRight: false;
  receiptDigest: string;
  limits: typeof XCLUSIVE_LIMITS;
}

const PSEUDO_REF = /^[a-z0-9][a-z0-9._:-]{7,95}$/iu;
const ARCO_REQUEST_DOMAIN = "TAMV-XCLUSIVE-ARCO-REQUEST-V1" as const;

function requireIso(name: string, value: unknown): string {
  const text = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(text))) throw new Error(`${name}: marca ISO inválida`);
  return text;
}

/**
 * Crea un recibo de solicitud ARCO sin incluir el identificador del titular:
 * sólo un compromiso SHA-256. No ejerce el derecho ni programa borrados.
 */
export function createArcoRequest(raw: unknown): ArcoRequestReceipt {
  const input = requireRecord("arcoRequest", raw) as unknown as ArcoRequestInput;
  if (!ARCO_RIGHTS.includes(input.right)) throw new Error("right: derecho ARCO no permitido");
  if (!ARCO_SCOPES.includes(input.scope)) throw new Error("scope: alcance ARCO no permitido");
  const subjectRef = requireString("subjectRef", input.subjectRef, 96);
  if (subjectRef.includes("@") || !PSEUDO_REF.test(subjectRef)) {
    throw new Error("subjectRef: referencia seudónima obligatoria (sin correo ni datos personales)");
  }
  const requestedAt = requireIso("requestedAt", input.requestedAt);
  if (input.confirmed !== true) throw new Error("confirmed: confirmación explícita del titular obligatoria");

  const subjectCommitment = canonicalDigest("TAMV-XCLUSIVE-ARCO-SUBJECT-V1", { subjectRef });
  const requestId = `arco_${canonicalDigest("TAMV-XCLUSIVE-ARCO-REQUEST-ID-V1", {
    right: input.right,
    scope: input.scope,
    subjectCommitment,
    requestedAt,
  }).slice("sha256:".length, "sha256:".length + 24)}`;
  const body = {
    schema: "TAMV-XCLUSIVE-ARCO-RECEIPT-V1" as const,
    requestId,
    right: input.right,
    scope: input.scope,
    requestedAt,
    subjectCommitment,
    status: "RECEIVED" as const,
    requiresHumanReview: true as const,
    exercisesRight: false as const,
  };
  return {
    ...body,
    receiptDigest: canonicalDigest("TAMV-XCLUSIVE-ARCO-RECEIPT-V1", body),
    limits: XCLUSIVE_LIMITS,
  };
}

function signedArcoPayload(receipt: ArcoRequestReceipt) {
  return {
    requestId: receipt.requestId,
    right: receipt.right,
    scope: receipt.scope,
    requestedAt: receipt.requestedAt,
    subjectCommitment: receipt.subjectCommitment,
    receiptDigest: receipt.receiptDigest,
  };
}

function validateArcoReceipt(raw: unknown): ArcoRequestReceipt {
  const candidate = requireRecord("arcoReceipt", raw) as unknown as ArcoRequestReceipt;
  if (candidate.schema !== "TAMV-XCLUSIVE-ARCO-RECEIPT-V1") throw new Error("arcoReceipt.schema inválido");
  if (!ARCO_RIGHTS.includes(candidate.right)) throw new Error("arcoReceipt.right inválido");
  if (!ARCO_SCOPES.includes(candidate.scope)) throw new Error("arcoReceipt.scope inválido");
  const requestedAt = requireIso("arcoReceipt.requestedAt", candidate.requestedAt);
  const requestId = requireString("arcoReceipt.requestId", candidate.requestId, 64);
  if (!/^arco_[0-9a-f]{24}$/u.test(requestId)) throw new Error("arcoReceipt.requestId inválido");
  const subjectCommitment = requireString("arcoReceipt.subjectCommitment", candidate.subjectCommitment, 80);
  if (!/^sha256:[0-9a-f]{64}$/u.test(subjectCommitment)) throw new Error("arcoReceipt.subjectCommitment inválido");
  const receiptDigest = requireString("arcoReceipt.receiptDigest", candidate.receiptDigest, 80);
  if (candidate.status !== "RECEIVED" || candidate.requiresHumanReview !== true || candidate.exercisesRight !== false) {
    throw new Error("arcoReceipt: estado o garantías alteradas");
  }
  const body = {
    schema: "TAMV-XCLUSIVE-ARCO-RECEIPT-V1" as const,
    requestId,
    right: candidate.right,
    scope: candidate.scope,
    requestedAt,
    subjectCommitment,
    status: "RECEIVED" as const,
    requiresHumanReview: true as const,
    exercisesRight: false as const,
  };
  if (canonicalDigest("TAMV-XCLUSIVE-ARCO-RECEIPT-V1", body) !== receiptDigest) {
    throw new Error("arcoReceipt.receiptDigest no coincide");
  }
  return { ...body, receiptDigest, limits: XCLUSIVE_LIMITS };
}

/** Firma el recibo ARCO con la clave Ed25519 del interesado (sin custodiar PII). */
export function signArcoRequest(privateKey: KeyObject, rawReceipt: unknown): string {
  const receipt = validateArcoReceipt(rawReceipt);
  return signCanonicalPayload(privateKey, ARCO_REQUEST_DOMAIN, signedArcoPayload(receipt));
}

export function verifyArcoRequestSignature(
  publicKey: KeyObject,
  rawReceipt: unknown,
  signature: unknown,
): boolean {
  try {
    const receipt = validateArcoReceipt(rawReceipt);
    return verifyCanonicalSignature(publicKey, ARCO_REQUEST_DOMAIN, signedArcoPayload(receipt), signature);
  } catch {
    return false;
  }
}

export interface ArcoAdmissionResult {
  accepted: boolean;
  reasons: string[];
  requestId: string | null;
  nextStep: "remitir_a_revision_humana" | "rechazado";
  exercisesRight: false;
  requiresHumanReview: true;
  digest: string;
  limits: typeof XCLUSIVE_LIMITS;
}

/**
 * Admite a revisión humana una solicitud ARCO firmada, verificando integridad,
 * firma y que la marca solicitada no sea futura. No concede ni ejecuta el derecho.
 */
export function evaluateArcoRequest(raw: unknown): ArcoAdmissionResult {
  const input = requireRecord("arcoAdmission", raw);
  const now = requireIso("now", input.now);
  const reasons: string[] = [];
  let receipt: ArcoRequestReceipt | null = null;
  try {
    receipt = validateArcoReceipt(input.receipt);
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "recibo ARCO inválido");
  }
  if (receipt) {
    if (Date.parse(receipt.requestedAt) > Date.parse(now)) {
      reasons.push("arcoReceipt.requestedAt: no puede ser posterior a now");
    }
    let validSignature = false;
    try {
      validSignature = verifyCanonicalSignature(
        input.publicKey as KeyObject,
        ARCO_REQUEST_DOMAIN,
        signedArcoPayload(receipt),
        input.signature,
      );
    } catch (error) {
      reasons.push(error instanceof Error ? error.message : "clave pública Ed25519 inválida");
    }
    if (!validSignature && !reasons.some((reason) => reason.includes("firma"))) {
      reasons.push("firma Ed25519 de la solicitud ARCO inválida");
    }
  }
  const accepted = reasons.length === 0;
  const body = {
    accepted,
    reasons,
    requestId: receipt?.requestId ?? null,
    nextStep: accepted ? ("remitir_a_revision_humana" as const) : ("rechazado" as const),
    exercisesRight: false as const,
    requiresHumanReview: true as const,
  };
  return {
    ...body,
    digest: canonicalDigest("TAMV-XCLUSIVE-ARCO-ADMISSION-V1", body),
    limits: XCLUSIVE_LIMITS,
  };
}

/** Cifra un registro ARCO con AES-256-GCM; la clave y el IV los aporta el llamador. */
export function sealArcoRecord(
  key: Uint8Array,
  record: unknown,
  options: { iv: Uint8Array; aad?: string },
): AesGcmEnvelope {
  if (!(key instanceof Uint8Array) || key.byteLength !== AES_256_KEY_BYTES) {
    throw new Error(`key: se requieren ${AES_256_KEY_BYTES} bytes`);
  }
  return aes256GcmEncrypt(key, canonicalJson(record), {
    iv: options?.iv,
    aad: options?.aad ?? "TAMV-XCLUSIVE-ARCO-RECORD-V1",
  });
}

export function openArcoRecord(
  key: Uint8Array,
  envelope: AesGcmEnvelope,
  options: { aad?: string } = {},
): unknown {
  const plaintext = aes256GcmDecrypt(key, envelope, {
    aad: options.aad ?? "TAMV-XCLUSIVE-ARCO-RECORD-V1",
  });
  return JSON.parse(plaintext) as unknown;
}
