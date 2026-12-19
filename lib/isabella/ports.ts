// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import type { AibomDatasetInput } from "./aibom-generator.ts";
import type { ArtifactBundle } from "./svp-gate.ts";

export interface ModelRow {
  readonly id: string;
  readonly model_name: string;
  readonly model_version: string;
  readonly weights_sha256: string;
  readonly status: "STAGING" | "PRODUCTION" | "DEPRECATED" | "ISOLATED";
  readonly is_active: boolean;
}

export interface TrainResult {
  readonly bundle: ArtifactBundle;
  readonly architecture: string;
  readonly license: string;
  readonly domain: string;
  readonly hyperparameters: Readonly<Record<string, string | number | boolean>>;
  readonly datasets: readonly AibomDatasetInput[];
}

/** Implementación propia del entrenamiento local. No existe código de entrenamiento en el material entregado. */
export interface TrainerPort {
  train(args: { baseModel: ModelRow; newVersion: string; config: Readonly<Record<string, unknown>> }): Promise<TrainResult>;
  evaluate(args: { model: ModelRow; config: Readonly<Record<string, unknown>> }): Promise<{ passed: boolean; reportSha256: string }>;
}
export interface InferencePort {
  infer(args: { model: ModelRow; prompt: string }): Promise<{ output: string; sources: readonly string[] }>;
}
export interface ExtractiveFallbackPort {
  answer(prompt: string): Promise<{ output: string; sources: readonly string[] }>;
}
export interface Ports {
  trainer?: TrainerPort;
  inference?: InferencePort;
  fallback?: ExtractiveFallbackPort;
}

const KEY = Symbol.for("tamv.isabella.ports");
type G = typeof globalThis & { [KEY]?: Ports };

export function registerPorts(p: Ports): void {
  (globalThis as G)[KEY] = { ...((globalThis as G)[KEY] ?? {}), ...p };
}
export function getPorts(): Ports {
  return (globalThis as G)[KEY] ?? {};
}
