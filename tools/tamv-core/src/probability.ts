import type { Answer, Question, RawAnswer } from "./contracts.js";
import { TamvError } from "./errors.js";

const TOLERANCE = 1e-3;
const fail = (m: string): never => { throw new TamvError("INVALID_MODEL_OUTPUT", m); };

function probability(v: unknown, where: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) fail(`probabilidad inválida en ${where}`);
  return v as number;
}

function distribution(values: number[], where: string): number[] {
  values.forEach((v) => probability(v, where));
  const sum = values.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 1) > TOLERANCE) fail(`${where}: la distribución suma ${sum}, no 1`);
  return values.map((v) => v / sum);
}

/** Valida la salida del modelo y calcula la respuesta de forma determinista. */
export function toAnswer(name: string, question: Question, raw: RawAnswer | undefined): Answer {
  if (!raw) return fail(`falta la respuesta '${name}'`);
  if (raw.type !== question.type) return fail(`'${name}': se esperaba ${question.type}, llegó ${raw.type}`);

  if (raw.type === "noul") return { type: "noul", noul: probability(raw.value, name), calibrated: false };

  if (raw.type === "choice" && question.type === "choice") {
    const expected = Object.keys(question.criteria);
    const got = Object.keys(raw.probabilities ?? {});
    if (got.length !== expected.length || !expected.every((k) => Object.hasOwn(raw.probabilities, k)))
      return fail(`'${name}': las opciones no coinciden con las declaradas`);
    const p = distribution(expected.map((k) => raw.probabilities[k]!), name);
    const ranked = expected.map((k, i) => [k, p[i]!] as const).sort((a, b) => b[1] - a[1]);
    const [first, second] = [ranked[0]!, ranked[1]!];
    if (first[1] - second[1] < 1e-9) return fail(`'${name}': empate entre '${first[0]}' y '${second[0]}'`);
    return {
      type: "choice", choice: first[0], probability: first[1], margin: first[1] - second[1],
      probabilities: Object.fromEntries(expected.map((k, i) => [k, p[i]!])), calibrated: false,
    };
  }

  if (raw.type === "score" && question.type === "score") {
    if (!Array.isArray(raw.probabilities) || raw.probabilities.length !== question.criteria.length)
      return fail(`'${name}': se requieren exactamente ${question.criteria.length} probabilidades`);
    const p = distribution([...raw.probabilities], name);
    const levelIndex = p.indexOf(Math.max(...p));
    return {
      type: "score",
      score: p.reduce((acc, v, i) => acc + i * v, 0),
      maxScore: p.length - 1,
      levelIndex,
      levelLabel: question.criteria[levelIndex]!,
      probabilities: p,
      calibrated: false,
    };
  }
  return fail(`'${name}': tipo no soportado`);
}
