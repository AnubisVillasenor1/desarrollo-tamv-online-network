/**
 * TAMV MSR — Master Sovereign Register, nodo piloto.
 *
 * Registro append-only con cadena de hashes SHA-256, reloj de Lamport, células
 * soberanas con DID, firmas Ed25519 obligatorias, Quantum-Split verificable,
 * reglas de guardia, reparación 2-de-3 y BookPI con épocas Merkle.
 *
 * Límites explícitos: es un piloto de un solo nodo. No es una red
 * descentralizada, no tiene auditoría externa, no implementa ML-DSA ni ZK-STARK
 * y no debe custodiar valor real. El reparto del 75 % es una regla contable
 * sobre créditos internos sin valor monetario; no es una regalía legal sobre
 * el código Apache-2.0 ni una promesa de pago. El modelo aplicable a ventas
 * reales está en `docs/legal/MONETIZATION-MODEL.md`.
 */
import { randomUUID } from "node:crypto";

import {
  GENESIS_HASH,
  canonicalJson,
  didFromPublicKey,
  generateKeyMaterial,
  isValidEd25519PublicKey,
  sha256Hex,
  signCanonical,
  verifyCanonical,
} from "./codec.ts";

export const MSR_VERSION = "0.1.0";
export const MSR_NETWORK = "tamv-msr-pilot";

export interface MsrCell {
  id: string;
  did: string;
  publicKey: string;
  createdAt: string;
  lamport: number;
  frozen: boolean;
  balance: number;
  metadata: Record<string, string>;
}

export interface QuantumSplit {
  creator: number;
  community: number;
  treasury: number;
}

export type IntentStatus = "settled" | "blocked" | "repaired";

export interface MsrIntent {
  id: string;
  cellId: string;
  to: string;
  amount: number;
  kind: string;
  payload: unknown;
  nonce: string;
  at: string;
  hash: string;
  signature: string;
  split: QuantumSplit;
  status: IntentStatus;
  reason?: string;
  creditedTo: string | null;
}

export interface GuardRule {
  cellId: string;
  dailyLimit: number | null;
  whitelist: string[];
  updatedAt: string;
}

export interface BookPiEvidence {
  id: string;
  cellId: string;
  kind: string;
  payloadHash: string;
  leafHash: string;
  at: string;
}

export interface BookPiEpoch {
  epoch: number;
  root: string;
  leaves: string[];
  sealedAt: string;
}

export interface MsrEvent {
  seq: number;
  type: string;
  at: string;
  cellId: string | null;
  lamport: number;
  data: unknown;
  prevHash: string;
  hash: string;
}

export interface MsrSnapshot {
  schemaVersion: 1;
  chainId: string;
  createdAt: string;
  lamport: number;
  events: MsrEvent[];
  cells: Record<string, MsrCell>;
  intents: Record<string, MsrIntent>;
  guardRules: Record<string, GuardRule>;
  epochs: BookPiEpoch[];
  pendingEvidence: BookPiEvidence[];
  evidence: Record<string, BookPiEvidence>;
  nonces: Record<string, true>;
  pools: { community: number; treasury: number };
  counters: { intents: number; blocked: number; repaired: number; evidence: number };
}

export interface MsrStore {
  load(): MsrSnapshot | null;
  save(snapshot: MsrSnapshot): void;
}

export class MsrMemoryStore implements MsrStore {
  private snapshot: MsrSnapshot | null = null;

  load(): MsrSnapshot | null {
    return this.snapshot;
  }

  save(snapshot: MsrSnapshot): void {
    this.snapshot = structuredClone(snapshot);
  }
}

export interface MsrLedgerOptions {
  store?: MsrStore;
  chainId?: string;
  council?: Record<string, string>;
  guardianPublicKey?: string;
  now?: () => Date;
  creatorShare?: number;
}

export type IntentResult =
  | { ok: true; intent: MsrIntent }
  | { ok: false; error: string; reason: string };

export type OperationResult = { ok: true; detail?: string } | { ok: false; error: string; reason: string };

const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,63}$/u;
const MAX_AMOUNT = 1_000_000_000;

export function splitAmount(amount: number, creatorShare = 0.75): QuantumSplit {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("El monto debe ser un entero positivo.");
  if (!Number.isFinite(creatorShare) || creatorShare < 0.75 || creatorShare > 1) throw new Error("El creador debe conservar al menos el 75 %.");
  const creator = Math.floor(amount * creatorShare);
  const remaining = amount - creator;
  const community = Math.floor(remaining * 0.6);
  const treasury = remaining - community;
  return { creator, community, treasury };
}

/* ------------------------------------------------------------------ */
/* Merkle                                                              */
/* ------------------------------------------------------------------ */

export interface MerkleProofStep {
  position: "left" | "right";
  hash: string;
}

function pairHash(left: string, right: string): string {
  return sha256Hex(`${left}${right}`);
}

export function merkleRoot(leaves: string[]): string {
  if (leaves.length === 0) return GENESIS_HASH;
  let level = [...leaves];
  while (level.length > 1) {
    const next: string[] = [];
    for (let index = 0; index < level.length; index += 2) {
      const left = level[index];
      const right = level[index + 1] ?? left;
      next.push(pairHash(left, right));
    }
    level = next;
  }
  return level[0];
}

export function merkleProof(leaves: string[], index: number): MerkleProofStep[] {
  if (index < 0 || index >= leaves.length) throw new Error("Índice fuera del árbol Merkle.");
  const proof: MerkleProofStep[] = [];
  let level = [...leaves];
  let position = index;
  while (level.length > 1) {
    const sibling = position % 2 === 0 ? position + 1 : position - 1;
    const siblingHash = level[sibling] ?? level[position];
    proof.push({ position: position % 2 === 0 ? "right" : "left", hash: siblingHash });
    const next: string[] = [];
    for (let cursor = 0; cursor < level.length; cursor += 2) {
      next.push(pairHash(level[cursor], level[cursor + 1] ?? level[cursor]));
    }
    level = next;
    position = Math.floor(position / 2);
  }
  return proof;
}

export function verifyMerkleProof(leaf: string, proof: MerkleProofStep[], root: string): boolean {
  let current = leaf;
  for (const step of proof) {
    current = step.position === "left" ? pairHash(step.hash, current) : pairHash(current, step.hash);
  }
  return current === root;
}

/* ------------------------------------------------------------------ */
/* Ledger                                                              */
/* ------------------------------------------------------------------ */

export class MsrLedger {
  private snapshot: MsrSnapshot;
  private readonly store: MsrStore;
  private readonly council: Record<string, string>;
  private readonly guardianPublicKey?: string;
  private readonly now: () => Date;
  private readonly creatorShare: number;

  constructor(options: MsrLedgerOptions = {}) {
    this.store = options.store ?? new MsrMemoryStore();
    this.now = options.now ?? (() => new Date());
    this.council = options.council ?? {};
    this.guardianPublicKey = options.guardianPublicKey;
    this.creatorShare = options.creatorShare ?? 0.75;
    if (!Number.isFinite(this.creatorShare) || this.creatorShare < 0.75 || this.creatorShare > 1) {
      throw new Error("creatorShare no puede ser menor a 0.75.");
    }
    const loaded = this.store.load();
    this.snapshot = loaded ?? {
      schemaVersion: 1,
      chainId: options.chainId ?? sha256Hex("tamv-msr-pilot-genesis-v1"),
      createdAt: this.now().toISOString(),
      lamport: 0,
      events: [],
      cells: {},
      intents: {},
      guardRules: {},
      epochs: [],
      pendingEvidence: [],
      evidence: {},
      nonces: {},
      pools: { community: 0, treasury: 0 },
      counters: { intents: 0, blocked: 0, repaired: 0, evidence: 0 },
    };
    if (!/^[a-f0-9]{64}$/u.test(this.snapshot.chainId)) throw new Error("chainId debe ser SHA-256 hexadecimal.");
    this.persist();
  }

  private persist(): void {
    this.store.save(this.snapshot);
  }

  private append(type: string, cellId: string | null, data: unknown, at: string): MsrEvent {
    this.snapshot.lamport += 1;
    const seq = this.snapshot.events.length + 1;
    const prevHash = this.snapshot.events.at(-1)?.hash ?? GENESIS_HASH;
    const base = { seq, type, at, cellId, lamport: this.snapshot.lamport, data, prevHash };
    const event: MsrEvent = { ...base, hash: sha256Hex(canonicalJson(base)) };
    this.snapshot.events.push(event);
    this.persist();
    return event;
  }

  createCell(input: {
    id?: string;
    metadata?: Record<string, string>;
    initialBalance?: number;
  } = {}): { cell: MsrCell; privateKey: string } {
    const id = input.id ?? `cell-${randomUUID().slice(0, 8)}`;
    if (!ID_PATTERN.test(id)) throw new Error("El id de célula no es válido.");
    if (this.snapshot.cells[id]) throw new Error(`La célula ${id} ya existe.`);
    const balance = input.initialBalance ?? 0;
    if (!Number.isInteger(balance) || balance < 0) throw new Error("initialBalance debe ser un entero no negativo.");
    const keys = generateKeyMaterial();
    const cell: MsrCell = {
      id,
      did: didFromPublicKey(keys.publicKeyPem),
      publicKey: keys.publicKeyPem,
      createdAt: this.now().toISOString(),
      lamport: 1,
      frozen: false,
      balance,
      metadata: input.metadata ?? {},
    };
    this.snapshot.cells[id] = cell;
    this.append("cell.created", id, { id, did: cell.did, initialBalance: balance }, cell.createdAt);
    return { cell, privateKey: keys.privateKeyPem };
  }

  getCell(cellId: string): MsrCell | null {
    return this.snapshot.cells[cellId] ?? null;
  }

  listCells(): MsrCell[] {
    return Object.values(this.snapshot.cells).sort((a, b) => a.id.localeCompare(b.id));
  }

  getIntent(intentId: string): MsrIntent | null {
    return this.snapshot.intents[intentId] ?? null;
  }

  listIntents(): MsrIntent[] {
    return Object.values(this.snapshot.intents).sort((a, b) => b.at.localeCompare(a.at));
  }

  getGuardRule(cellId: string): GuardRule {
    return this.snapshot.guardRules[cellId] ?? {
      cellId,
      dailyLimit: null,
      whitelist: [],
      updatedAt: this.snapshot.createdAt,
    };
  }

  balanceInfo(cellId: string) {
    const cell = this.getCell(cellId);
    if (!cell) return null;
    return { cell_id: cell.id, balance_tc: cell.balance, frozen: cell.frozen, did: cell.did };
  }

  simulateIntent(input: {
    cellId: string;
    to: string;
    amount: number;
    kind?: string;
    payload?: unknown;
    nonce: string;
    signature: string;
  }): { allowed: boolean; checks: Array<{ name: string; ok: boolean; detail: string }> } {
    const checks: Array<{ name: string; ok: boolean; detail: string }> = [];
    const push = (name: string, ok: boolean, detail: string) => checks.push({ name, ok, detail });
    const cell = this.getCell(input.cellId);
    push("cell_exists", Boolean(cell), cell ? "La célula existe." : "La célula no existe.");
    if (!cell) return { allowed: false, checks };
    push("cell_active", !cell.frozen, cell.frozen ? "La célula está congelada." : "La célula está activa.");
    push(
      "amount",
      Number.isInteger(input.amount) && input.amount > 0 && input.amount <= MAX_AMOUNT,
      "El monto debe ser un entero positivo acotado.",
    );
    push("destination", Boolean(input.to) && ID_PATTERN.test(input.to), "El destino debe ser un identificador válido.");
    if (input.signature) {
      const signed = {
        op: "intent",
        cellId: input.cellId,
        to: input.to,
        amount: input.amount,
        kind: input.kind ?? "transfer",
        payload: input.payload ?? null,
        nonce: input.nonce,
      };
      push("signature", verifyCanonical(signed, input.signature, cell.publicKey), "La firma Ed25519 debe verificar.");
    }
    push(
      "nonce",
      Boolean(input.nonce) && input.nonce.length <= 128 && !this.snapshot.nonces[`${input.cellId}:${input.nonce}`],
      "El nonce no debe haberse usado.",
    );
    push(
      "balance",
      cell.balance >= input.amount,
      `Saldo ${cell.balance}; monto ${input.amount}.`,
    );
    const rule = this.getGuardRule(cell.id);
    push(
      "whitelist",
      rule.whitelist.length === 0 || rule.whitelist.includes(input.to),
      rule.whitelist.length === 0 ? "Sin lista blanca." : "El destino debe estar en la lista blanca.",
    );
    if (rule.dailyLimit !== null) {
      const since = Date.parse(this.now().toISOString()) - 24 * 60 * 60 * 1000;
      const spent = this.listIntents()
        .filter((intent) => intent.cellId === cell.id && intent.status === "settled" && Date.parse(intent.at) >= since)
        .reduce((sum, intent) => sum + intent.amount, 0);
      push("daily_limit", spent + input.amount <= rule.dailyLimit, `Usado ${spent} de ${rule.dailyLimit}.`);
    }
    return { allowed: checks.every((check) => check.ok), checks };
  }

  proofInfo(leafHash: string) {
    const inclusion = this.verifyInclusion(leafHash);
    return {
      entry_hash: leafHash,
      master_msr_root: inclusion.root ?? GENESIS_HASH,
      found: inclusion.found,
      epoch: inclusion.epoch,
      proof: inclusion.proof,
      valid: inclusion.valid,
    };
  }

  submitIntent(input: {
    cellId: string;
    to: string;
    amount: number;
    kind?: string;
    payload?: unknown;
    nonce: string;
    signature: string;
  }): IntentResult {
    const at = this.now().toISOString();
    const cell = this.getCell(input.cellId);
    if (!cell) return this.block(input, at, "CELL_NOT_FOUND", "La célula no existe.");
    if (cell.frozen) return this.block(input, at, "CELL_FROZEN", "La célula está congelada por Guardianía.");
    if (!Number.isInteger(input.amount) || input.amount <= 0 || input.amount > MAX_AMOUNT) {
      return this.block(input, at, "INVALID_AMOUNT", "El monto debe ser un entero positivo acotado.");
    }
    if (!input.nonce || input.nonce.length > 128) {
      return this.block(input, at, "INVALID_NONCE", "Falta el nonce o excede el límite.");
    }
    if (!input.to || !ID_PATTERN.test(input.to)) {
      return this.block(input, at, "INVALID_DESTINATION", "El destino no es un identificador válido.");
    }
    const nonceKey = `${input.cellId}:${input.nonce}`;
    if (this.snapshot.nonces[nonceKey]) {
      return this.block(input, at, "REPLAYED_NONCE", "El nonce ya fue usado por esta célula.");
    }
    const signed = {
      op: "intent",
      cellId: input.cellId,
      to: input.to,
      amount: input.amount,
      kind: input.kind ?? "transfer",
      payload: input.payload ?? null,
      nonce: input.nonce,
    };
    if (!verifyCanonical(signed, input.signature, cell.publicKey)) {
      return this.block(input, at, "INVALID_SIGNATURE", "La firma Ed25519 no verifica.");
    }
    if (cell.balance < input.amount) {
      return this.block(input, at, "INSUFFICIENT_BALANCE", "El saldo no cubre el monto.");
    }
    const rule = this.getGuardRule(cell.id);
    if (rule.whitelist.length > 0 && !rule.whitelist.includes(input.to)) {
      return this.block(input, at, "NOT_WHITELISTED", "El destino no está en la lista blanca.");
    }
    if (rule.dailyLimit !== null) {
      const since = Date.parse(at) - 24 * 60 * 60 * 1000;
      const spent = this.listIntents()
        .filter((intent) => intent.cellId === cell.id && intent.status === "settled" && Date.parse(intent.at) >= since)
        .reduce((sum, intent) => sum + intent.amount, 0);
      if (spent + input.amount > rule.dailyLimit) {
        return this.block(input, at, "DAILY_LIMIT", "La operación excede el límite diario.");
      }
    }

    const split = splitAmount(input.amount, this.creatorShare);
    const recipient = this.getCell(input.to);
    cell.balance -= input.amount;
    cell.lamport += 1;
    if (recipient) {
      recipient.balance += split.creator;
      recipient.lamport += 1;
    }
    this.snapshot.pools.community += split.community;
    this.snapshot.pools.treasury += split.treasury;
    this.snapshot.nonces[nonceKey] = true;

    const intent: MsrIntent = {
      id: `intent:${randomUUID()}`,
      cellId: input.cellId,
      to: input.to,
      amount: input.amount,
      kind: input.kind ?? "transfer",
      payload: input.payload ?? null,
      nonce: input.nonce,
      at,
      hash: sha256Hex(canonicalJson({ ...signed, signature: input.signature })),
      signature: input.signature,
      split,
      status: "settled",
      creditedTo: recipient ? recipient.id : null,
    };
    this.snapshot.intents[intent.id] = intent;
    this.snapshot.counters.intents += 1;
    this.append("intent.settled", cell.id, { intentId: intent.id, to: intent.to, amount: intent.amount, split }, at);
    return { ok: true, intent };
  }

  private block(
    input: {
      cellId: string;
      to: string;
      amount: number;
      kind?: string;
      payload?: unknown;
      nonce: string;
      signature: string;
    },
    at: string,
    error: string,
    reason: string,
  ): IntentResult {
    this.snapshot.counters.blocked += 1;
    this.append("intent.blocked", this.snapshot.cells[input.cellId] ? input.cellId : null, {
      error,
      reason,
      to: input.to,
      amount: input.amount,
      nonce: input.nonce,
    }, at);
    return { ok: false, error, reason };
  }

  setGuardRule(input: {
    cellId: string;
    dailyLimit: number | null;
    whitelist: string[];
    signature: string;
  }): OperationResult {
    const cell = this.getCell(input.cellId);
    if (!cell) return { ok: false, error: "CELL_NOT_FOUND", reason: "La célula no existe." };
    if (input.dailyLimit !== null && (!Number.isInteger(input.dailyLimit) || input.dailyLimit < 0)) {
      return { ok: false, error: "INVALID_LIMIT", reason: "dailyLimit debe ser nulo o entero no negativo." };
    }
    if (!Array.isArray(input.whitelist) || input.whitelist.length > 50 || input.whitelist.some((id) => !ID_PATTERN.test(id))) {
      return { ok: false, error: "INVALID_WHITELIST", reason: "La lista blanca contiene identificadores inválidos." };
    }
    const whitelist = [...new Set(input.whitelist)].sort();
    const signed = { op: "guard", cellId: input.cellId, dailyLimit: input.dailyLimit, whitelist };
    if (!verifyCanonical(signed, input.signature, cell.publicKey)) {
      return { ok: false, error: "INVALID_SIGNATURE", reason: "La firma del dueño no verifica." };
    }
    this.snapshot.guardRules[input.cellId] = {
      cellId: input.cellId,
      dailyLimit: input.dailyLimit,
      whitelist,
      updatedAt: this.now().toISOString(),
    };
    this.append("guard.updated", input.cellId, { dailyLimit: input.dailyLimit, whitelist }, this.now().toISOString());
    return { ok: true };
  }

  setFrozen(cellId: string, frozen: boolean, signature: string): OperationResult {
    if (!this.guardianPublicKey) {
      return { ok: false, error: "GUARDIAN_NOT_CONFIGURED", reason: "No hay clave de Guardianía configurada." };
    }
    const cell = this.getCell(cellId);
    if (!cell) return { ok: false, error: "CELL_NOT_FOUND", reason: "La célula no existe." };
    if (!verifyCanonical({ op: "freeze", cellId, frozen }, signature, this.guardianPublicKey)) {
      return { ok: false, error: "INVALID_GUARDIAN_SIGNATURE", reason: "La firma de Guardianía no verifica." };
    }
    cell.frozen = frozen;
    cell.lamport += 1;
    this.append(frozen ? "cell.frozen" : "cell.unfrozen", cellId, { frozen }, this.now().toISOString());
    return { ok: true };
  }

  repair(input: {
    intentId: string;
    reason: string;
    signatures: Array<{ councilId: string; signature: string }>;
  }): OperationResult {
    if (Object.keys(this.council).length === 0) {
      return { ok: false, error: "COUNCIL_NOT_CONFIGURED", reason: "No hay Consejo configurado para reparaciones." };
    }
    const intent = this.getIntent(input.intentId);
    if (!intent) return { ok: false, error: "INTENT_NOT_FOUND", reason: "La intención no existe." };
    if (intent.status !== "settled") {
      return { ok: false, error: "INTENT_NOT_REPAIRABLE", reason: `La intención está en estado ${intent.status}.` };
    }
    if (input.reason.trim().length < 10) {
      return { ok: false, error: "REASON_REQUIRED", reason: "La reparación exige una razón explícita." };
    }
    const signed = { op: "reparation", intentId: input.intentId, reason: input.reason.trim() };
    const valid = new Set<string>();
    for (const item of input.signatures) {
      const publicKey = this.council[item.councilId];
      if (publicKey && verifyCanonical(signed, item.signature, publicKey)) valid.add(item.councilId);
    }
    if (valid.size < 2) {
      return { ok: false, error: "QUORUM_NOT_REACHED", reason: "Se requieren al menos 2 de 3 firmas válidas del Consejo." };
    }
    const sender = this.getCell(intent.cellId);
    const recipient = intent.creditedTo ? this.getCell(intent.creditedTo) : null;
    if (!sender) return { ok: false, error: "CELL_NOT_FOUND", reason: "La célula de origen ya no existe." };
    if (recipient && recipient.balance < intent.split.creator) {
      return { ok: false, error: "REVERSAL_INSUFFICIENT_BALANCE", reason: "El receptor ya no tiene saldo para revertir." };
    }
    sender.balance += intent.amount;
    sender.lamport += 1;
    if (recipient) {
      recipient.balance -= intent.split.creator;
      recipient.lamport += 1;
    }
    this.snapshot.pools.community -= intent.split.community;
    this.snapshot.pools.treasury -= intent.split.treasury;
    intent.status = "repaired";
    intent.reason = input.reason.trim();
    this.snapshot.counters.repaired += 1;
    this.append("intent.repaired", intent.cellId, {
      intentId: intent.id,
      reason: intent.reason,
      quorum: [...valid].sort(),
    }, this.now().toISOString());
    return { ok: true, detail: `Reparada con quórum ${valid.size} de ${Object.keys(this.council).length}.` };
  }

  recordEvidence(input: {
    cellId: string;
    kind: string;
    payload: unknown;
    signature: string;
  }): { ok: true; evidence: BookPiEvidence } | { ok: false; error: string; reason: string } {
    const cell = this.getCell(input.cellId);
    if (!cell) return { ok: false, error: "CELL_NOT_FOUND", reason: "La célula no existe." };
    if (!input.kind.trim() || input.kind.length > 64) {
      return { ok: false, error: "INVALID_KIND", reason: "El tipo de evidencia no es válido." };
    }
    const payloadHash = sha256Hex(canonicalJson(input.payload));
    const signed = { op: "evidence", cellId: input.cellId, kind: input.kind, payloadHash };
    if (!verifyCanonical(signed, input.signature, cell.publicKey)) {
      return { ok: false, error: "INVALID_SIGNATURE", reason: "La firma de la evidencia no verifica." };
    }
    const at = this.now().toISOString();
    const id = `evidence:${randomUUID()}`;
    const evidence: BookPiEvidence = {
      id,
      cellId: input.cellId,
      kind: input.kind,
      payloadHash,
      leafHash: sha256Hex(`${id}:${payloadHash}`),
      at,
    };
    this.snapshot.pendingEvidence.push(evidence);
    this.snapshot.evidence[evidence.id] = evidence;
    this.snapshot.counters.evidence += 1;
    this.append("bookpi.evidence", input.cellId, { evidenceId: id, kind: input.kind, payloadHash, leafHash: evidence.leafHash }, at);
    return { ok: true, evidence };
  }

  sealEpoch(): { ok: true; epoch: BookPiEpoch } | { ok: false; error: string; reason: string } {
    if (this.snapshot.pendingEvidence.length === 0) {
      return { ok: false, error: "NO_PENDING_EVIDENCE", reason: "No hay evidencia sin sellar." };
    }
    const leaves = this.snapshot.pendingEvidence.map((evidence) => evidence.leafHash);
    const epoch: BookPiEpoch = {
      epoch: this.snapshot.epochs.length + 1,
      root: merkleRoot(leaves),
      leaves,
      sealedAt: this.now().toISOString(),
    };
    this.snapshot.epochs.push(epoch);
    this.snapshot.pendingEvidence = [];
    this.append("bookpi.epoch", null, { epoch: epoch.epoch, root: epoch.root, leaves: epoch.leaves.length }, epoch.sealedAt);
    return { ok: true, epoch };
  }

  listEpochs(): BookPiEpoch[] {
    return this.snapshot.epochs;
  }

  listEvidence(): BookPiEvidence[] {
    return Object.values(this.snapshot.evidence).sort((a, b) => a.at.localeCompare(b.at));
  }

  verifyInclusion(leafHash: string): {
    found: boolean;
    epoch: number | null;
    root: string | null;
    proof: MerkleProofStep[];
    valid: boolean;
  } {
    for (const epoch of this.snapshot.epochs) {
      const index = epoch.leaves.indexOf(leafHash);
      if (index >= 0) {
        const proof = merkleProof(epoch.leaves, index);
        return { found: true, epoch: epoch.epoch, root: epoch.root, proof, valid: verifyMerkleProof(leafHash, proof, epoch.root) };
      }
    }
    return { found: false, epoch: null, root: null, proof: [], valid: false };
  }

  findEvidenceById(evidenceId: string): BookPiEvidence | null {
    return this.snapshot.evidence[evidenceId] ?? null;
  }

  history(cellId: string): MsrEvent[] {
    return this.snapshot.events.filter((event) => event.cellId === cellId);
  }

  verifyChain(): { ok: boolean; problems: string[]; events: number; head: string } {
    const problems: string[] = [];
    let previous = GENESIS_HASH;
    let lamport = 0;
    this.snapshot.events.forEach((event, index) => {
      if (event.seq !== index + 1) problems.push(`Evento ${index + 1}: seq inconsistente (${event.seq}).`);
      if (event.prevHash !== previous) problems.push(`Evento ${index + 1}: prevHash no enlaza con el anterior.`);
      if (event.lamport <= lamport) problems.push(`Evento ${index + 1}: reloj de Lamport no avanza.`);
      const base = {
        seq: event.seq,
        type: event.type,
        at: event.at,
        cellId: event.cellId,
        lamport: event.lamport,
        data: event.data,
        prevHash: event.prevHash,
      };
      if (sha256Hex(canonicalJson(base)) !== event.hash) problems.push(`Evento ${index + 1}: hash no corresponde al contenido.`);
      previous = event.hash;
      lamport = event.lamport;
    });
    for (const intent of Object.values(this.snapshot.intents)) {
      const signed = {
        op: "intent",
        cellId: intent.cellId,
        to: intent.to,
        amount: intent.amount,
        kind: intent.kind,
        payload: intent.payload,
        nonce: intent.nonce,
      };
      const cell = this.getCell(intent.cellId);
      if (!cell || !verifyCanonical(signed, intent.signature, cell.publicKey)) {
        problems.push(`Intención ${intent.id}: firma inválida.`);
      }
    }
    return {
      ok: problems.length === 0,
      problems,
      events: this.snapshot.events.length,
      head: this.snapshot.events.at(-1)?.hash ?? GENESIS_HASH,
    };
  }

  stats() {
    const cells = this.listCells();
    return {
      cells: cells.length,
      frozenCells: cells.filter((cell) => cell.frozen).length,
      totalBalance: cells.reduce((sum, cell) => sum + cell.balance, 0),
      events: this.snapshot.events.length,
      intents: this.snapshot.counters.intents,
      blocked: this.snapshot.counters.blocked,
      repaired: this.snapshot.counters.repaired,
      evidence: this.snapshot.counters.evidence,
      epochs: this.snapshot.epochs.length,
      pendingEvidence: this.snapshot.pendingEvidence.length,
      pools: { ...this.snapshot.pools },
      head: this.snapshot.events.at(-1)?.hash ?? GENESIS_HASH,
    };
  }

  info() {
    return {
      chain: this.snapshot.chainId,
      network: MSR_NETWORK,
      version: MSR_VERSION,
      seq: this.snapshot.events.length,
      head: this.snapshot.events.at(-1)?.hash ?? GENESIS_HASH,
      params: {
        signature: "Ed25519",
        hybrid: false,
        postQuantum: "not_implemented",
        merkle: "sha256",
        quantumSplit: this.creatorShare,
        consensus: "single-node-pilot",
      },
      fenix_cell: "tamv.fenix",
      infra_cell: "tamv.infra",
      limits: [
        "Nodo piloto de un solo operador; no es una red descentralizada.",
        "Sin auditoría externa y sin ML-DSA/ZK-STARK.",
        "No debe custodiar valor real.",
      ],
    };
  }

  events(): MsrEvent[] {
    return this.snapshot.events;
  }

  snapshotState(): MsrSnapshot {
    return structuredClone(this.snapshot);
  }
}

export function signIntent(
  input: { cellId: string; to: string; amount: number; kind?: string; payload?: unknown; nonce: string },
  privateKey: string,
): string {
  return signCanonical(
    {
      op: "intent",
      cellId: input.cellId,
      to: input.to,
      amount: input.amount,
      kind: input.kind ?? "transfer",
      payload: input.payload ?? null,
      nonce: input.nonce,
    },
    privateKey,
  );
}

export function signGuardRule(
  input: { cellId: string; dailyLimit: number | null; whitelist: string[] },
  privateKey: string,
): string {
  return signCanonical(
    { op: "guard", cellId: input.cellId, dailyLimit: input.dailyLimit, whitelist: [...new Set(input.whitelist)].sort() },
    privateKey,
  );
}

export function signFreeze(cellId: string, frozen: boolean, privateKey: string): string {
  return signCanonical({ op: "freeze", cellId, frozen }, privateKey);
}

export function signReparation(intentId: string, reason: string, privateKey: string): string {
  return signCanonical({ op: "reparation", intentId, reason: reason.trim() }, privateKey);
}

export function signEvidence(
  input: { cellId: string; kind: string; payload: unknown },
  privateKey: string,
): string {
  return signCanonical(
    {
      op: "evidence",
      cellId: input.cellId,
      kind: input.kind,
      payloadHash: sha256Hex(canonicalJson(input.payload)),
    },
    privateKey,
  );
}

export function isValidPublicKey(publicKeyPem: string): boolean {
  return isValidEd25519PublicKey(publicKeyPem);
}
