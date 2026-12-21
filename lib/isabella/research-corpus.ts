import { createHash } from "node:crypto";
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

const CACHE_TTL_MS = 30_000;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_CHUNKS = 100_000;
const MAX_CONTEXT_ITEMS = 3;
const MAX_CONTEXT_CHARS = 12_000;

interface ResearchChunk {
  schemaVersion: string;
  id: string;
  source: { sourceId?: string | null; path?: string | null; [key: string]: unknown };
  metadata: { title?: string | null; authors?: string[]; tags?: string[]; url?: string | null; doi?: string | null; [key: string]: unknown };
  content: string;
  contentSha256?: string;
  provenance: { sourceVerification?: string; licenseVerification?: string; [key: string]: unknown };
  retrieval: { eligible: boolean; [key: string]: unknown };
  training?: { eligible?: boolean; [key: string]: unknown };
}
interface ResearchCache { file: string; mtimeMs: number; size: number; checkedAt: number; chunks: ResearchChunk[]; corpusSha256: string }
interface ResearchOptions { root?: string; now?: number; limit?: number }
let cache: ResearchCache | null = null;

function sha256(value: string): string { return createHash("sha256").update(value).digest("hex"); }
function tokenize(value: string): string[] {
  return (value.toLocaleLowerCase("und").normalize("NFKD").replace(/[\u0300-\u036f]/gu, "").match(/[\p{L}\p{N}]{2,}/gu) ?? []);
}
function isRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function loadChunks(root: string, now = Date.now()): { status: "available"; chunks: ResearchChunk[]; corpusSha256: string } | { status: "unavailable"; reason: string; chunks: [] } {
  const file = join(root, "data", "isabella", "research-corpus.jsonl");
  let fd: number | undefined;
  try {
    fd = openSync(file, "r");
    const st = fstatSync(fd);
    if (!st.isFile() || st.size <= 0 || st.size > MAX_FILE_BYTES) {
      cache = null;
      return { status: "unavailable", reason: "corpus_size_invalid", chunks: [] };
    }
    if (cache && cache.file === file && cache.mtimeMs === st.mtimeMs && cache.size === st.size && now - cache.checkedAt < CACHE_TTL_MS) {
      return { status: "available", chunks: cache.chunks, corpusSha256: cache.corpusSha256 };
    }
    const buffer = Buffer.allocUnsafe(st.size);
    let offset = 0;
    while (offset < st.size) {
      const bytesRead = readSync(fd, buffer, offset, st.size - offset, offset);
      if (bytesRead <= 0) break;
      offset += bytesRead;
    }
    if (offset !== st.size) throw new Error("corpus_read_incomplete");
    const raw = buffer.toString("utf8");
    const lines = raw.split(/\r?\n/u).filter((line) => line.trim());
    if (lines.length > MAX_CHUNKS) throw new Error("chunk_limit");
    const chunks = lines.map((line, index) => {
      const row = JSON.parse(line);
      if (!isRecord(row) || row.schemaVersion !== "tamv.isabella.research-chunk.v1" ||
          typeof row.id !== "string" || typeof row.content !== "string" || !row.content.trim() ||
          !isRecord(row.source) || !isRecord(row.metadata) || !isRecord(row.provenance) ||
          !isRecord(row.retrieval) || row.retrieval.eligible !== true ||
          row.contentSha256 !== sha256(row.content) || !isRecord(row.training) || row.training.eligible !== false) {
        throw new Error("invalid_chunk_" + (index + 1));
      }
      return row as unknown as ResearchChunk;
    });
    if (chunks.length === 0) throw new Error("empty_corpus");
    cache = { file, mtimeMs: st.mtimeMs, size: st.size, checkedAt: now, chunks, corpusSha256: sha256(raw) };
    return { status: "available", chunks, corpusSha256: cache.corpusSha256 };
  } catch (error) {
    cache = null;
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    if (code === "ENOENT") return { status: "unavailable", reason: "corpus_missing", chunks: [] };
    return { status: "unavailable", reason: "corpus_invalid", chunks: [] };
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* ignore close error */ }
    }
  }
}

function scoreChunk(row: ResearchChunk, queryTokens: string[], documentFrequency: Map<string, number>, total: number): { score: number; matched: string[] } {
  const authors = Array.isArray(row.metadata.authors) ? row.metadata.authors.join(" ") : "";
  const tags = Array.isArray(row.metadata.tags) ? row.metadata.tags.join(" ") : "";
  const text = [row.metadata.title, authors, row.content, tags].filter(Boolean).join(" ");
  const tokens = tokenize(text);
  if (!tokens.length) return { score: 0, matched: [] };
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const norm = Math.sqrt(tokens.length);
  let score = 0;
  const matched = [];
  for (const token of queryTokens) {
    const count = counts.get(token) ?? 0;
    if (!count) continue;
    matched.push(token);
    const idf = Math.log(1 + total / Math.max(documentFrequency.get(token) ?? 0, 1));
    score += idf * (count / norm);
  }
  const titleTokens = new Set(tokenize(String(row.metadata.title ?? "")));
  score += matched.filter((token) => titleTokens.has(token)).length * 0.35;
  return { score, matched };
}

export function retrieveResearchContext(query: string, { root = process.cwd(), now = Date.now(), limit = MAX_CONTEXT_ITEMS }: ResearchOptions = {}) {
  if (typeof query !== "string" || query.trim().length < 2) return { status: "no_query", citations: [], context: [] };
  const loaded = loadChunks(root, now);
  if (loaded.status !== "available") return { status: loaded.status, reason: loaded.reason, citations: [], context: [] };
  const queryTokens = [...new Set(tokenize(query))].slice(0, 64);
  if (!queryTokens.length) return { status: "no_match", citations: [], context: [], corpusSha256: loaded.corpusSha256 };
  const df = new Map();
  for (const row of loaded.chunks) {
    const tags = Array.isArray(row.metadata.tags) ? row.metadata.tags.join(" ") : "";
    const set = new Set(tokenize([row.metadata.title, row.content, tags].filter(Boolean).join(" ")));
    for (const token of queryTokens) if (set.has(token)) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const ranked = loaded.chunks.map((row) => ({ row, ...scoreChunk(row, queryTokens, df, loaded.chunks.length) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || String(a.row.id).localeCompare(String(b.row.id)))
    .slice(0, Math.max(1, Math.min(limit, MAX_CONTEXT_ITEMS)));
  const context = [];
  const citations = [];
  let remaining = MAX_CONTEXT_CHARS;
  for (const item of ranked) {
    if (remaining <= 0) break;
    const row = item.row;
    const title = String(row.metadata.title || row.source.path || row.source.sourceId || "Fuente de investigación");
    const sourceId = String(row.source.sourceId || row.id);
    const locator = String(row.source.path || row.metadata.url || row.metadata.doi || sourceId);
    const sourceStatus = String(row.provenance.sourceVerification || "not_independently_verified");
    const licenseStatus = String(row.provenance.licenseVerification || "not_independently_verified");
    const header = "Estado de evidencia: " + sourceStatus + "; licencia: " + licenseStatus + ".\nFuente: " + locator + "\n";
    const text = (header + row.content).slice(0, Math.min(4_000, remaining));
    if (!text.trim()) continue;
    context.push({ title: "Investigación TAMV — " + title, text, ...(row.metadata.url ? { url: String(row.metadata.url) } : {}) });
    citations.push({
      id: String(row.id), sourceId, title, locator,
      doi: typeof row.metadata.doi === "string" ? row.metadata.doi : null,
      url: typeof row.metadata.url === "string" ? row.metadata.url : null,
      contentSha256: typeof row.contentSha256 === "string" ? row.contentSha256 : null,
      sourceVerification: sourceStatus, licenseVerification: licenseStatus,
      trainingEligible: row.training?.eligible === true, score: Number(item.score.toFixed(6))
    });
    remaining -= text.length;
  }
  return { status: context.length ? "retrieved_unverified_sources" : "no_match", corpusSha256: loaded.corpusSha256, chunksSearched: loaded.chunks.length, citations, context };
}

export function invalidateResearchCorpusCache() { cache = null; }
