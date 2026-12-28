import { hashOf, type Ledger } from "./bookpi.js";
import { DecisionRequestSchema, type Answer, type DecisionRequest, type Question, type RawAnswer } from "./contracts.js";
import { TamvError } from "./errors.js";
import { toAnswer } from "./probability.js";

export interface DecisionProvider {
  readonly name: string;
  /** Huella del modelo cargado, para reconstruir la ejecución. */
  readonly modelSha256: string;
  decide(state: string, questions: Record<string, Question>, signal: AbortSignal): Promise<Record<string, RawAnswer>>;
}

export interface DecisionResult { requestId: string; answers: Record<string, Answer>; evidenceHash: string }

export class DecisionEngine {
  constructor(
    private readonly provider: DecisionProvider,
    private readonly ledger: Ledger,
    private readonly timeoutMs = 60_000,
  ) {}

  async decide(input: DecisionRequest): Promise<DecisionResult> {
    const parsed = DecisionRequestSchema.safeParse(input);
    if (!parsed.success) throw new TamvError("INVALID_REQUEST", parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; "));
    const { requestId, state, questions } = parsed.data;
    // En la evidencia van hashes, no el texto: el estado puede contener datos personales.
    const trace = { requestId, provider: this.provider.name, modelSha256: this.provider.modelSha256, stateSha256: hashOf(state), questionsSha256: hashOf(questions) };

    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new TamvError("TIMEOUT", `más de ${this.timeoutMs} ms`)); }, this.timeoutMs);
      });
      const raw = await Promise.race([this.provider.decide(state, questions, controller.signal), timeout]);
      const answers = Object.fromEntries(
        Object.entries(questions).map(([k, q]) => [k, toAnswer(k, q, Object.hasOwn(raw, k) ? raw[k] : undefined)]),
      );
      const entry = this.ledger.append("decision", "inferred", { ...trace, answers });
      return { requestId, answers, evidenceHash: entry.hash };
    } catch (error) {
      this.ledger.append("decision_failed", "verified", { ...trace, code: error instanceof TamvError ? error.code : "PROVIDER_ERROR" });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
