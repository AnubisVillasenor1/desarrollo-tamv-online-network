/**
 * Registros firmados TOIP 0.2: construcción, hashing y verificación.
 *
 * Cada emisor posee su clave Ed25519 y firma el `payload` serializado de forma
 * canónica. El servidor nunca firma en nombre de un emisor: solo verifica la
 * clave registrada y aplica las reglas PNSAO.
 */
import { canonicalBytes } from "./canonical.ts";
import {
  SIG_ALG,
  b64,
  generateSeed,
  keyIdOf,
  privateKeyFromSeed,
  publicKeyFromRaw,
  rawPublicKeyOf,
  sha256Hex,
  sha512Hex,
  signEd25519,
  unb64,
  verifyEd25519,
} from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { createPublicKey, type KeyObject } from "node:crypto";

export const DERIVATION_TYPES = [
  "SUMMARY",
  "EXPANSION",
  "TRANSLATION",
  "QUOTATION",
  "AI_INTERPRETATION",
  "EDIT",
  "OTHER",
] as const;
export type DerivationType = (typeof DERIVATION_TYPES)[number];

export const RECORD_TYPES = ["DOCUMENT", "CLAIMSET", "EVALUATION"] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

export interface ToipSignature {
  alg: typeof SIG_ALG;
  key_id: string;
  value: string;
}

export interface ToipRecord<Payload extends Record<string, unknown> = Record<string, unknown>> {
  payload: Payload;
  signature: ToipSignature;
}

export interface IssuerRef {
  id: string;
  key_id: string;
}

export interface ContentDescriptor {
  media_type: string;
  length: number;
  sha256: string;
  sha512: string;
}

export interface DerivationParent {
  record_id: string;
  record_hash: string;
}

export interface Derivation {
  type: DerivationType;
  parents: DerivationParent[];
  tool: Record<string, string>;
}

export interface DocumentPayload extends Record<string, unknown> {
  toip: string;
  type: "DOCUMENT";
  record_id: string;
  issuer: IssuerRef;
  classification: "PRIMARY" | "DERIVED";
  authority: "SOURCE_OF_ORIGIN" | "NONE";
  derivation: Derivation | null;
  created_at: string;
  content: ContentDescriptor;
  metadata: Record<string, unknown>;
}

const SHA256_HEX = /^[a-f0-9]{64}$/u;
const SHA512_HEX = /^[a-f0-9]{128}$/u;
const KEY_ID = /^[a-f0-9]{32}$/u;
const MEDIA_TYPE = /^[\x20-\x7e]{1,200}$/u;

export function nowToipIso(date: Date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/u, "+00:00");
}

export function asContentBytes(content: Uint8Array | string): Buffer {
  return typeof content === "string" ? Buffer.from(content, "utf8") : Buffer.from(content);
}

export function contentDescriptor(
  content: Uint8Array,
  mediaType = "text/plain; charset=utf-8",
): ContentDescriptor {
  const bytes = Buffer.from(content);
  return {
    media_type: mediaType,
    length: bytes.length,
    sha256: sha256Hex(bytes),
    sha512: sha512Hex(bytes),
  };
}

export function recordHash(record: ToipRecord | Record<string, unknown>): string {
  return sha256Hex(canonicalBytes(record));
}

export function verifySignature(record: ToipRecord, publicRaw: Uint8Array): boolean {
  try {
    const signature = record.signature;
    if (!signature || typeof signature !== "object") return false;
    if (signature.alg !== SIG_ALG) return false;
    if (signature.key_id !== keyIdOf(publicRaw)) return false;
    const issuer = (record.payload as { issuer?: { key_id?: unknown } }).issuer;
    if (!issuer || issuer.key_id !== signature.key_id) return false;
    return verifyEd25519(canonicalBytes(record.payload), unb64(signature.value), publicRaw);
  } catch {
    return false;
  }
}

export function contentMatches(record: ToipRecord, content: Uint8Array): boolean {
  try {
    const declared = (record.payload as { content?: Partial<ContentDescriptor> }).content;
    if (!declared || typeof declared !== "object") return false;
    const bytes = Buffer.from(content);
    return (
      declared.length === bytes.length &&
      declared.sha256 === sha256Hex(bytes) &&
      declared.sha512 === sha512Hex(bytes)
    );
  } catch {
    return false;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireStringField(container: Record<string, unknown>, field: string): string {
  const value = container[field];
  if (typeof value !== "string" || value.length === 0) throw new ToipError(`Falta el campo ${field}`);
  return value;
}

function validateIssuer(value: unknown): void {
  if (!isPlainObject(value)) throw new ToipError("Falta el campo issuer");
  if (typeof value.id !== "string" || value.id.trim().length === 0) {
    throw new ToipError("issuer.id inválido");
  }
  if (typeof value.key_id !== "string" || !KEY_ID.test(value.key_id)) {
    throw new ToipError("issuer.key_id inválido");
  }
}

function validateContent(value: unknown): void {
  if (!isPlainObject(value)) throw new ToipError("Falta el campo content");
  if (typeof value.media_type !== "string" || !MEDIA_TYPE.test(value.media_type)) {
    throw new ToipError("content.media_type inválido");
  }
  if (typeof value.length !== "number" || !Number.isInteger(value.length) || value.length < 0) {
    throw new ToipError("content.length inválido");
  }
  if (typeof value.sha256 !== "string" || !SHA256_HEX.test(value.sha256)) {
    throw new ToipError("content.sha256 inválido");
  }
  if (typeof value.sha512 !== "string" || !SHA512_HEX.test(value.sha512)) {
    throw new ToipError("content.sha512 inválido");
  }
}

function validateParents(value: unknown): void {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ToipError("DERIVED requiere antecedentes");
  }
  for (const parent of value) {
    if (!isPlainObject(parent)) throw new ToipError("Antecedente mal formado");
    if (typeof parent.record_id !== "string" || parent.record_id.length === 0 || parent.record_id.length > 200) {
      throw new ToipError("Antecedente mal formado: record_id");
    }
    if (typeof parent.record_hash !== "string" || !SHA256_HEX.test(parent.record_hash)) {
      throw new ToipError("Antecedente mal formado: record_hash");
    }
  }
}

/** Reglas estructurales y el Principio de No Sustitución de Autoridad de Origen (PNSAO). */
export function validateDocumentPayload(payload: unknown): asserts payload is DocumentPayload {
  if (!isPlainObject(payload)) throw new ToipError("Registro mal formado");
  if (payload.toip !== "0.2") throw new ToipError("Versión de protocolo no soportada");
  if (payload.type !== "DOCUMENT") throw new ToipError("Tipo de registro inválido");

  const classification = payload.classification;
  const authority = payload.authority;
  const derivation = payload.derivation;

  if (classification === "PRIMARY") {
    if (derivation !== null) throw new ToipError("PNSAO: un registro PRIMARY no declara derivación");
    if (authority !== "SOURCE_OF_ORIGIN") {
      throw new ToipError("PRIMARY debe tener authority=SOURCE_OF_ORIGIN");
    }
  } else if (classification === "DERIVED") {
    if (authority !== "NONE") {
      throw new ToipError("PNSAO: un registro DERIVED no puede reclamar autoridad de origen");
    }
    if (!isPlainObject(derivation) || !Array.isArray(derivation.parents) || derivation.parents.length === 0) {
      throw new ToipError("DERIVED requiere antecedentes");
    }
    if (typeof derivation.type !== "string" || !(DERIVATION_TYPES as readonly string[]).includes(derivation.type)) {
      throw new ToipError("derivation.type inválido");
    }
    validateParents(derivation.parents);
    if (derivation.tool !== undefined && !isPlainObject(derivation.tool)) {
      throw new ToipError("derivation.tool inválido");
    }
  } else {
    throw new ToipError("classification inválida");
  }

  requireStringField(payload, "record_id");
  requireStringField(payload, "created_at");
  if (Number.isNaN(Date.parse(payload.created_at as string))) throw new ToipError("created_at inválido");
  validateIssuer(payload.issuer);
  validateContent(payload.content);
  if (payload.metadata !== undefined && !isPlainObject(payload.metadata)) {
    throw new ToipError("metadata inválido");
  }
}

export interface SignerOptions {
  mediaType?: string;
  metadata?: Record<string, unknown>;
  recordId?: string;
  createdAt?: string;
}

/** Titular de una clave Ed25519 que emite registros TOIP. */
export class Signer {
  readonly issuerId: string;
  readonly publicRaw: Buffer;
  readonly keyId: string;
  private readonly privateKey: KeyObject;

  constructor(issuerId: string, privateKey?: KeyObject) {
    if (typeof issuerId !== "string" || issuerId.trim().length === 0) {
      throw new ToipError("issuer_id es obligatorio");
    }
    this.issuerId = issuerId;
    this.privateKey = privateKey ?? privateKeyFromSeed(generateSeed());
    this.publicRaw = rawPublicKeyOf(createPublicKey(this.privateKey));
    this.keyId = keyIdOf(this.publicRaw);
  }

  static fromSeed(issuerId: string, seed: Uint8Array): Signer {
    return new Signer(issuerId, privateKeyFromSeed(seed));
  }

  get publicB64(): string {
    return b64(this.publicRaw);
  }

  signPayload(payload: Record<string, unknown>): ToipRecord {
    const signature = signEd25519(canonicalBytes(payload), this.privateKey);
    return {
      payload,
      signature: { alg: SIG_ALG, key_id: this.keyId, value: b64(signature) },
    };
  }

  private issuerRef(): IssuerRef {
    return { id: this.issuerId, key_id: this.keyId };
  }

  primary(content: Uint8Array | string, options: SignerOptions = {}): ToipRecord<DocumentPayload> {
    const bytes = asContentBytes(content);
    const payload: DocumentPayload = {
      toip: "0.2",
      type: "DOCUMENT",
      record_id: options.recordId ?? crypto.randomUUID(),
      issuer: this.issuerRef(),
      classification: "PRIMARY",
      authority: "SOURCE_OF_ORIGIN",
      derivation: null,
      created_at: options.createdAt ?? nowToipIso(),
      content: contentDescriptor(bytes, options.mediaType),
      metadata: options.metadata ?? {},
    };
    return this.signPayload(payload) as ToipRecord<DocumentPayload>;
  }

  derived(
    content: Uint8Array | string,
    parents: readonly ToipRecord[],
    derivationType: DerivationType,
    tool: Record<string, string> = {},
    options: SignerOptions = {},
  ): ToipRecord<DocumentPayload> {
    if (!(DERIVATION_TYPES as readonly string[]).includes(derivationType)) {
      throw new ToipError("derivation_type inválido");
    }
    if (!parents || parents.length === 0) {
      throw new ToipError("Un registro derivado requiere al menos un antecedente");
    }
    const bytes = asContentBytes(content);
    const refs: DerivationParent[] = parents.map((parent) => ({
      record_id: String((parent.payload as { record_id?: unknown }).record_id),
      record_hash: recordHash(parent),
    }));
    const payload: DocumentPayload = {
      toip: "0.2",
      type: "DOCUMENT",
      record_id: options.recordId ?? crypto.randomUUID(),
      issuer: this.issuerRef(),
      classification: "DERIVED",
      authority: "NONE",
      derivation: { type: derivationType, parents: refs, tool },
      created_at: options.createdAt ?? nowToipIso(),
      content: contentDescriptor(bytes, options.mediaType),
      metadata: options.metadata ?? {},
    };
    return this.signPayload(payload) as ToipRecord<DocumentPayload>;
  }
}

export function publicRawFromB64(publicB64: string): Buffer {
  const raw = unb64(publicB64);
  publicKeyFromRaw(raw);
  return raw;
}
