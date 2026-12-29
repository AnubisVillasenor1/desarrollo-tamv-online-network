import { createHash, sign, verify, type KeyObject } from "node:crypto";
import { closeSync, existsSync, fsyncSync, openSync, readFileSync, writeSync } from "node:fs";
import { TamvError } from "./errors.js";

export type Epistemic = "retrieved" | "inferred" | "verified";
export interface Entry {
  seq: number; at: string; kind: string; epistemic: Epistemic;
  payload: unknown; prev: string; hash: string;
}

const GENESIS = "0".repeat(64);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** JSON canónico: mismas claves ordenadas, mismo hash. */
export function canonical(v: unknown): string {
  if (v === null || typeof v === "boolean" || typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" && Number.isFinite(v)) return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  throw new TamvError("NOT_SERIALIZABLE", "la evidencia solo admite JSON puro");
}

export const hashOf = (v: unknown) => sha(canonical(v));

/* Raíz de Merkle (estilo RFC 6962: prefijos distintos para hoja y nodo). */
const leaf = (h: string) => sha(`\x00${h}`);
const node = (a: string, b: string) => sha(`\x01${a}${b}`);
export type ProofStep = { side: "left" | "right"; hash: string };

export function merkle(hashes: string[], index = 0): { root: string; proof: ProofStep[] } {
  if (hashes.length === 0 || index < 0 || index >= hashes.length) throw new TamvError("MERKLE_RANGE", "índice fuera de rango");
  let level = hashes.map(leaf);
  let i = index;
  const proof: ProofStep[] = [];
  while (level.length > 1) {
    const sibling = i % 2 === 0 ? i + 1 : i - 1;
    if (sibling < level.length) proof.push({ side: sibling < i ? "left" : "right", hash: level[sibling]! });
    const next: string[] = [];
    for (let j = 0; j < level.length; j += 2) next.push(j + 1 < level.length ? node(level[j]!, level[j + 1]!) : level[j]!);
    level = next;
    i = Math.floor(i / 2);
  }
  return { root: level[0]!, proof };
}

export function verifyProof(entryHash: string, proof: ProofStep[], root: string): boolean {
  return proof.reduce((h, s) => (s.side === "left" ? node(s.hash, h) : node(h, s.hash)), leaf(entryHash)) === root;
}

export interface Checkpoint { size: number; root: string; head: string; signature: string }

/** Registro de solo anexado. Un solo proceso escritor por archivo. */
export class Ledger {
  private entries: Entry[] = [];

  constructor(private readonly path?: string) {
    if (path && existsSync(path)) {
      try {
        this.entries = readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Entry);
        this.verifyChain();
      } catch (error) {
        throw error instanceof TamvError ? error : new TamvError("LEDGER_TAMPERED", "el archivo de evidencia no es legible");
      }
    }
  }

  append(kind: string, epistemic: Epistemic, payload: unknown): Entry {
    const body = {
      seq: this.entries.length, at: new Date().toISOString(), kind, epistemic,
      payload: JSON.parse(canonical(payload)) as unknown, prev: this.entries.at(-1)?.hash ?? GENESIS,
    };
    const entry: Entry = { ...body, hash: hashOf(body) };
    if (this.path) {
      const fd = openSync(this.path, "a", 0o600);
      try { writeSync(fd, JSON.stringify(entry) + "\n"); fsyncSync(fd); } finally { closeSync(fd); }
    }
    this.entries.push(entry);
    return structuredClone(entry);
  }

  get size() { return this.entries.length; }
  all(): Entry[] { return structuredClone(this.entries); }

  verifyChain(): void {
    let prev = GENESIS;
    this.entries.forEach((e, i) => {
      const { hash, ...body } = e;
      if (e.seq !== i || e.prev !== prev || hashOf(body) !== hash)
        throw new TamvError("LEDGER_TAMPERED", `la cadena se rompe en la entrada ${i}`);
      prev = hash;
    });
  }

  /** Firma Ed25519 del estado actual. Guardarlo FUERA del equipo detecta truncados y reescrituras. */
  checkpoint(privateKey: KeyObject): Checkpoint {
    this.verifyChain();
    const state = { size: this.size, root: merkle(this.entries.map((e) => e.hash)).root, head: this.entries.at(-1)!.hash };
    return { ...state, signature: sign(null, Buffer.from(canonical(state)), privateKey).toString("base64") };
  }

  verifyCheckpoint(cp: Checkpoint, publicKey: KeyObject): boolean {
    const { signature, ...state } = cp;
    if (!verify(null, Buffer.from(canonical(state)), publicKey, Buffer.from(signature, "base64"))) return false;
    if (cp.size > this.size || cp.size < 1) return false;
    this.verifyChain();
    const hashes = this.entries.slice(0, cp.size).map((e) => e.hash);
    return merkle(hashes).root === cp.root && hashes.at(-1) === cp.head;
  }
}
