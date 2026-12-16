import { createHash, createPublicKey, verify as edVerify } from "node:crypto";

export const MSR_F_DOMAIN = Buffer.from("TAMV-MSR-F2\0", "utf8");
export type SigAlg = "ed25519" | "p256" | "ml-dsa-44";
export interface Hlc { p: number; l: number; node: string }
export interface ReceiptBody {
  v: 2;
  federation: number;
  epoch: number;
  lane: "strong_k1" | "eventual_kn";
  slot: number;
  parent: string;
  child: string;
  hlc: Hlc;
}
export interface SigEntry { validator: string; alg: SigAlg; sig: string }
export interface QuorumCert { body: ReceiptBody; sigs: SigEntry[] }
export interface Membership {
  federation: number;
  epoch: number;
  quorum: number;
  allowedAlgs?: SigAlg[];
  validators: Record<string, { alg: SigAlg; pub: string }>;
}
export type VerifyResult =
  | { ok: true; validSigners: number }
  | { ok: false; reason: "EPOCH_MISMATCH" | "QUORUM_NOT_REACHED" | "BAD_QUORUM_PARAM" | "BAD_BODY" };

const HASH = /^[0-9a-f]{64}$/u;
const HEX_SIGNATURE = /^[0-9a-f]{128}$/u;
const SPKI_ED25519 = Buffer.from("302a300506032b6570032100", "hex");
const BODY_KEYS = ["v", "federation", "epoch", "lane", "slot", "parent", "child", "hlc"];

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function canonicalizeStrict(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new TypeError("Only safe integers are canonicalized");
    return String(value);
  }
  if (Array.isArray(value)) {
    const items: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) throw new TypeError("Sparse arrays are not canonicalizable");
      items.push(canonicalizeStrict(value[index]));
    }
    return `[${items.join(",")}]`;
  }
  if (isRecord(value)) {
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== "string")) throw new TypeError("Symbol keys are not canonicalizable");
    return `{${(keys as string[]).sort().map((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.value === undefined) {
        throw new TypeError("Accessor and undefined properties are not canonicalizable");
      }
      return `${JSON.stringify(key)}:${canonicalizeStrict(descriptor.value)}`;
    }).join(",")}}`;
  }
  throw new TypeError("Value is not canonicalizable JSON");
}

function validBody(body: unknown): body is ReceiptBody {
  if (!isRecord(body) || Object.keys(body).length !== BODY_KEYS.length || BODY_KEYS.some((key) => !Object.hasOwn(body, key))) return false;
  const hlc = body.hlc;
  if (!isRecord(hlc) || Object.keys(hlc).length !== 3 || !["p", "l", "node"].every((key) => Object.hasOwn(hlc, key))) return false;
  return body.v === 2 && Number.isSafeInteger(body.federation) && Number(body.federation) > 0 &&
    Number.isSafeInteger(body.epoch) && Number(body.epoch) >= 0 &&
    (body.lane === "strong_k1" || body.lane === "eventual_kn") &&
    Number.isSafeInteger(body.slot) && Number(body.slot) >= 0 &&
    (body.parent === "genesis" || (typeof body.parent === "string" && HASH.test(body.parent))) &&
    typeof body.child === "string" && HASH.test(body.child) &&
    Number.isSafeInteger(hlc.p) && Number(hlc.p) >= 0 &&
    Number.isSafeInteger(hlc.l) && Number(hlc.l) >= 0 &&
    typeof hlc.node === "string" && hlc.node.length > 0 && hlc.node.length <= 128;
}

/** Canonical bytes shared by validator vote signing and verification. */
export function quorumCertSignableBytes(body: ReceiptBody): Buffer {
  if (!validBody(body)) throw new TypeError("Invalid MSR-F receipt body");
  return Buffer.concat([MSR_F_DOMAIN, Buffer.from(canonicalizeStrict(body), "utf8")]);
}

/** Verify one validator's vote without lowering the certificate quorum rule. */
export function verifyValidatorVote(body: ReceiptBody, signature: SigEntry, membership: Membership): boolean {
  if (!validBody(body) || !membership || body.federation !== membership.federation ||
      body.epoch !== membership.epoch || !signature || signature.alg !== "ed25519" ||
      typeof signature.validator !== "string" || typeof signature.sig !== "string") return false;
  const validator = membership.validators?.[signature.validator];
  const allowed = new Set(membership.allowedAlgs ?? ["ed25519"]);
  return !!validator && validator.alg === signature.alg && allowed.has(signature.alg) &&
    verifyEd25519Hex(validator.pub, quorumCertSignableBytes(body), signature.sig);
}

function validPublicKeyHex(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
}

/** Verifica una firma Ed25519 codificada en hex sobre los bytes exactos indicados. */
export function verifyEd25519Hex(publicKeyHex: string, message: Buffer, signatureHex: string): boolean {
  if (!validPublicKeyHex(publicKeyHex) || !HEX_SIGNATURE.test(signatureHex)) return false;
  try {
    const key = createPublicKey({ key: Buffer.concat([SPKI_ED25519, Buffer.from(publicKeyHex, "hex")]), format: "der", type: "spki" });
    return edVerify(null, message, key, Buffer.from(signatureHex, "hex"));
  } catch {
    return false;
  }
}

function sigOk(alg: SigAlg, pubHex: string, message: Buffer, sigHex: string): boolean {
  return alg === "ed25519" && verifyEd25519Hex(pubHex, message, sigHex);
}

export function verifyQuorumCert(cert: QuorumCert, membership: Membership): VerifyResult {
  if (!cert || !validBody(cert.body) || !Array.isArray(cert.sigs) || !membership || !isRecord(membership.validators)) {
    return { ok: false, reason: "BAD_BODY" };
  }
  const body = cert.body;
  if (!Number.isSafeInteger(membership.federation) || !Number.isSafeInteger(membership.epoch) ||
      body.federation !== membership.federation || body.epoch !== membership.epoch) {
    return { ok: false, reason: "EPOCH_MISMATCH" };
  }

  const validators = Object.entries(membership.validators);
  const validatorCount = validators.length;
  if (cert.sigs.length > Math.max(128, validatorCount * 2)) return { ok: false, reason: "BAD_BODY" };
  const quorum = membership.quorum;
  if (validatorCount === 0 || !Number.isSafeInteger(quorum) || quorum < 1 || quorum > validatorCount || quorum * 2 <= validatorCount) {
    return { ok: false, reason: "BAD_QUORUM_PARAM" };
  }

  const allowed = new Set(membership.allowedAlgs ?? ["ed25519"]);
  if ([...allowed].some((alg) => !["ed25519", "p256", "ml-dsa-44"].includes(alg))) {
    return { ok: false, reason: "BAD_QUORUM_PARAM" };
  }

  let message: Buffer;
  try {
    message = quorumCertSignableBytes(body);
  } catch {
    return { ok: false, reason: "BAD_BODY" };
  }

  const seen = new Set<string>();
  for (const signature of cert.sigs) {
    if (!isRecord(signature) || typeof signature.validator !== "string" || typeof signature.alg !== "string" || typeof signature.sig !== "string") continue;
    const validatorId = signature.validator;
    if (seen.has(validatorId)) continue;
    if (!Object.hasOwn(membership.validators, validatorId)) continue;
    const validator = membership.validators[validatorId];
    if (!validator || signature.alg !== validator.alg || !allowed.has(signature.alg as SigAlg)) continue;
    if (sigOk(validator.alg, validator.pub, message, signature.sig)) seen.add(validatorId);
  }
  return seen.size >= quorum ? { ok: true, validSigners: seen.size } : { ok: false, reason: "QUORUM_NOT_REACHED" };
}

const sha256 = (...parts: Buffer[]) => createHash("sha256").update(Buffer.concat(parts)).digest();
export interface ProofStep { hash: string; right: boolean }

export function verifyMerkleProof(leafHex: string, proof: ProofStep[], rootHex: string): boolean {
  if (!HASH.test(leafHex) || !HASH.test(rootHex) || !Array.isArray(proof)) return false;
  let current = Buffer.from(leafHex, "hex");
  for (const step of proof) {
    if (!step || typeof step !== "object" || !HASH.test(step.hash) || typeof step.right !== "boolean") return false;
    const sibling = Buffer.from(step.hash, "hex");
    current = step.right
      ? sha256(Buffer.from([1]), current, sibling)
      : sha256(Buffer.from([1]), sibling, current);
  }
  return current.toString("hex") === rootHex;
}

export function hlcSend(previous: Hlc, nowMs: number): Hlc {
  if (!validHlc(previous) || !Number.isSafeInteger(nowMs) || nowMs < 0) throw new RangeError("Invalid HLC input");
  const p = Math.max(previous.p, nowMs);
  const l = p === previous.p ? previous.l + 1 : 0;
  if (!Number.isSafeInteger(l)) throw new RangeError("HLC logical counter overflow");
  return { p, l, node: previous.node };
}

export function hlcReceive(local: Hlc, remote: Hlc, nowMs: number, maxSkewMs = 60_000): Hlc {
  if (!validHlc(local) || !validHlc(remote) || !Number.isSafeInteger(nowMs) || nowMs < 0 ||
      !Number.isSafeInteger(maxSkewMs) || maxSkewMs < 0) throw new RangeError("Invalid HLC input");
  if (remote.p - nowMs > maxSkewMs) throw new RangeError("Remote HLC exceeds allowed clock skew");
  const p = Math.max(local.p, remote.p, nowMs);
  let l = 0;
  if (p === local.p && p === remote.p) l = Math.max(local.l, remote.l) + 1;
  else if (p === local.p) l = local.l + 1;
  else if (p === remote.p) l = remote.l + 1;
  if (!Number.isSafeInteger(l)) throw new RangeError("HLC logical counter overflow");
  return { p, l, node: local.node };
}

function validHlc(value: unknown): value is Hlc {
  return isRecord(value) && Number.isSafeInteger(value.p) && Number(value.p) >= 0 &&
    Number.isSafeInteger(value.l) && Number(value.l) >= 0 &&
    typeof value.node === "string" && value.node.length > 0 && value.node.length <= 128;
}

export function hlcCompare(left: Hlc, right: Hlc): number {
  return left.p - right.p || left.l - right.l || (left.node < right.node ? -1 : left.node > right.node ? 1 : 0);
}
