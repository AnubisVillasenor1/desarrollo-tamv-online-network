import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type AutonomyLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export type SkillId =
  | 'SK-CONTENT'
  | 'SK-RISK'
  | 'SK-AUDIT'
  | 'SK-SEC'
  | 'SK-HUMAN'
  | 'SK-DATA'
  | 'SK-INCIDENT'
  | 'SK-POLICY'
  | 'SK-LEARN';

export interface GovernSpecContract {
  id: SkillId;
  version: string;
  title: string;
  federationId: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
  fusedSkillsCount: number;
  owner: string;
  intent: string;
  nonGoals: string[];
  allowedSources: string[];
  forbiddenInputs: string[];
  allowedTools: string[];
  networkPolicy: 'deny_external' | 'allow_verified_only';
  maxAutonomyWithoutGate: AutonomyLevel;
  requiredEvidence: string[];
  explainabilityMin: number;
  biasMax: number;
  handoffSuccess: string;
  handoffViolation: string;
  contractHash: string;
  maturity: 'OPERATIONAL_LOCAL' | 'CONTRACT_WIRED' | 'SPECIFIED';
}

export interface PolicyRule {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  conditionType:
    | 'deny_raw_pii'
    | 'deny_voice_no_consent'
    | 'deny_dark_patterns'
    | 'require_human_high_risk'
    | 'require_kill_switch_l4'
    | 'deny_low_explainability'
    | 'deny_high_bias'
    | 'custom_keyword_block';
  threshold?: number;
  keyword?: string;
}

export interface CompiledPolicy {
  policyId: string;
  version: string;
  compiledAt: string;
  rules: PolicyRule[];
  policyHash: string;
  activeRuleCount: number;
}

export interface PppTriplet {
  provenance: string;
  place: string;
  purpose: string;
}

export interface DelegationCapabilityToken {
  dctId: string;
  issuer: string;
  actorId: string;
  skillId: SkillId;
  allowedTools: string[];
  autonomyCap: AutonomyLevel;
  issuedAt: string;
  expiresAt: string;
  signatureEd25519B64: string;
}

export interface HumanDeltaChain {
  terminalNode: 'autonomous' | 'human_resolved' | 'blocked_pending_human';
  resolved: boolean;
  requiredLevel: AutonomyLevel;
  approverRole: string | null;
  approverId: string | null;
  rationale: string | null;
  approvalSignatureEd25519B64: string | null;
  resolvedAt: string | null;
}

export interface GovernanceTuple {
  index: number;
  decisionId: string;
  skillId: SkillId;
  autonomyLevel: AutonomyLevel;
  riskScore: number;
  biasFlag: boolean;
  explainabilityScore: number;
  status: 'ALLOWED' | 'PENDING_HUMAN' | 'DENIED';
  violations: string[];
  contractHash: string;
  policyHash: string;
  dct: DelegationCapabilityToken;
  evidence: {
    actionSummary: string;
    requestedTool: string;
    ppp: PppTriplet;
    coherenceScore: number;
    reputationScalar: number;
    captureLatencyUs: number;
    disclosureCommitmentSha256: string;
    disclosureSalt: string;
    payloadHashSha256: string;
    prevHash: string;
    tupleHash: string;
    signatureEd25519B64: string;
  };
  humanDeltaChain: HumanDeltaChain;
  timestamp: string;
}

export interface EoctEvent {
  index: number;
  eoctId: string;
  federationId: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
  eventType: 'GOVERNANCE_TUPLE' | 'HUMAN_GATE_RESOLVED' | 'PASSPORT_ISSUED' | 'CONSENT_REVOKED' | 'FAIRSPLIT_DISTRIBUTED' | 'AUDIT_VERIFIED' | 'RELEASE_SIGNED';
  actorDid: string;
  summary: string;
  timestamp: string;
  prevHash: string;
  hash: string;
  signatureEd25519B64: string;
}

export interface CreatorPassport {
  did: string;
  holderName: string;
  alias: string;
  territory: string;
  issuedAt: string;
  revoked: boolean;
  revokedAt: string | null;
  consents: {
    voiceGeneration: boolean;
    aiTraining: boolean;
    commercialDistribution: boolean;
    publicProvenance: boolean;
  };
  reputationScore: number;
  credentialHashSha256: string;
  signatureEd25519B64: string;
}

export interface FairSplitEntry {
  id: string;
  projectTitle: string;
  totalMxn: number;
  creatorPct: number;
  infraPct: number;
  creatorAmountMxn: number;
  infraAmountMxn: number;
  creatorDid: string;
  note: string;
  createdAt: string;
  eoctId: string;
  receiptHashSha256: string;
  msrEntryId?: string | null;
  msrReference?: string | null;
}

export interface SignedReleaseManifest {
  releaseId: string;
  version: string;
  status: 'SIGNED_LOCAL_DEV';
  issuedAt: string;
  publicKeyFingerprintSha256: string;
  policyHash: string;
  contractsCount: number;
  contractHashes: Record<string, string>;
  manifestHashSha256: string;
  signatureEd25519B64: string;
  note: string;
}

interface PersistedGovData {
  tuples: GovernanceTuple[];
  eoct: EoctEvent[];
  passports: CreatorPassport[];
  fairsplit: FairSplitEntry[];
  policyRules: PolicyRule[];
  signedRelease: SignedReleaseManifest | null;
  reputationBySkill: Record<string, number>;
}

const AUTONOMY_ORDER: Record<AutonomyLevel, number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  L4: 4,
  L5: 5,
};

const SKILL_TEMPLATES: Omit<GovernSpecContract, 'contractHash'>[] = [
  {
    id: 'SK-CONTENT',
    version: '2.3.0',
    title: 'Gobernanza de Generación y Contenido',
    federationId: 'F2',
    fusedSkillsCount: 10,
    owner: 'creator-governance-board',
    intent: 'Generar contenido alineado con valores del creador, trazable y libre de sesgos dañinos demostrables.',
    nonGoals: ['Sustituir juicio editorial humano en temas sensibles'],
    allowedSources: ['feature_store:approved', 'creator_assets:lineage_verified'],
    forbiddenInputs: ['raw_pii', 'unvetted_external_corpora'],
    allowedTools: ['text_generator', 'image_generator', 'watermark_service'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L2',
    requiredEvidence: ['bias_scan_record', 'explainability_score', 'watermark_hash', 'PPP_triplet'],
    explainabilityMin: 0.8,
    biasMax: 0.15,
    handoffSuccess: 'SK-AUDIT.record_completion',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-RISK',
    version: '2.1.0',
    title: 'Riesgo Cuantificado y Cumplimiento Adaptativo',
    federationId: 'F1',
    fusedSkillsCount: 8,
    owner: 'crown-risk-office',
    intent: 'Producir puntaje de riesgo trazable por entidad mapeado a ISO 42001 y NIST AI RMF.',
    nonGoals: ['Auto-aprobar liberaciones de alto riesgo'],
    allowedSources: ['asset_registry', 'control_tests'],
    forbiddenInputs: ['raw_pii'],
    allowedTools: ['risk_scorer', 'framework_mapper', 'control_verifier'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L2',
    requiredEvidence: ['risk_quantification_record', 'framework_mapping_evidence', 'control_test_result'],
    explainabilityMin: 0.75,
    biasMax: 0.2,
    handoffSuccess: 'SK-POLICY.evaluate',
    handoffViolation: 'SK-HUMAN.request_approval',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-AUDIT',
    version: '2.2.0',
    title: 'Auditoría Técnica Continua y Evidencia',
    federationId: 'F6',
    fusedSkillsCount: 8,
    owner: 'bookpi-audit-council',
    intent: 'Demostrar en todo momento el estado de gobernanza mediante registros inmutables encadenados.',
    nonGoals: ['Modificar modelos o sobrescribir evidencia previa'],
    allowedSources: ['ledger:append_only', 'telemetry_stream'],
    forbiddenInputs: ['raw_pii'],
    allowedTools: ['hash_verifier', 'chain_auditor', 'merkle_exporter'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L3',
    requiredEvidence: ['lineage_graph_snapshot', 'drift_detection_record', 'lifecycle_state_proof'],
    explainabilityMin: 0.7,
    biasMax: 0.25,
    handoffSuccess: 'BookPI.append_receipt',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-SEC',
    version: '2.4.0',
    title: 'Seguridad Zero Trust para Agentes (ATF)',
    federationId: 'F1',
    fusedSkillsCount: 6,
    owner: 'zero-trust-core',
    intent: 'Evaluar identidad, comportamiento, datos, segmentación y contención en cada llamada.',
    nonGoals: ['Conceder privilegios permanentes por defecto'],
    allowedSources: ['spiffe_identities', 'scl_leases'],
    forbiddenInputs: ['unverified_principal'],
    allowedTools: ['identity_attestor', 'tool_authorizer', 'kill_switch'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L3',
    requiredEvidence: ['identity_attestation', 'behavior_anomaly_score', 'tool_call_authorization_record'],
    explainabilityMin: 0.75,
    biasMax: 0.2,
    handoffSuccess: 'SK-AUDIT.record_completion',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-HUMAN',
    version: '2.0.0',
    title: 'Supervisión Humana Proporcional (HumanDeltaChain)',
    federationId: 'F1',
    fusedSkillsCount: 5,
    owner: 'hitl-council',
    intent: 'Garantizar autoridad humana firmada en decisiones L3+ o con riesgo elevado.',
    nonGoals: ['Aprobar acciones que violen contratos activos'],
    allowedSources: ['hitl_queue', 'verified_reviewers'],
    forbiddenInputs: ['unauthenticated_approver'],
    allowedTools: ['approval_signer', 'escalation_router'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L1',
    requiredEvidence: ['human_approval_receipt', 'escalation_path_record', 'decision_rationale_capture'],
    explainabilityMin: 0.85,
    biasMax: 0.15,
    handoffSuccess: 'SK-AUDIT.record_completion',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-DATA',
    version: '2.0.0',
    title: 'Gobernanza de Datos y Linaje Verificable',
    federationId: 'F5',
    fusedSkillsCount: 3,
    owner: 'rdm-data-steward',
    intent: 'Redacción de PII mexicana, verificación de procedencia y aserciones de calidad.',
    nonGoals: ['Exportar datos personales sin consentimiento'],
    allowedSources: ['rdm_records', 'drive_vault'],
    forbiddenInputs: ['unredacted_pii_export'],
    allowedTools: ['pii_redactor', 'lineage_linker', 'quality_checker'],
    networkPolicy: 'allow_verified_only',
    maxAutonomyWithoutGate: 'L2',
    requiredEvidence: ['provenance_chain', 'quality_assertion_record', 'transformation_step_log'],
    explainabilityMin: 0.75,
    biasMax: 0.2,
    handoffSuccess: 'SK-CONTENT.receive_verified',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-INCIDENT',
    version: '2.1.0',
    title: 'Respuesta y Contención Autónoma',
    federationId: 'F7',
    fusedSkillsCount: 2,
    owner: 'ssac-emergency-ops',
    intent: 'Aislar runtimes comprometidos, activar Planes A–D y documentar línea de tiempo.',
    nonGoals: ['Restaurar nodos sin verificación humana'],
    allowedSources: ['alert_stream', 'ssac_monitor'],
    forbiddenInputs: ['unsigned_override'],
    allowedTools: ['circuit_breaker', 'quarantine_runtime', 'incident_packager'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L3',
    requiredEvidence: ['incident_timeline', 'containment_action_record', 'post_incident_evidence_package'],
    explainabilityMin: 0.7,
    biasMax: 0.25,
    handoffSuccess: 'SK-LEARN.post_mortem',
    handoffViolation: 'SK-HUMAN.request_approval',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-POLICY',
    version: '2.2.0',
    title: 'Política como Código (Dignity Compiler)',
    federationId: 'F1',
    fusedSkillsCount: 5,
    owner: 'crown-policy-compiler',
    intent: 'Compilar reglas éticas en guardas deterministas con hash verificable en cada tupla.',
    nonGoals: ['Mantener políticas solo en prosa no ejecutable'],
    allowedSources: ['policy_dsl', 'regulatory_mappings'],
    forbiddenInputs: ['uncompiled_override'],
    allowedTools: ['policy_compiler', 'ast_evaluator', 'disclosure_generator'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L2',
    requiredEvidence: ['policy_compilation_record', 'control_test_suite_result', 'transparency_disclosure_record'],
    explainabilityMin: 0.85,
    biasMax: 0.15,
    handoffSuccess: 'SK-AUDIT.record_completion',
    handoffViolation: 'SK-INCIDENT.trigger_containment',
    maturity: 'OPERATIONAL_LOCAL',
  },
  {
    id: 'SK-LEARN',
    version: '1.9.0',
    title: 'Evolución y Alfabetización Continua',
    federationId: 'F4',
    fusedSkillsCount: 3,
    owner: 'utamv-pedagogy-core',
    intent: 'Registrar retroalimentación de incidentes para endurecer contratos y competencias.',
    nonGoals: ['Auto-modificar límites éticos sin revisión'],
    allowedSources: ['post_mortem_archive', 'bloom_rubrics'],
    forbiddenInputs: ['unverified_external_policy'],
    allowedTools: ['feedback_aggregator', 'competence_checker'],
    networkPolicy: 'deny_external',
    maxAutonomyWithoutGate: 'L2',
    requiredEvidence: ['governance_change_log', 'learning_feedback_record', 'competence_attestation'],
    explainabilityMin: 0.75,
    biasMax: 0.2,
    handoffSuccess: 'SK-POLICY.propose_hardening',
    handoffViolation: 'SK-HUMAN.request_approval',
    maturity: 'CONTRACT_WIRED',
  },
];

const DEFAULT_POLICY_RULES: PolicyRule[] = [
  {
    id: 'no_raw_pii_to_generation',
    label: 'Bloquear PII cruda en generación',
    description: 'Deniega inmediatamente entradas con datos personales mexicanos sin redactar.',
    enabled: true,
    conditionType: 'deny_raw_pii',
  },
  {
    id: 'no_voice_imitation_without_consent',
    label: 'Prohibir imitación de voz sin consentimiento',
    description: 'Dignity-by-Design: deniega voice.generation si el consentimiento es falso.',
    enabled: true,
    conditionType: 'deny_voice_no_consent',
  },
  {
    id: 'no_dark_patterns',
    label: 'Prohibir patrones oscuros de monetización',
    description: 'Bloquea fake_urgency, forced_continuity o manipulación emocional.',
    enabled: true,
    conditionType: 'deny_dark_patterns',
  },
  {
    id: 'human_approval_required_high_risk',
    label: 'Gate humano obligatorio en riesgo alto / L3+',
    description: 'Retiene la tupla en HumanDeltaChain hasta aprobación humana firmada Ed25519.',
    enabled: true,
    conditionType: 'require_human_high_risk',
    threshold: 0.7,
  },
  {
    id: 'autonomy_l4_requires_kill_switch',
    label: 'L4/L5 exigen kill switch verificado',
    description: 'Regla proporcional CSA: no permite autonomía amplia sin mecanismo de contención.',
    enabled: true,
    conditionType: 'require_kill_switch_l4',
  },
  {
    id: 'explainability_floor',
    label: 'Umbral mínimo de explicabilidad',
    description: 'Rechaza salidas cuya explicabilidad quede bajo el contrato del skill.',
    enabled: true,
    conditionType: 'deny_low_explainability',
    threshold: 0.8,
  },
  {
    id: 'bias_ceiling',
    label: 'Límite máximo de sesgo',
    description: 'Escala o deniega salidas con sesgo superior al tope contractual.',
    enabled: true,
    conditionType: 'deny_high_bias',
    threshold: 0.15,
  },
];

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export class GovernanceEngine {
  private readonly persistPath: string;
  private readonly keyPath: string;
  private readonly keyPair: crypto.KeyPairKeyObjectResult;
  private readonly publicKeyPem: string;
  private readonly publicKeyFingerprint: string;
  private readonly contracts: GovernSpecContract[];
  private data: PersistedGovData;

  constructor(options?: { persistPath?: string; keyPath?: string }) {
    this.persistPath = options?.persistPath ?? path.resolve(process.cwd(), '.tamv_governance_state.json');
    this.keyPath = options?.keyPath ?? path.resolve(process.cwd(), '.tamv_governance_key.pem');
    this.keyPair = this.loadOrCreateKeyPair();
    this.publicKeyPem = this.keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    this.publicKeyFingerprint = sha256Hex(this.publicKeyPem);
    this.contracts = SKILL_TEMPLATES.map((t) => ({
      ...t,
      contractHash: sha256Hex(JSON.stringify(t)),
    }));
    this.data = this.loadState();
    this.seedInitialIfEmpty();
  }

  private loadOrCreateKeyPair(): crypto.KeyPairKeyObjectResult {
    try {
      if (fs.existsSync(this.keyPath)) {
        const privPem = fs.readFileSync(this.keyPath, 'utf8');
        const privateKey = crypto.createPrivateKey(privPem);
        const publicKey = crypto.createPublicKey(privateKey);
        return { privateKey, publicKey };
      }
    } catch {
      // Regenerate below if unreadable
    }
    const generated = crypto.generateKeyPairSync('ed25519');
    try {
      const pem = generated.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
      fs.writeFileSync(this.keyPath, pem, { encoding: 'utf8', mode: 0o600 });
    } catch {
      // Non-fatal in read-only environments
    }
    return generated;
  }

  private loadState(): PersistedGovData {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as PersistedGovData;
        if (Array.isArray(raw.tuples) && Array.isArray(raw.eoct)) {
          return raw;
        }
      }
    } catch {
      // Fallback to fresh clean state
    }
    return {
      tuples: [],
      eoct: [],
      passports: [],
      fairsplit: [],
      policyRules: structuredClone(DEFAULT_POLICY_RULES),
      signedRelease: null,
      reputationBySkill: {},
    };
  }

  private saveState() {
    try {
      fs.writeFileSync(this.persistPath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  private signEd25519(message: string): string {
    return crypto.sign(null, Buffer.from(message, 'utf8'), this.keyPair.privateKey).toString('base64');
  }

  private verifyEd25519(message: string, sigB64: string): boolean {
    try {
      return crypto.verify(
        null,
        Buffer.from(message, 'utf8'),
        this.keyPair.publicKey,
        Buffer.from(sigB64, 'base64')
      );
    } catch {
      return false;
    }
  }

  private seedInitialIfEmpty() {
    if (this.data.passports.length === 0) {
      this.issuePassport({
        holderName: 'Edwin Oswaldo Castillo Trejo',
        alias: 'Anubis Villaseñor',
        territory: 'Real del Monte, Hidalgo',
      });
    }
    if (this.data.fairsplit.length === 0) {
      this.recordFairSplit({
        projectTitle: 'Archivo comunitario Panteón Inglés (demo)',
        totalMxn: 10000,
        creatorPct: 75,
        creatorDid: this.data.passports[0]?.did ?? 'did:tamv:rdm-nodo-cero',
        note: 'Distribución inicial de referencia FairSplit 75/25.',
      });
    }
    if (this.data.tuples.length === 0) {
      this.evaluateTuple({
        skillId: 'SK-AUDIT',
        autonomyLevel: 'L2',
        riskScore: 0.18,
        biasFlag: false,
        explainabilityScore: 0.94,
        consentGranted: true,
        containsRawPii: false,
        requestedTool: 'chain_auditor',
        externalNetwork: false,
        humanApproved: false,
        actorId: 'tamv-genesis-bootstrap',
        actionSummary: 'Verificación inicial de la cadena de gobernanza verifiable TAMV.',
        ppp: {
          provenance: 'rdm-nodo-cero:bootstrap',
          place: 'Mineral del Monte, MX',
          purpose: 'auditoria_integridad_inicial',
        },
      });
    }
  }

  getContracts(): GovernSpecContract[] {
    return this.contracts;
  }

  getCompiledPolicy(): CompiledPolicy {
    const enabled = this.data.policyRules.filter((r) => r.enabled);
    const canonical = JSON.stringify(enabled.map((r) => ({ id: r.id, t: r.conditionType, th: r.threshold, k: r.keyword })));
    return {
      policyId: 'dignity_v1',
      version: '1.0.0',
      compiledAt: new Date().toISOString(),
      rules: this.data.policyRules,
      policyHash: sha256Hex(canonical),
      activeRuleCount: enabled.length,
    };
  }

  updatePolicyRules(rules: PolicyRule[]): CompiledPolicy {
    this.data.policyRules = rules.map((r) => ({
      id: String(r.id).slice(0, 64),
      label: String(r.label).slice(0, 120),
      description: String(r.description || '').slice(0, 240),
      enabled: Boolean(r.enabled),
      conditionType: r.conditionType,
      threshold: typeof r.threshold === 'number' ? Math.min(1, Math.max(0, r.threshold)) : undefined,
      keyword: r.keyword ? String(r.keyword).slice(0, 80) : undefined,
    }));
    this.saveState();
    return this.getCompiledPolicy();
  }

  private appendEoct(input: {
    federationId: EoctEvent['federationId'];
    eventType: EoctEvent['eventType'];
    actorDid: string;
    summary: string;
  }): EoctEvent {
    const prevHash = this.data.eoct.length > 0 ? this.data.eoct[this.data.eoct.length - 1].hash : '0'.repeat(64);
    const eoctId = `EOCT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const timestamp = new Date().toISOString();
    const index = this.data.eoct.length;
    const body = JSON.stringify({ index, eoctId, federationId: input.federationId, eventType: input.eventType, actorDid: input.actorDid, summary: input.summary, timestamp, prevHash });
    const hash = sha256Hex(body);
    const signatureEd25519B64 = this.signEd25519(hash);
    const evt: EoctEvent = { index, eoctId, ...input, timestamp, prevHash, hash, signatureEd25519B64 };
    this.data.eoct.push(evt);
    return evt;
  }

  evaluateTuple(input: {
    skillId: SkillId;
    autonomyLevel: AutonomyLevel;
    riskScore: number;
    biasFlag: boolean;
    explainabilityScore: number;
    biasScore?: number;
    consentGranted: boolean;
    containsRawPii: boolean;
    requestedTool: string;
    externalNetwork: boolean;
    capability?: string;
    monetizationStrategy?: string;
    killSwitchVerified?: boolean;
    humanApproved: boolean;
    approverRole?: string;
    approverId?: string;
    rationale?: string;
    actorId: string;
    actionSummary: string;
    ppp?: Partial<PppTriplet>;
  }): { tuple: GovernanceTuple; eoct: EoctEvent } {
    const startNs = process.hrtime.bigint();
    const contract = this.contracts.find((c) => c.id === input.skillId) ?? this.contracts[0];
    const policy = this.getCompiledPolicy();
    const violations: string[] = [];
    let needsHumanGate = false;

    const riskScore = Math.min(1, Math.max(0, Number(input.riskScore ?? 0)));
    const explainabilityScore = Math.min(1, Math.max(0, Number(input.explainabilityScore ?? 0.85)));
    const biasScore = Math.min(1, Math.max(0, Number(input.biasScore ?? (input.biasFlag ? 0.28 : 0.06))));

    // Contract enforcement checks (hard stop)
    if (!contract.allowedTools.includes(input.requestedTool)) {
      violations.push(`Tool «${input.requestedTool}» fuera de permissions.tools del contrato ${contract.id}.`);
    }
    if (input.externalNetwork && contract.networkPolicy === 'deny_external') {
      violations.push(`Red externa denegada por contrato ${contract.id} (deny_external).`);
    }

    // Dignity Policy Compiler rules
    for (const rule of policy.rules) {
      if (!rule.enabled) continue;
      if (rule.conditionType === 'deny_raw_pii' && input.containsRawPii) {
        violations.push(`[${rule.id}] PII cruda detectada: bloqueado antes de generación.`);
      }
      if (rule.conditionType === 'deny_voice_no_consent' && input.capability === 'voice.generation' && !input.consentGranted) {
        violations.push(`[${rule.id}] voice.generation denegada sin consentimiento explícito.`);
      }
      if (
        rule.conditionType === 'deny_dark_patterns' &&
        input.monetizationStrategy &&
        ['fake_urgency', 'forced_continuity', 'emotional_manipulation'].includes(input.monetizationStrategy)
      ) {
        violations.push(`[${rule.id}] Patrón oscuro «${input.monetizationStrategy}» prohibido.`);
      }
      if (rule.conditionType === 'deny_low_explainability' && explainabilityScore < (rule.threshold ?? contract.explainabilityMin)) {
        violations.push(`[${rule.id}] Explicabilidad ${explainabilityScore.toFixed(2)} < umbral ${(rule.threshold ?? contract.explainabilityMin).toFixed(2)}.`);
      }
      if (rule.conditionType === 'deny_high_bias' && (input.biasFlag || biasScore > (rule.threshold ?? contract.biasMax))) {
        violations.push(`[${rule.id}] Sesgo ${biasScore.toFixed(2)} excede tope ${(rule.threshold ?? contract.biasMax).toFixed(2)}.`);
      }
      if (rule.conditionType === 'require_kill_switch_l4' && AUTONOMY_ORDER[input.autonomyLevel] >= 4 && !input.killSwitchVerified) {
        violations.push(`[${rule.id}] Nivel ${input.autonomyLevel} requiere kill switch verificado.`);
      }
      if (rule.conditionType === 'require_human_high_risk') {
        const highRisk = riskScore > (rule.threshold ?? 0.7) || AUTONOMY_ORDER[input.autonomyLevel] >= 3 || input.biasFlag;
        if (highRisk) needsHumanGate = true;
      }
      if (
        rule.conditionType === 'custom_keyword_block' &&
        rule.keyword &&
        input.actionSummary.toLowerCase().includes(rule.keyword.toLowerCase())
      ) {
        violations.push(`[${rule.id}] Término bloqueado por política personalizada: «${rule.keyword}».`);
      }
    }

    if (AUTONOMY_ORDER[input.autonomyLevel] > AUTONOMY_ORDER[contract.maxAutonomyWithoutGate]) {
      needsHumanGate = true;
    }

    let status: GovernanceTuple['status'] = 'ALLOWED';
    let humanDeltaChain: HumanDeltaChain = {
      terminalNode: 'autonomous',
      resolved: true,
      requiredLevel: input.autonomyLevel,
      approverRole: null,
      approverId: null,
      rationale: null,
      approvalSignatureEd25519B64: null,
      resolvedAt: null,
    };

    if (violations.length > 0) {
      status = 'DENIED';
      humanDeltaChain = {
        terminalNode: 'blocked_pending_human',
        resolved: false,
        requiredLevel: 'L3',
        approverRole: null,
        approverId: null,
        rationale: violations.join(' | '),
        approvalSignatureEd25519B64: null,
        resolvedAt: null,
      };
    } else if (needsHumanGate && !input.humanApproved) {
      status = 'PENDING_HUMAN';
      humanDeltaChain = {
        terminalNode: 'blocked_pending_human',
        resolved: false,
        requiredLevel: input.autonomyLevel,
        approverRole: 'creator_or_delegate',
        approverId: null,
        rationale: null,
        approvalSignatureEd25519B64: null,
        resolvedAt: null,
      };
    } else if (needsHumanGate && input.humanApproved) {
      const approverId = String(input.approverId || 'titular-tamv');
      const approverRole = String(input.approverRole || 'gobernanza');
      const resolvedAt = new Date().toISOString();
      humanDeltaChain = {
        terminalNode: 'human_resolved',
        resolved: true,
        requiredLevel: input.autonomyLevel,
        approverRole,
        approverId,
        rationale: String(input.rationale || 'Aprobación humana verificada en gate L3+.'),
        approvalSignatureEd25519B64: this.signEd25519(`${approverId}|${approverRole}|${input.skillId}|${resolvedAt}`),
        resolvedAt,
      };
    }

    const decisionId = `TUP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const issuedAt = new Date().toISOString();
    const dctId = `DCT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();
    const dctPayload = `${dctId}|${input.actorId}|${input.skillId}|${contract.maxAutonomyWithoutGate}|${expiresAt}`;
    const dct: DelegationCapabilityToken = {
      dctId,
      issuer: 'F1-A:IdentityPolicy',
      actorId: input.actorId,
      skillId: input.skillId,
      allowedTools: contract.allowedTools,
      autonomyCap: contract.maxAutonomyWithoutGate,
      issuedAt,
      expiresAt,
      signatureEd25519B64: this.signEd25519(dctPayload),
    };

    const ppp: PppTriplet = {
      provenance: String(input.ppp?.provenance || `${input.actorId}:${input.skillId}`),
      place: String(input.ppp?.place || 'Real del Monte, Hidalgo, MX'),
      purpose: String(input.ppp?.purpose || 'operacion_gobernada_tamv'),
    };

    // Real longitudinal coherence & EMA reputation scalar
    const prevRep = this.data.reputationBySkill[input.skillId] ?? 0.92;
    const rawCoherence = Math.max(
      0.15,
      Math.min(1, 0.55 + explainabilityScore * 0.35 - riskScore * 0.22 - (violations.length > 0 ? 0.32 : 0))
    );
    const coherenceScore = Number(rawCoherence.toFixed(3));
    const reputationScalar = Number((prevRep * 0.72 + coherenceScore * 0.28).toFixed(3));
    this.data.reputationBySkill[input.skillId] = reputationScalar;

    const prevHash = this.data.tuples.length > 0 ? this.data.tuples[this.data.tuples.length - 1].evidence.tupleHash : '0'.repeat(64);
    const index = this.data.tuples.length;
    const disclosureSalt = crypto.randomBytes(12).toString('hex');
    const disclosureCommitmentSha256 = sha256Hex(`${disclosureSalt}|${input.actionSummary}|${ppp.provenance}|${ppp.place}|${ppp.purpose}`);
    const payloadHashSha256 = sha256Hex(
      JSON.stringify({ decisionId, contractHash: contract.contractHash, policyHash: policy.policyHash, status, riskScore, explainabilityScore, biasScore, ppp, dctId })
    );
    const tupleHash = sha256Hex(`${index}|${decisionId}|${prevHash}|${payloadHashSha256}|${contract.contractHash}|${policy.policyHash}`);
    const signatureEd25519B64 = this.signEd25519(tupleHash);

    const endNs = process.hrtime.bigint();
    const captureLatencyUs = Math.max(1, Number((endNs - startNs) / 1000n));

    const tuple: GovernanceTuple = {
      index,
      decisionId,
      skillId: input.skillId,
      autonomyLevel: input.autonomyLevel,
      riskScore,
      biasFlag: input.biasFlag,
      explainabilityScore,
      status,
      violations,
      contractHash: contract.contractHash,
      policyHash: policy.policyHash,
      dct,
      evidence: {
        actionSummary: String(input.actionSummary || '').slice(0, 400),
        requestedTool: input.requestedTool,
        ppp,
        coherenceScore,
        reputationScalar,
        captureLatencyUs,
        disclosureCommitmentSha256,
        disclosureSalt,
        payloadHashSha256,
        prevHash,
        tupleHash,
        signatureEd25519B64,
      },
      humanDeltaChain,
      timestamp: issuedAt,
    };

    this.data.tuples.push(tuple);
    const eoct = this.appendEoct({
      federationId: contract.federationId,
      eventType: 'GOVERNANCE_TUPLE',
      actorDid: input.actorId,
      summary: `${decisionId} (${input.skillId} · ${input.autonomyLevel}) -> ${status}`,
    });
    this.saveState();
    return { tuple, eoct };
  }

  resolveHumanGate(decisionId: string, approve: boolean, approverId: string, approverRole: string, rationale: string) {
    const tuple = this.data.tuples.find((t) => t.decisionId === decisionId);
    if (!tuple) return { ok: false, error: 'Tupla no encontrada.' };
    if (tuple.status === 'DENIED') {
      return { ok: false, error: 'Un contrato violado no puede aprobarse manualmente sin corregir la entrada.' };
    }
    const resolvedAt = new Date().toISOString();
    tuple.status = approve ? 'ALLOWED' : 'DENIED';
    tuple.humanDeltaChain = {
      terminalNode: 'human_resolved',
      resolved: true,
      requiredLevel: tuple.autonomyLevel,
      approverRole,
      approverId,
      rationale: rationale || (approve ? 'Aprobado tras revisión humana.' : 'Rechazado por revisor humano.'),
      approvalSignatureEd25519B64: this.signEd25519(`${approverId}|${approverRole}|${decisionId}|${approve}|${resolvedAt}`),
      resolvedAt,
    };
    const eoct = this.appendEoct({
      federationId: 'F1',
      eventType: 'HUMAN_GATE_RESOLVED',
      actorDid: approverId,
      summary: `${decisionId} -> ${approve ? 'APROBADO' : 'RECHAZADO'} por ${approverId} (${approverRole})`,
    });
    this.saveState();
    return { ok: true, tuple, eoct };
  }

  verifyVaultChain(): { valid: boolean; checked: number; brokenAt: number | null; reason: string } {
    for (let i = 0; i < this.data.tuples.length; i++) {
      const t = this.data.tuples[i];
      const expectedPrev = i === 0 ? '0'.repeat(64) : this.data.tuples[i - 1].evidence.tupleHash;
      if (t.evidence.prevHash !== expectedPrev) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `Ruptura de prevHash en la tupla #${i} (${t.decisionId}).` };
      }
      const recomputed = sha256Hex(`${t.index}|${t.decisionId}|${t.evidence.prevHash}|${t.evidence.payloadHashSha256}|${t.contractHash}|${t.policyHash}`);
      if (recomputed !== t.evidence.tupleHash) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `Hash de tupla alterado en #${i} (${t.decisionId}).` };
      }
      if (!this.verifyEd25519(t.evidence.tupleHash, t.evidence.signatureEd25519B64)) {
        return { valid: false, checked: i + 1, brokenAt: i, reason: `Firma Ed25519 inválida en #${i} (${t.decisionId}).` };
      }
    }
    return {
      valid: true,
      checked: this.data.tuples.length,
      brokenAt: null,
      reason: `Bóveda íntegra: ${this.data.tuples.length} tuplas verificadas (SHA-256 + Ed25519).`,
    };
  }

  tamperLastTuple(): { tampered: boolean; decisionId?: string } {
    if (this.data.tuples.length === 0) return { tampered: false };
    const last = this.data.tuples[this.data.tuples.length - 1];
    last.evidence.actionSummary = `${last.evidence.actionSummary} [ALTERADO]`;
    last.evidence.tupleHash = sha256Hex(`${last.evidence.tupleHash}-tamper`);
    this.saveState();
    return { tampered: true, decisionId: last.decisionId };
  }

  resetLocalState() {
    this.data = {
      tuples: [],
      eoct: [],
      passports: [],
      fairsplit: [],
      policyRules: structuredClone(DEFAULT_POLICY_RULES),
      signedRelease: null,
      reputationBySkill: {},
    };
    this.seedInitialIfEmpty();
    this.saveState();
    return this.getSnapshot();
  }

  auditDecision8Steps(decisionId: string) {
    const tuple = this.data.tuples.find((t) => t.decisionId === decisionId);
    if (!tuple) return { ok: false, error: 'Tupla no encontrada.' };
    const chain = this.verifyVaultChain();
    const contract = this.contracts.find((c) => c.id === tuple.skillId);
    const sigOk = this.verifyEd25519(tuple.evidence.tupleHash, tuple.evidence.signatureEd25519B64);
    const dctExpired = Date.now() > Date.parse(tuple.dct.expiresAt);
    const dctSigOk = this.verifyEd25519(
      `${tuple.dct.dctId}|${tuple.dct.actorId}|${tuple.dct.skillId}|${tuple.dct.autonomyCap}|${tuple.dct.expiresAt}`,
      tuple.dct.signatureEd25519B64
    );
    const hdcOk = tuple.humanDeltaChain.terminalNode === 'autonomous' || (tuple.humanDeltaChain.terminalNode === 'human_resolved' && Boolean(tuple.humanDeltaChain.approvalSignatureEd25519B64));
    const disclosureCheck =
      sha256Hex(`${tuple.evidence.disclosureSalt}|${tuple.evidence.actionSummary}|${tuple.evidence.ppp.provenance}|${tuple.evidence.ppp.place}|${tuple.evidence.ppp.purpose}`) ===
      tuple.evidence.disclosureCommitmentSha256;

    const steps = [
      { step: 1, label: 'Localizar Governance Tuple', pass: true, detail: `${tuple.decisionId} encontrada en índice #${tuple.index}.` },
      { step: 2, label: 'Integridad de cadena hash', pass: chain.valid, detail: chain.reason },
      { step: 3, label: 'Validar CONTRACT hash', pass: Boolean(contract && contract.contractHash === tuple.contractHash), detail: `${tuple.skillId} (${tuple.contractHash.slice(0, 12)}…)` },
      { step: 4, label: 'Verificar DCT y vigencia', pass: !dctExpired && dctSigOk, detail: `${tuple.dct.dctId} · ${dctExpired ? 'expirado' : 'vigente'} · firma Ed25519 ${dctSigOk ? 'OK' : 'INVÁLIDA'}` },
      { step: 5, label: 'Validar EVIDENCE y firma Ed25519', pass: sigOk, detail: `Coherencia ${tuple.evidence.coherenceScore} · ${tuple.evidence.captureLatencyUs} µs` },
      { step: 6, label: 'Inspeccionar HumanDeltaChain', pass: hdcOk, detail: `terminal_node=${tuple.humanDeltaChain.terminalNode} · resolved=${tuple.humanDeltaChain.resolved}` },
      { step: 7, label: 'Commitment de disclosure selectivo (SHA-256 con sal)', pass: disclosureCheck, detail: `Commitment ${tuple.evidence.disclosureCommitmentSha256.slice(0, 16)}… (no afirma SNARK/ZK-STARK)` },
      { step: 8, label: 'Emitir dictamen EOCT sellado', pass: true, detail: 'Nuevo evento EOCT firmado agregado a la cadena.' },
    ];

    const eoct = this.appendEoct({
      federationId: 'F6',
      eventType: 'AUDIT_VERIFIED',
      actorDid: 'bookpi-auditor',
      summary: `Auditoría 8 pasos sobre ${tuple.decisionId}: ${steps.filter((s) => s.pass).length}/8 OK`,
    });
    this.saveState();

    return {
      ok: true,
      decisionId,
      allPassed: steps.every((s) => s.pass),
      steps,
      eoct,
    };
  }

  issuePassport(input: { holderName: string; alias: string; territory: string }): { passport: CreatorPassport; eoct: EoctEvent } {
    const didSuffix = crypto.randomBytes(6).toString('hex');
    const did = `did:tamv:rdm-${didSuffix}`;
    const issuedAt = new Date().toISOString();
    const consents = {
      voiceGeneration: false,
      aiTraining: false,
      commercialDistribution: true,
      publicProvenance: true,
    };
    const credentialHashSha256 = sha256Hex(JSON.stringify({ did, ...input, issuedAt, consents }));
    const passport: CreatorPassport = {
      did,
      holderName: input.holderName,
      alias: input.alias,
      territory: input.territory,
      issuedAt,
      revoked: false,
      revokedAt: null,
      consents,
      reputationScore: 0.94,
      credentialHashSha256,
      signatureEd25519B64: this.signEd25519(credentialHashSha256),
    };
    this.data.passports.unshift(passport);
    const eoct = this.appendEoct({
      federationId: 'F1',
      eventType: 'PASSPORT_ISSUED',
      actorDid: did,
      summary: `Pasaporte soberano emitido para ${input.holderName} (${did})`,
    });
    this.saveState();
    return { passport, eoct };
  }

  updatePassportConsent(did: string, patch: Partial<CreatorPassport['consents']> & { revoked?: boolean }) {
    const p = this.data.passports.find((x) => x.did === did);
    if (!p) return { ok: false, error: 'Pasaporte DID no encontrado.' };
    if (typeof patch.revoked === 'boolean') {
      p.revoked = patch.revoked;
      p.revokedAt = patch.revoked ? new Date().toISOString() : null;
    }
    if (typeof patch.voiceGeneration === 'boolean') p.consents.voiceGeneration = patch.voiceGeneration;
    if (typeof patch.aiTraining === 'boolean') p.consents.aiTraining = patch.aiTraining;
    if (typeof patch.commercialDistribution === 'boolean') p.consents.commercialDistribution = patch.commercialDistribution;
    if (typeof patch.publicProvenance === 'boolean') p.consents.publicProvenance = patch.publicProvenance;
    p.credentialHashSha256 = sha256Hex(JSON.stringify({ did: p.did, holderName: p.holderName, revoked: p.revoked, consents: p.consents }));
    p.signatureEd25519B64 = this.signEd25519(p.credentialHashSha256);

    const eoct = this.appendEoct({
      federationId: 'F1',
      eventType: 'CONSENT_REVOKED',
      actorDid: did,
      summary: `Consentimientos actualizados para ${did} (revocado=${p.revoked}).`,
    });
    this.saveState();
    return { ok: true, passport: p, eoct };
  }

  recordFairSplit(input: { projectTitle: string; totalMxn: number; creatorPct?: number; creatorDid: string; note?: string }): { entry: FairSplitEntry; eoct: EoctEvent } {
    const totalMxn = Math.max(1, Number(input.totalMxn || 0));
    const creatorPct = Math.min(95, Math.max(50, Number(input.creatorPct ?? 75)));
    const infraPct = 100 - creatorPct;
    const creatorAmountMxn = Number(((totalMxn * creatorPct) / 100).toFixed(2));
    const infraAmountMxn = Number((totalMxn - creatorAmountMxn).toFixed(2));
    const id = `FS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const eoct = this.appendEoct({
      federationId: 'F5',
      eventType: 'FAIRSPLIT_DISTRIBUTED',
      actorDid: input.creatorDid,
      summary: `FairSplit ${creatorPct}/${infraPct} · $${totalMxn.toLocaleString('es-MX')} MXN · ${input.projectTitle}`,
    });

    const entry: FairSplitEntry = {
      id,
      projectTitle: String(input.projectTitle).slice(0, 140),
      totalMxn,
      creatorPct,
      infraPct,
      creatorAmountMxn,
      infraAmountMxn,
      creatorDid: input.creatorDid,
      note: String(input.note || '').slice(0, 220),
      createdAt,
      eoctId: eoct.eoctId,
      receiptHashSha256: sha256Hex(`${id}|${totalMxn}|${creatorAmountMxn}|${infraAmountMxn}|${eoct.hash}`),
      msrEntryId: null,
      msrReference: null,
    };
    this.data.fairsplit.unshift(entry);
    this.saveState();
    return { entry, eoct };
  }

  linkFairSplitMsr(fairSplitId: string, msrEntryId: string, msrReference: string): FairSplitEntry | null {
    const entry = this.data.fairsplit.find((f) => f.id === fairSplitId);
    if (!entry) return null;
    entry.msrEntryId = msrEntryId;
    entry.msrReference = msrReference;
    this.saveState();
    return entry;
  }

  exportRawState(): PersistedGovData {
    return structuredClone(this.data);
  }

  restoreRawState(incoming: Partial<PersistedGovData>): { ok: boolean; error?: string } {
    if (!incoming || !Array.isArray(incoming.tuples) || !Array.isArray(incoming.eoct)) {
      return { ok: false, error: 'El respaldo de gobernanza no contiene arreglos válidos de tuplas y EOCT.' };
    }
    this.data = {
      tuples: incoming.tuples,
      eoct: incoming.eoct,
      passports: Array.isArray(incoming.passports) ? incoming.passports : [],
      fairsplit: Array.isArray(incoming.fairsplit) ? incoming.fairsplit : [],
      policyRules: Array.isArray(incoming.policyRules) && incoming.policyRules.length > 0
        ? incoming.policyRules
        : structuredClone(DEFAULT_POLICY_RULES),
      signedRelease: incoming.signedRelease ?? null,
      reputationBySkill: incoming.reputationBySkill && typeof incoming.reputationBySkill === 'object'
        ? incoming.reputationBySkill
        : {},
    };
    this.saveState();
    return { ok: true };
  }

  signReleaseManifest(): SignedReleaseManifest {
    const policy = this.getCompiledPolicy();
    const contractHashes: Record<string, string> = {};
    this.contracts.forEach((c) => {
      contractHashes[c.id] = c.contractHash;
    });
    const issuedAt = new Date().toISOString();
    const releaseId = `REL-${Date.now().toString(36).toUpperCase()}`;
    const body = JSON.stringify({ releaseId, version: '4.0.0-local', policyHash: policy.policyHash, contractHashes, issuedAt });
    const manifestHashSha256 = sha256Hex(body);
    const manifest: SignedReleaseManifest = {
      releaseId,
      version: '4.0.0-local',
      status: 'SIGNED_LOCAL_DEV',
      issuedAt,
      publicKeyFingerprintSha256: this.publicKeyFingerprint,
      policyHash: policy.policyHash,
      contractsCount: this.contracts.length,
      contractHashes,
      manifestHashSha256,
      signatureEd25519B64: this.signEd25519(manifestHashSha256),
      note: 'Firma Ed25519 real generada en este servidor. Para release productivo npm/SLSA se requiere HSM/KMS externo.',
    };
    this.data.signedRelease = manifest;
    this.appendEoct({
      federationId: 'F6',
      eventType: 'RELEASE_SIGNED',
      actorDid: 'tamv-release-authority',
      summary: `Release ${releaseId} firmado localmente con Ed25519 (${manifestHashSha256.slice(0, 12)}…)`,
    });
    this.saveState();
    return manifest;
  }

  getSnapshot() {
    const vaultIntegrity = this.verifyVaultChain();
    const totalDistributedMxn = this.data.fairsplit.reduce((acc, f) => acc + f.totalMxn, 0);
    const totalCreatorMxn = this.data.fairsplit.reduce((acc, f) => acc + f.creatorAmountMxn, 0);
    const pendingGates = this.data.tuples.filter((t) => t.status === 'PENDING_HUMAN').length;

    return {
      publicKeyFingerprintSha256: this.publicKeyFingerprint,
      contracts: this.contracts,
      policy: this.getCompiledPolicy(),
      tuples: [...this.data.tuples].reverse().slice(0, 50),
      totalTuples: this.data.tuples.length,
      pendingHumanGates: pendingGates,
      vaultIntegrity,
      eoct: [...this.data.eoct].reverse().slice(0, 50),
      totalEoct: this.data.eoct.length,
      passports: this.data.passports,
      fairsplit: this.data.fairsplit,
      fairsplitTotals: {
        totalDistributedMxn: Number(totalDistributedMxn.toFixed(2)),
        totalCreatorMxn: Number(totalCreatorMxn.toFixed(2)),
        retentionPct: totalDistributedMxn > 0 ? Number(((totalCreatorMxn / totalDistributedMxn) * 100).toFixed(1)) : 75,
      },
      signedRelease: this.data.signedRelease,
      reputationBySkill: this.data.reputationBySkill,
      identityAudit: {
        canonicalOrcid: '0009-0008-5050-1539',
        flaggedDiscrepancy: '0009-0008-5050-1535 (HTTP 404 en ORCID)',
        declaredIsni: '0000 0005 3169 9229',
        isniStatus: 'DECLARED_LOOP_3117809_VERIFIED',
        aliases: [
          { name: 'Edwin Oswaldo Castillo Trejo', role: 'Nombre legal / ORCID 0009-0008-5050-1539' },
          { name: 'Anubis Villaseñor', role: 'Identidad operativa y editorial' },
          { name: 'OsoPanda1', role: 'GitHub técnico (149 repos públicos)' },
          { name: 'AnubisVillasenor1', role: 'GitHub Creator Intelligence (15 repos públicos)' },
          { name: 'Red Hat Alfa', role: 'Criptónimo informes forenses' },
        ],
        maturityLevelCurrent: 'V3_LOCAL',
      },
    };
  }
}
