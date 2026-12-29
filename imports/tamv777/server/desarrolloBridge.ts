import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ClaimEvidenceItem {
  sourceId: string;
  sourceType: 'paper' | 'repository' | 'file' | 'commit' | 'test' | 'deployment' | 'dataset' | 'interview' | 'other';
  locator: string;
  passage: string;
  relationship: 'supports' | 'contradicts' | 'contextualizes' | 'reports';
  verification: 'unverified' | 'metadata_checked' | 'passage_checked' | 'independently_verified';
  sha256?: string | null;
  licenseStatus?: 'verified' | 'declared_unverified' | 'unknown' | 'not_applicable';
}

export interface ClaimLedgerEntry {
  schemaVersion: 'tamv.claim-ledger.entry.v1';
  claimId: string;
  claim: string;
  language: string;
  status:
    | 'proposed'
    | 'specified'
    | 'implemented'
    | 'tested'
    | 'observed_in_production'
    | 'independently_evaluated'
    | 'rejected'
    | 'needs_review';
  sources: ClaimEvidenceItem[];
  contraryEvidence: ClaimEvidenceItem[];
  owner: string | null;
  createdAt: string;
  updatedAt: string;
  review: {
    reviewState: 'unreviewed' | 'in_review' | 'reviewed' | 'independent_review';
    reviewedAt: string | null;
    method: string;
    limitations?: string[];
  };
  implementation?: {
    repository: string | null;
    commit: string | null;
    artifact: string | null;
    testEvidence: string[];
  } | null;
  licenseStatus?: 'verified' | 'declared_unverified' | 'unknown' | 'not_applicable';
  privacyStatus?: 'reviewed' | 'pending' | 'restricted' | 'not_applicable';
  tags?: string[];
  integritySha256: string;
}

export interface MsrFiatPosting {
  account: string;
  debit: number;
  credit: number;
}

export interface MsrFiatEntry {
  index: number;
  entryId: string;
  currency: 'MXN' | 'USD' | 'EUR';
  description: string;
  reference: string;
  postings: MsrFiatPosting[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
  timestamp: string;
  prevHash: string;
  hash: string;
}

interface PersistedDesarrolloData {
  claims: ClaimLedgerEntry[];
  msrEntries: MsrFiatEntry[];
}

export interface MappedSkill {
  id: string;
  title: string;
  description: string;
  path: string;
  contractId:
    | 'SK-CONTENT'
    | 'SK-RISK'
    | 'SK-AUDIT'
    | 'SK-SEC'
    | 'SK-HUMAN'
    | 'SK-DATA'
    | 'SK-INCIDENT'
    | 'SK-POLICY'
    | 'SK-LEARN';
  federationId: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function readRepoJson<T>(filename: string): T {
  const full = path.resolve(process.cwd(), 'src', 'data', 'desarrolloRepo', filename);
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

function mapSkillToContract(skillId: string): { contractId: MappedSkill['contractId']; federationId: MappedSkill['federationId'] } {
  const s = skillId.toLowerCase();
  if (s.includes('privacy') || s.includes('metadata') || s.includes('supabase-rls') || s.includes('redis')) {
    return { contractId: 'SK-DATA', federationId: 'F5' };
  }
  if (s.includes('rights-safety') || s.includes('license') || s.includes('consent')) {
    return { contractId: 'SK-POLICY', federationId: 'F1' };
  }
  if (s.includes('quality-gate') || s.includes('release-readiness') || s.includes('accessibility')) {
    return { contractId: 'SK-AUDIT', federationId: 'F6' };
  }
  if (s.includes('core-governance') || s.includes('sovereign')) {
    return { contractId: 'SK-RISK', federationId: 'F1' };
  }
  if (s.includes('support') || s.includes('community-care')) {
    return { contractId: 'SK-HUMAN', federationId: 'F1' };
  }
  if (s.includes('learning') || s.includes('lesson') || s.includes('practice') || s.includes('play-and-go')) {
    return { contractId: 'SK-LEARN', federationId: 'F4' };
  }
  if (s.includes('workflow-orchestrator')) {
    return { contractId: 'SK-INCIDENT', federationId: 'F7' };
  }
  if (s.includes('experiment') || s.includes('campaign') || s.includes('retention') || s.includes('conversion') || s.includes('seo')) {
    return { contractId: 'SK-RISK', federationId: 'F2' };
  }
  return { contractId: 'SK-CONTENT', federationId: 'F2' };
}

// Matrix math helpers for PAT vector verification (Gaussian elimination with partial pivoting)
function matMul(A: number[][], B: number[][]): number[][] {
  const rows = A.length;
  const cols = B[0].length;
  const inner = B.length;
  const out = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < inner; k++) {
      for (let j = 0; j < cols; j++) {
        out[i][j] += A[i][k] * B[k][j];
      }
    }
  }
  return out;
}

function transpose(A: number[][]): number[][] {
  const rows = A.length;
  const cols = A[0].length;
  return Array.from({ length: cols }, (_, j) => Array.from({ length: rows }, (_, i) => A[i][j]));
}

function solveLinearSystem(A: number[][], B: number[][]): number[][] {
  const n = A.length;
  const m = B[0].length;
  const aug = A.map((row, i) => [...row, ...B[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = aug[col][col];
    for (let j = col; j < n + m; j++) aug[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = col; j < n + m; j++) aug[r][j] -= factor * aug[col][j];
    }
  }
  return aug.map((row) => row.slice(n));
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export class DesarrolloBridge {
  private readonly persistPath: string;
  private readonly functionalStatus = readRepoJson<any>('functional-status.json');
  private readonly quarantinePolicy = readRepoJson<any>('quarantine-policy.json');
  private readonly hcuModel = readRepoJson<any>('hcu-federation-model.json');
  private readonly isabellaCaps = readRepoJson<any>('isabella-capabilities.json');
  private readonly communityGroups = readRepoJson<any>('community-groups.json');
  private readonly communityModules = readRepoJson<any>('community-modules.json');
  private readonly controlEvidence = readRepoJson<any>('control-evidence.json');
  private readonly patVectors = readRepoJson<any>('pat-vectors.json');
  private readonly productionReadiness = readRepoJson<any>('production-readiness.json');
  private readonly isrkPhase4 = readRepoJson<any>('isrk-phase4.json');
  private readonly claimSchema = readRepoJson<any>('claim-ledger.schema.json');
  private readonly skillsIndex = readRepoJson<{ sourceRepo: string; license: string; count: number; skills: { id: string; title: string; description: string; path: string }[] }>('tamv-skills-index.json');
  private readonly mappedSkills: MappedSkill[];
  private data: PersistedDesarrolloData;

  constructor(options?: { persistPath?: string }) {
    this.persistPath = options?.persistPath ?? path.resolve(process.cwd(), '.tamv_desarrollo_state.json');
    this.mappedSkills = this.skillsIndex.skills.map((s) => ({
      ...s,
      ...mapSkillToContract(s.id),
    }));
    this.data = this.loadState();
    this.seedIfEmpty();
  }

  private loadState(): PersistedDesarrolloData {
    try {
      if (fs.existsSync(this.persistPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as PersistedDesarrolloData;
        if (Array.isArray(parsed.claims) && Array.isArray(parsed.msrEntries)) {
          return parsed;
        }
      }
    } catch {
      // fresh fallback
    }
    return { claims: [], msrEntries: [] };
  }

  private saveState() {
    try {
      fs.writeFileSync(this.persistPath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // ignore read-only errors
    }
  }

  private seedIfEmpty() {
    if (this.data.claims.length === 0) {
      const now = new Date().toISOString();
      const baseClaims: Omit<ClaimLedgerEntry, 'integritySha256'>[] = [
        {
          schemaVersion: 'tamv.claim-ledger.entry.v1',
          claimId: 'claim:orcid-1539-canonical',
          claim: 'El identificador ORCID canónico de Edwin Oswaldo Castillo Trejo es 0009-0008-5050-1539 (HTTP 200, 33 obras); la variante 1535 responde HTTP 404.',
          language: 'es',
          status: 'tested',
          sources: [
            {
              sourceId: 'orcid-api-v3',
              sourceType: 'dataset',
              locator: 'https://pub.orcid.org/v3.0/0009-0008-5050-1539/record',
              passage: 'HTTP 200 con 33 obras y Loop profile 3117809.',
              relationship: 'supports',
              verification: 'metadata_checked',
              licenseStatus: 'verified',
            },
          ],
          contraryEvidence: [
            {
              sourceId: 'orcid-1535-check',
              sourceType: 'dataset',
              locator: 'https://pub.orcid.org/v3.0/0009-0008-5050-1535/record',
              passage: 'HTTP 404 Not Found — confirma que 1535 es una errata inexistente en ORCID.',
              relationship: 'contradicts',
              verification: 'metadata_checked',
              licenseStatus: 'not_applicable',
            },
          ],
          owner: 'Edwin Oswaldo Castillo Trejo',
          createdAt: now,
          updatedAt: now,
          review: {
            reviewState: 'reviewed',
            reviewedAt: now,
            method: 'Verificación automatizada HTTP GET contra pub.orcid.org/v3.0',
            limitations: ['No sustituye ratificación institucional externa'],
          },
          implementation: {
            repository: 'AnubisVillasenor1/desarrollo-tamv-online-network',
            commit: null,
            artifact: 'server/liveResearch.ts',
            testEvidence: ['GET /api/gov/v1/research/live -> ORCID 200/404'],
          },
          licenseStatus: 'verified',
          privacyStatus: 'reviewed',
          tags: ['identidad', 'orcid', 'fase-0'],
        },
        {
          schemaVersion: 'tamv.claim-ledger.entry.v1',
          claimId: 'claim:msr-fiat-no-crypto',
          claim: 'TAMV MSR 0.3.0 es un registro append-only de partida doble en moneda fiat (MXN, USD, EUR) sin criptomonedas, tokens, minería ni gas.',
          language: 'es',
          status: 'implemented',
          sources: [
            {
              sourceId: 'tamv-msr-readme',
              sourceType: 'file',
              locator: 'https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/tamv-msr/README.md',
              passage: 'No hay moneda, token, minería, gas ni anclaje a Ethereum u otra cadena pública.',
              relationship: 'supports',
              verification: 'passage_checked',
              licenseStatus: 'verified',
            },
          ],
          contraryEvidence: [],
          owner: 'TAMV MSR Pilot',
          createdAt: now,
          updatedAt: now,
          review: {
            reviewState: 'reviewed',
            reviewedAt: now,
            method: 'Lectura directa del repositorio Apache-2.0',
            limitations: ['No constituye regalía legal sobre código Apache-2.0 ni promesa de pago'],
          },
          implementation: {
            repository: 'AnubisVillasenor1/desarrollo-tamv-online-network',
            commit: null,
            artifact: 'tamv-msr/msr/ledger.py',
            testEvidence: ['server/desarrolloBridge.ts balanced double-entry check'],
          },
          licenseStatus: 'verified',
          privacyStatus: 'reviewed',
          tags: ['msr', 'economia', 'fiat'],
        },
        {
          schemaVersion: 'tamv.claim-ledger.entry.v1',
          claimId: 'claim:groups-proposal-only',
          claim: 'Los 7 grupos de trabajo F1–F7 tienen autoridad proposal-only y no representan un órgano ratificado ni una entidad legal constituida.',
          language: 'es',
          status: 'specified',
          sources: [
            {
              sourceId: 'community-groups-json',
              sourceType: 'file',
              locator: 'src/data/desarrolloRepo/community-groups.json',
              passage: 'status: proposed, ratification: none, legalEntity: null, decisionAuthority: proposal-only.',
              relationship: 'supports',
              verification: 'passage_checked',
              licenseStatus: 'verified',
            },
          ],
          contraryEvidence: [],
          owner: null,
          createdAt: now,
          updatedAt: now,
          review: {
            reviewState: 'reviewed',
            reviewedAt: now,
            method: 'Integración directa desde data/community/groups.json',
            limitations: ['Pendiente de acta de asamblea y ratificación firmada'],
          },
          implementation: {
            repository: 'AnubisVillasenor1/desarrollo-tamv-online-network',
            commit: null,
            artifact: 'src/data/desarrolloRepo/community-groups.json',
            testEvidence: ['7/7 grupos verificados con decisionAuthority=proposal-only'],
          },
          licenseStatus: 'verified',
          privacyStatus: 'not_applicable',
          tags: ['gobernanza', 'heptafederacion'],
        },
      ];
      for (const c of baseClaims) {
        this.data.claims.push({
          ...c,
          integritySha256: sha256Hex(JSON.stringify(c)),
        });
      }
    }

    if (this.data.msrEntries.length === 0) {
      this.recordMsrEntry({
        currency: 'MXN',
        description: 'Piloto FairSplit 75/25 — Archivo Panteón Inglés (partida doble fiat)',
        reference: 'PILOT-MSR-001',
        postings: [
          { account: 'caja:ingresos_piloto_mxn', debit: 10000, credit: 0 },
          { account: 'creador:rdm_archivo_mxn', debit: 0, credit: 7500 },
          { account: 'infraestructura:tamv_mxn', debit: 0, credit: 2500 },
        ],
      });
    }
    this.saveState();
  }

  addClaim(input: {
    claimId: string;
    claim: string;
    language?: string;
    status: ClaimLedgerEntry['status'];
    sourceLocator: string;
    sourcePassage: string;
    contraryNote?: string;
    owner?: string;
    tags?: string[];
  }): { ok: boolean; entry?: ClaimLedgerEntry; error?: string } {
    const id = String(input.claimId || '').trim().toLowerCase();
    if (!/^claim:[a-z0-9][a-z0-9._:-]{2,180}$/.test(id)) {
      return {
        ok: false,
        error: 'claimId inválido. Debe cumplir ^claim:[a-z0-9][a-z0-9._:-]{2,180}$ (ej. claim:mi-evidencia-01).',
      };
    }
    if (this.data.claims.some((c) => c.claimId === id)) {
      return { ok: false, error: `Ya existe una entrada con claimId=${id}.` };
    }
    const claimText = String(input.claim || '').trim();
    if (!claimText) return { ok: false, error: 'El texto de la afirmación es obligatorio.' };
    const locator = String(input.sourceLocator || '').trim();
    const passage = String(input.sourcePassage || '').trim();
    if (!locator || !passage) {
      return { ok: false, error: 'Debes indicar sourceLocator y sourcePassage verificables.' };
    }

    const now = new Date().toISOString();
    const body: Omit<ClaimLedgerEntry, 'integritySha256'> = {
      schemaVersion: 'tamv.claim-ledger.entry.v1',
      claimId: id,
      claim: claimText.slice(0, 12000),
      language: String(input.language || 'es').slice(0, 12),
      status: input.status,
      sources: [
        {
          sourceId: `src-${crypto.randomBytes(3).toString('hex')}`,
          sourceType: locator.startsWith('http') ? 'repository' : 'file',
          locator: locator.slice(0, 2000),
          passage: passage.slice(0, 12000),
          relationship: 'supports',
          verification: 'metadata_checked',
          licenseStatus: 'declared_unverified',
        },
      ],
      contraryEvidence: input.contraryNote?.trim()
        ? [
            {
              sourceId: `cnt-${crypto.randomBytes(3).toString('hex')}`,
              sourceType: 'other',
              locator: 'nota-del-revisor',
              passage: input.contraryNote.trim().slice(0, 4000),
              relationship: 'contradicts',
              verification: 'unverified',
            },
          ]
        : [],
      owner: input.owner?.trim() || null,
      createdAt: now,
      updatedAt: now,
      review: {
        reviewState: 'in_review',
        reviewedAt: null,
        method: 'Validación local contra tamv.claim-ledger.entry.v1',
        limitations: ['La integridad SHA-256 no demuestra veracidad ni estado en producción.'],
      },
      implementation: null,
      licenseStatus: 'declared_unverified',
      privacyStatus: 'pending',
      tags: Array.isArray(input.tags) ? [...new Set(input.tags.map((t) => String(t).trim()).filter(Boolean))] : [],
    };

    const entry: ClaimLedgerEntry = { ...body, integritySha256: sha256Hex(JSON.stringify(body)) };
    this.data.claims.unshift(entry);
    this.saveState();
    return { ok: true, entry };
  }

  verifyPatVectors() {
    const { tolerance, ridge, procrustes, retrieval } = this.patVectors;

    // 1. Ridge regression: W^T = (X^T X + lambda*I)^-1 X^T Y
    const Xt = transpose(ridge.X);
    const XtX = matMul(Xt, ridge.X);
    for (let i = 0; i < XtX.length; i++) XtX[i][i] += ridge.lambda;
    const XtY = matMul(Xt, ridge.Y);
    const WtComputed = solveLinearSystem(XtX, XtY);
    const WComputed = transpose(WtComputed);
    let ridgeMaxErr = 0;
    for (let i = 0; i < ridge.W.length; i++) {
      for (let j = 0; j < ridge.W[i].length; j++) {
        ridgeMaxErr = Math.max(ridgeMaxErr, Math.abs(WComputed[i][j] - ridge.W[i][j]));
      }
    }

    // 2. Procrustes checks: ||Q^T Q - I||_F and ||Y Q - X||_F
    const QtQ = matMul(transpose(procrustes.Q), procrustes.Q);
    let orthoFrobSq = 0;
    for (let i = 0; i < QtQ.length; i++) {
      for (let j = 0; j < QtQ[i].length; j++) {
        const target = i === j ? 1 : 0;
        orthoFrobSq += (QtQ[i][j] - target) ** 2;
      }
    }
    const orthoError = Math.sqrt(orthoFrobSq);
    const YQ = matMul(procrustes.Y, procrustes.Q);
    let fitFrobSq = 0;
    for (let i = 0; i < procrustes.X.length; i++) {
      for (let j = 0; j < procrustes.X[i].length; j++) {
        fitFrobSq += (YQ[i][j] - procrustes.X[i][j]) ** 2;
      }
    }
    const fitResidual = Math.sqrt(fitFrobSq);

    // 3. Retrieval cosine similarity & ranking
    const cosines = retrieval.corpus.map((vec: number[]) => cosineSimilarity(vec, retrieval.query));
    let cosineMaxErr = 0;
    for (let i = 0; i < cosines.length; i++) {
      cosineMaxErr = Math.max(cosineMaxErr, Math.abs(cosines[i] - retrieval.cosine[i]));
    }
    const computedOrder = cosines
      .map((score: number, idx: number) => ({ score, idx }))
      .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
      .map((x: { idx: number }) => x.idx);
    const orderMatch = JSON.stringify(computedOrder) === JSON.stringify(retrieval.order);

    return {
      version: this.patVectors.version,
      generator: this.patVectors.generator,
      tolerance,
      ridge: {
        pass: ridgeMaxErr <= tolerance,
        maxAbsError: Number(ridgeMaxErr.toExponential(3)),
        computedW: WComputed.map((row) => row.map((v) => Number(v.toFixed(6)))),
        referenceW: ridge.W,
      },
      procrustes: {
        pass: orthoError <= 1e-4,
        orthogonalityErrorFrob: Number(orthoError.toExponential(3)),
        fitResidualFrob: Number(fitResidual.toFixed(6)),
      },
      retrieval: {
        pass: cosineMaxErr <= tolerance && orderMatch,
        maxAbsError: Number(cosineMaxErr.toExponential(3)),
        computedOrder,
        referenceOrder: retrieval.order,
        orderMatch,
      },
      allPassed: ridgeMaxErr <= tolerance && orthoError <= 1e-4 && cosineMaxErr <= tolerance && orderMatch,
      verifiedAt: new Date().toISOString(),
    };
  }

  evaluateQuarantine(input: { author: string; filePath: string; snippet: string }) {
    const author = String(input.author || '').trim();
    const filePath = String(input.filePath || '').trim();
    const snippet = String(input.snippet || '');

    const isAllowedOwner = (this.quarantinePolicy.allowedAuthorIdentities as string[]).some(
      (a) => a.toLowerCase() === author.toLowerCase()
    );
    const isAllowedBot = (this.quarantinePolicy.allowedBotIdentities as string[]).some(
      (a) => a.toLowerCase() === author.toLowerCase()
    );
    const isKnownAgent = (this.quarantinePolicy.knownAgentIdentitiesRequireOwnerReview as string[]).some(
      (a) => a.toLowerCase() === author.toLowerCase()
    );

    const sensitiveMatch = (this.quarantinePolicy.sensitivePaths as string[]).find((p) =>
      filePath.startsWith(p) || filePath.includes(p)
    );

    const matchedPatterns: { id: string; severity: string }[] = [];
    for (const pat of this.quarantinePolicy.riskyPatterns as { id: string; severity: string; regex: string }[]) {
      try {
        const re = new RegExp(pat.regex, 'i');
        if (re.test(snippet)) {
          matchedPatterns.push({ id: pat.id, severity: pat.severity });
        }
      } catch {
        // skip invalid regex
      }
    }

    const hasHighPattern = matchedPatterns.some((p) => p.severity === 'high');
    const hasMedPattern = matchedPatterns.some((p) => p.severity === 'medium');

    let verdict: 'ALLOW' | 'REVIEW_REQUIRED' | 'QUARANTINE' = 'ALLOW';
    const reasons: string[] = [];

    if (isKnownAgent) {
      verdict = 'QUARANTINE';
      reasons.push('Identidad de agente automatizado detectada: requiere revisión explícita del titular.');
    } else if (!isAllowedOwner && !isAllowedBot) {
      verdict = 'QUARANTINE';
      reasons.push('Autor desconocido (fail-closed-review): enviado a cuarentena.');
    } else if (isAllowedBot) {
      reasons.push('Bot permitido listado en quarantine-policy.json.');
    } else {
      reasons.push('Identidad de titular autorizada en quarantine-policy.json.');
    }

    if (hasHighPattern) {
      verdict = 'QUARANTINE';
      reasons.push(`Patrón de alto riesgo detectado: ${matchedPatterns.filter((p) => p.severity === 'high').map((p) => p.id).join(', ')}.`);
    } else if (hasMedPattern && verdict === 'ALLOW') {
      verdict = 'REVIEW_REQUIRED';
      reasons.push(`Patrón de riesgo medio: ${matchedPatterns.filter((p) => p.severity === 'medium').map((p) => p.id).join(', ')}.`);
    }

    if (sensitiveMatch) {
      if (verdict === 'ALLOW') verdict = 'REVIEW_REQUIRED';
      reasons.push(`Ruta sensible afectada: ${sensitiveMatch}.`);
    }

    return {
      mode: this.quarantinePolicy.mode,
      author,
      filePath,
      verdict,
      reasons,
      sensitiveMatch: sensitiveMatch ?? null,
      matchedPatterns,
      evaluatedAt: new Date().toISOString(),
    };
  }

  recordMsrEntry(input: {
    currency: 'MXN' | 'USD' | 'EUR';
    description: string;
    reference: string;
    postings: MsrFiatPosting[];
  }): { ok: boolean; entry?: MsrFiatEntry; error?: string } {
    const clean = (input.postings || []).filter(
      (p) => p.account?.trim() && (Number(p.debit) > 0 || Number(p.credit) > 0)
    );
    if (clean.length < 2) {
      return { ok: false, error: 'Una partida doble requiere al menos 2 asientos con monto > 0.' };
    }
    const totalDebit = Number(clean.reduce((a, p) => a + Math.max(0, Number(p.debit || 0)), 0).toFixed(2));
    const totalCredit = Number(clean.reduce((a, p) => a + Math.max(0, Number(p.credit || 0)), 0).toFixed(2));
    if (Math.abs(totalDebit - totalCredit) > 0.009) {
      return {
        ok: false,
        error: `Asiento desbalanceado: débitos=${totalDebit} vs créditos=${totalCredit}. La partida doble debe cuadrar.`,
      };
    }

    const index = this.data.msrEntries.length;
    const prevHash = index > 0 ? this.data.msrEntries[index - 1].hash : '0'.repeat(64);
    const entryId = `MSR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const timestamp = new Date().toISOString();
    const normalized = clean.map((p) => ({
      account: p.account.trim(),
      debit: Number(Math.max(0, Number(p.debit || 0)).toFixed(2)),
      credit: Number(Math.max(0, Number(p.credit || 0)).toFixed(2)),
    }));
    const body = JSON.stringify({ index, entryId, currency: input.currency, description: input.description, reference: input.reference, postings: normalized, totalDebit, totalCredit, timestamp, prevHash });
    const entry: MsrFiatEntry = {
      index,
      entryId,
      currency: input.currency,
      description: String(input.description || '').slice(0, 240),
      reference: String(input.reference || 'SIN-REF').slice(0, 80),
      postings: normalized,
      totalDebit,
      totalCredit,
      balanced: true,
      timestamp,
      prevHash,
      hash: sha256Hex(body),
    };
    this.data.msrEntries.push(entry);
    this.saveState();
    return { ok: true, entry };
  }

  recordFairSplitMsr(input: {
    fairSplitId: string;
    projectTitle: string;
    creatorDid: string;
    totalMxn: number;
    creatorAmountMxn: number;
    infraAmountMxn: number;
    creatorPct: number;
    infraPct: number;
  }): { ok: boolean; entry?: MsrFiatEntry; error?: string } {
    const existing = this.data.msrEntries.find((e) => e.reference === input.fairSplitId);
    if (existing) {
      return { ok: true, entry: existing };
    }
    const didTag = input.creatorDid.replace(/^did:tamv:/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28) || 'creador';
    return this.recordMsrEntry({
      currency: 'MXN',
      description: `FairSplit ${input.creatorPct}/${input.infraPct} — ${input.projectTitle}`,
      reference: input.fairSplitId,
      postings: [
        { account: 'caja:fairsplit_mxn', debit: input.totalMxn, credit: 0 },
        { account: `creador:${didTag}_mxn`, debit: 0, credit: input.creatorAmountMxn },
        { account: 'infraestructura:tamv_mxn', debit: 0, credit: input.infraAmountMxn },
      ],
    });
  }

  verifyMsrChain(): { valid: boolean; checked: number; brokenAt: number | null; reason: string } {
    for (let i = 0; i < this.data.msrEntries.length; i++) {
      const e = this.data.msrEntries[i];
      const expectedPrev = i === 0 ? '0'.repeat(64) : this.data.msrEntries[i - 1].hash;
      if (e.prevHash !== expectedPrev) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `prevHash roto en asiento MSR #${i} (${e.entryId}).` };
      }
      const body = JSON.stringify({
        index: e.index,
        entryId: e.entryId,
        currency: e.currency,
        description: e.description,
        reference: e.reference,
        postings: e.postings,
        totalDebit: e.totalDebit,
        totalCredit: e.totalCredit,
        timestamp: e.timestamp,
        prevHash: e.prevHash,
      });
      if (sha256Hex(body) !== e.hash) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `Hash alterado en asiento MSR #${i} (${e.entryId}).` };
      }
      if (Math.abs(e.totalDebit - e.totalCredit) > 0.009) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `Asiento desbalanceado en ${e.entryId}.` };
      }
    }
    return {
      valid: true,
      checked: this.data.msrEntries.length,
      brokenAt: null,
      reason: `Libro MSR 0.3.0 íntegro: ${this.data.msrEntries.length} asientos balanceados verificados.`,
    };
  }

  exportRawState(): PersistedDesarrolloData {
    return structuredClone(this.data);
  }

  restoreRawState(incoming: Partial<PersistedDesarrolloData>): { ok: boolean; error?: string } {
    if (!incoming || !Array.isArray(incoming.claims) || !Array.isArray(incoming.msrEntries)) {
      return { ok: false, error: 'El respaldo de Hub TAMV no contiene arreglos válidos de claims y asientos MSR.' };
    }
    this.data = {
      claims: incoming.claims,
      msrEntries: incoming.msrEntries,
    };
    this.saveState();
    return { ok: true };
  }

  getSnapshot() {
    const msrTotalsByCurrency = this.data.msrEntries.reduce<Record<string, number>>((acc, e) => {
      acc[e.currency] = Number(((acc[e.currency] ?? 0) + e.totalDebit).toFixed(2));
      return acc;
    }, {});

    return {
      sourceRepo: 'https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network',
      license: 'Apache-2.0',
      citation: {
        cffVersion: '1.2.0',
        title: 'TAMV Online Network',
        author: 'Edwin Oswaldo Castillo Trejo',
        orcid: 'https://orcid.org/0009-0008-5050-1539',
        repositoryCode: 'https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network',
        url: 'https://tamv.online',
      },
      functionalStatus: this.functionalStatus,
      controlEvidence: this.controlEvidence,
      productionReadiness: this.productionReadiness,
      isrkPhase4: this.isrkPhase4,
      communityGroups: this.communityGroups,
      communityModules: this.communityModules,
      isabellaCapabilities: this.isabellaCaps,
      hcuModel: this.hcuModel,
      quarantinePolicySummary: {
        mode: this.quarantinePolicy.mode,
        allowedAuthors: this.quarantinePolicy.allowedAuthorIdentities,
        allowedBots: this.quarantinePolicy.allowedBotIdentities,
        knownAgents: this.quarantinePolicy.knownAgentIdentitiesRequireOwnerReview,
        sensitivePathsCount: this.quarantinePolicy.sensitivePaths.length,
        riskyPatternsCount: this.quarantinePolicy.riskyPatterns.length,
      },
      skillsCount: this.mappedSkills.length,
      skills: this.mappedSkills,
      claims: this.data.claims,
      claimSchemaVersion: this.claimSchema.properties?.schemaVersion?.const ?? 'tamv.claim-ledger.entry.v1',
      msrEntries: [...this.data.msrEntries].reverse(),
      msrTotalsByCurrency,
      msrIntegrity: this.verifyMsrChain(),
    };
  }
}
