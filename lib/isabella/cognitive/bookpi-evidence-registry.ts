import { createHash } from "node:crypto";
import { z } from "zod";
import { canonicalJson } from "../../governance/canonical-json.ts";

const sha256Pattern = /^[a-f0-9]{64}$/;
const EvidenceInputSchema = z.object({
  id: z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/),
  kind: z.enum(["document", "dataset", "decision", "image", "paper", "code", "other"]),
  source: z.string().trim().min(1).max(1000),
  title: z.string().trim().min(1).max(500),
  contentSha256: z.string().regex(sha256Pattern),
  createdAt: z.string().datetime({ offset: true }),
  metadata: z.record(z.string(), z.unknown()).default({}),
}).strict();

export type BookpiEvidenceInput = z.input<typeof EvidenceInputSchema>;
export type BookpiEvidenceRecord = z.output<typeof EvidenceInputSchema> & {
  schema: "tamv.bookpi.evidence.v1";
  digest: string;
};

export type EvidenceResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: "EVIDENCE_INVALID" | "EVIDENCE_NOT_FOUND" | "EVIDENCE_ID_CONFLICT" | "EVIDENCE_DIGEST_MISMATCH" | "EVIDENCE_STORE_UNAVAILABLE" };

export interface BookpiEvidenceStore {
  get(id: string): Promise<BookpiEvidenceRecord | null>;
  putIfAbsent(record: BookpiEvidenceRecord): Promise<"inserted" | "exists">;
}

function unsignedRecord(input: z.output<typeof EvidenceInputSchema>) {
  return { schema: "tamv.bookpi.evidence.v1" as const, ...input };
}

export function computeBookpiEvidenceDigest(record: Omit<BookpiEvidenceRecord, "digest"> | BookpiEvidenceRecord): string {
  const unsigned = { ...record } as Record<string, unknown>;
  delete unsigned.digest;
  return createHash("sha256").update(canonicalJson(unsigned)).digest("hex");
}

export function verifyBookpiEvidenceRecord(value: unknown): value is BookpiEvidenceRecord {
  const parsed = z.object({
    schema: z.literal("tamv.bookpi.evidence.v1"),
    id: EvidenceInputSchema.shape.id,
    kind: EvidenceInputSchema.shape.kind,
    source: EvidenceInputSchema.shape.source,
    title: EvidenceInputSchema.shape.title,
    contentSha256: EvidenceInputSchema.shape.contentSha256,
    createdAt: EvidenceInputSchema.shape.createdAt,
    metadata: z.record(z.string(), z.unknown()),
    digest: z.string().regex(sha256Pattern),
  }).strict().safeParse(value);
  if (!parsed.success) return false;
  return computeBookpiEvidenceDigest(parsed.data) === parsed.data.digest;
}

/**
 * Registry service over an injected persistence adapter. The adapter must enforce
 * atomic put-if-absent and durable storage; this module never pretends an in-memory
 * map is an immutable production ledger.
 */
export class BookpiEvidenceRegistry {
  private readonly store: BookpiEvidenceStore;
  constructor(store: BookpiEvidenceStore) {
    this.store = store;
  }

  async register(raw: unknown): Promise<EvidenceResult<BookpiEvidenceRecord>> {
    const parsed = EvidenceInputSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, code: "EVIDENCE_INVALID" };
    const record: BookpiEvidenceRecord = {
      ...unsignedRecord(parsed.data),
      digest: computeBookpiEvidenceDigest(unsignedRecord(parsed.data)),
    };
    try {
      const result = await this.store.putIfAbsent(record);
      const stored = await this.store.get(record.id);
      if (!stored || !verifyBookpiEvidenceRecord(stored)) return { ok: false, code: "EVIDENCE_DIGEST_MISMATCH" };
      if (result === "exists" && stored.digest !== record.digest) return { ok: false, code: "EVIDENCE_ID_CONFLICT" };
      return { ok: true, value: stored };
    } catch {
      // Do not leak connection details or convert a persistence outage into success.
      return { ok: false, code: "EVIDENCE_STORE_UNAVAILABLE" };
    }
  }

  async resolve(id: string): Promise<EvidenceResult<BookpiEvidenceRecord>> {
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(id)) return { ok: false, code: "EVIDENCE_INVALID" };
    let stored: BookpiEvidenceRecord | null;
    try {
      stored = await this.store.get(id);
    } catch {
      return { ok: false, code: "EVIDENCE_STORE_UNAVAILABLE" };
    }
    if (!stored) return { ok: false, code: "EVIDENCE_NOT_FOUND" };
    if (!verifyBookpiEvidenceRecord(stored)) return { ok: false, code: "EVIDENCE_DIGEST_MISMATCH" };
    return { ok: true, value: stored };
  }

  async verifyReferences(ids: readonly string[]): Promise<EvidenceResult<BookpiEvidenceRecord[]>> {
    if (!ids.length || new Set(ids).size !== ids.length) return { ok: false, code: "EVIDENCE_INVALID" };
    const records: BookpiEvidenceRecord[] = [];
    for (const id of ids) {
      const result = await this.resolve(id);
      if (!result.ok) return { ok: false, code: result.code };
      records.push(result.value);
    }
    return { ok: true, value: records };
  }
}
