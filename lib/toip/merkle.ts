/**
 * Árbol de Merkle con separación de dominios (RFC 6962 / RFC 9162).
 * Hojas: SHA-256(0x00 || dato). Nodos: SHA-256(0x01 || izquierda || derecha).
 * El árbol vacío produce SHA-256("").
 */
import { createHash } from "node:crypto";

export function sha256(data: Uint8Array): Buffer {
  return createHash("sha256").update(data).digest();
}

export function leafHash(data: Uint8Array): Buffer {
  return sha256(Buffer.concat([Buffer.from([0x00]), Buffer.from(data)]));
}

export function nodeHash(left: Uint8Array, right: Uint8Array): Buffer {
  return sha256(Buffer.concat([Buffer.from([0x01]), Buffer.from(left), Buffer.from(right)]));
}

function split(n: number): number {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

export function merkleRoot(hashes: readonly Uint8Array[]): Buffer {
  const n = hashes.length;
  if (n === 0) return sha256(Buffer.alloc(0));
  if (n === 1) return Buffer.from(hashes[0]);
  const k = split(n);
  return nodeHash(merkleRoot(hashes.slice(0, k)), merkleRoot(hashes.slice(k)));
}

export function inclusionPath(index: number, hashes: readonly Uint8Array[]): Buffer[] {
  const n = hashes.length;
  if (!Number.isInteger(index) || index < 0 || index >= n) {
    throw new RangeError("índice fuera de rango");
  }
  if (n === 1) return [];
  const k = split(n);
  if (index < k) {
    return [...inclusionPath(index, hashes.slice(0, k)), merkleRoot(hashes.slice(k))];
  }
  return [...inclusionPath(index - k, hashes.slice(k)), merkleRoot(hashes.slice(0, k))];
}

export function verifyInclusion(
  leaf: Uint8Array,
  index: number,
  size: number,
  path: readonly Uint8Array[],
  expectedRoot: Uint8Array,
): boolean {
  if (!Number.isInteger(size) || !Number.isInteger(index) || index < 0 || index >= size) return false;
  let fn = index;
  let sn = size - 1;
  let r: Uint8Array = Buffer.from(leaf);
  for (const node of path) {
    if (sn === 0) return false;
    if ((fn & 1) === 1 || fn === sn) {
      r = nodeHash(node, r);
      if ((fn & 1) === 0) {
        while ((fn & 1) === 0 && fn !== 0) {
          fn >>>= 1;
          sn >>>= 1;
        }
      }
    } else {
      r = nodeHash(r, node);
    }
    fn >>>= 1;
    sn >>>= 1;
  }
  return sn === 0 && Buffer.compare(r, Buffer.from(expectedRoot)) === 0;
}

export function hexToBytes(hex: string): Buffer {
  if (typeof hex !== "string" || !/^(?:[0-9a-f]{2})+$/u.test(hex)) {
    throw new RangeError("hex inválido");
  }
  return Buffer.from(hex, "hex");
}
