/**
 * Modelo de lenguaje propio de TAMV (carácter n-grama con suavizado y backoff).
 *
 * Es un modelo real entrenado en el repositorio sobre el corpus versionado de
 * Isabella: aprende distribuciones de caracteres con contexto, se guarda como
 * artefacto reproducible y genera texto de forma determinista con semilla.
 * No es un LLM fundacional a gran escala ni sustituye al proveedor externo.
 */
import { createHash } from "node:crypto";

export const LOCAL_LM_SCHEMA = "tamv.isabella.lm.v1" as const;
export const LOCAL_LM_ORDER = 3;
const BOS = "^";
const MAX_CONTEXTS = 120_000;
const MAX_OUTPUT_CHARS = 600;

export interface LocalLmModel {
  schema: typeof LOCAL_LM_SCHEMA;
  order: number;
  algorithm: "char-ngram-backoff-v1";
  corpusSha256: string;
  documentCount: number;
  trainingChars: number;
  vocab: string[];
  unigram: Record<string, number>;
  contexts: Record<string, Record<string, number>>;
}

export interface LocalLmTextSource {
  id?: string;
  path?: string;
  title?: string;
  text?: unknown;
}

function normalize(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function trainLocalLm(
  documents: readonly LocalLmTextSource[],
  options: { maxChars?: number; order?: number } = {},
): LocalLmModel {
  const order = Math.max(2, Math.min(4, options.order ?? LOCAL_LM_ORDER));
  const maxChars = options.maxChars ?? 4_000_000;
  const unigramCounts = new Map<string, number>();
  const contextCounts = new Map<string, Map<string, number>>();
  const corpusHash = createHash("sha256");
  let trainingChars = 0;
  let documentCount = 0;

  const ordered = documents
    .filter((doc): doc is LocalLmTextSource & { text: string } => typeof doc.text === "string" && !!doc.text.trim())
    .map((doc) => ({ doc, key: doc.path ?? doc.id ?? "", text: normalize(doc.text) }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  for (const { doc, text } of ordered) {
    if (!text) continue;
    documentCount += 1;
    corpusHash.update(doc.path ?? doc.id ?? "", "utf8");
    corpusHash.update("\u0000", "utf8");
    corpusHash.update(text, "utf8");
    corpusHash.update("\u0001", "utf8");
    const chars = Array.from(text);
    for (let i = 0; i < chars.length; i += 1) {
      if (trainingChars >= maxChars) break;
      const next = chars[i];
      trainingChars += 1;
      unigramCounts.set(next, (unigramCounts.get(next) ?? 0) + 1);
      for (let len = 1; len < order; len += 1) {
        if (i < len) break;
        const context = chars.slice(i - len, i).join("");
        if (context.includes("\u0001")) continue;
        let bucket = contextCounts.get(context);
        if (!bucket) {
          if (contextCounts.size >= MAX_CONTEXTS) break;
          bucket = new Map();
          contextCounts.set(context, bucket);
        }
        bucket.set(next, (bucket.get(next) ?? 0) + 1);
      }
    }
    if (trainingChars >= maxChars) break;
  }

  if (trainingChars === 0) throw new Error("LOCAL_LM_EMPTY_CORPUS");

  const sortedKeys = (map: Map<string, number>) =>
    [...map.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const unigram = Object.fromEntries(sortedKeys(unigramCounts));
  const contexts: Record<string, Record<string, number>> = {};
  for (const [context, bucket] of [...contextCounts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const kept = sortedKeys(bucket).filter(([, count], index) => count >= 2 || index < 64);
    if (kept.length > 0) contexts[context] = Object.fromEntries(kept);
  }

  return {
    schema: LOCAL_LM_SCHEMA,
    order,
    algorithm: "char-ngram-backoff-v1",
    corpusSha256: corpusHash.digest("hex"),
    documentCount,
    trainingChars,
    vocab: Object.keys(unigram),
    unigram,
    contexts,
  };
}

export function isLocalLmModel(value: unknown): value is LocalLmModel {
  if (!value || typeof value !== "object") return false;
  const model = value as Partial<LocalLmModel>;
  return (
    model.schema === LOCAL_LM_SCHEMA &&
    model.algorithm === "char-ngram-backoff-v1" &&
    Number.isSafeInteger(model.order) && Number(model.order) >= 2 && Number(model.order) <= 4 &&
    typeof model.corpusSha256 === "string" && /^[a-f0-9]{64}$/u.test(model.corpusSha256) &&
    Array.isArray(model.vocab) && !!model.unigram && typeof model.unigram === "object" &&
    !!model.contexts && typeof model.contexts === "object"
  );
}

/** Distribución P(siguiente | contexto) con backoff hasta unigrama y suavizado add-alpha. */
export function nextCharDistribution(model: LocalLmModel, context: string, alpha = 0.25): Map<string, number> {
  const vocabSize = model.vocab.length || 1;
  const unigramTotal = Object.values(model.unigram).reduce((sum, count) => sum + count, 0) || 1;
  const unigramProb = (ch: string) =>
    ((model.unigram[ch] ?? 0) + alpha) / (unigramTotal + alpha * vocabSize);

  const shorten = (ctx: string, distribution: Map<string, number>): Map<string, number> => {
    if (!ctx) {
      const base = new Map<string, number>();
      for (const ch of model.vocab) base.set(ch, unigramProb(ch));
      return base;
    }
    const bucket = model.contexts[ctx];
    if (!bucket) return shorten(ctx.slice(1), distribution);
    const total = Object.values(bucket).reduce((sum, count) => sum + count, 0);
    const shorter = shorten(ctx.slice(1), distribution);
    const out = new Map<string, number>();
    const observed = new Set(Object.keys(bucket));
    for (const ch of observed) out.set(ch, (bucket[ch] + alpha * (shorter.get(ch) ?? unigramProb(ch))) / (total + alpha));
    const mass = [...out.values()].reduce((sum, p) => sum + p, 0);
    const observedMass = [...observed].map((ch) => (bucket[ch] ?? 0) / total).reduce((sum, p) => sum + p, 0);
    const leftover = Math.max(0, 1 - observedMass);
    let unseen = 0;
    for (const [ch, p] of shorter) if (!observed.has(ch)) unseen += p;
    if (leftover > 0 && unseen > 0) {
      for (const [ch, p] of shorter) {
        if (observed.has(ch)) continue;
        out.set(ch, out.get(ch)! + (leftover * p * 0.5) / unseen);
      }
    }
    if (out.size === 0 || mass === 0) return shorter;
    return out;
  };

  const trimmed = context.slice(-(model.order - 1));
  const distribution = shorten(trimmed, new Map());
  const total = [...distribution.values()].reduce((sum, p) => sum + p, 0) || 1;
  for (const [ch, p] of distribution) distribution.set(ch, p / total);
  return distribution;
}

/** Perplejidad del modelo sobre un texto (menor es mejor). */
export function perplexity(model: LocalLmModel, text: string): number {
  const normalized = normalize(text);
  if (!normalized) return Number.NaN;
  let bits = 0;
  let count = 0;
  const chars = Array.from(normalized);
  for (let i = 0; i < chars.length; i += 1) {
    const context = (i > 0 ? BOS : "") + chars.slice(Math.max(0, i - (model.order - 1)), i).join("");
    const distribution = nextCharDistribution(model, context.replace(BOS, ""));
    const p = distribution.get(chars[i]) ?? 1e-9;
    bits += -Math.log2(Math.max(p, 1e-9));
    count += 1;
  }
  return 2 ** (bits / count);
}

/** PRNG determinista (mulberry32) para reproducibilidad con semilla. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateWithLocalLm(
  model: LocalLmModel,
  prompt: string,
  options: { maxChars?: number; temperature?: number; seed?: number } = {},
): { text: string; seed: number; model: { schema: string; corpusSha256: string; order: number } } {
  const maxChars = Math.max(1, Math.min(MAX_OUTPUT_CHARS, Math.floor(options.maxChars ?? 120)));
  const temperature = Math.max(0.05, Math.min(2, options.temperature ?? 0.8));
  const seed = Number.isFinite(options.seed) ? Math.floor(Number(options.seed)) : 0x7a6d76;
  const random = mulberry32(seed);
  const prefix = normalize(prompt).slice(-200);
  let output = prefix;
  const start = Array.from(prefix);

  for (let step = 0; step < maxChars; step += 1) {
    const current = Array.from(output).slice(-(model.order - 1));
    const context = (current.length < 1 ? BOS : "") + current.join("");
    const distribution = nextCharDistribution(model, context.replace(BOS, ""));
    const scaled = [...distribution.entries()]
      .map(([ch, p]) => [ch, Math.pow(p, 1 / temperature)] as const)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    const total = scaled.reduce((sum, [, w]) => sum + w, 0);
    let pick = random() * total;
    let chosen = scaled[0]?.[0] ?? " ";
    for (const [ch, weight] of scaled) {
      pick -= weight;
      if (pick <= 0) { chosen = ch; break; }
    }
    if (chosen === BOS) chosen = " ";
    output += chosen;
    if (output.length - prefix.length >= maxChars) break;
    if (start.length > 0 && output.endsWith("\n\n") && output.length > maxChars * 2) break;
  }
  return {
    text: output,
    seed,
    model: { schema: model.schema, corpusSha256: model.corpusSha256, order: model.order },
  };
}

export function localLmStatus(model: LocalLmModel) {
  return {
    schema: model.schema,
    algorithm: model.algorithm,
    order: model.order,
    corpusSha256: model.corpusSha256,
    documentCount: model.documentCount,
    trainingChars: model.trainingChars,
    vocabularySize: model.vocab.length,
    contextCount: Object.keys(model.contexts).length,
    note: "Modelo de lenguaje propio entrenado sobre el corpus versionado de TAMV; no es un LLM fundacional ni sustituto del proveedor externo.",
  };
}
