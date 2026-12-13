/**
 * Punto de entrada de la capa nativa de skills de TAMV.
 *
 * `createDefaultRegistry()` devuelve un registro determinista con las skills
 * incluidas en el repositorio. No ejecuta red, no lee variables de entorno y no
 * escribe archivos: las skills reciben sus datos y declaran su evidencia.
 */
import { SkillRegistry } from "./registry.ts";
import { readinessSkill } from "./packs/readiness.ts";
import { evidenceGateSkill } from "./packs/evidence.ts";
import { secretBoundarySkill } from "./packs/secret-boundary.ts";
import { presentationOutlineSkill } from "./packs/presentation.ts";
import { argusSkill, lumenSkill, mnemosSkill, orionSkill, sophiaSkill } from "./packs/isabella.ts";
import { nanolizeSkill } from "./packs/nanolize.ts";

export * from "./contracts.ts";
export { SkillRegistry, runSkill, runFederation } from "./registry.ts";
export type { RunSkillOptions } from "./registry.ts";
export {
  SECRET_PATTERNS,
  scanForSecrets,
  redactSecrets,
  redactDeep,
  assertNoSecrets,
} from "./output-gate.ts";
export type { SecretFinding, SecretScan } from "./output-gate.ts";
export { readinessSkill, computeReadiness } from "./packs/readiness.ts";
export type { ReadinessInput, ReadinessOutput } from "./packs/readiness.ts";
export { evidenceGateSkill } from "./packs/evidence.ts";
export type { ClaimInput, ClaimOutput } from "./packs/evidence.ts";
export { secretBoundarySkill } from "./packs/secret-boundary.ts";
export type { SecretBoundaryInput, SecretBoundaryOutput } from "./packs/secret-boundary.ts";
export { presentationOutlineSkill, buildDeck } from "./packs/presentation.ts";
export type { DeckFact, DeckInput, DeckOutput, DeckSlide } from "./packs/presentation.ts";
export {
  orionSkill,
  sophiaSkill,
  argusSkill,
  mnemosSkill,
  lumenSkill,
} from "./packs/isabella.ts";
export type { OrionSkillInput, LumenSkillInput } from "./packs/isabella.ts";
export { nanolizeSkill } from "./packs/nanolize.ts";
export type { NanolizeSkillInput, NanolizeSkillOutput } from "./packs/nanolize.ts";

export const DEFAULT_SKILL_IDS = [
  "communication.presentation-outline",
  "governance.evidence-gate",
  "governance.readiness-scorecard",
  "security.secret-boundary",
  "skill.argus",
  "skill.lumen",
  "skill.mnemos",
  "skill.nanolize",
  "skill.orion",
  "skill.sophia",
] as const;

export function createDefaultRegistry(): SkillRegistry {
  return new SkillRegistry()
    .register(readinessSkill)
    .register(evidenceGateSkill)
    .register(secretBoundarySkill)
    .register(presentationOutlineSkill)
    .register(orionSkill)
    .register(sophiaSkill)
    .register(argusSkill)
    .register(mnemosSkill)
    .register(lumenSkill)
    .register(nanolizeSkill);
}
