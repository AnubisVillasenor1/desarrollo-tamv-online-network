import { requireIntRange, requireRange, requireRecord } from "../governance/canonical-json.ts";

/**
 * Calculadora determinista de riesgo on-spend derivada de Khattar et al.
 * (arXiv:2612.13694). Es un MODELO aritmético declarado, no una medición ni
 * una capacidad cuántica de TAMV: reparte las operaciones de grupo con ventana
 * (WPA) de la fase post-clave entre una flota pre-cebada.
 *
 * Coherencia de anclas reportadas para secp256k1: el paper estima ~21 s de
 * latencia post-clave con 13 máquinas en red cuántica o 37 en red clásica.
 * Con ventana de 20 bits, WPA = ceil(256/20) = 13; a 21 s/WPA, una sola
 * máquina tarda 13 × 21 = 273 s (≈272 s reportados, diferencia de redondeo).
 * La eficiencia clásica se calibra con el ancla: 13/37 ≈ 0.351.
 */
export type Networking = "single" | "classical" | "quantum";
export type KeyExposure = "exposed" | "not_exposed" | "unknown";

export interface OnSpendInput {
  curveBits: number;
  windowBits: number;
  fleetSize: number;
  networking: Networking;
  wpaSeconds: number;
  exposureWindowSeconds: number;
  keyExposure: KeyExposure;
}

export interface OnSpendResult {
  wpaCount: number;
  postKeyWpasPerMachine: number;
  postKeyLatencySeconds: number;
  marginSeconds: number;
  verdict: "within_window" | "outside_window" | "no_exposure" | "unknown_exposure";
  assumptions: string[];
}

export const CLASSICAL_FLEET_EFFICIENCY = 13 / 37;

export function evaluateOnSpendRisk(raw: unknown): OnSpendResult {
  const input = requireRecord("on-spend", raw) as unknown as OnSpendInput;
  const curveBits = requireIntRange("curveBits", input.curveBits, 32, 4096);
  const windowBits = requireIntRange("windowBits", input.windowBits, 1, 256);
  const fleetSize = requireIntRange("fleetSize", input.fleetSize, 1, 100000);
  const wpaSeconds = requireRange("wpaSeconds", input.wpaSeconds, 0.000001, 1e9);
  const exposureWindowSeconds = requireRange(
    "exposureWindowSeconds", input.exposureWindowSeconds, 0, 1e9,
  );
  if (!["single", "classical", "quantum"].includes(input.networking)) {
    throw new Error("networking: debe ser single|classical|quantum");
  }
  if (!["exposed", "not_exposed", "unknown"].includes(input.keyExposure)) {
    throw new Error("keyExposure: debe ser exposed|not_exposed|unknown");
  }
  if (input.networking === "single" && fleetSize !== 1) {
    throw new Error("networking=single exige fleetSize=1");
  }

  const wpaCount = Math.ceil(curveBits / windowBits);
  const effectiveParallelism = input.networking === "quantum"
    ? fleetSize
    : input.networking === "classical"
      ? Math.max(1, fleetSize * CLASSICAL_FLEET_EFFICIENCY)
      : 1;
  const postKeyWpasPerMachine = Math.max(1, Math.ceil(wpaCount / effectiveParallelism));
  const postKeyLatencySeconds = postKeyWpasPerMachine * wpaSeconds;
  const marginSeconds = exposureWindowSeconds - postKeyLatencySeconds;

  const verdict = input.keyExposure === "not_exposed"
    ? "no_exposure"
    : input.keyExposure === "unknown"
      ? "unknown_exposure"
      : marginSeconds >= 0 ? "within_window" : "outside_window";

  return {
    wpaCount,
    postKeyWpasPerMachine,
    postKeyLatencySeconds,
    marginSeconds,
    verdict,
    assumptions: [
      "Modelo aritmético: WPA = ceil(curveBits/windowBits); latencia = WPA por máquina × wpaSeconds.",
      "Fase pre-clave ya completada y reutilizable; no se modela su costo ni el post-procesado reticular.",
      `Red clásica con eficiencia calibrada ${CLASSICAL_FLEET_EFFICIENCY.toFixed(3)} (ancla 13/37 del paper).`,
      "Estimaciones del paper para hardware futuro; no es una medición ni capacidad TAMV.",
    ],
  };
}

/** Escenarios ancla secp256k1 etiquetados como reportados, con chequeo aritmético. */
export const SECP256K1_ANCHORS = [
  {
    id: "single", label: "1 máquina pre-cebada (reportado ≈272 s)",
    input: { curveBits: 256, windowBits: 20, fleetSize: 1, networking: "single", wpaSeconds: 21, exposureWindowSeconds: 600, keyExposure: "exposed" } as OnSpendInput,
    reportedLatencySeconds: 272,
  },
  {
    id: "classical-fleet", label: "37 máquinas, red clásica (reportado ≈21 s)",
    input: { curveBits: 256, windowBits: 20, fleetSize: 37, networking: "classical", wpaSeconds: 21, exposureWindowSeconds: 600, keyExposure: "exposed" } as OnSpendInput,
    reportedLatencySeconds: 21,
  },
  {
    id: "quantum-fleet", label: "13 máquinas, red cuántica (reportado ≈21 s)",
    input: { curveBits: 256, windowBits: 20, fleetSize: 13, networking: "quantum", wpaSeconds: 21, exposureWindowSeconds: 600, keyExposure: "exposed" } as OnSpendInput,
    reportedLatencySeconds: 21,
  },
] as const;

export function secp256k1AnchorReport() {
  return SECP256K1_ANCHORS.map((anchor) => {
    const result = evaluateOnSpendRisk(anchor.input);
    return {
      id: anchor.id,
      label: anchor.label,
      reported_latency_seconds: anchor.reportedLatencySeconds,
      model_latency_seconds: result.postKeyLatencySeconds,
      wpa_count: result.wpaCount,
      coherent: Math.abs(result.postKeyLatencySeconds - anchor.reportedLatencySeconds) <= 1,
      source: "Khattar et al., arXiv:2612.13694 (valores reportados, no medidos por TAMV)",
    };
  });
}

/** Inventario cripto TAMV frente a la clase Shor. Estado honesto por pieza. */
export const TAMV_CRYPTO_INVENTORY = [
  { primitive: "Ed25519", use: "firmas MSR/BookPI/CROWN", shorClass: "DLP vulnerable a Shor en hardware cuántico criptográficamente relevante", status: "en uso; migración PQC declarada, no implementada" },
  { primitive: "X25519", use: "intercambio de claves declarado", shorClass: "DLP vulnerable a Shor", status: "declarado; verificar uso real antes de afirmar despliegue" },
  { primitive: "SHA-256", use: "hash canónico de ledger y digestos", shorClass: "Shor no lo rompe; Grover reduce margen cuadráticamente", status: "en uso" },
  { primitive: "ML-KEM (FIPS 203)", use: "ruta de migración KEM", shorClass: "diseñado resistente a Shor conocido", status: "ruta declarada, NO implementada en este repo" },
  { primitive: "ML-DSA (FIPS 204)", use: "ruta de migración de firmas", shorClass: "diseñado resistente a Shor conocido", status: "ruta declarada, NO implementada en este repo" },
] as const;
