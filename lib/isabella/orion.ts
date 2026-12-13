/**
 * ORION — motor de arqueología cognitiva.
 *
 * Recupera únicamente documentos que existen en el corpus local. No inventa
 * artefactos: si no hay coincidencia, devuelve un vacío explícito.
 */
import { bestPassage, normalizeText, round, tokenize } from "./text.ts";
import type {
  Corpus,
  CorpusDocument,
  OrionArtifact,
  OrionGap,
  OrionOutput,
  OrionRelation,
} from "./types.ts";

export interface OrionInput {
  query: string;
  scopes?: string[];
  tags?: string[];
  limit?: number;
}

interface ScoredDocument {
  document: CorpusDocument;
  score: number;
  matched: string[];
}

function documentFrequency(documents: CorpusDocument[], terms: string[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const document of documents) {
    const tokens = new Set(tokenize(`${document.title} ${document.text} ${(document.tags ?? []).join(" ")}`));
    for (const term of terms) if (tokens.has(term)) df.set(term, (df.get(term) ?? 0) + 1);
  }
  return df;
}

function scoreDocuments(corpus: Corpus, query: string): ScoredDocument[] {
  const queryTerms = [...new Set(tokenize(query))];
  if (queryTerms.length === 0) return [];
  const df = documentFrequency(corpus.documents, queryTerms);
  const total = corpus.documents.length || 1;

  return corpus.documents
    .map((document) => {
      const haystack = `${document.title} ${document.text} ${(document.tags ?? []).join(" ")}`;
      const tokens = tokenize(haystack);
      const counts = new Map<string, number>();
      for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
      const lengthNorm = Math.sqrt(Math.max(tokens.length, 1));
      let score = 0;
      const matched: string[] = [];
      for (const term of queryTerms) {
        const count = counts.get(term) ?? 0;
        if (count === 0) continue;
        matched.push(term);
        const idf = Math.log(1 + total / Math.max(df.get(term) ?? 0, 1));
        score += idf * (count / lengthNorm);
      }
      const normalizedQuery = normalizeText(query);
      if (normalizedQuery.length > 6 && normalizeText(haystack).includes(normalizedQuery)) {
        score += 0.75;
      }
      const tags = new Set((document.tags ?? []).map(normalizeText));
      score += matched.filter((term) => tags.has(term)).length * 0.15;
      return { document, score, matched };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.document.id.localeCompare(b.document.id));
}

export function searchCorpus(corpus: Corpus, input: OrionInput): OrionOutput {
  const query = input.query.trim();
  const limit = Math.min(Math.max(input.limit ?? 5, 1), 20);
  const scoped = input.scopes?.length
    ? corpus.documents.filter((document) =>
        input.scopes?.some((scope) =>
          document.path === scope ||
          document.path.startsWith(`${scope.replace(/\/$/u, "")}/`) ||
          document.tags?.includes(scope),
        ),
      )
    : corpus.documents;
  const tagFiltered = input.tags?.length
    ? scoped.filter((document) => input.tags?.some((tag) => document.tags?.includes(tag)))
    : scoped;
  const pool: Corpus = { ...corpus, documents: tagFiltered };
  const scored = scoreDocuments(pool, query);
  const best = scored[0]?.score ?? 0;
  const selected = scored.slice(0, limit);
  const queryTerms = [...new Set(tokenize(query))];
  const matchedTerms = new Set(scored.flatMap((item) => item.matched));

  const artifacts: OrionArtifact[] = selected.map((item) => {
    const passage = bestPassage(item.document.text, query);
    return {
      artifactId: item.document.id,
      title: item.document.title,
      summary: passage.excerpt,
      section: passage.section,
      source: item.document.path,
      score: round(best > 0 ? item.score / best : 0),
      verified: item.document.verified,
    };
  });

  const relations: OrionRelation[] = [];
  for (let left = 0; left < selected.length; left += 1) {
    for (let right = left + 1; right < selected.length; right += 1) {
      const a = new Set(selected[left].matched);
      const b = new Set(selected[right].matched);
      const shared = [...a].filter((term) => b.has(term));
      if (shared.length >= 2) {
        relations.push({
          from: selected[left].document.id,
          to: selected[right].document.id,
          sharedTerms: shared.sort(),
          strength: round(shared.length / Math.max(queryTerms.length, 1)),
        });
      }
    }
  }

  const gaps: OrionGap[] = [];
  const unmatched = queryTerms.filter((term) => !matchedTerms.has(term));
  if (unmatched.length > 0) {
    gaps.push({
      kind: "unmatched_terms",
      detail: "El corpus no contiene estos términos; no se infiere evidencia.",
      terms: unmatched,
    });
  }
  if (query.length > 0 && artifacts.length === 0) {
    gaps.push({ kind: "no_match", detail: "Ningún documento del corpus coincide con la consulta.", terms: queryTerms });
  } else if (best > 0 && artifacts[0].score < 0.25) {
    gaps.push({
      kind: "low_confidence",
      detail: "La mejor coincidencia es débil; se requiere ampliar la consulta o el corpus.",
      terms: queryTerms,
    });
  }

  return {
    query,
    artifacts,
    relations,
    gaps,
    searchedDocuments: pool.documents.length,
  };
}

export function findArtifact(corpus: Corpus, artifactId: string): CorpusDocument | null {
  return corpus.documents.find((document) => document.id === artifactId) ?? null;
}
