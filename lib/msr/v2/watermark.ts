/**
 * MSR-F v2 · marcas de agua atestiguadas por pares (anti-rollback).
 *
 * Una tabla de épocas dentro de la misma base no frena un respaldo restaurado:
 * el respaldo la trae consigo. La defensa es una marca de agua firmada por los
 * validadores y conservada **fuera** del almacén que puede restaurarse. Al
 * arrancar, un nodo cuya cabeza local es más corta que la marca de agua
 * atestiguada por un quórum entra en N5 y no firma.
 *
 * Este módulo solo verifica y compara evidencia. No persiste nada, no decide
 * membresías y no sustituye el consenso: un atestador con clave comprometida
 * puede mentir dentro de su época. La resistencia real depende de que el
 * llamador exija un umbral de atestadores distintos y guarde la marca en su
 * propio almacén (memoria protegida, hardware o archivo separado).
 */
import { canonicalJson } from "./canonical.ts";
import { verifyEd25519Hex } from "./receipt.ts";
import type { SigAlg } from "./receipt.ts";

export const MSR_F_WATERMARK_DOMAIN = Buffer.from("TAMV-MSR-F2-HWM\0", "utf8");

export interface WatermarkBody {
  v: 2;
  federation: number;
  attester: string;
  epoch: number;
  height: number;
  headCertSha256: string;
}

export interface WatermarkAttestation extends WatermarkBody {
  signature: string;
}

export interface WatermarkMembership {
  federation: number;
  /** Época de la membresía que se usa para verificar las firmas. */
  epoch: number;
  /** Atestadores distintos necesarios para aceptar una marca de agua. */
  quorum: number;
  validators: Record<string, { alg: SigAlg; pub: string }>;
}

export interface WatermarkPoint {
  epoch: number;
  height: number;
  headCertSha256: string;
}

export type WatermarkStatus =
  | "OK"
  | "ROLLBACK_DETECTED"
  | "EQUIVOCATION_DETECTED"
  | "LOCAL_HEAD_MISMATCH"
  | "NO_QUORUM_EVIDENCE"
  | "INVALID_MEMBERSHIP";

export interface WatermarkAssessment {
  status: WatermarkStatus;
  /** Marca de agua aceptada (mayor época, altura y cabeza con quórum). */
  watermark: WatermarkPoint | null;
  /** Atestadores distintos que respaldan la marca de agua informada. */
  attestations: number;
  /** Atestaciones con firma válida, antes de agrupar por cabeza. */
  validAttestations: number;
}

const HASH = /^[0-9a-f]{64}$/u;
const HEX_SIGNATURE = /^[0-9a-f]{128}$/u;

function isSafeCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validBody(value: unknown): value is WatermarkBody {
  if (!isRecord(value)) return false;
  return (
    value.v === 2 &&
    Number.isSafeInteger(value.federation) &&
    Number(value.federation) > 0 &&
    typeof value.attester === "string" &&
    value.attester.length > 0 &&
    value.attester.length <= 128 &&
    isSafeCount(value.epoch) &&
    isSafeCount(value.height) &&
    typeof value.headCertSha256 === "string" &&
    HASH.test(value.headCertSha256)
  );
}

/** Bytes que firma el atestador: dominio propio + cuerpo canónico. */
export function watermarkSignableBytes(body: WatermarkBody): Buffer {
  return Buffer.concat([
    MSR_F_WATERMARK_DOMAIN,
    Buffer.from(canonicalJson(body), "utf8"),
  ]);
}

export function verifyWatermarkAttestation(
  attestation: WatermarkAttestation,
  membership: WatermarkMembership,
): boolean {
  if (!isRecord(attestation) || !validBody(attestation)) return false;
  if (!isRecord(membership) || !isRecord(membership.validators)) return false;
  if (!Number.isSafeInteger(membership.federation) || !Number.isSafeInteger(membership.epoch)) {
    return false;
  }
  if (attestation.federation !== membership.federation) return false;
  // Una membresía solo puede avalar marcas de su época o anteriores. Una marca
  // de una época futura no es verificable con estas claves y se rechaza.
  if (attestation.epoch > membership.epoch) return false;
  if (typeof attestation.signature !== "string" || !HEX_SIGNATURE.test(attestation.signature)) {
    return false;
  }
  const validator = membership.validators[attestation.attester];
  if (!validator || validator.alg !== "ed25519") return false;
  const body: WatermarkBody = {
    v: 2,
    federation: attestation.federation,
    attester: attestation.attester,
    epoch: attestation.epoch,
    height: attestation.height,
    headCertSha256: attestation.headCertSha256,
  };
  return verifyEd25519Hex(validator.pub, watermarkSignableBytes(body), attestation.signature);
}

function comparePoint(left: WatermarkPoint, right: WatermarkPoint): number {
  return (
    left.epoch - right.epoch ||
    left.height - right.height ||
    (left.headCertSha256 < right.headCertSha256
      ? -1
      : left.headCertSha256 > right.headCertSha256
        ? 1
        : 0)
  );
}

/**
 * Decide si la cabeza local es anterior a una marca de agua respaldada por el
 * quórum de la membresía. El resultado `ROLLBACK_DETECTED` obliga a N5: no
 * firmar ni ofrecer hijos hasta resincronizar con la federación.
 */
export function assessWatermark(input: {
  local: { epoch: number; height: number; headCertSha256: string };
  attestations: WatermarkAttestation[];
  membership: WatermarkMembership;
  threshold?: number;
}): WatermarkAssessment {
  const { local, attestations, membership } = input;
  const empty: WatermarkAssessment = {
    status: "INVALID_MEMBERSHIP",
    watermark: null,
    attestations: 0,
    validAttestations: 0,
  };

  if (
    !local ||
    !isSafeCount(local.epoch) ||
    !isSafeCount(local.height) ||
    typeof local.headCertSha256 !== "string" ||
    !HASH.test(local.headCertSha256) ||
    !Array.isArray(attestations) ||
    !isRecord(membership) ||
    !isRecord(membership.validators) ||
    !Number.isSafeInteger(membership.federation) ||
    membership.federation < 1 ||
    !Number.isSafeInteger(membership.epoch) ||
    membership.epoch < 0
  ) {
    return empty;
  }

  const validatorCount = Object.keys(membership.validators).length;
  const configuredQuorum = membership.quorum;
  const threshold = input.threshold ?? configuredQuorum;
  // A caller may request a stricter threshold, never a lower one than the
  // sealed membership's quorum. Validate the membership itself, not just the
  // requested threshold, so a malformed snapshot cannot make a weak quorum
  // look acceptable.
  if (
    validatorCount === 0 ||
    !Number.isSafeInteger(configuredQuorum) ||
    configuredQuorum < 1 ||
    configuredQuorum > validatorCount ||
    configuredQuorum * 2 <= validatorCount ||
    !Number.isSafeInteger(threshold) ||
    threshold < configuredQuorum ||
    threshold > validatorCount
  ) {
    return empty;
  }

  const groups = new Map<string, { point: WatermarkPoint; signers: Set<string> }>();
  let validAttestations = 0;

  for (const attestation of attestations) {
    if (!verifyWatermarkAttestation(attestation, membership)) continue;
    validAttestations += 1;
    const point: WatermarkPoint = {
      epoch: attestation.epoch,
      height: attestation.height,
      headCertSha256: attestation.headCertSha256,
    };
    const key = `${point.epoch}:${point.height}:${point.headCertSha256}`;
    const group = groups.get(key) ?? { point, signers: new Set<string>() };
    group.signers.add(attestation.attester);
    groups.set(key, group);
  }

  let winner: { point: WatermarkPoint; signers: Set<string> } | null = null;
  for (const group of groups.values()) {
    if (group.signers.size < threshold) continue;
    if (!winner || comparePoint(group.point, winner.point) > 0) winner = group;
  }

  if (!winner) {
    return {
      status: "NO_QUORUM_EVIDENCE",
      watermark: null,
      attestations: 0,
      validAttestations,
    };
  }

  // Dos cabezas distintas con quórum en la misma (época, altura) implican que
  // al menos un atestador firmó dos veces: evidencia de equivocación, no de fork
  // del diario. Se detiene la firma igual que ante un rollback.
  for (const group of groups.values()) {
    if (
      group.signers.size >= threshold &&
      group.point.epoch === winner.point.epoch &&
      group.point.height === winner.point.height &&
      group.point.headCertSha256 !== winner.point.headCertSha256
    ) {
      return {
        status: "EQUIVOCATION_DETECTED",
        watermark: winner.point,
        attestations: winner.signers.size,
        validAttestations,
      };
    }
  }

  const behind =
    local.epoch < winner.point.epoch ||
    (local.epoch === winner.point.epoch && local.height < winner.point.height);

  if (!behind &&
      local.epoch === winner.point.epoch &&
      local.height === winner.point.height &&
      local.headCertSha256 !== winner.point.headCertSha256) {
    return {
      status: "LOCAL_HEAD_MISMATCH",
      watermark: winner.point,
      attestations: winner.signers.size,
      validAttestations,
    };
  }

  return {
    status: behind ? "ROLLBACK_DETECTED" : "OK",
    watermark: winner.point,
    attestations: winner.signers.size,
    validAttestations,
  };
}
