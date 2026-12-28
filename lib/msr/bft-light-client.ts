/**
 * Cliente ligero del MSR 0.3 (nodo Python en modo BFT).
 *
 * Comprueba, SIN confiar en el nodo que sirve los datos:
 *   1. que la cadena de entradas enlaza (`prev`), con hashes recomputados;
 *   2. que cada entrada trae un certificado de confirmación: firmas de más de 2/3 de los
 *      validadores del génesis sobre `(cadena, altura, ronda, entry_hash)`;
 *   3. que cada firma híbrida es válida: Ed25519 **y** ML-DSA-65, ambas obligatorias.
 *
 * Límites declarados: NO re-ejecuta las reglas del ledger (no recomputa `delta_hash` ni el
 * estado), así que prueba que los validadores confirmaron esa entrada, no que el estado
 * resultante sea correcto: para eso hay que re-ejecutar el ledger completo (`msr verify`).
 * ML-DSA-65 exige Node >= 24.7; sin él la verificación FALLA CERRADA (`ML_DSA_UNAVAILABLE`).
 *
 * La canonicalización es la del nodo Python (claves por punto de código, sin espacios,
 * enteros seguros), distinta de la JCS de MSR v2; no mezclar ambas.
 */
import { createHash, createPublicKey, generateKeyPairSync, verify as nodeVerify, type KeyObject } from "node:crypto";

export const MSR_BFT_VERSION = "0.3" as const;
const MAX_SAFE = Number.MAX_SAFE_INTEGER;
const ED_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const HEX = (n: number) => new RegExp(`^[0-9a-f]{${n}}$`);

export class BftVerifyError extends Error {
  readonly code: string;
  constructor(code: string, detail = "") {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "BftVerifyError";
    this.code = code;
  }
}

const need = (condition: unknown, code: string, detail = ""): void => {
  if (!condition) throw new BftVerifyError(code, detail);
};

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface PublicKeys { ed25519: string; mldsa65: string }
export interface HybridSignature { signer: string; ed25519: string; mldsa65: string }
export interface BftEntry {
  seq: number; ts: number; prev: string; tx: { body: Json; signatures: HybridSignature[] };
  tx_hash: string; delta_hash: string; entry_hash: string;
  commit: { round: number; sigs: HybridSignature[] };
}
export interface BftGenesis { validators: PublicKeys[]; [key: string]: unknown }

function compareCodePoints(a: string, b: string): number {
  const x = Array.from(a, (c) => c.codePointAt(0) as number);
  const y = Array.from(b, (c) => c.codePointAt(0) as number);
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
}

/** JSON canónico del nodo Python: claves por punto de código, sin espacios, UTF-8. */
export function canonicalJson(value: unknown, depth = 0): string {
  need(depth <= 12, "BAD_JSON", "anidamiento excesivo");
  if (value === null || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    need(Number.isInteger(value) && Math.abs(value) <= MAX_SAFE, "BAD_JSON", "solo enteros seguros");
    return String(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v, depth + 1)).join(",")}]`;
  need(typeof value === "object", "BAD_JSON", typeof value);
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => compareCodePoints(a, b))
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v, depth + 1)}`);
  return `{${entries.join(",")}}`;
}

const sha3 = (...parts: (string | Buffer)[]): string => {
  const hash = createHash("sha3-256");
  for (const part of parts) hash.update(part);
  return hash.digest("hex");
};

/** H(dominio, 0x00, canónico(valor)) del nodo Python. */
export const hobj = (domain: string, value: unknown): string =>
  sha3(Buffer.from(domain), Buffer.from([0]), Buffer.from(canonicalJson(value), "utf8"));

export function didOf(pub: PublicKeys): string {
  need(HEX(64).test(pub?.ed25519 ?? "") && HEX(3904).test(pub?.mldsa65 ?? ""), "BAD_KEY");
  return `did:tamv:nvida:${sha3(Buffer.from("tamv-msr/did/v1"), Buffer.from(pub.ed25519, "hex"),
    Buffer.from(pub.mldsa65, "hex")).slice(0, 40)}`;
}

export const quorum = (n: number): number => Math.floor((2 * n) / 3) + 1;

function signedMessage(domain: string, value: unknown): Buffer {
  return Buffer.concat([Buffer.from(`tamv-msr/v1/${domain}\u0000`), Buffer.from(canonicalJson(value), "utf8")]);
}

export function mldsaAvailable(): boolean {
  try {
    return generateKeyPairSync("ml-dsa-65" as never).publicKey.asymmetricKeyType === "ml-dsa-65";
  } catch {
    return false;
  }
}

function loadKeys(pub: PublicKeys): { ed: KeyObject; ml: KeyObject } {
  const ed = createPublicKey({ key: Buffer.concat([ED_SPKI_PREFIX, Buffer.from(pub.ed25519, "hex")]),
    format: "der", type: "spki" });
  let ml: KeyObject;
  try {
    ml = createPublicKey({ key: Buffer.from(pub.mldsa65, "hex"), format: "raw-public",
      asymmetricKeyType: "ml-dsa-65" } as never);
  } catch {
    throw new BftVerifyError("ML_DSA_UNAVAILABLE", "se requiere Node >= 24.7 con ML-DSA-65");
  }
  return { ed, ml };
}

/** Verifica una firma híbrida: AMBAS partes deben ser válidas. */
export function verifyHybrid(pub: PublicKeys, domain: string, value: unknown, sig: HybridSignature): void {
  need(HEX(128).test(sig?.ed25519 ?? "") && HEX(6618).test(sig?.mldsa65 ?? ""), "BAD_SIGNATURE", "forma");
  const message = signedMessage(domain, value);
  const { ed, ml } = loadKeys(pub);
  const okEd = nodeVerify(null, message, ed, Buffer.from(sig.ed25519, "hex"));
  const okMl = nodeVerify(null, message, ml, Buffer.from(sig.mldsa65, "hex"));
  need(okEd && okMl, "BAD_SIGNATURE", "se requieren Ed25519 y ML-DSA-65 válidas");
}

export function validatorTable(genesis: BftGenesis): Map<string, PublicKeys> {
  need(Array.isArray(genesis.validators) && genesis.validators.length >= 4, "BAD_GENESIS", "se requieren >= 4 validadores");
  const table = new Map<string, PublicKeys>();
  for (const pub of genesis.validators) table.set(didOf(pub), pub);
  need(table.size === genesis.validators.length, "BAD_GENESIS", "validadores repetidos");
  return table;
}

export function voteBody(chain: string, height: number, round: number, kind: string, hash: string | null): Json {
  return { chain, height, round, kind, hash };
}

export function entryHash(entry: BftEntry): string {
  return hobj("entry", { seq: entry.seq, ts: entry.ts, prev: entry.prev, tx_hash: entry.tx_hash,
    sigs_hash: hobj("sigs", entry.tx.signatures), delta_hash: entry.delta_hash });
}

export interface VerifiedChain { chain: string; height: number; head: string; validators: number; quorum: number }

/** Verifica enlaces, hashes y certificados de una cadena de entradas contiguas desde la 1. */
export function verifyBftChain(genesis: BftGenesis, entries: BftEntry[], expectedChain?: string): VerifiedChain {
  const chain = hobj("genesis", genesis);
  if (expectedChain !== undefined) need(chain === expectedChain, "WRONG_CHAIN", "el génesis no es el de confianza");
  const table = validatorTable(genesis);
  const q = quorum(table.size);
  // Pasada 1, barata: enlaces y hashes de toda la cadena. Pasada 2: firmas (costosas).
  let head = chain;
  entries.forEach((entry, index) => {
    const where = `seq ${entry?.seq}`;
    need(entry.seq === index + 1, "CHAIN_GAP", where);
    need(entry.prev === head, "CHAIN_BROKEN", where);
    need(hobj("tx", (entry.tx.body as Json)) === entry.tx_hash, "CHAIN_TAMPERED", `tx_hash ${where}`);
    need(entryHash(entry) === entry.entry_hash, "CHAIN_TAMPERED", `entry_hash ${where}`);
    const cert = entry.commit;
    need(cert && Number.isInteger(cert.round) && cert.round >= 0 && Array.isArray(cert.sigs), "BAD_COMMIT", where);
    head = entry.entry_hash;
  });
  for (const entry of entries) {
    const where = `seq ${entry.seq}`;
    const body = voteBody(chain, entry.seq, entry.commit.round, "precommit", entry.entry_hash);
    const seen = new Set<string>();
    for (const sig of entry.commit.sigs) {
      const pub = table.get(sig.signer);
      need(pub && !seen.has(sig.signer), "BAD_COMMIT", `firmante ajeno o repetido, ${where}`);
      verifyHybrid(pub as PublicKeys, "vote", body, sig);
      seen.add(sig.signer);
    }
    need(seen.size >= q, "COMMIT_QUORUM", `${seen.size}/${q} firmas, ${where}`);
  }
  return { chain, height: entries.length, head, validators: table.size, quorum: q };
}
