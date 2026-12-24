/**
 * Capa de servicio TOIP: admisión, verificación, linaje, puntos de control y SPE.
 *
 * Port fiel de la implementación de referencia 0.2. Las operaciones son
 * asíncronas porque el almacén puede ser PostgreSQL; la lógica del protocolo
 * (validación, PNSAO, hashes) es la misma que verifican los vectores de prueba.
 */
import { sha256Hex, unb64 } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import {
  BaselineEvaluator,
  buildEvaluation,
  verifyClaimsetSpans,
  type Claim,
  type SpeEvaluator,
} from "./claims.ts";
import { leafHash, merkleRoot } from "./merkle.ts";
import {
  contentMatches,
  nowToipIso,
  recordHash,
  validateDocumentPayload,
  verifySignature,
  type Signer,
  type ToipRecord,
} from "./records.ts";
import type { ToipIntegrity, ToipInclusionProof, ToipLogEntry, ToipReceipt, ToipStore } from "./store.ts";
import {
  NullBookpiAdapter,
  type ToipAnchorAdapter,
  type ToipBookpiAdapter,
  type ToipBookpiStatus,
} from "./adapters/types.ts";

const SHA256_HEX = /^[a-f0-9]{64}$/u;
const KEY_ID = /^[a-f0-9]{32}$/u;

export const TOIP_STATUS_TEXT = {
  VERIFIED_PRIMARY: "Contenido registrado como fuente primaria con firma válida.",
  VERIFIED_DERIVED: "Contenido registrado como derivado; no tiene autoridad de origen.",
  CONTESTED_ORIGIN: "Varias fuentes primarias distintas registran el mismo contenido.",
  AUTHORITY_CLAIM_REJECTED: "Se presentó como primario un contenido registrado como derivado.",
  PROVENANCE_UNACCREDITED: "No existe registro del contenido; su procedencia no está acreditada.",
  INVALID_RECORD: "El registro encontrado no supera la verificación.",
} as const;

export type ContentStatus = keyof typeof TOIP_STATUS_TEXT;

export interface LineageNode {
  record_id: string;
  depth: number;
  classification: unknown;
  authority: unknown;
  issuer: string;
  signature_valid: boolean;
}

export interface LineageResult {
  status: "LINEAGE_VALID" | "LINEAGE_BROKEN" | "NOT_FOUND";
  record_id: string;
  roots?: string[];
  chain?: LineageNode[];
}

export interface ContentVerification {
  status: ContentStatus;
  explanation: string;
  content_sha256: string;
  record_id: string | null;
  lineage?: LineageResult;
  candidate_primaries?: string[];
  note?: string;
}

export interface SubmitReceipt extends ToipReceipt {
  bookpi: ToipBookpiStatus;
}

export interface ToipServiceOptions {
  store: ToipStore;
  logSigner: Signer;
  bookpi?: ToipBookpiAdapter;
  anchor?: ToipAnchorAdapter;
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRef(value: unknown, label: string): { record_id: string; record_hash: string } {
  if (!isRecordObject(value)) throw new ToipError(`${label} inválido`);
  const recordId = value.record_id;
  const recordHashValue = value.record_hash;
  if (typeof recordId !== "string" || recordId.length === 0 || recordId.length > 200) {
    throw new ToipError(`${label} inválido`);
  }
  if (typeof recordHashValue !== "string" || !SHA256_HEX.test(recordHashValue)) {
    throw new ToipError(`${label} inválido`);
  }
  return { record_id: recordId, record_hash: recordHashValue };
}

function timestampMs(value: unknown, label: string): number {
  if (typeof value !== "string") throw new ToipError(`${label} inválido`);
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) throw new ToipError(`${label} inválido`);
  return parsed;
}

function assertRecordShape(value: unknown): asserts value is ToipRecord {
  if (!isRecordObject(value) || !isRecordObject(value.payload) || !isRecordObject(value.signature)) {
    throw new ToipError("Registro mal formado");
  }
}

export function toipTreeRoot(recordHashes: readonly Buffer[]): string {
  return merkleRoot(recordHashes.map((hash) => leafHash(hash))).toString("hex");
}

export class ToipService {
  readonly store: ToipStore;
  readonly logSigner: Signer;
  private readonly bookpi: ToipBookpiAdapter;
  private readonly anchor?: ToipAnchorAdapter;
  private readonly ready: Promise<void>;

  constructor(options: ToipServiceOptions) {
    this.store = options.store;
    this.logSigner = options.logSigner;
    this.bookpi = options.bookpi ?? new NullBookpiAdapter();
    this.anchor = options.anchor;
    this.ready = this.store.putIssuer(this.logSigner.issuerId, this.logSigner.publicB64, "LOG_OPERATOR").then(
      () => undefined,
    );
  }

  async initialize(): Promise<void> {
    await this.ready;
  }

  async registerIssuer(issuerId: string, publicB64: string): Promise<string> {
    await this.ready;
    return this.store.putIssuer(issuerId, publicB64, "SELF_REGISTERED");
  }

  async accreditIssuer(keyId: string): Promise<void> {
    await this.ready;
    if (!KEY_ID.test(keyId)) throw new ToipError("key_id inválido");
    const issuer = await this.store.getIssuer(keyId);
    if (!issuer) throw new ToipError("Emisor desconocido");
    await this.store.setIssuerStatus(keyId, "ACCREDITED");
  }

  private async issuerOk(record: ToipRecord): Promise<{ issuer_id: string; public_key: string }> {
    const issuer = isRecordObject(record.payload.issuer) ? record.payload.issuer : null;
    if (!issuer || typeof issuer.key_id !== "string" || typeof issuer.id !== "string") {
      throw new ToipError("Registro mal formado");
    }
    const stored = await this.store.getIssuer(issuer.key_id);
    if (!stored) throw new ToipError("Emisor no registrado");
    if (stored.issuer_id !== issuer.id) {
      throw new ToipError("El emisor declarado no corresponde a la clave");
    }
    if (!verifySignature(record, unb64(stored.public_key))) {
      throw new ToipError("Firma inválida");
    }
    return stored;
  }

  private async refOk(
    ref: { record_id: string; record_hash: string },
    expectType: string,
    expectClass?: "PRIMARY" | "DERIVED",
  ): Promise<ToipLogEntry> {
    const entry = await this.store.get(ref.record_id);
    if (!entry) throw new ToipError(`Antecedente inexistente: ${ref.record_id}`);
    if (entry.record_hash !== ref.record_hash) throw new ToipError("El hash del antecedente no coincide");
    const payload = entry.record.payload as { type?: unknown; classification?: unknown };
    if (payload.type !== expectType) throw new ToipError("Tipo de antecedente inválido");
    if (expectClass && payload.classification !== expectClass) {
      throw new ToipError(`El antecedente debe ser ${expectClass}`);
    }
    return entry;
  }

  async submit(recordInput: unknown, content?: Uint8Array | null): Promise<SubmitReceipt> {
    await this.ready;
    assertRecordShape(recordInput);
    const record = recordInput;
    await this.issuerOk(record);
    const payload = record.payload;
    const type = payload.type;

    if (type === "DOCUMENT") {
      validateDocumentPayload(payload);
      if (content !== undefined && content !== null && !contentMatches(record, content)) {
        throw new ToipError("El contenido no coincide con los hashes declarados");
      }
      if (payload.classification === "DERIVED" && payload.derivation) {
        const derivedAt = timestampMs(payload.created_at, "created_at");
        for (const parentRef of payload.derivation.parents) {
          const parent = await this.refOk(parentRef, "DOCUMENT");
          const parentAt = timestampMs((parent.record.payload as { created_at?: unknown }).created_at, "created_at");
          if (derivedAt < parentAt) {
            throw new ToipError("Un derivado no puede ser anterior a su antecedente");
          }
        }
      }
    } else if (type === "CLAIMSET") {
      const subject = requireRef(payload.subject, "subject");
      const source = await this.refOk(subject, "DOCUMENT", "PRIMARY");
      if (!Array.isArray(payload.claims)) throw new ToipError("Registro mal formado");
      if (!isRecordObject(payload.extractor)) throw new ToipError("Registro mal formado");
      if (source.content !== null) {
        if (!verifyClaimsetSpans(record, source.content.toString("utf8"))) {
          throw new ToipError("Los fragmentos no coinciden con la fuente");
        }
      }
    } else if (type === "EVALUATION") {
      const subject = requireRef(payload.subject, "subject");
      const claimsetRef = requireRef(payload.claimset, "claimset");
      await this.refOk(subject, "DOCUMENT", "DERIVED");
      await this.refOk(claimsetRef, "CLAIMSET");
      if (payload.certifies_truth !== false) {
        throw new ToipError("Una evaluación semántica no puede certificar verdad");
      }
      if (payload.epistemic !== "DETERMINISTIC" && payload.epistemic !== "PROBABILISTIC" && payload.epistemic !== "HUMAN") {
        throw new ToipError("epistemic inválido");
      }
      if (!Array.isArray(payload.results) || !isRecordObject(payload.evaluator)) {
        throw new ToipError("Registro mal formado");
      }
      for (const item of payload.results) {
        if (!isRecordObject(item)) throw new ToipError("Registro mal formado");
        if (typeof item.claim_id !== "string" || typeof item.status !== "string") {
          throw new ToipError("resultado de evaluación inválido");
        }
        const confidence = item.confidence_permille;
        if (typeof confidence !== "number" || !Number.isInteger(confidence) || confidence < 0 || confidence > 1000) {
          throw new ToipError("confidence_permille debe ser entero 0..1000");
        }
      }
    } else {
      throw new ToipError("Tipo de registro desconocido");
    }

    const receipt = await this.store.append(record, content ?? null);
    const recordId = String(payload.record_id);
    const appendedAt = nowToipIso();
    let bookpi: ToipBookpiStatus = "unavailable";
    try {
      bookpi = await this.bookpi.recordEvent({
        event: "TOIP_RECORD_APPENDED",
        record_id: recordId,
        record_hash: receipt.record_hash,
        type: String(type),
        seq: receipt.seq,
        appended_at: appendedAt,
      });
    } catch {
      bookpi = "unavailable";
    }
    return { ...receipt, bookpi };
  }

  async get(recordId: string): Promise<{ record: ToipRecord; record_hash: string; seq: number; has_content: boolean } | null> {
    await this.ready;
    const entry = await this.store.get(recordId);
    if (!entry) return null;
    return {
      record: entry.record,
      record_hash: entry.record_hash,
      seq: entry.seq,
      has_content: entry.content !== null,
    };
  }

  async lineage(recordId: string): Promise<LineageResult> {
    await this.ready;
    const start = await this.store.get(recordId);
    if (!start) return { status: "NOT_FOUND", record_id: recordId };
    const chain: LineageNode[] = [];
    const roots: string[] = [];
    const seen = new Set<string>();
    const stack: Array<{ id: string; depth: number }> = [{ id: recordId, depth: 0 }];
    let ok = true;

    while (stack.length > 0) {
      const current = stack.pop();
      if (!current) break;
      if (seen.has(current.id)) continue;
      seen.add(current.id);
      const entry = await this.store.get(current.id);
      if (!entry) {
        ok = false;
        continue;
      }
      const payload = entry.record.payload as {
        classification?: unknown;
        authority?: unknown;
        issuer?: { id?: unknown; key_id?: unknown };
        derivation?: { parents?: unknown };
      };
      const keyId = typeof payload.issuer?.key_id === "string" ? payload.issuer.key_id : "";
      const issuer = await this.store.getIssuer(keyId);
      let sigOk = false;
      if (issuer) {
        try {
          sigOk =
            verifySignature(entry.record, unb64(issuer.public_key)) &&
            recordHash(entry.record) === entry.record_hash;
        } catch {
          sigOk = false;
        }
      }
      ok = ok && sigOk;
      chain.push({
        record_id: current.id,
        depth: current.depth,
        classification: payload.classification ?? null,
        authority: payload.authority ?? null,
        issuer: typeof payload.issuer?.id === "string" ? payload.issuer.id : "",
        signature_valid: sigOk,
      });
      if (payload.classification === "PRIMARY") {
        roots.push(current.id);
      } else if (payload.classification === "DERIVED") {
        const parents = Array.isArray(payload.derivation?.parents) ? payload.derivation.parents : [];
        for (const rawParent of parents) {
          if (!isRecordObject(rawParent) || typeof rawParent.record_id !== "string") {
            ok = false;
            continue;
          }
          const parentEntry = await this.store.get(rawParent.record_id);
          if (!parentEntry || parentEntry.record_hash !== rawParent.record_hash) {
            ok = false;
          } else {
            stack.push({ id: rawParent.record_id, depth: current.depth + 1 });
          }
        }
      }
    }

    if (
      (start.record.payload as { classification?: unknown }).classification === "DERIVED" &&
      roots.length === 0
    ) {
      ok = false;
    }
    chain.sort((left, right) =>
      left.depth !== right.depth ? left.depth - right.depth : left.record_id.localeCompare(right.record_id),
    );
    return {
      status: ok ? "LINEAGE_VALID" : "LINEAGE_BROKEN",
      record_id: recordId,
      roots: [...roots].sort(),
      chain,
    };
  }

  async verifyContent(content: Uint8Array, claimedClassification?: string | null): Promise<ContentVerification> {
    await this.ready;
    const sha = sha256Hex(content);
    const candidates = await this.store.byContentSha256(sha);
    const matches = candidates.filter((entry) => contentMatches(entry.record, content));
    if (matches.length === 0) {
      return { status: "PROVENANCE_UNACCREDITED", explanation: TOIP_STATUS_TEXT.PROVENANCE_UNACCREDITED, content_sha256: sha, record_id: null };
    }
    const primaries = matches.filter(
      (entry) => (entry.record.payload as { classification?: unknown }).classification === "PRIMARY",
    );
    const derived = matches.filter(
      (entry) => (entry.record.payload as { classification?: unknown }).classification === "DERIVED",
    );
    if (claimedClassification === "PRIMARY" && primaries.length === 0) {
      const derivedId = derived[0]
        ? String((derived[0].record.payload as { record_id?: unknown }).record_id)
        : null;
      return {
        status: "AUTHORITY_CLAIM_REJECTED",
        explanation: TOIP_STATUS_TEXT.AUTHORITY_CLAIM_REJECTED,
        content_sha256: sha,
        record_id: derivedId,
      };
    }
    const pick = primaries[0] ?? derived[0];
    if (!pick) {
      return { status: "INVALID_RECORD", explanation: TOIP_STATUS_TEXT.INVALID_RECORD, content_sha256: sha, record_id: null };
    }
    const recordId = String((pick.record.payload as { record_id?: unknown }).record_id);
    const lineage = await this.lineage(recordId);
    if (lineage.status !== "LINEAGE_VALID") {
      return { status: "INVALID_RECORD", explanation: TOIP_STATUS_TEXT.INVALID_RECORD, content_sha256: sha, record_id: recordId, lineage };
    }
    if (primaries.length > 0) {
      const issuers = new Set(
        primaries.map((entry) => String((entry.record.payload as { issuer?: { key_id?: unknown } }).issuer?.key_id ?? "")),
      );
      const status: ContentStatus = issuers.size > 1 ? "CONTESTED_ORIGIN" : "VERIFIED_PRIMARY";
      const result: ContentVerification = {
        status,
        explanation: TOIP_STATUS_TEXT[status],
        content_sha256: sha,
        record_id: recordId,
        lineage,
        candidate_primaries: primaries.map((entry) => String((entry.record.payload as { record_id?: unknown }).record_id)),
      };
      if (status === "CONTESTED_ORIGIN") result.note = "Orden de registro no prueba autoría.";
      return result;
    }
    return {
      status: "VERIFIED_DERIVED",
      explanation: TOIP_STATUS_TEXT.VERIFIED_DERIVED,
      content_sha256: sha,
      record_id: recordId,
      lineage,
    };
  }

  async proof(recordId: string): Promise<ToipInclusionProof | null> {
    await this.ready;
    return this.store.inclusion(recordId);
  }

  async checkpoint(anchor = false): Promise<ToipRecord & { anchor_receipt?: Record<string, unknown> }> {
    await this.ready;
    const hashes = await this.store.recordHashes();
    const payload: Record<string, unknown> = {
      toip: "0.2",
      type: "CHECKPOINT",
      tree_size: hashes.length,
      root_hash: toipTreeRoot(hashes),
      timestamp: nowToipIso(),
      issuer: { id: this.logSigner.issuerId, key_id: this.logSigner.keyId },
    };
    const checkpoint = this.logSigner.signPayload(payload);
    let anchorReceipt: Record<string, unknown> | null = null;
    if (anchor) {
      if (!this.anchor) throw new ToipError("Adaptador de anclaje no configurado");
      anchorReceipt = await this.anchor.anchor(checkpoint);
    }
    if (this.store.putCheckpoint) {
      await this.store.putCheckpoint(checkpoint, anchorReceipt);
    }
    if (anchorReceipt) return { ...checkpoint, anchor_receipt: anchorReceipt } as ToipRecord & { anchor_receipt?: Record<string, unknown> };
    return checkpoint;
  }

  async integrity(): Promise<ToipIntegrity> {
    await this.ready;
    return this.store.integrity();
  }

  async evaluate(
    derivedId: string,
    claimsetId: string,
    signer: Signer,
    evaluator: SpeEvaluator = new BaselineEvaluator(),
  ): Promise<ToipRecord> {
    await this.ready;
    const derived = await this.store.get(derivedId);
    const claimset = await this.store.get(claimsetId);
    if (!derived || !claimset || derived.content === null) {
      throw new ToipError("Se requiere el derivado con contenido almacenado y el conjunto de afirmaciones");
    }
    const claimsetPayload = claimset.record.payload as { claims?: unknown; subject?: unknown };
    const subject = requireRef(claimsetPayload.subject, "subject");
    const source = await this.store.get(subject.record_id);
    if (!source || source.content === null) {
      throw new ToipError("Se requiere la fuente con contenido almacenado");
    }
    if (!Array.isArray(claimsetPayload.claims)) throw new ToipError("CLAIMSET sin afirmaciones");
    const evaluation = evaluator.evaluate(
      claimsetPayload.claims as Claim[],
      source.content.toString("utf8"),
      derived.content.toString("utf8"),
    );
    const record = buildEvaluation(
      signer,
      derived.record,
      claimset.record,
      evaluation,
      evaluator.info,
      evaluator.epistemic,
    );
    await this.submit(record);
    return record;
  }
}
