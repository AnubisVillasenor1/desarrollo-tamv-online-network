import { createHash } from "node:crypto";

const MAX_DOCUMENTS = 10_000;
const MAX_TEXT_CHARS = 20_000;
const MAX_FEATURES = 64;

export interface NativeTextVectorizer {
  schemaVersion: 1;
  algorithm: "tf-idf-word-unigram-l2";
  vocabulary: Array<{ term: string; idf: number }>;
  corpusHash: string;
  vectorizerHash: string;
}

export class NativeTextVectorizerError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "NativeTextVectorizerError";
    this.code = code;
  }
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function tokenize(text: string): string[] {
  return (text.normalize("NFKC").toLocaleLowerCase("es-MX").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").match(/[\p{L}\p{N}]{2,}/gu) ?? []);
}

function validateTexts(texts: unknown): asserts texts is string[] {
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > MAX_DOCUMENTS) {
    throw new NativeTextVectorizerError("DOCUMENT_COUNT_INVALID", `Expected 1 to ${MAX_DOCUMENTS} text records.`);
  }
  if (!texts.every((text) => typeof text === "string" && text.trim().length > 0 && text.length <= MAX_TEXT_CHARS)) {
    throw new NativeTextVectorizerError("TEXT_RECORD_INVALID", `Each record must be non-empty and at most ${MAX_TEXT_CHARS} characters.`);
  }
}

export function fitNativeTextVectorizer(trainingTexts: string[], maxFeatures = MAX_FEATURES): NativeTextVectorizer {
  validateTexts(trainingTexts);
  if (!Number.isInteger(maxFeatures) || maxFeatures < 1 || maxFeatures > MAX_FEATURES) {
    throw new NativeTextVectorizerError("FEATURE_LIMIT_INVALID", `maxFeatures must be an integer from 1 to ${MAX_FEATURES}.`);
  }

  const documentFrequency = new Map<string, number>();
  for (const text of trainingTexts) {
    for (const term of new Set(tokenize(text))) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const vocabulary = [...documentFrequency.entries()]
    .sort(([termA, frequencyA], [termB, frequencyB]) => frequencyB - frequencyA || termA.localeCompare(termB, "en"))
    .slice(0, maxFeatures)
    .map(([term, frequency]) => ({ term, idf: Math.log((1 + trainingTexts.length) / (1 + frequency)) + 1 }))
    .sort((left, right) => left.term.localeCompare(right.term, "en"));
  if (vocabulary.length === 0) throw new NativeTextVectorizerError("EMPTY_VOCABULARY", "Training text produced no usable word features.");

  const corpusHash = sha256(canonicalJson(trainingTexts));
  const base = { schemaVersion: 1 as const, algorithm: "tf-idf-word-unigram-l2" as const, vocabulary, corpusHash };
  return { ...base, vectorizerHash: sha256(canonicalJson(base)) };
}

export function transformNativeText(vectorizer: NativeTextVectorizer, texts: string[]): number[][] {
  validateTexts(texts);
  if (!vectorizer || vectorizer.schemaVersion !== 1 || vectorizer.algorithm !== "tf-idf-word-unigram-l2" ||
      !Array.isArray(vectorizer.vocabulary) || vectorizer.vocabulary.length < 1 || vectorizer.vocabulary.length > MAX_FEATURES ||
      !vectorizer.vocabulary.every((entry) => typeof entry?.term === "string" && entry.term.length > 0 && Number.isFinite(entry.idf) && entry.idf > 0) ||
      new Set(vectorizer.vocabulary.map((entry) => entry.term)).size !== vectorizer.vocabulary.length) {
    throw new NativeTextVectorizerError("VECTORIZER_SCHEMA_INVALID", "Vectorizer artifact has an unsupported or malformed schema.");
  }
  const { vectorizerHash, ...base } = vectorizer;
  if (sha256(canonicalJson(base)) !== vectorizerHash || !/^[a-f0-9]{64}$/u.test(vectorizer.corpusHash)) {
    throw new NativeTextVectorizerError("VECTORIZER_HASH_MISMATCH", "Vectorizer artifact integrity check failed.");
  }

  const vocabularyIndex = new Map(vectorizer.vocabulary.map(({ term }, index) => [term, index]));
  return texts.map((text) => {
    const counts = new Map<string, number>();
    for (const term of tokenize(text)) {
      if (vocabularyIndex.has(term)) counts.set(term, (counts.get(term) ?? 0) + 1);
    }
    const row = vectorizer.vocabulary.map(({ term, idf }) => {
      const count = counts.get(term) ?? 0;
      return count === 0 ? 0 : (1 + Math.log(count)) * idf;
    });
    const norm = Math.sqrt(row.reduce((sum, value) => sum + value * value, 0));
    return norm === 0 ? row : row.map((value) => value / norm);
  });
}
