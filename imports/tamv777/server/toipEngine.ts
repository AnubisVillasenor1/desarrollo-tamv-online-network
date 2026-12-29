import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalizeJson } from './kernel.ts';

export type OriginClassification = 'PRIMARY' | 'DERIVED';

export type ProvenanceVerificationStatus =
  | 'CONTENT_VERIFIED'
  | 'SIGNATURE_VERIFIED'
  | 'ISSUER_TRUSTED'
  | 'ANCESTRY_VERIFIED'
  | 'ANCHOR_VERIFIED'
  | 'SEMANTIC_REVIEWED'
  | 'HUMAN_APPROVED'
  | 'ORIGIN_CONTESTED'
  | 'PROVENANCE_UNKNOWN';

export interface ToipKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
  fingerprintSha256: string;
}

export interface ToipDocumentRecord {
  recordId: string;
  version: 'TOIP-0.4';
  classification: OriginClassification;
  issuer: string;
  issuerTrusted: boolean;
  parents: string[];
  title: string;
  mimeType: string;
  byteLength: number;
  sha256: string;
  sha512: string;
  contentPreview: string;
  contentNormalized: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
  anchorStatus: 'LOCAL_ONLY' | 'EXTERNAL_ANCHOR_PENDING';
  semanticReviewed: boolean;
  humanApproved: boolean;
  contested: boolean;
  keyFingerprintSha256: string;
  signatureEd25519Base64: string;
  merkleIndex: number;
  leafHash: string;
  merkleRootAtRegistration: string;
}

export interface MerkleProofStep {
  siblingHash: string;
  position: 'left' | 'right';
}

export interface MerkleProofBundle {
  recordId: string;
  leafHash: string;
  merkleRoot: string;
  treeSize: number;
  steps: MerkleProofStep[];
}

export interface ToipVerificationResult {
  recordId: string;
  exists: boolean;
  contentVerifiedSha256: boolean;
  contentVerifiedSha512: boolean;
  signatureVerified: boolean;
  ancestryVerified: boolean;
  merkleProofVerified: boolean;
  issuerTrusted: boolean;
  anchorVerified: boolean;
  semanticReviewed: boolean;
  humanApproved: boolean;
  contested: boolean;
  provenanceStatus: ProvenanceVerificationStatus[];
  primaryAuthorityInherited: false;
  overallIntegrity: 'INTACT' | 'TAMPERED' | 'NOT_FOUND';
  notes: string[];
  checkedAt: string;
}

export interface SemanticProvenanceDiff {
  parentId: string;
  childId: string;
  parentTitle: string;
  childTitle: string;
  parentWordCount: number;
  childWordCount: number;
  wordCountDelta: number;
  preservedTermsCount: number;
  omittedTermsCount: number;
  addedTermsCount: number;
  retentionRatio: number;
  noveltyRatio: number;
  preservedSample: string[];
  omittedSample: string[];
  addedSample: string[];
  method: 'deterministic_token_heuristic_v1';
  certifiesTruth: false;
  disclaimer: string;
}

export interface WatermarkResult {
  markedText: string;
  recordId: string;
  markerHash: string;
  zeroWidthLength: number;
  complementaryOnly: true;
  disclaimer: string;
}

export interface WatermarkDetectionResult {
  detected: boolean;
  recordId: string | null;
  markerHash: string | null;
  matchesRecord: boolean | null;
  complementaryOnly: true;
  disclaimer: string;
}

export interface RprSourceAsset {
  assetId: string;
  title: string;
  uriOrRef: string;
  license: string;
  sha256: string;
  toipRecordId: string;
}

export interface RprResearchSession {
  sessionId: string;
  researcher: string;
  objective: string;
  startedAt: string;
}

export interface RprTransformation {
  transformId: string;
  kind: 'extraction' | 'synthesis' | 'translation' | 'comparison' | 'heuristic_diff';
  description: string;
  inputRecordIds: string[];
  toolOrModel: string;
}

export interface RprResearchClaim {
  claimId: string;
  statement: string;
  epistemicStatus: 'reported' | 'verified_local' | 'contested' | 'pending_external';
  supportingRecordIds: string[];
}

export interface RprProvenanceReceipt {
  rprId: string;
  schema: 'toip.rpr.v0.4';
  createdAt: string;
  sourceAsset: RprSourceAsset;
  session: RprResearchSession;
  transformation: RprTransformation;
  claims: RprResearchClaim[];
  receiptSha256: string;
  signatureEd25519Base64: string;
  keyFingerprintSha256: string;
}

export interface ToipRawState {
  schema: 'tamv.toip-rpr.v0.4';
  records: ToipDocumentRecord[];
  rprReceipts: RprProvenanceReceipt[];
  trustedIssuers: string[];
}

export interface ToipSnapshot {
  schema: 'tamv.toip-rpr.v0.4';
  pnsaoEnforced: true;
  keyFingerprintSha256: string;
  publicKeyPem: string;
  merkleRoot: string;
  totalRecords: number;
  primaryCount: number;
  derivedCount: number;
  totalRprReceipts: number;
  trustedIssuers: string[];
  anchorMode: 'LOCAL_ONLY_NO_EXTERNAL_BLOCKCHAIN';
  watermarkPolicy: string;
  records: ToipDocumentRecord[];
  rprReceipts: RprProvenanceReceipt[];
}

const DEFAULT_STATE_PATH = path.resolve(process.cwd(), '.tamv_toip_state.json');
const DEFAULT_KEY_PATH = path.resolve(process.cwd(), '.tamv_toip_key.pem');

const ZERO_WIDTH_START = '\u2063\u2063';
const ZERO_WIDTH_END = '\u2063\u2062';
const ZERO_WIDTH_ZERO = '\u200B';
const ZERO_WIDTH_ONE = '\u200C';

const STOP_WORDS = new Set([
  'de', 'la', 'que', 'el', 'en', 'y', 'a', 'los', 'del', 'se', 'las', 'por', 'un', 'para',
  'con', 'no', 'una', 'su', 'al', 'lo', 'como', 'mas', 'más', 'pero', 'sus', 'le', 'ya',
  'o', 'este', 'si', 'sí', 'porque', 'esta', 'entre', 'cuando', 'muy', 'sin', 'sobre',
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'not',
  'es', 'son', 'fue', 'ser', 'estar', 'está', 'hay', 'todo', 'todos', 'todas',
]);

function sha256Hex(input: string | Uint8Array): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function sha512Hex(input: string | Uint8Array): string {
  return crypto.createHash('sha512').update(input).digest('hex');
}

function hashPair(left: string, right: string): string {
  return sha256Hex(`${left}:${right}`);
}

function computeLeafHash(params: {
  recordId: string;
  classification: OriginClassification;
  issuer: string;
  parents: string[];
  sha256: string;
  sha512: string;
}): string {
  return sha256Hex(canonicalizeJson(params));
}

function buildMerkleTreeLayers(leaves: string[]): string[][] {
  if (leaves.length === 0) {
    return [[sha256Hex('TOIP_EMPTY_TREE')]];
  }
  const layers: string[][] = [leaves.slice()];
  while (layers[layers.length - 1].length > 1) {
    const current = layers[layers.length - 1];
    const next: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : left;
      next.push(hashPair(left, right));
    }
    layers.push(next);
  }
  return layers;
}

export function verifyMerkleProof(
  leafHash: string,
  steps: MerkleProofStep[],
  expectedRoot: string
): boolean {
  let acc = leafHash;
  for (const step of steps) {
    acc =
      step.position === 'left'
        ? hashPair(step.siblingHash, acc)
        : hashPair(acc, step.siblingHash);
  }
  return acc === expectedRoot;
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function encodeBitsToZeroWidth(payload: string): string {
  const bytes = Buffer.from(payload, 'utf8');
  let out = ZERO_WIDTH_START;
  for (const byte of bytes) {
    for (let bit = 7; bit >= 0; bit--) {
      out += (byte >> bit) & 1 ? ZERO_WIDTH_ONE : ZERO_WIDTH_ZERO;
    }
  }
  out += ZERO_WIDTH_END;
  return out;
}

function decodeZeroWidthToString(text: string): string | null {
  const startIdx = text.indexOf(ZERO_WIDTH_START);
  if (startIdx === -1) return null;
  const endIdx = text.indexOf(ZERO_WIDTH_END, startIdx + ZERO_WIDTH_START.length);
  if (endIdx === -1) return null;
  const bitStream = text.slice(startIdx + ZERO_WIDTH_START.length, endIdx);
  if (bitStream.length === 0 || bitStream.length % 8 !== 0) return null;
  const bytes: number[] = [];
  for (let i = 0; i < bitStream.length; i += 8) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      const ch = bitStream[i + b];
      if (ch === ZERO_WIDTH_ONE) val = (val << 1) | 1;
      else if (ch === ZERO_WIDTH_ZERO) val = val << 1;
      else return null;
    }
    bytes.push(val);
  }
  try {
    return Buffer.from(bytes).toString('utf8');
  } catch {
    return null;
  }
}

function loadOrCreateKeyPair(keyPath: string): ToipKeyPair {
  if (fs.existsSync(keyPath)) {
    const privateKeyPem = fs.readFileSync(keyPath, 'utf8');
    const privateKey = crypto.createPrivateKey(privateKeyPem);
    const publicKeyPem = crypto.createPublicKey(privateKey).export({
      type: 'spki',
      format: 'pem',
    }) as string;
    return {
      publicKeyPem,
      privateKeyPem,
      fingerprintSha256: sha256Hex(publicKeyPem),
    };
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }) as string;
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
  try {
    fs.mkdirSync(path.dirname(keyPath), { recursive: true });
    fs.writeFileSync(keyPath, privateKeyPem, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal in read-only environments; key remains in memory for this session.
  }
  return {
    publicKeyPem,
    privateKeyPem,
    fingerprintSha256: sha256Hex(publicKeyPem),
  };
}

function signCanonical(payload: unknown, privateKeyPem: string): string {
  const bytes = Buffer.from(canonicalizeJson(payload), 'utf8');
  return crypto.sign(null, bytes, crypto.createPrivateKey(privateKeyPem)).toString('base64');
}

function verifyCanonical(payload: unknown, signatureBase64: string, publicKeyPem: string): boolean {
  try {
    const bytes = Buffer.from(canonicalizeJson(payload), 'utf8');
    const sig = Buffer.from(signatureBase64, 'base64');
    return crypto.verify(null, bytes, crypto.createPublicKey(publicKeyPem), sig);
  } catch {
    return false;
  }
}

export class ToipEngine {
  private readonly persistPath: string;
  private readonly keyPair: ToipKeyPair;
  private state: ToipRawState;

  constructor(options?: { persistPath?: string; keyPath?: string; keyPair?: ToipKeyPair }) {
    this.persistPath = options?.persistPath ?? DEFAULT_STATE_PATH;
    this.keyPair = options?.keyPair ?? loadOrCreateKeyPair(options?.keyPath ?? DEFAULT_KEY_PATH);
    this.state = this.loadState();
  }

  private createSeedState(): ToipRawState {
    const seed: ToipRawState = {
      schema: 'tamv.toip-rpr.v0.4',
      records: [],
      rprReceipts: [],
      trustedIssuers: [
        'tamv:anubis-villasenor',
        'tamv:bookpi-authority',
        'tamv:rdm-digital-hub',
      ],
    };
    this.state = seed;

    const primaryRes = this.registerDocument(
      {
        title: 'Declaración Constitucional PNSAO — TAMV Online Network',
        content:
          'Principio de No Sustitución de Autoridad de Origen (PNSAO): todo registro primario conserva su identidad, hash SHA-256/SHA-512 y firma Ed25519 independiente. Ningún documento derivado puede suplantar ni heredar automáticamente la autoridad del origen primario sin revisión humana y verificación de cadena.',
        issuer: 'tamv:anubis-villasenor',
        classification: 'PRIMARY',
        metadata: { territorio: 'Real del Monte, Hidalgo', licencia: 'CC BY 4.0 (investigación)' },
      },
      true
    );

    if (primaryRes.ok && primaryRes.record) {
      const derivedRes = this.registerDocument(
        {
          title: 'Resumen Operativo Derivado TOIP-RPR 0.4',
          content:
            'Síntesis técnica derivada del documento constitucional PNSAO para operación local en TAMV OS. Separa verificación de contenido, firma Ed25519, árbol Merkle, revisión semántica heurística y aprobación humana. No certifica verdad ni anclaje blockchain externo.',
          issuer: 'tamv:bookpi-authority',
          classification: 'DERIVED',
          parents: [primaryRes.record.recordId],
          metadata: { transformacion: 'sintesis_tecnica', alcance: 'mvp_local' },
        },
        true
      );

      if (derivedRes.ok && derivedRes.record) {
        this.registerRpr(
          {
            sourceAsset: {
              assetId: 'asset-pnsao-001',
              title: primaryRes.record.title,
              uriOrRef: `toip://${primaryRes.record.recordId}`,
              license: 'CC BY 4.0 (documentación de investigación; software sujeto a licencia de repo)',
              sha256: primaryRes.record.sha256,
              toipRecordId: primaryRes.record.recordId,
            },
            session: {
              sessionId: 'rs-seed-2026-12',
              researcher: 'Edwin Oswaldo Castillo Trejo (Anubis Villaseñor)',
              objective: 'Inicializar la cadena de procedencia de investigación TOIP-RPR 0.4 en entorno local.',
              startedAt: new Date().toISOString(),
            },
            transformation: {
              transformId: 'tr-seed-001',
              kind: 'synthesis',
              description: 'Derivación local del manifiesto PNSAO hacia esquema operativo verificable.',
              inputRecordIds: [primaryRes.record.recordId],
              toolOrModel: 'toip-engine-deterministic-v0.4',
            },
            claims: [
              {
                claimId: 'CLM-RPR-001',
                statement: 'Los registros primarios no declaran padres y los derivados exigen referencias existentes.',
                epistemicStatus: 'verified_local',
                supportingRecordIds: [primaryRes.record.recordId, derivedRes.record.recordId],
              },
              {
                claimId: 'CLM-RPR-002',
                statement: 'El anclaje en blockchain externa permanece no desplegado en este entorno local.',
                epistemicStatus: 'reported',
                supportingRecordIds: [derivedRes.record.recordId],
              },
            ],
          },
          true
        );
      }
    }

    this.saveState();
    return this.state;
  }

  private loadState(): ToipRawState {
    if (fs.existsSync(this.persistPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as ToipRawState;
        if (parsed && parsed.schema === 'tamv.toip-rpr.v0.4' && Array.isArray(parsed.records)) {
          return {
            schema: 'tamv.toip-rpr.v0.4',
            records: parsed.records,
            rprReceipts: Array.isArray(parsed.rprReceipts) ? parsed.rprReceipts : [],
            trustedIssuers: Array.isArray(parsed.trustedIssuers)
              ? parsed.trustedIssuers
              : ['tamv:anubis-villasenor', 'tamv:bookpi-authority'],
          };
        }
      } catch {
        // Re-seed if corrupted.
      }
    }
    return this.createSeedState();
  }

  private saveState() {
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore write failures in constrained environments.
    }
  }

  private getCurrentMerkleRoot(): string {
    const layers = buildMerkleTreeLayers(this.state.records.map((r) => r.leafHash));
    return layers[layers.length - 1][0];
  }

  private buildSignablePayload(rec: Omit<ToipDocumentRecord, 'signatureEd25519Base64' | 'merkleRootAtRegistration'>) {
    return {
      recordId: rec.recordId,
      version: rec.version,
      classification: rec.classification,
      issuer: rec.issuer,
      parents: rec.parents,
      title: rec.title,
      mimeType: rec.mimeType,
      byteLength: rec.byteLength,
      sha256: rec.sha256,
      sha512: rec.sha512,
      metadata: rec.metadata,
      createdAt: rec.createdAt,
      leafHash: rec.leafHash,
    };
  }

  public registerDocument(
    input: {
      title: string;
      content: string;
      issuer: string;
      classification: OriginClassification;
      parents?: string[];
      mimeType?: string;
      metadata?: Record<string, string | number | boolean>;
      humanApproved?: boolean;
      contested?: boolean;
    },
    skipSave = false
  ): { ok: boolean; error?: string; code?: string; record?: ToipDocumentRecord } {
    const title = String(input.title ?? '').trim();
    const content = String(input.content ?? '');
    const issuer = String(input.issuer ?? '').trim();
    const parents = Array.isArray(input.parents)
      ? Array.from(new Set(input.parents.map((p) => String(p).trim()).filter(Boolean)))
      : [];

    if (!title || title.length < 3) {
      return { ok: false, code: 'INVALID_TITLE', error: 'El título debe tener al menos 3 caracteres.' };
    }
    if (!content.trim()) {
      return { ok: false, code: 'EMPTY_CONTENT', error: 'El contenido no puede estar vacío.' };
    }
    if (!issuer) {
      return { ok: false, code: 'MISSING_ISSUER', error: 'Se requiere un emisor (issuer).' };
    }

    // Strict PNSAO enforcement
    if (input.classification === 'PRIMARY' && parents.length > 0) {
      return {
        ok: false,
        code: 'PNSAO_PRIMARY_HAS_PARENTS',
        error: 'Violación PNSAO: un registro PRIMARY no puede declarar documentos padre.',
      };
    }

    if (input.classification === 'DERIVED') {
      if (parents.length === 0) {
        return {
          ok: false,
          code: 'PNSAO_DERIVED_NO_PARENTS',
          error: 'Violación PNSAO: un registro DERIVED exige al menos un parentId existente.',
        };
      }
      const missing = parents.filter((pid) => !this.state.records.some((r) => r.recordId === pid));
      if (missing.length > 0) {
        return {
          ok: false,
          code: 'PNSAO_PARENT_NOT_FOUND',
          error: `Violación PNSAO: no existen los registros padre: ${missing.join(', ')}.`,
        };
      }
    }

    const bytes = Buffer.from(content, 'utf8');
    const digest256 = sha256Hex(bytes);
    const digest512 = sha512Hex(bytes);
    const recordId = `TOIP-${String(this.state.records.length + 1).padStart(4, '0')}-${digest256.slice(0, 6).toUpperCase()}`;
    const leafHash = computeLeafHash({
      recordId,
      classification: input.classification,
      issuer,
      parents,
      sha256: digest256,
      sha512: digest512,
    });

    const merkleIndex = this.state.records.length;
    const baseRecord: Omit<ToipDocumentRecord, 'signatureEd25519Base64' | 'merkleRootAtRegistration'> = {
      recordId,
      version: 'TOIP-0.4',
      classification: input.classification,
      issuer,
      issuerTrusted: this.state.trustedIssuers.includes(issuer),
      parents,
      title: title.slice(0, 160),
      mimeType: String(input.mimeType ?? 'text/plain; charset=utf-8'),
      byteLength: bytes.byteLength,
      sha256: digest256,
      sha512: digest512,
      contentPreview: content.slice(0, 320),
      contentNormalized: content.slice(0, 20000),
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString(),
      anchorStatus: 'LOCAL_ONLY',
      semanticReviewed: false,
      humanApproved: Boolean(input.humanApproved),
      contested: Boolean(input.contested),
      keyFingerprintSha256: this.keyPair.fingerprintSha256,
      merkleIndex,
      leafHash,
    };

    const signatureEd25519Base64 = signCanonical(
      this.buildSignablePayload(baseRecord),
      this.keyPair.privateKeyPem
    );

    const nextLeaves = [...this.state.records.map((r) => r.leafHash), leafHash];
    const layers = buildMerkleTreeLayers(nextLeaves);
    const merkleRootAtRegistration = layers[layers.length - 1][0];

    const record: ToipDocumentRecord = {
      ...baseRecord,
      signatureEd25519Base64,
      merkleRootAtRegistration,
    };

    this.state.records.push(record);
    if (!skipSave) this.saveState();
    return { ok: true, record };
  }

  public getMerkleProof(recordId: string): MerkleProofBundle | null {
    const idx = this.state.records.findIndex((r) => r.recordId === recordId);
    if (idx === -1) return null;
    const leaves = this.state.records.map((r) => r.leafHash);
    const layers = buildMerkleTreeLayers(leaves);
    const steps: MerkleProofStep[] = [];
    let currentIdx = idx;

    for (let level = 0; level < layers.length - 1; level++) {
      const layer = layers[level];
      const isRight = currentIdx % 2 === 1;
      const siblingIdx = isRight ? currentIdx - 1 : currentIdx + 1;
      const siblingHash = siblingIdx < layer.length ? layer[siblingIdx] : layer[currentIdx];
      steps.push({
        siblingHash,
        position: isRight ? 'left' : 'right',
      });
      currentIdx = Math.floor(currentIdx / 2);
    }

    return {
      recordId,
      leafHash: leaves[idx],
      merkleRoot: layers[layers.length - 1][0],
      treeSize: leaves.length,
      steps,
    };
  }

  public verifyDocument(recordId: string, candidateContent: string): ToipVerificationResult {
    const rec = this.state.records.find((r) => r.recordId === recordId);
    const now = new Date().toISOString();
    if (!rec) {
      return {
        recordId,
        exists: false,
        contentVerifiedSha256: false,
        contentVerifiedSha512: false,
        signatureVerified: false,
        ancestryVerified: false,
        merkleProofVerified: false,
        issuerTrusted: false,
        anchorVerified: false,
        semanticReviewed: false,
        humanApproved: false,
        contested: false,
        provenanceStatus: ['PROVENANCE_UNKNOWN'],
        primaryAuthorityInherited: false,
        overallIntegrity: 'NOT_FOUND',
        notes: ['No existe ningún registro con ese recordId en la bóveda TOIP local.'],
        checkedAt: now,
      };
    }

    const bytes = Buffer.from(candidateContent, 'utf8');
    const contentVerifiedSha256 = sha256Hex(bytes) === rec.sha256;
    const contentVerifiedSha512 = sha512Hex(bytes) === rec.sha512;

    const { signatureEd25519Base64, merkleRootAtRegistration: _unusedRoot, ...rest } = rec;
    const signatureVerified =
      rec.keyFingerprintSha256 === this.keyPair.fingerprintSha256
        ? verifyCanonical(this.buildSignablePayload(rest), signatureEd25519Base64, this.keyPair.publicKeyPem)
        : false;

    const ancestryVerified =
      rec.classification === 'PRIMARY'
        ? rec.parents.length === 0
        : rec.parents.length > 0 &&
          rec.parents.every((pid) => this.state.records.some((r) => r.recordId === pid));

    const proof = this.getMerkleProof(rec.recordId);
    const merkleProofVerified = proof
      ? verifyMerkleProof(proof.leafHash, proof.steps, proof.merkleRoot)
      : false;

    const issuerTrusted = this.state.trustedIssuers.includes(rec.issuer);
    const anchorVerified = false; // Honest local state: no external blockchain/TSA anchor deployed.

    const provenanceStatus: ProvenanceVerificationStatus[] = [];
    if (contentVerifiedSha256 && contentVerifiedSha512) provenanceStatus.push('CONTENT_VERIFIED');
    if (signatureVerified) provenanceStatus.push('SIGNATURE_VERIFIED');
    if (issuerTrusted) provenanceStatus.push('ISSUER_TRUSTED');
    if (ancestryVerified) provenanceStatus.push('ANCESTRY_VERIFIED');
    if (anchorVerified) provenanceStatus.push('ANCHOR_VERIFIED');
    if (rec.semanticReviewed) provenanceStatus.push('SEMANTIC_REVIEWED');
    if (rec.humanApproved) provenanceStatus.push('HUMAN_APPROVED');
    if (rec.contested) provenanceStatus.push('ORIGIN_CONTESTED');
    if (provenanceStatus.length === 0) provenanceStatus.push('PROVENANCE_UNKNOWN');

    const notes: string[] = [];
    if (!contentVerifiedSha256 || !contentVerifiedSha512) {
      notes.push('El contenido proporcionado no coincide con los hashes SHA-256/SHA-512 registrados.');
    }
    if (!signatureVerified) {
      notes.push('La firma Ed25519 no pudo verificarse con la llave local actual.');
    }
    if (!anchorVerified) {
      notes.push('Sin anclaje externo (TSA/blockchain); la prueba Merkle es estrictamente local.');
    }
    if (rec.classification === 'DERIVED') {
      notes.push('El registro derivado NO hereda automáticamente la autoridad primaria (regla PNSAO).');
    }

    const intact = contentVerifiedSha256 && contentVerifiedSha512 && signatureVerified && ancestryVerified && merkleProofVerified;

    return {
      recordId: rec.recordId,
      exists: true,
      contentVerifiedSha256,
      contentVerifiedSha512,
      signatureVerified,
      ancestryVerified,
      merkleProofVerified,
      issuerTrusted,
      anchorVerified,
      semanticReviewed: rec.semanticReviewed,
      humanApproved: rec.humanApproved,
      contested: rec.contested,
      provenanceStatus,
      primaryAuthorityInherited: false,
      overallIntegrity: intact ? 'INTACT' : 'TAMPERED',
      notes,
      checkedAt: now,
    };
  }

  public compareProvenance(parentId: string, childId: string): { ok: boolean; error?: string; diff?: SemanticProvenanceDiff } {
    const parent = this.state.records.find((r) => r.recordId === parentId);
    const child = this.state.records.find((r) => r.recordId === childId);
    if (!parent || !child) {
      return { ok: false, error: 'Ambos registros (padre e hijo) deben existir en la bóveda TOIP.' };
    }

    const pWords = normalizeWords(parent.contentNormalized);
    const cWords = normalizeWords(child.contentNormalized);
    const pSet = new Set(pWords);
    const cSet = new Set(cWords);

    const preserved = Array.from(pSet).filter((w) => cSet.has(w));
    const omitted = Array.from(pSet).filter((w) => !cSet.has(w));
    const added = Array.from(cSet).filter((w) => !pSet.has(w));

    const parentTotalWords = parent.contentNormalized.trim().split(/\s+/).filter(Boolean).length;
    const childTotalWords = child.contentNormalized.trim().split(/\s+/).filter(Boolean).length;

    return {
      ok: true,
      diff: {
        parentId: parent.recordId,
        childId: child.recordId,
        parentTitle: parent.title,
        childTitle: child.title,
        parentWordCount: parentTotalWords,
        childWordCount: childTotalWords,
        wordCountDelta: childTotalWords - parentTotalWords,
        preservedTermsCount: preserved.length,
        omittedTermsCount: omitted.length,
        addedTermsCount: added.length,
        retentionRatio: pSet.size > 0 ? Number((preserved.length / pSet.size).toFixed(3)) : 0,
        noveltyRatio: cSet.size > 0 ? Number((added.length / cSet.size).toFixed(3)) : 0,
        preservedSample: preserved.slice(0, 12),
        omittedSample: omitted.slice(0, 12),
        addedSample: added.slice(0, 12),
        method: 'deterministic_token_heuristic_v1',
        certifiesTruth: false,
        disclaimer:
          'Comparación heurística determinista por términos. Mide divergencia léxica; NO certifica veracidad ni equivalencia semántica profunda.',
      },
    };
  }

  public embedWatermarkMarker(recordId: string, text: string): { ok: boolean; error?: string; result?: WatermarkResult } {
    const rec = this.state.records.find((r) => r.recordId === recordId);
    if (!rec) {
      return { ok: false, error: 'Registro TOIP no encontrado para incrustar marcador.' };
    }
    const markerHash = sha256Hex(`${rec.recordId}|${rec.sha256}`).slice(0, 16);
    const payload = `${rec.recordId}:${markerHash}`;
    const zw = encodeBitsToZeroWidth(payload);
    return {
      ok: true,
      result: {
        markedText: `${text}${zw}`,
        recordId: rec.recordId,
        markerHash,
        zeroWidthLength: zw.length,
        complementaryOnly: true,
        disclaimer:
          'Marcador invisible de ancho cero (metadato complementario). Puede eliminarse al normalizar texto; NO sustituye la firma Ed25519 ni los hashes SHA-256/SHA-512.',
      },
    };
  }

  public detectWatermarkMarker(text: string): WatermarkDetectionResult {
    const decoded = decodeZeroWidthToString(text);
    const disclaimer =
      'Detección complementaria de marcador invisible. La autenticidad real depende de verificar SHA-256, SHA-512 y firma Ed25519.';
    if (!decoded || !decoded.includes(':')) {
      return {
        detected: false,
        recordId: null,
        markerHash: null,
        matchesRecord: null,
        complementaryOnly: true,
        disclaimer,
      };
    }
    const [recordId, markerHash] = decoded.split(':');
    const rec = this.state.records.find((r) => r.recordId === recordId);
    const expected = rec ? sha256Hex(`${rec.recordId}|${rec.sha256}`).slice(0, 16) : null;
    return {
      detected: true,
      recordId,
      markerHash,
      matchesRecord: rec ? markerHash === expected : false,
      complementaryOnly: true,
      disclaimer,
    };
  }

  public registerRpr(
    input: {
      sourceAsset: RprSourceAsset;
      session: RprResearchSession;
      transformation: RprTransformation;
      claims: RprResearchClaim[];
    },
    skipSave = false
  ): { ok: boolean; error?: string; receipt?: RprProvenanceReceipt } {
    if (!input.sourceAsset?.toipRecordId) {
      return { ok: false, error: 'Se requiere sourceAsset.toipRecordId existente.' };
    }
    const sourceRec = this.state.records.find((r) => r.recordId === input.sourceAsset.toipRecordId);
    if (!sourceRec) {
      return { ok: false, error: `No existe el registro TOIP de origen: ${input.sourceAsset.toipRecordId}` };
    }
    if (!Array.isArray(input.claims) || input.claims.length === 0) {
      return { ok: false, error: 'El recibo TOIP-RPR 0.4 requiere al menos una afirmación (ResearchClaim).' };
    }
    const rprId = `RPR-${String(this.state.rprReceipts.length + 1).padStart(4, '0')}`;
    const core = {
      rprId,
      schema: 'toip.rpr.v0.4' as const,
      createdAt: new Date().toISOString(),
      sourceAsset: { ...input.sourceAsset, sha256: sourceRec.sha256 },
      session: input.session,
      transformation: input.transformation,
      claims: input.claims,
    };
    const receiptSha256 = sha256Hex(canonicalizeJson(core));
    const signatureEd25519Base64 = signCanonical(
      { ...core, receiptSha256 },
      this.keyPair.privateKeyPem
    );
    const receipt: RprProvenanceReceipt = {
      ...core,
      receiptSha256,
      signatureEd25519Base64,
      keyFingerprintSha256: this.keyPair.fingerprintSha256,
    };
    this.state.rprReceipts.push(receipt);
    if (!skipSave) this.saveState();
    return { ok: true, receipt };
  }

  public getChainIntegrity(): { valid: boolean; checked: number; brokenRecordId: string | null } {
    for (const rec of this.state.records) {
      const { signatureEd25519Base64, merkleRootAtRegistration: _unused, ...rest } = rec;
      const sigOk =
        rec.keyFingerprintSha256 === this.keyPair.fingerprintSha256
          ? verifyCanonical(this.buildSignablePayload(rest), signatureEd25519Base64, this.keyPair.publicKeyPem)
          : false;
      const parentsOk =
        rec.classification === 'PRIMARY'
          ? rec.parents.length === 0
          : rec.parents.length > 0 && rec.parents.every((pid) => this.state.records.some((r) => r.recordId === pid));
      const leafOk =
        computeLeafHash({
          recordId: rec.recordId,
          classification: rec.classification,
          issuer: rec.issuer,
          parents: rec.parents,
          sha256: rec.sha256,
          sha512: rec.sha512,
        }) === rec.leafHash;
      if (!sigOk || !parentsOk || !leafOk) {
        return { valid: false, checked: this.state.records.length, brokenRecordId: rec.recordId };
      }
    }
    return { valid: true, checked: this.state.records.length, brokenRecordId: null };
  }

  public getSnapshot(): ToipSnapshot {
    const primaryCount = this.state.records.filter((r) => r.classification === 'PRIMARY').length;
    return {
      schema: 'tamv.toip-rpr.v0.4',
      pnsaoEnforced: true,
      keyFingerprintSha256: this.keyPair.fingerprintSha256,
      publicKeyPem: this.keyPair.publicKeyPem,
      merkleRoot: this.getCurrentMerkleRoot(),
      totalRecords: this.state.records.length,
      primaryCount,
      derivedCount: this.state.records.length - primaryCount,
      totalRprReceipts: this.state.rprReceipts.length,
      trustedIssuers: this.state.trustedIssuers,
      anchorMode: 'LOCAL_ONLY_NO_EXTERNAL_BLOCKCHAIN',
      watermarkPolicy:
        'Marcadores invisibles solo complementan metadatos; jamás sustituyen firma Ed25519 ni digests SHA-256/SHA-512.',
      records: this.state.records,
      rprReceipts: this.state.rprReceipts,
    };
  }

  public exportRawState(): ToipRawState {
    return JSON.parse(JSON.stringify(this.state)) as ToipRawState;
  }

  public restoreRawState(raw: unknown): { ok: boolean; error?: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Sección "toip" inválida en el respaldo.' };
    }
    const r = raw as Partial<ToipRawState>;
    if (r.schema !== 'tamv.toip-rpr.v0.4' || !Array.isArray(r.records)) {
      return { ok: false, error: 'Sección "toip" incompatible (se esperaba tamv.toip-rpr.v0.4).' };
    }
    this.state = {
      schema: 'tamv.toip-rpr.v0.4',
      records: r.records,
      rprReceipts: Array.isArray(r.rprReceipts) ? r.rprReceipts : [],
      trustedIssuers: Array.isArray(r.trustedIssuers) ? r.trustedIssuers : [],
    };
    this.saveState();
    return { ok: true };
  }
}
