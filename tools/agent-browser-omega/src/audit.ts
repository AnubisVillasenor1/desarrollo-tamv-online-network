import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export interface BrowserAuditEvent {
  at: string;
  taskId: string;
  sessionId: string;
  step: number;
  action: string;
  outcome: "allowed" | "denied" | "executed" | "failed" | "unverified";
  reasonCode: string;
  domain: string | null;
  actionDigest: string;
  outputDigest: string | null;
}

export interface ChainedAuditRecord extends BrowserAuditEvent {
  previousHash: string;
  recordHash: string;
}

const processAppendQueues = new Map<string, Promise<void>>();

function digest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function unsigned(record: ChainedAuditRecord): BrowserAuditEvent & { previousHash: string } {
  const { recordHash: _ignored, ...payload } = record;
  return payload;
}

export class AuditIntegrityError extends Error {
  constructor() {
    super("BROWSER_AUDIT_CHAIN_INVALID");
    this.name = "AuditIntegrityError";
  }
}

/**
 * Local hash-chain audit. This detects accidental/tamper changes when re-read;
 * it is not a signed or remotely immutable ledger. Appends are serialized across
 * instances in this Node process; multi-process writers must use a single writer or DB ledger.
 */
export class JsonlAuditLedger {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = resolve(filePath);
  }

  async append(event: BrowserAuditEvent): Promise<ChainedAuditRecord> {
    const previous = processAppendQueues.get(this.filePath) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolveGate) => { release = resolveGate; });
    const tail = previous.catch(() => undefined).then(() => gate);
    processAppendQueues.set(this.filePath, tail);

    await previous.catch(() => undefined);
    try {
      return await this.appendSerial(event);
    } finally {
      release();
      if (processAppendQueues.get(this.filePath) === tail) processAppendQueues.delete(this.filePath);
    }
  }

  private async appendSerial(event: BrowserAuditEvent): Promise<ChainedAuditRecord> {
    await mkdir(dirname(this.filePath), { recursive: true, mode: 0o700 });
    let previousHash = "GENESIS";
    try {
      const contents = await readFile(this.filePath, "utf8");
      if (Buffer.byteLength(contents, "utf8") > 32 * 1024 * 1024) throw new AuditIntegrityError();
      const lines = contents.split(/\r?\n/u).filter(Boolean);
      for (const line of lines) {
        let record: ChainedAuditRecord;
        try { record = JSON.parse(line) as ChainedAuditRecord; } catch { throw new AuditIntegrityError(); }
        if (record.previousHash !== previousHash || digest(unsigned(record)) !== record.recordHash) throw new AuditIntegrityError();
        previousHash = record.recordHash;
      }
    } catch (error) {
      if (error instanceof AuditIntegrityError) throw error;
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("BROWSER_AUDIT_READ_FAILED");
    }
    const payload = { ...event, previousHash };
    const record: ChainedAuditRecord = { ...payload, recordHash: digest(payload) };
    await appendFile(this.filePath, JSON.stringify(record) + "\n", { encoding: "utf8", mode: 0o600 });
    return record;
  }
}

export function hashAuditOutput(value: string): string | null {
  if (!value) return null;
  return digest(value);
}
