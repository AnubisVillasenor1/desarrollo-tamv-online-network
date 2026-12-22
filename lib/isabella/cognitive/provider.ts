import type { CognitiveRequest } from "./contracts.ts";

export type InferenceModality = "text" | "vision" | "multimodal";

export interface InferenceOutput {
  provider: string;
  model: string;
  modality: InferenceModality;
  // Declarative output only; never an authorization.
  text?: string;
  choiceProbabilities?: number[];
  noulSupportProbability?: number | null;
  scoreProbabilities?: number[];
  raw?: Record<string, unknown>;
}

export interface InferenceProvider {
  id: string;
  modalities: readonly InferenceModality[];
  isConfigured(): boolean;
  infer(request: CognitiveRequest): Promise<InferenceOutput>;
}

export class FailClosedProvider implements InferenceProvider {
  readonly id = "fail-closed";
  readonly modalities = ["text", "vision", "multimodal"] as const;
  isConfigured(): boolean { return true; }
  async infer(): Promise<InferenceOutput> {
    throw new Error("INFERENCE_PROVIDER_NOT_CONFIGURED");
  }
}

export class ProviderRegistry {
  private readonly providers: InferenceProvider[] = [];

  register(provider: InferenceProvider): void {
    this.providers.push(provider);
  }

  resolve(modality: InferenceModality): InferenceProvider | null {
    for (const p of this.providers) {
      if (p.isConfigured() && p.modalities.includes(modality)) return p;
    }
    return null;
  }

  list(): Array<{ id: string; configured: boolean; modalities: readonly InferenceModality[] }> {
    return this.providers.map((p) => ({ id: p.id, configured: p.isConfigured(), modalities: p.modalities }));
  }
}

export function createDefaultRegistry(): ProviderRegistry {
  const reg = new ProviderRegistry();
  // No model backend wired by default. This is intentional: fail-closed.
  reg.register(new FailClosedProvider());
  return reg;
}
