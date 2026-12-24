/**
 * Adaptador local de decisiones para node-llama-cpp. No importa binarios nativos
 * en el runtime web; el contexto se inyecta desde el CLI local.
 */
import type { CognitiveRequest } from "./contracts.ts";
import type { InferenceOutput, InferenceProvider } from "./provider.ts";

export type LocalQuestion =
  | { type: "noul"; instruction: string }
  | { type: "choice"; instruction: string; criteria: Record<string, string> }
  | { type: "score"; instruction: string; criteria: string[] };

export interface LocalDecisionContext {
  decide(document: string, questions: Record<string, LocalQuestion>, options: { signal: AbortSignal; onOverflow: "throw" }): Promise<Record<string, { type: string; value?: number; probabilities?: unknown }>>;
}

const MAX_SCORE_LEVELS = 10;

export class LlamaDecisionProvider implements InferenceProvider {
  readonly id = "tamv-native-llama";
  readonly modalities = ["text"] as const;
  private queue: Promise<unknown> = Promise.resolve();
  private poisoned = false;
  private readonly context: LocalDecisionContext;
  private readonly model: string;
  private readonly timeoutMs: number;
  constructor(context: LocalDecisionContext, model: string, timeoutMs = 60_000) {
    this.context = context;
    this.model = model;
    this.timeoutMs = timeoutMs;
    if (!model.trim()) throw new Error("MODEL_ID_REQUIRED");
    if (!Number.isFinite(timeoutMs) || timeoutMs < 1 || timeoutMs > 300_000) throw new Error("INVALID_INFERENCE_TIMEOUT");
  }
  isConfigured(): boolean { return true; }

  async infer(request: CognitiveRequest): Promise<InferenceOutput> {
    if (request.images?.length) throw new Error("VISION_NOT_SUPPORTED");
    if (!request.text) throw new Error("INFERENCE_TEXT_REQUIRED");
    const questions: Record<string, LocalQuestion> = {};
    if (request.choice && !request.choice.probabilities) questions.choice = {
      type: "choice", instruction: request.intent,
      criteria: Object.fromEntries(request.choice.options.map((option, i) => [`o${i}`, option])),
    };
    if (request.noul && request.noul.supportProbability == null) questions.noul = { type: "noul", instruction: request.noul.hypothesis };
    if (request.score && !request.score.probabilities) {
      if (request.score.labels.length > MAX_SCORE_LEVELS) throw new Error("SCORE_TOO_MANY_LEVELS");
      questions.score = { type: "score", instruction: request.score.rubric ?? request.intent, criteria: request.score.labels };
    }
    if (!Object.keys(questions).length) return { provider: this.id, model: this.model, modality: "text" };
    const answers = await this.enqueue(signal => this.context.decide(request.text!, questions, { signal, onOverflow: "throw" }));
    const output: InferenceOutput = { provider: this.id, model: this.model, modality: "text" };
    if (questions.choice && request.choice) {
      const p = answers.choice?.probabilities as Record<string, unknown> | undefined;
      const values = request.choice.options.map((_, i) => p?.[`o${i}`]);
      if (!values.every((v): v is number => typeof v === "number" && Number.isFinite(v))) throw new Error("INFERENCE_INCOMPLETE");
      output.choiceProbabilities = values;
    }
    if (questions.noul) {
      const value = answers.noul?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("INFERENCE_INCOMPLETE");
      output.noulSupportProbability = value;
    }
    if (questions.score) {
      const p = answers.score?.probabilities;
      if (!Array.isArray(p) || !p.every(v => typeof v === "number" && Number.isFinite(v))) throw new Error("INFERENCE_INCOMPLETE");
      output.scoreProbabilities = [...p] as number[];
    }
    return output;
  }

  /** Serializa el contexto compartido; un timeout aborta y bloquea el contexto si no responde. */
  private enqueue<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      if (this.poisoned) throw new Error("INFERENCE_RUNTIME_UNRESPONSIVE");
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      let timedOut = false;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          this.poisoned = true;
          controller.abort(new Error("INFERENCE_TIMEOUT"));
          reject(new Error("INFERENCE_TIMEOUT"));
        }, this.timeoutMs);
      });
      try {
        controller.signal.throwIfAborted();
        return await Promise.race([task(controller.signal), timeout]);
      } catch (error) {
        if (timedOut || controller.signal.aborted) throw new Error("INFERENCE_TIMEOUT");
        throw error;
      } finally {
        if (timer) clearTimeout(timer);
      }
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
