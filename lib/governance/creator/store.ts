import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validateCreatorRecord, type CreatorGovernanceRecord } from "./contract.ts";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter(key => obj[key] !== undefined).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + canonical(obj[k])).join(",")}}`;
}
function sha256(value: string): string { return createHash("sha256").update(value,"utf8").digest("hex"); }

export interface StoredCreatorRecord extends CreatorGovernanceRecord {
  prevHash: string;
  hash: string;
}

export class JsonlCreatorGovernanceStore {
  private readonly file: string;
  constructor(file: string) { this.file = file; }

  readAll(): StoredCreatorRecord[] {
    if (!fs.existsSync(this.file)) return [];
    const raw = fs.readFileSync(this.file, "utf8").trim();
    if (!raw) return [];
    return raw.split("\n").filter(Boolean).map((l) => JSON.parse(l) as StoredCreatorRecord);
  }

  append(input: CreatorGovernanceRecord): StoredCreatorRecord {
    const v = validateCreatorRecord(input);
    if (!v.ok) throw new Error(v.errors.join(","));
    const records = this.readAll();
    if (records.some(record => record.id === input.id)) {
      throw Object.assign(new Error("Duplicate creator record"), { code: "23505" });
    }
    const prevHash = records.at(-1)?.hash ?? "GENESIS";
    const body = { ...input, prevHash };
    const hash = sha256(canonical(body));
    const record: StoredCreatorRecord = { ...body, hash };
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const fd = fs.openSync(this.file, "a", 0o600);
    try { fs.writeSync(fd, JSON.stringify(record) + "\n"); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    return record;
  }

  verify(): { ok: true; count: number; head: string } | { ok: false; error: string } {
    const recs = this.readAll();
    let prev = "GENESIS";
    for (let i=0;i<recs.length;i++) {
      const r = recs[i];
      if (r.prevHash !== prev) return { ok: false, error: `PREV_HASH_MISMATCH_AT_${i}` };
      const { hash, ...body } = r;
      const expected = sha256(canonical(body));
      if (hash !== expected) return { ok: false, error: `HASH_MISMATCH_AT_${i}` };
      prev = hash;
    }
    return { ok: true, count: recs.length, head: prev };
  }
}
