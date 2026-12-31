import { createHash } from "node:crypto";

export type ToipClassification = "PRIMARY" | "DERIVED";
export type ToipAuthority = "SOURCE_OF_ORIGIN" | "NONE";
export type ToipStatus = "VERIFIED_PRIMARY" | "VERIFIED_DERIVED" | "CONTESTED_ORIGIN" | "AUTHORITY_CLAIM_REJECTED" | "PROVENANCE_UNACCREDITED" | "INVALID_RECORD";

export interface ToipReceipt {
  toip: "0.2";
  type: "TAMV_ACTION_RECEIPT";
  receipt_id: string;
  action_id: string;
  classification: ToipClassification;
  authority: ToipAuthority;
  decision: string;
  effect_state: "intent_recorded" | "decision_made" | "effect_confirmed" | "effect_unknown" | "effect_failed";
  payload_digest: string;
  previous_digest: string;
  created_at: string;
  receipt_digest: string;
}

function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function canonicalize(value: unknown): string {
  if (value === null) return "null";
  if (value === true) return "true";
  if (value === false) return "false";
  if (typeof value === "number") {
    if (!Number.isInteger(value)) throw new TypeError("TOIP canonicalization forbids float numbers");
    return String(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalize).join(",") + "]";
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort((a, b) => Buffer.compare(Buffer.from(a, "utf16le"), Buffer.from(b, "utf16le")));
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(obj[k])).join(",") + "}";
  }
  throw new TypeError(`Unsupported type: ${typeof value}`);
}

export function canonicalBytes(value: unknown): Buffer {
  return Buffer.from(canonicalize(value), "utf8");
}

export function leafHash(data: Uint8Array): Buffer {
  return createHash("sha256").update(Buffer.concat([Buffer.from([0x00]), Buffer.from(data)])).digest();
}
export function nodeHash(left: Uint8Array, right: Uint8Array): Buffer {
  return createHash("sha256").update(Buffer.concat([Buffer.from([0x01]), Buffer.from(left), Buffer.from(right)])).digest();
}
function split(n: number): number { let k = 1; while (k * 2 < n) k *= 2; return k; }
export function merkleRoot(hashes: Buffer[]): Buffer {
  const n = hashes.length;
  if (n === 0) return createHash("sha256").update(Buffer.alloc(0)).digest();
  if (n === 1) return hashes[0]!;
  const k = split(n);
  return nodeHash(merkleRoot(hashes.slice(0, k)), merkleRoot(hashes.slice(k)));
}
export function inclusionPath(index: number, hashes: Buffer[]): Buffer[] {
  const n = hashes.length;
  if (index < 0 || index >= n) throw new RangeError("index out of range");
  if (n === 1) return [];
  const k = split(n);
  if (index < k) return [...inclusionPath(index, hashes.slice(0, k)), merkleRoot(hashes.slice(k))];
  return [...inclusionPath(index - k, hashes.slice(k)), merkleRoot(hashes.slice(0, k))];
}
export function verifyInclusion(leaf: Buffer, index: number, size: number, path: Buffer[], expectedRoot: Buffer): boolean {
  if (index < 0 || index >= size) return false;
  let fn = index, sn = size - 1, r = leaf;
  for (const p of path) {
    if (sn === 0) return false;
    if ((fn & 1) || fn === sn) {
      r = nodeHash(p, r);
      if (!(fn & 1)) { while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1; } }
    } else {
      r = nodeHash(r, p);
    }
    fn >>= 1; sn >>= 1;
  }
  return sn === 0 && r.equals(expectedRoot);
}

export function buildActionReceipt(input: {
  receipt_id: string;
  action_id: string;
  classification: ToipClassification;
  decision: string;
  effect_state: ToipReceipt["effect_state"];
  payload: unknown;
  previous_digest?: string;
  created_at: string;
}): ToipReceipt {
  if (input.classification === "PRIMARY" && input.decision === "CLAIM_ORIGIN") {
    // PNSAO-like guard: primary means source of origin, not derived authority inflation.
  }
  const authority: ToipAuthority = input.classification === "PRIMARY" ? "SOURCE_OF_ORIGIN" : "NONE";
  const base = {
    toip: "0.2" as const,
    type: "TAMV_ACTION_RECEIPT" as const,
    receipt_id: input.receipt_id,
    action_id: input.action_id,
    classification: input.classification,
    authority,
    decision: input.decision,
    effect_state: input.effect_state,
    payload_digest: sha256Hex(canonicalBytes(input.payload)),
    previous_digest: input.previous_digest ?? "0".repeat(64),
    created_at: input.created_at,
  };
  return { ...base, receipt_digest: sha256Hex(canonicalBytes(base)) };
}

export function verifyReceiptChain(receipts: ToipReceipt[]): boolean {
  let prev = "0".repeat(64);
  for (const r of receipts) {
    const { receipt_digest, ...rest } = r;
    if (r.previous_digest !== prev) return false;
    if (sha256Hex(canonicalBytes(rest)) !== receipt_digest) return false;
    // PNSAO: derived cannot claim source authority
    if (r.classification === "DERIVED" && r.authority !== "NONE") return false;
    if (r.classification === "PRIMARY" && r.authority !== "SOURCE_OF_ORIGIN") return false;
    prev = receipt_digest;
  }
  return true;
}
