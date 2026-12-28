import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { getLlama, type DecisionQuestions, type Llama, type LlamaDecisionContext, type LlamaModel } from "node-llama-cpp";
import type { Question, RawAnswer } from "./contracts.js";
import type { DecisionProvider } from "./engine.js";
import { TamvError } from "./errors.js";

async function fileSha256(path: string) {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk as Buffer);
  return h.digest("hex");
}

/** Inferencia local en el mismo proceso (llama.cpp). Sin Ollama, sin HTTP. */
export class LlamaDecisionProvider implements DecisionProvider {
  readonly name = "tamv-native-local";
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    readonly modelSha256: string,
    private readonly llama: Llama,
    private readonly model: LlamaModel,
    private readonly context: LlamaDecisionContext,
  ) {}

  static async load(options: { modelPath: string; expectedSha256?: string; contextSize?: number }) {
    const sha = await fileSha256(options.modelPath);
    if (options.expectedSha256 && sha !== options.expectedSha256)
      throw new TamvError("MODEL_HASH_MISMATCH", "los pesos no coinciden con el manifiesto");
    // build: "never" → jamás descarga ni compila en tiempo de ejecución
    const llama = await getLlama({ build: "never" });
    const model = await llama.loadModel({ modelPath: options.modelPath });
    try {
      const context = await model.createDecisionContext({ contextSize: options.contextSize ?? 4096 });
      return new LlamaDecisionProvider(sha, llama, model, context);
    } catch (error) {
      await model.dispose();
      throw error;
    }
  }

  decide(state: string, questions: Record<string, Question>, signal: AbortSignal): Promise<Record<string, RawAnswer>> {
    const run = this.queue.then(async () => {
      signal.throwIfAborted();
      const native = Object.fromEntries(Object.entries(questions).map(([k, { instructions, ...q }]) =>
        [k, { ...q, instruction: instructions }])) as DecisionQuestions;
      // onOverflow "throw": nunca recortar en silencio el documento a evaluar
      const answers = await this.context.decide(state, native, { signal, onOverflow: "throw" });
      return Object.fromEntries(Object.entries(answers).map(([k, a]): [string, RawAnswer] =>
        a.type === "noul" ? [k, { type: "noul", value: a.value }]
          : a.type === "choice" ? [k, { type: "choice", probabilities: { ...a.probabilities } }]
            : [k, { type: "score", probabilities: [...a.probabilities] }]));
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async dispose() {
    await this.context.dispose();
    await this.model.dispose();
    await this.llama.dispose();
  }
}
