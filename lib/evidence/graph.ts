import { createHash, createPrivateKey, sign as edSign } from "node:crypto";
import { getIntegrityKeyId, getIntegrityPrivateKeyPem } from "../security/integrity-env.ts";
import fs from "node:fs";
import path from "node:path";

export const EVIDENCE_NODE_KINDS = [
  "decision",
  "code_change",
  "evidence",
  "test",
  "deployment",
  "result",
] as const;
export type EvidenceNodeKind = (typeof EVIDENCE_NODE_KINDS)[number];

export const EVIDENCE_STATUSES = ["declared", "verified", "failed", "superseded"] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];

export interface EvidenceNodeInput {
  kind: EvidenceNodeKind;
  ref: string; // commit SHA / PR / URL / file path / run id
  title: string;
  status: EvidenceStatus;
  actor?: string;
  metadata?: Record<string, unknown>;
}

export interface EvidenceNodeRecord extends EvidenceNodeInput {
  id: string;
  at: string;
  prevHash: string;
  hash: string;
  integrity?: {
    alg: "sha256+ed25519:v1";
    digest: string;
    signature: string | null;
    keyId: string | null;
    signedAt: string;
  };
}

export interface EvidenceEdge {
  from: string; // node id
  to: string;   // node id
  relation: "supports" | "produces" | "verifies" | "deploys" | "supersedes";
  at: string;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + canonical(obj[k])).join(",")}}`;
}

export function validateNodeInput(input: EvidenceNodeInput): { ok: true } | { ok: false; error: string } {
  if (!EVIDENCE_NODE_KINDS.includes(input.kind)) return { ok: false, error: "INVALID_KIND" };
  if (!EVIDENCE_STATUSES.includes(input.status)) return { ok: false, error: "INVALID_STATUS" };
  if (typeof input.ref !== "string" || input.ref.trim().length < 3 || input.ref.length > 500) return { ok: false, error: "INVALID_REF" };
  if (typeof input.title !== "string" || input.title.trim().length < 3 || input.title.length > 300) return { ok: false, error: "INVALID_TITLE" };
  if (input.actor !== undefined && (typeof input.actor !== "string" || input.actor.length > 200)) return { ok: false, error: "INVALID_ACTOR" };
  if (input.metadata !== undefined && (!input.metadata || typeof input.metadata !== "object" || Array.isArray(input.metadata))) return { ok: false, error: "INVALID_METADATA" };
  return { ok: true };
}

export function buildNode(input: EvidenceNodeInput, prevHash = "GENESIS", at = new Date().toISOString()): EvidenceNodeRecord {
  const valid = validateNodeInput(input);
  if (!valid.ok) throw new Error(valid.error);
  const body = {
    kind: input.kind,
    ref: input.ref.trim(),
    title: input.title.trim(),
    status: input.status,
    actor: input.actor?.trim() || null,
    metadata: input.metadata ?? null,
    at,
    prevHash,
  };
  const hash = sha256(canonical(body));
  const id = `bpi_${hash.slice(0, 16)}`;
  return { ...body, actor: body.actor ?? undefined, metadata: (body.metadata as Record<string, unknown> | null) ?? undefined, id, hash } as EvidenceNodeRecord;
}


export function sealNode(
  record: EvidenceNodeRecord,
  opts?: { privateKeyPem?: string | null; keyId?: string | null; signedAt?: string },
): EvidenceNodeRecord {
  // Hybrid integrity: SHA-256 digest over canonical record + optional Ed25519 signature.
  const { integrity, ...body } = record;
  void integrity;
  const digest = sha256(canonical(body));
  let signature: string | null = null;
  if (opts?.privateKeyPem) {
    const key = createPrivateKey(opts.privateKeyPem);
    if (key.asymmetricKeyType !== "ed25519") throw new Error("INTEGRITY_KEY_MUST_BE_ED25519");
    signature = edSign(null, Buffer.from(digest, "hex"), key).toString("base64url");
  }
  return {
    ...record,
    integrity: {
      alg: "sha256+ed25519:v1",
      digest,
      signature,
      keyId: opts?.keyId ?? null,
      signedAt: opts?.signedAt ?? new Date().toISOString(),
    },
  };
}

export function verifyChain(records: EvidenceNodeRecord[]): { ok: true; count: number; head: string } | { ok: false; error: string } {
  let prev = "GENESIS";
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.prevHash !== prev) return { ok: false, error: `PREV_HASH_MISMATCH_AT_${i}` };
    const body = {
      kind: r.kind,
      ref: r.ref,
      title: r.title,
      status: r.status,
      actor: r.actor ?? null,
      metadata: r.metadata ?? null,
      at: r.at,
      prevHash: r.prevHash,
    };
    const expected = sha256(canonical(body));
    if (r.hash !== expected) return { ok: false, error: `HASH_MISMATCH_AT_${i}` };
    if (r.id !== `bpi_${expected.slice(0, 16)}`) return { ok: false, error: `ID_MISMATCH_AT_${i}` };
    prev = r.hash;
  }
  return { ok: true, count: records.length, head: prev };
}

export class JsonlEvidenceGraphStore {
  private readonly file: string;
  constructor(file: string) {
    this.file = file;
  }

  private ensureDir(): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
  }

  readAll(): EvidenceNodeRecord[] {
    if (!fs.existsSync(this.file)) return [];
    const raw = fs.readFileSync(this.file, "utf8").trim();
    if (!raw) return [];
    return raw.split("\n").filter(Boolean).map((line) => JSON.parse(line) as EvidenceNodeRecord);
  }

  append(input: EvidenceNodeInput, at = new Date().toISOString()): EvidenceNodeRecord {
    this.ensureDir();
    const existing = this.readAll();
    const prevHash = existing.length ? existing[existing.length - 1].hash : "GENESIS";
    const base = buildNode(input, prevHash, at);
    // Hybrid integrity layer: SHA-256 digest is already the record hash; when an Ed25519
    // private key is configured we also sign the digest (non-repudiation). No-op when unset.
    const priv = getIntegrityPrivateKeyPem();
    const record = priv ? sealNode(base, { privateKeyPem: priv, keyId: getIntegrityKeyId(), signedAt: at }) : base;
    const fd = fs.openSync(this.file, "a", 0o600);
    try {
      fs.writeSync(fd, JSON.stringify(record) + "\n");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    return record;
  }

  verify(): { ok: true; count: number; head: string } | { ok: false; error: string } {
    return verifyChain(this.readAll());
  }
}
