import type { LiveKernelState } from './runtimeApi';

export type OriginClassification = 'PRIMARY' | 'DERIVED';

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

export interface RprProvenanceReceipt {
  rprId: string;
  schema: 'toip.rpr.v0.4';
  createdAt: string;
  sourceAsset: {
    assetId: string;
    title: string;
    uriOrRef: string;
    license: string;
    sha256: string;
    toipRecordId: string;
  };
  session: {
    sessionId: string;
    researcher: string;
    objective: string;
    startedAt: string;
  };
  transformation: {
    transformId: string;
    kind: string;
    description: string;
    inputRecordIds: string[];
    toolOrModel: string;
  };
  claims: Array<{
    claimId: string;
    statement: string;
    epistemicStatus: string;
    supportingRecordIds: string[];
  }>;
  receiptSha256: string;
  signatureEd25519Base64: string;
  keyFingerprintSha256: string;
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
  anchorMode: string;
  watermarkPolicy: string;
  records: ToipDocumentRecord[];
  rprReceipts: RprProvenanceReceipt[];
  chainIntegrity: { valid: boolean; checked: number; brokenRecordId: string | null };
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
  provenanceStatus: string[];
  primaryAuthorityInherited: false;
  overallIntegrity: 'INTACT' | 'TAMPERED' | 'NOT_FOUND';
  notes: string[];
  checkedAt: string;
}

export interface MerkleProofBundle {
  recordId: string;
  leafHash: string;
  merkleRoot: string;
  treeSize: number;
  steps: Array<{ siblingHash: string; position: 'left' | 'right' }>;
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
  method: string;
  certifiesTruth: false;
  disclaimer: string;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const toipApi = {
  getState: () => reqJson<ToipSnapshot>('/api/toip/v1/state'),
  register: (payload: {
    title: string;
    content: string;
    issuer: string;
    classification: OriginClassification;
    parents?: string[];
  }) =>
    reqJson<{ ok: boolean; record: ToipDocumentRecord; toip: ToipSnapshot; state: LiveKernelState }>(
      '/api/toip/v1/register',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  verify: (recordId: string, content: string) =>
    reqJson<{ verification: ToipVerificationResult }>('/api/toip/v1/verify', {
      method: 'POST',
      body: JSON.stringify({ recordId, content }),
    }),
  getMerkleProof: (recordId: string) =>
    reqJson<{ proof: MerkleProofBundle }>(`/api/toip/v1/merkle-proof/${encodeURIComponent(recordId)}`),
  diff: (parentId: string, childId: string) =>
    reqJson<{ ok: boolean; diff: SemanticProvenanceDiff }>('/api/toip/v1/diff', {
      method: 'POST',
      body: JSON.stringify({ parentId, childId }),
    }),
  embedWatermark: (recordId: string, text: string) =>
    reqJson<{
      ok: boolean;
      result: { markedText: string; markerHash: string; zeroWidthLength: number; disclaimer: string };
    }>('/api/toip/v1/watermark/embed', {
      method: 'POST',
      body: JSON.stringify({ recordId, text }),
    }),
  detectWatermark: (text: string) =>
    reqJson<{
      detection: {
        detected: boolean;
        recordId: string | null;
        markerHash: string | null;
        matchesRecord: boolean | null;
        disclaimer: string;
      };
    }>('/api/toip/v1/watermark/detect', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
};
