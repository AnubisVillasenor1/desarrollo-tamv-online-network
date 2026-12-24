/**
 * Play & Go - contrato de arquitectura DSP local y reparto 75/25
 * (Librería Maestra, 05_03 secciones 5.1 y 5.2).
 *
 * Reconciliación con lo existente: el reparto no se reimplementa; delega en
 * `settleSale({ assetClass: "marketplace_listing" })` de
 * `lib/licensing/monetization.ts` y verifica que el contrato sea 7500/2500 bps.
 *
 * Límites honestos:
 * - No ejecuta Web Audio API, Tone.js, streaming ni render de audio.
 * - No procesa pagos, liquidaciones, impuestos ni obligaciones fiscales.
 * - No garantiza ingresos: sólo describe el reparto contractual sobre el neto.
 * - `operationalVerification: "UNVERIFIED"`, `legalCompliance: "UNVERIFIED"`.
 */

import {
  ASSET_POLICIES,
  describeRevenueModel,
  settleSale,
  type Settlement,
} from "../licensing/monetization.ts";
import { canonicalDigest, requireRecord } from "../governance/canonical-json.ts";

export const PLAY_AND_GO_SCHEMA = "TAMV-PLAY-AND-GO-CONTRACT-V1" as const;

export const PLAY_AND_GO_LIMITS = {
  operationalVerification: "UNVERIFIED",
  legalCompliance: "UNVERIFIED",
  executesAudioDsp: false,
  processesPayments: false,
  guaranteesIncome: false,
  requiresCentralServerDsp: false,
  settlesRealMoney: false,
} as const;

export const PLAY_AND_GO_DSP = {
  webAudio: {
    api: "Web Audio API",
    node: "AnalyserNode",
    fftSize: 2048,
    smoothingTimeConstant: 0.85,
    execution: "client-side",
  },
  toneJs: {
    library: "Tone.js",
    execution: "client-side",
    stages: [
      "mixer",
      "aux-bus-routing",
      "lowpass-filter",
      "convolution-reverb",
      "multiband-compression",
    ],
  },
} as const;

export interface PlayAndGoDspProfile {
  runtime: "browser-web-audio";
  fftSize: number;
  smoothingTimeConstant: number;
  clientSideOnly: boolean;
  serverUpload: boolean;
  toneStages: string[];
}

const REQUIRED_TONE_STAGES = PLAY_AND_GO_DSP.toneJs.stages;

function validateDspInput(raw: unknown): PlayAndGoDspProfile {
  const input = requireRecord("playAndGoDsp", raw);
  return {
    runtime: input.runtime as PlayAndGoDspProfile["runtime"],
    fftSize: input.fftSize as number,
    smoothingTimeConstant: input.smoothingTimeConstant as number,
    clientSideOnly: input.clientSideOnly as boolean,
    serverUpload: input.serverUpload as boolean,
    toneStages: Array.isArray(input.toneStages) ? [...input.toneStages] : [],
  };
}

/** Perfil de referencia exacto del manual para pruebas y validadores. */
export function defaultPlayAndGoDspProfile(): PlayAndGoDspProfile {
  return {
    runtime: "browser-web-audio",
    fftSize: PLAY_AND_GO_DSP.webAudio.fftSize,
    smoothingTimeConstant: PLAY_AND_GO_DSP.webAudio.smoothingTimeConstant,
    clientSideOnly: true,
    serverUpload: false,
    toneStages: [...REQUIRED_TONE_STAGES],
  };
}

export interface PlayAndGoDspValidation {
  schema: typeof PLAY_AND_GO_SCHEMA;
  valid: boolean;
  errors: string[];
  profile: PlayAndGoDspProfile;
  architecture: typeof PLAY_AND_GO_DSP;
  digest: string;
  limits: typeof PLAY_AND_GO_LIMITS;
}

/**
 * Verifica que el perfil DSP sea local y cumpla los parámetros publicados:
 * FFT 2048, suavizado 0.85, sin carga al servidor y cadena Tone.js completa.
 */
export function validatePlayAndGoDsp(raw: unknown): PlayAndGoDspValidation {
  const profile = validateDspInput(raw);
  const errors: string[] = [];
  if (profile.runtime !== "browser-web-audio") errors.push("runtime: browser-web-audio obligatorio");
  if (profile.fftSize !== PLAY_AND_GO_DSP.webAudio.fftSize) errors.push("fftSize: se requiere 2048");
  if (profile.smoothingTimeConstant !== PLAY_AND_GO_DSP.webAudio.smoothingTimeConstant) {
    errors.push("smoothingTimeConstant: se requiere 0.85");
  }
  if (profile.clientSideOnly !== true) errors.push("clientSideOnly: el DSP debe residir en el cliente");
  if (profile.serverUpload !== false) errors.push("serverUpload: prohibido subir audio o telemetría al servidor");
  const missing = REQUIRED_TONE_STAGES.filter((stage) => !profile.toneStages.includes(stage));
  for (const stage of missing) errors.push(`toneStages: etapa obligatoria ausente (${stage})`);
  const unknown = profile.toneStages.filter((stage) => !(REQUIRED_TONE_STAGES as readonly string[]).includes(stage));
  if (unknown.length > 0) errors.push(`toneStages: etapas no declaradas (${unknown.join(", ")})`);
  const body = { profile, architecture: PLAY_AND_GO_DSP, errors, valid: errors.length === 0 };
  return {
    schema: PLAY_AND_GO_SCHEMA,
    valid: errors.length === 0,
    errors,
    profile,
    architecture: PLAY_AND_GO_DSP,
    digest: canonicalDigest("TAMV-PLAY-AND-GO-DSP-V1", body),
    limits: PLAY_AND_GO_LIMITS,
  };
}

export interface PlayAndGoRevenueInput {
  grossCents: number;
  processorFeeCents?: number;
  refundedCents?: number;
}

export interface PlayAndGoSettlement extends Settlement {
  readonly schema: typeof PLAY_AND_GO_SCHEMA;
  readonly splitRule: "75/25-net";
  readonly creatorSharePct: 75;
  readonly platformSharePct: 25;
  readonly revenueModel: string;
  readonly digest: string;
  readonly limits: typeof PLAY_AND_GO_LIMITS;
}

/**
 * Calcula el reparto 75/25 sobre el neto de una venta concreta usando la
 * economía existente. No liquida ni garantiza ingresos.
 */
export function settlePlayAndGoRevenue(raw: unknown): PlayAndGoSettlement {
  const input = requireRecord("playAndGoRevenue", raw) as unknown as PlayAndGoRevenueInput;
  const policy = ASSET_POLICIES.marketplace_listing;
  if (policy.creatorShareBps !== 7_500 || policy.minimumCreatorShareBps !== 7_500) {
    throw new Error("Play & Go: la póliza marketplace_listing existente ya no garantiza 75/25");
  }
  const settlement = settleSale({
    assetClass: "marketplace_listing",
    grossCents: input.grossCents,
    processorFeeCents: input.processorFeeCents,
    refundedCents: input.refundedCents,
    creatorShareBps: 7_500,
  });
  if (settlement.creatorShareBps !== 7_500 || settlement.platformShareBps !== 2_500) {
    throw new Error("Play & Go: reparto distinto de 75/25");
  }
  if (settlement.creatorCents + settlement.platformCents !== settlement.netCents) {
    throw new Error("Play & Go: el reparto no suma el neto");
  }
  const body = {
    assetClass: settlement.assetClass,
    grossCents: settlement.grossCents,
    processorFeeCents: settlement.processorFeeCents,
    refundedCents: settlement.refundedCents,
    netCents: settlement.netCents,
    creatorShareBps: settlement.creatorShareBps,
    platformShareBps: settlement.platformShareBps,
    creatorCents: settlement.creatorCents,
    phoenixFundCents: settlement.phoenixFundCents,
    infrastructureCents: settlement.infrastructureCents,
    daoTreasuryCents: settlement.daoTreasuryCents,
    platformCents: settlement.platformCents,
    splitRule: "75/25-net" as const,
  };
  return {
    ...settlement,
    schema: PLAY_AND_GO_SCHEMA,
    splitRule: "75/25-net",
    creatorSharePct: 75,
    platformSharePct: 25,
    revenueModel: describeRevenueModel("marketplace_listing"),
    digest: canonicalDigest("TAMV-PLAY-AND-GO-SETTLEMENT-V1", body),
    limits: PLAY_AND_GO_LIMITS,
  };
}
