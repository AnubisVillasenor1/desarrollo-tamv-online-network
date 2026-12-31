import fs from "node:fs";
import path from "node:path";
import { canonicalJson, sha256Hex } from "./mnemos.ts";
import type { NativeMissionRecord } from "./native-mission.ts";

const DEFAULT_FILE = path.resolve(/* turbopackIgnore: true */ process.cwd(), "data/security/isabella-missions.jsonl");
const MAX_BYTES = 2_000_000;

export interface MissionStoreRow {
  seq: number;
  previousHash: string;
  hash: string;
  record: NativeMissionRecord;
}

function storeFile(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const configured = env.ISABELLA_MISSION_STORE_FILE?.trim();
  return path.resolve(/* turbopackIgnore: true */ configured || DEFAULT_FILE);
}

function readRows(file: string): MissionStoreRow[] {
  if (!fs.existsSync(/* turbopackIgnore: true */ file)) return [];
  const raw = fs.readFileSync(file, "utf8");
  const rows: MissionStoreRow[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parsed = JSON.parse(trimmed) as MissionStoreRow;
    rows.push(parsed);
  }
  return rows;
}

function verifyRows(rows: MissionStoreRow[]): void {
  let previousHash = "GENESIS";
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const expectedSeq = i + 1;
    const hash = sha256Hex(canonicalJson({ seq: row.seq, previousHash: row.previousHash, record: row.record }));
    if (row.seq !== expectedSeq || row.previousHash !== previousHash || row.hash !== hash) {
      throw new Error("ISABELLA_MISSION_LEDGER_CORRUPT");
    }
    previousHash = row.hash;
  }
}

export function appendMissionRecord(
  record: NativeMissionRecord,
  env: Readonly<Record<string, string | undefined>> = process.env,
): MissionStoreRow {
  const file = storeFile(env);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const rows = readRows(file);
  verifyRows(rows);
  const previousHash = rows.length > 0 ? rows[rows.length - 1].hash : "GENESIS";
  const seq = rows.length + 1;
  const row: MissionStoreRow = {
    seq,
    previousHash,
    hash: sha256Hex(canonicalJson({ seq, previousHash, record })),
    record,
  };
  const line = JSON.stringify(row) + "\n";
  let currentSize = 0;
  try {
    currentSize = fs.statSync(/* turbopackIgnore: true */ file).size;
  } catch (error) {
    if ((error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT") throw error;
  }
  if (currentSize + Buffer.byteLength(line, "utf8") > MAX_BYTES) {
    throw new Error("ISABELLA_MISSION_STORE_LIMIT");
  }
  fs.appendFileSync(file, line, "utf8");
  return row;
}

export function getMissionRecord(
  missionId: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): MissionStoreRow | null {
  const rows = readRows(storeFile(env));
  verifyRows(rows);
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (rows[i].record.missionId === missionId) return rows[i];
  }
  return null;
}

export function listMissionRecords(
  env: Readonly<Record<string, string | undefined>> = process.env,
  limit = 20,
): { rows: MissionStoreRow[]; integrity: "ok" | "corrupt" } {
  try {
    const rows = readRows(storeFile(env));
    verifyRows(rows);
    const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 20;
    return { rows: rows.slice(-safeLimit).reverse(), integrity: "ok" };
  } catch {
    return { rows: [], integrity: "corrupt" };
  }
}

function wantsDb(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return (env.ISABELLA_MISSION_STORE_MODE ?? "").trim().toLowerCase() === "db";
}

export async function appendMissionRecordSmart(record: NativeMissionRecord, env: Readonly<Record<string, string | undefined>> = process.env): Promise<MissionStoreRow> {
  if (wantsDb(env)) {
    const mod = await import("./mission-store-db.ts");
    return new mod.PgIsabellaMissionStore().append(record);
  }
  return appendMissionRecord(record, env);
}

export async function getMissionRecordSmart(missionId: string, env: Readonly<Record<string, string | undefined>> = process.env): Promise<MissionStoreRow | null> {
  if (wantsDb(env)) {
    const mod = await import("./mission-store-db.ts");
    return new mod.PgIsabellaMissionStore().getById(missionId);
  }
  return getMissionRecord(missionId, env);
}

export async function listMissionRecordsSmart(env: Readonly<Record<string, string | undefined>> = process.env, limit = 20): Promise<{ rows: MissionStoreRow[]; integrity: "ok" | "corrupt" }> {
  if (wantsDb(env)) {
    const mod = await import("./mission-store-db.ts");
    return new mod.PgIsabellaMissionStore().list(limit);
  }
  return listMissionRecords(env, limit);
}
