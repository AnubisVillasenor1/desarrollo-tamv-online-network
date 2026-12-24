#!/usr/bin/env node
/**
 * Gate local de la Librería Maestra TAMV (lib/libreria/*.ts).
 *
 * Comprueba contratos deterministas sin red, límites UNVERIFIED, catálogo de
 * 41 habilidades, reconciliación con catálogos existentes y ausencia de
 * primitivas de red/reloj/aleatoriedad o afirmaciones de certificación.
 * No despliega, no certifica cumplimiento legal y no consulta servicios.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import * as crums from "../lib/libreria/tamvcrums-ecg.ts";
import * as crypto from "../lib/libreria/crypto.ts";
import * as eoct from "../lib/libreria/eoct-runtime.ts";
import * as openScience from "../lib/libreria/open-science.ts";
import * as playAndGo from "../lib/libreria/play-and-go.ts";
import * as rhnd from "../lib/libreria/rhnd.ts";
import * as skillsPack from "../lib/libreria/skills-pack.ts";
import * as utamv from "../lib/libreria/utamv-contract.ts";
import * as visual from "../lib/libreria/visual-catalog.ts";
import * as xclusive from "../lib/libreria/xclusive-contract.ts";
import { settleSale } from "../lib/licensing/monetization.ts";
import { UTAMV_CATALOG_STATUS, UTAMV_PROGRAM_STATS } from "../lib/utamv/catalog.ts";
import { PID_SCHEMES, getLicenseInfo } from "../lib/standard/taxonomy.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LIB_DIR = resolve(ROOT, "lib/libreria");
const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}

const expectedModules = [
  "crypto.ts",
  "eoct-runtime.ts",
  "open-science.ts",
  "play-and-go.ts",
  "rhnd.ts",
  "skills-pack.ts",
  "tamvcrums-ecg.ts",
  "utamv-contract.ts",
  "visual-catalog.ts",
  "xclusive-contract.ts",
];
const actualModules = readdirSync(LIB_DIR).filter((name) => name.endsWith(".ts")).sort();
check(
  JSON.stringify(actualModules) === JSON.stringify(expectedModules),
  `inventario de módulos inesperado: ${actualModules.join(", ")}`,
);

for (const name of actualModules) {
  const source = readFileSync(resolve(LIB_DIR, name), "utf8");
  if (/\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|process\.env|Math\.random|Date\.now|new Date\()/u.test(source) ||
      /from\s+["'](?:node:)?(?:http|https|net|tls|dgram|dns)["']/u.test(source)) {
    errors.push(`${name}: usa red, reloj, aleatoriedad o entorno; la librería debe ser determinista y offline`);
  }
  if (/\beval\s*\(|new\s+Function\s*\(/u.test(source)) {
    errors.push(`${name}: eval/new Function prohibidos`);
  }
  if (/operationalVerification\s*[:=]\s*"(?!UNVERIFIED")/u.test(source)) {
    errors.push(`${name}: operationalVerification distinto de UNVERIFIED`);
  }
  if (/legalCompliance\s*[:=]\s*"(?!UNVERIFIED")/u.test(source)) {
    errors.push(`${name}: legalCompliance distinto de UNVERIFIED`);
  }
  const emails = source.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu) ?? [];
  for (const email of emails) {
    if (email.toLowerCase() !== eoct.TIME_UP_MONITORING_CHANNEL.toLowerCase()) {
      errors.push(`${name}: correo no autorizado en la librería (${email.slice(0, 6)}…)`);
    }
  }
  if (/\b\d{4}-\d{4}-\d{4}-\d{3}[\dX]\b/u.test(source)) {
    errors.push(`${name}: posible identificador ORCID personal embebido`);
  }
}

const limits = {
  "tamvcrums-ecg": crums.TAMV_CRUMS_LIMITS,
  rhnd: rhnd.RHND_LIMITS,
  "eoct-runtime": eoct.EOCT_LIMITS,
  "skills-pack": skillsPack.TAMV_PACK_LIMITS,
  "visual-catalog": visual.VISUAL_LIBRARY_LIMITS,
  "utamv-contract": utamv.UTAMV_LIBRARY_LIMITS,
  "play-and-go": playAndGo.PLAY_AND_GO_LIMITS,
  "xclusive-contract": xclusive.XCLUSIVE_LIMITS,
  "open-science": openScience.OPEN_SCIENCE_LIMITS,
};
for (const [name, value] of Object.entries(limits)) {
  check(value.operationalVerification === "UNVERIFIED", `${name}: operationalVerification debe ser UNVERIFIED`);
}
for (const name of ["eoct-runtime", "utamv-contract", "play-and-go", "xclusive-contract", "open-science"]) {
  check(limits[name].legalCompliance === "UNVERIFIED", `${name}: legalCompliance debe ser UNVERIFIED`);
}

const pack = skillsPack.validateTamvPack();
check(pack.valid && pack.total === 41, `tamv-pack inválido: ${pack.errors.join("; ")}`);
check(
  skillsPack.TAMV_PACK_SKILLS.length === 41 &&
    Object.values(skillsPack.TAMV_PACK_MODULE_COUNTS).reduce((sum, value) => sum + value, 0) === 41,
  "tamv-pack: conteo distinto de 41",
);
check(
  skillsPack.TAMV_PACK_MANDATORY_LEGEND ===
    "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses",
  "tamv-pack: leyenda obligatoria alterada",
);
const artifact = skillsPack.finalizeTamvPackArtifact({
  skillId: "tamv-pack/creator-os/01-workflow",
  title: "Verificación local",
  body: "Artefacto declarativo de prueba.",
  generatedAt: "2026-01-01T00:00:00.000Z",
});
check(artifact.content.endsWith(skillsPack.TAMV_PACK_MANDATORY_LEGEND), "tamv-pack: leyenda ausente al pie");
check(!skillsPack.validateTamvPack([...skillsPack.TAMV_PACK_SKILLS].slice(0, 40)).valid, "tamv-pack: catálogo truncado aceptado");

const visualCheck = visual.reconcileVisualCatalog();
check(visualCheck.coherent && visualCheck.issues.length === 0, `visual-catalog: ${visualCheck.issues.join("; ")}`);
check(visualCheck.documentaryAssets === 24 && visualCheck.overlapCount === 0, "visual-catalog: conteo o solapamiento inesperado");
check(visualCheck.separateCatalogs === true && visualCheck.existingCatalog.total > 0, "visual-catalog: falta catálogo existente");

const utamvSummary = utamv.summarizeUtamvCatalog();
check(utamvSummary.courseCount === UTAMV_PROGRAM_STATS.courseCount, "utamv: courseCount no reconcilia");
check(utamvSummary.totalHours === UTAMV_PROGRAM_STATS.totalHours, "utamv: totalHours no reconcilia");
check(utamvSummary.catalogStatus === UTAMV_CATALOG_STATUS.label, "utamv: estado de catálogo no reconcilia");
check(utamvSummary.limits.grantsCredential === false && utamvSummary.limits.claimsRvoe === false, "utamv: límites alterados");

const profile = playAndGo.defaultPlayAndGoDspProfile();
const dsp = playAndGo.validatePlayAndGoDsp(profile);
check(dsp.valid, `play-and-go: perfil DSP inválido (${dsp.errors.join("; ")})`);
check(profile.fftSize === 2048 && profile.smoothingTimeConstant === 0.85, "play-and-go: parámetros DSP alterados");
const settlement = playAndGo.settlePlayAndGoRevenue({ grossCents: 10_000 });
const delegated = settleSale({ assetClass: "marketplace_listing", grossCents: 10_000, creatorShareBps: 7_500 });
check(settlement.creatorCents === 7_500 && settlement.platformCents === 2_500, "play-and-go: reparto distinto de 75/25");
check(
  settlement.creatorCents === delegated.creatorCents && settlement.platformCents === delegated.platformCents,
  "play-and-go: el reparto no coincide con la economía existente",
);

const xclusiveVisual = xclusive.validateXclusiveVisualSpec(xclusive.defaultXclusiveVisualSpec());
check(xclusiveVisual.valid, `xclusive: especificación visual inválida (${xclusiveVisual.errors.join("; ")})`);
check(xclusive.XCLUSIVE_LEGEND === "El paraiso prohibido.", "xclusive: leyenda exacta alterada");
check(
  !xclusive.validateXclusiveVisualSpec({ ...xclusive.defaultXclusiveVisualSpec(), legend: "Otra" }).valid,
  "xclusive: leyenda distinta aceptada",
);

const fair = [...openScience.FAIR_PRINCIPLES];
const posi = [...openScience.POSI_DIMENSIONS];
const license = getLicenseInfo("MIT");
const osRecord = openScience.validateOpenScienceRecord({
  id: "verificacion-local-001",
  title: "Registro declarativo de verificación local",
  version: "1.0.0",
  pid: { scheme: PID_SCHEMES[0], value: "10.0000/verificacion.local" },
  license: "MIT",
  fair,
  posi,
  reviewStatus: "REVIEWED",
  evidenceRefs: ["evidencia-verificacion-001"],
});
check(osRecord.valid && osRecord.distributable, `open-science: registro válido rechazado (${osRecord.reasons.join("; ")})`);
check(Boolean(license && license.osiApproved), "open-science: licencia MIT ausente del catálogo común");
const pendingOs = openScience.validateOpenScienceRecord({
  id: "verificacion-local-002",
  title: "Registro pendiente de revisión",
  version: "1.0.0",
  pid: { scheme: "doi", value: "10.0000/verificacion.local" },
  license: "MIT",
  fair,
  posi,
  reviewStatus: "UNREVIEWED",
  evidenceRefs: ["evidencia-verificacion-001"],
});
check(!pendingOs.distributable && pendingOs.status === "UNREVIEWED_DO_NOT_DISTRIBUTE", "open-science: revisión pendiente distribuible");

const governance = rhnd.governDecodingParameters(
  { userVulnerability: 0, topicSensitivity: 0 },
  { temperature: 0.7, topP: 0.9, presencePenalty: 0 },
);
check(governance.governor.fired && governance.governor.profile === "Neutral", "rhnd: señal baja no produce perfil Neutral");
check(governance.decoding.clamped === false, "rhnd: parámetros dentro de cota fueron recortados");
const hardGovernance = rhnd.governDecodingParameters(
  { userVulnerability: 1, topicSensitivity: 1 },
  { temperature: 1.5, topP: 0.99, presencePenalty: 1.2 },
);
check(hardGovernance.governor.profile === "Restrictive" && hardGovernance.decoding.clamped, "rhnd: señal crítica no se acota");
check(hardGovernance.decoding.temperature <= 0.25 && hardGovernance.decoding.topP <= 0.75, "rhnd: cotas críticas excedidas");

const ecg = crums.classifyEcgPattern({
  sessionDurationMin: 10,
  timeOnPageMin: 2,
  navJumpsPer10Min: 1,
  burstActionsPer30Sec: 1,
  revisitRate: 0,
});
check(ecg.pattern === "stable" && ecg.rule === "default_stable", "tamvcrums-ecg: clasificación estable inesperada");
const consent = crums.resolveEffectiveConsent({
  sessionTelemetry: true,
  episodicContext: false,
  semanticLongTerm: true,
  biometricAffect: true,
});
check(consent.valid && !consent.effective.semanticLongTerm, "tamvcrums-ecg: jerarquía de consentimiento no acumulativa");
check(!crums.evaluateConsentUse(consent.requested, "semantic_memory").allowed, "tamvcrums-ecg: uso permitido sin capa inferior");

const tina = eoct.classifyTina({});
check(tina.classification === "TYPE_1_CRITICAL" && tina.rule === "ambiguous_default_critical", "eoct: TINA no falla cerrado");
check(eoct.TIME_UP_FROZEN_NODES.length === 4 && eoct.PENTANODAL_NODES.length === 5, "eoct: topología inesperada");
check(typeof crypto.signCanonicalPayload === "function" && crypto.AES_256_KEY_BYTES === 32, "crypto: primitivas ausentes");

if (errors.length > 0) {
  console.error("TAMV Librería Maestra: FAIL");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `TAMV Librería Maestra: OK - ${actualModules.length} módulos, ${pack.total} skills, ` +
      `${visualCheck.documentaryAssets} activos visuales documentales reconciliados; ` +
      "operationalVerification=UNVERIFIED, sin red, despliegue ni certificación.",
  );
}
