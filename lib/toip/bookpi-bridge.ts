/**
 * TOIP → BookPI bridge.
 * Copyright (c) 2026 TAMV Online Network. All rights reserved.
 * See LICENSES/TOIP-PROPRIETARY.txt.
 *
 * This bridge verifies the TOIP signature and content digest before calling the
 * strict BookPI registry. The registry's configured store determines durability.
 */
import { BookpiEvidenceRegistry } from "../isabella/cognitive/bookpi-evidence-registry.ts";
import { toipRecordToBookpiInput, verifyToipRecord, type ToipSignedRecord } from "./v0_3.ts";

export type ToipBookpiResult =
  | { ok: true; record: Awaited<ReturnType<BookpiEvidenceRegistry["register"]>> extends { ok: true; value: infer T } ? T : never }
  | { ok: false; code: "TOIP_VERIFICATION_FAILED" | "BOOKPI_REGISTRATION_FAILED"; detail?: string };

export async function registerVerifiedToipRecordInBookpi(
  registry: BookpiEvidenceRegistry,
  record: ToipSignedRecord,
  content: string | Uint8Array,
  title: string,
): Promise<ToipBookpiResult> {
  const verification = verifyToipRecord(record, content);
  if (!verification.valid) return { ok: false, code: "TOIP_VERIFICATION_FAILED", detail: verification.code };
  const registered = await registry.register(toipRecordToBookpiInput(record, title));
  if (!registered.ok) return { ok: false, code: "BOOKPI_REGISTRATION_FAILED", detail: registered.code };
  return { ok: true, record: registered.value };
}
