// Adapted from MIT Isabella-V6-TINA (see LICENSES/Isabella-V6-TINA.txt and NOTICE).
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Corpus, CorpusDocument } from "./types.ts";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const path = z.string().min(1).max(1024).refine(value =>
  !/[\\:\p{Cc}]/u.test(value) && value.split("/").every(segment => segment && segment !== "." && segment !== ".."));
const tags = z.array(z.string().min(1).max(128)).max(100);
const document = z.object({
  id: z.string().trim().min(1).max(1024),
  title: z.string().min(1),
  documentTitle: z.string().optional(),
  path,
  text: z.string().min(1).max(24000),
  tags: tags.optional(),
  sectionLevel: z.number().int().min(0).max(6).optional(),
  sha256: digest.optional(),
  verified: z.boolean(),
}).strict();
const schema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  semantics: z.string().optional(),
  generatedAt: z.string().optional(),
  sourceManifest: z.array(z.object({
    path, sha256: digest, byteLength: z.number().int().positive(), tags,
  }).strict()).optional(),
  documents: z.array(document).min(1).max(10000),
}).strict();

function matchesContent(section: CorpusDocument): boolean {
  return section.sha256 === createHash("sha256").update(section.text, "utf8").digest("hex");
}

// A local digest establishes consistency only. It cannot prove authorship or truth.
export function parseCorpus(input: unknown): Corpus | null {
  const result = schema.safeParse(input);
  if (!result.success) return null;
  const corpus = result.data;
  const sources = new Set(corpus.sourceManifest?.map(source => source.path));
  if (sources.size !== (corpus.sourceManifest?.length ?? 0)) return null;
  const ids = new Set<string>();
  for (const section of corpus.documents) {
    if (ids.has(section.id) || !section.text.trim()) return null;
    ids.add(section.id);
    if (corpus.schemaVersion === 2 && (!sources.has(section.path) || !section.sha256)) return null;
    if (section.sha256 && !matchesContent(section)) return null;
    if (!section.sha256) section.verified = false;
  }
  return corpus;
}

// IKES E0/E1 only: never derive corroboration or authority from keywords or hit count.
export function retrievalEvidence(corpus: Corpus, selected: readonly CorpusDocument[]) {
  const manifest = new Map(corpus.sourceManifest?.map(source => [source.path, source.sha256]));
  const sources = new Map<string, string>();
  for (const section of selected) {
    const hash = manifest.get(section.path);
    if (section.verified === true && hash && digest.safeParse(hash).success && matchesContent(section)) {
      sources.set(section.path, hash);
    }
  }
  return {
    state: sources.size ? "E1_SOURCE_FOUND" as const : "E0_UNVERIFIED" as const,
    sources: Array.from(sources, ([path, sha256]) => ({ path, sha256 })),
    grantsAuthority: false as const,
  };
}
