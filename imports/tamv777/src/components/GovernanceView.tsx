import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Download,
  ExternalLink,
  FileCode2,
  Fingerprint,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  governanceApi,
  type Audit8StepsResult,
  type AutonomyLevel,
  type CreatorPassport,
  type GovernSpecContract,
  type GovernanceSnapshot,
  type GovernanceTuple,
  type LiveResearchSnapshot,
  type PolicyRule,
  type SkillId,
} from '../lib/governanceApi';
import type { LiveKernelState } from '../lib/runtimeApi';

interface GovernanceViewProps {
  onKernelUpdate: (next: LiveKernelState) => void;
}

type GovTab =
  | 'contratos'
  | 'compilador'
  | 'boveda'
  | 'pasaporte'
  | 'identidad'
  | 'redlive'
  | 'blueprint';

const TABS: { id: GovTab; label: string }[] = [
  { id: 'contratos', label: '9 Contratos (50 skills)' },
  { id: 'compilador', label: 'Dignity Compiler' },
  { id: 'boveda', label: 'Bóveda Forense (Tuplas)' },
  { id: 'pasaporte', label: 'Pasaporte DID & FairSplit' },
  { id: 'identidad', label: 'Identidad, EOCT & Release' },
  { id: 'redlive', label: 'Red Pública (Live)' },
  { id: 'blueprint', label: 'Blueprint V0–V5 & KPIs' },
];

const REPO_GAPS: { gap: string; evidence: string; status: string }[] = [
  {
    gap: 'Release sin firma Ed25519',
    evidence: 'UNSIGNED_RELEASE_PENDING; capacidades certificadas bloqueadas',
    status: 'LOCAL: SIGNED_LOCAL_DEV (falta HSM/KMS)',
  },
  {
    gap: 'Sin ledger inmutable durable',
    evidence: 'Auditoría durable solo si el proyecto está en Supabase',
    status: 'LOCAL: .tamv_governance_state.json + BookPI',
  },
  {
    gap: 'Observabilidad solo local',
    evidence: 'Métricas Prometheus locales sin agregación externa ni alertas',
    status: 'PENDIENTE: OpenTelemetry / remote write',
  },
  {
    gap: 'RBAC y consentimiento durable incompletos',
    evidence: 'La política los declara sin prueba de ejecución en todos los módulos',
    status: 'LOCAL: Consentimientos DID revocables',
  },
  {
    gap: 'SLSA no integrado',
    evidence: 'Procedencia SLSA del runtime: not-integrated',
    status: 'PENDIENTE: Fase 0 / Fase 2',
  },
  {
    gap: 'Sin publicación en npm',
    evidence: '@tamv/governance-sdk se instala solo desde checkout local',
    status: 'PENDIENTE: Fase 0',
  },
  {
    gap: 'Generación neuronal y voz sin ejecutor',
    evidence: 'Rutas de generación musical y voz devuelven 403/501',
    status: 'PENDIENTE: Guardas activas en F2/Dignity',
  },
  {
    gap: 'Skills.sh declarado pero no implementado',
    evidence: 'Sin cliente OIDC ni rutas de descubrimiento',
    status: 'PENDIENTE: Fase 2',
  },
  {
    gap: 'Sin despliegue de producción aceptado',
    evidence: 'El README distingue implementado de despliegue aceptado',
    status: 'ENTORNO: Demo funcional local',
  },
];

const MATURITY_LADDER = [
  {
    level: 'V0',
    name: 'Documentado',
    characteristic: 'Políticas y contratos escritos, sin ejecución técnica',
    evidence: 'Contratos existen en repositorio',
    active: false,
    reached: true,
  },
  {
    level: 'V1',
    name: 'Ejecutable',
    characteristic: 'Contratos compilados a reglas aplicadas por el orquestador',
    evidence: 'Violaciones de contrato bloquean acciones',
    active: false,
    reached: true,
  },
  {
    level: 'V2',
    name: 'Trazable',
    characteristic: 'Cada decisión produce Governance Tuple sellada',
    evidence: '100% de decisiones con tupla verificable',
    active: false,
    reached: true,
  },
  {
    level: 'V3',
    name: 'Supervisado',
    characteristic: 'HumanDeltaChain obligatoria en L3+; gates técnicamente aplicados',
    evidence: 'Cero decisiones L3+ sin eslabón humano',
    active: true,
    reached: true,
  },
  {
    level: 'V4',
    name: 'Forense',
    characteristic: 'Captura sub-microsegundo + hash-chain + ZK proofs operativos',
    evidence: 'Reconstrucción completa en < 5 min (commitments SHA-256 locales; sin SNARK)',
    active: false,
    reached: false,
  },
  {
    level: 'V5',
    name: 'Antifrágil',
    characteristic: 'El sistema detecta déficits de gobernanza y eleva controles autónomamente',
    evidence: 'Incidentes endurecen contratos sin intervención manual',
    active: false,
    reached: false,
  },
];

const PHASES = [
  {
    phase: 'Fase 0',
    horizon: '0–4 meses',
    title: 'Auditoría de identidad y verificación',
    deliverables: 'Resolver ORCID (1539 vs 1535), release firmado Ed25519, SLSA/npm, auditoría externa EOCT/BookPI y 9 contratos GovernSpec.',
    exit: 'Release firmado verificable + identidad canónica única + 9 contratos compilados.',
  },
  {
    phase: 'Fase 1',
    horizon: '4–8 meses',
    title: 'Evidencia atómica y supervisión verificable',
    deliverables: 'Governance Tuple en todos los paquetes, Evidence Mesh v1, Dignity Policy Compiler, HumanDeltaChain L3+, Creator Passport DID/VC y OpenTelemetry.',
    exit: '100% decisiones con tupla sellada; 0 decisiones L3+ sin eslabón humano.',
  },
  {
    phase: 'Fase 2',
    horizon: '8–16 meses',
    title: 'Forense de microsegundos y federación territorial',
    deliverables: 'AgDR-AKI (PPP + BLAKE3 + Ed25519), ZK-proofs regulatorios, ≥ 3 nodos federados, Federated Skill Registry (SLSA/SBOM), Sandbox WASM, FairSplit 75/25 e Island Mode.',
    exit: '≥ 3 nodos operativos; > 100,000 eventos EOCT; ≥ 99.5% Island Mode; auditoría < 5 min.',
  },
  {
    phase: 'Fase 3',
    horizon: '16–30 meses',
    title: 'Institucionalización académica y alianzas',
    deliverables: 'Validez oficial UTAMV (RVOE o equivalente), convenios universitarios/UNESCO/OECD, ≥ 3 artículos arbitrados y certificación ISO 42001 / NIST AI RMF / EU AI Act.',
    exit: '> 1,000 credenciales UTAMV verificables; ≥ 2 alianzas internacionales.',
  },
  {
    phase: 'Fase 4',
    horizon: '30–48 meses',
    title: 'Antifragilidad, governance y transparencia radical',
    deliverables: 'SK-LEARN autónomo (V5), Consejo de Gobernanza independiente (< mes 36), auditoría financiera externa anual y registro público CROWN Ω.',
    exit: 'Gobernanza multi-actor operativa; transparencia financiera verificable; V5 antifrágil.',
  },
];

const KPIS = [
  ['Identidad', 'ORCID canónico resuelto y publicado', 'Mes 1'],
  ['Contratos', '9 contratos GovernSpec compilados y ejecutables', 'Mes 4'],
  ['Técnica', 'Release firmado Ed25519 publicado', 'Mes 4'],
  ['Evidencia', '% decisiones con Governance Tuple sellada', '100% en mes 8'],
  ['Supervisión', 'Decisiones L3+ sin eslabón humano', '0 en mes 8'],
  ['Forense', 'Reconstrucción de cualquier decisión', '< 5 min en mes 16'],
  ['Federación', 'Nodos federados operativos', '≥ 3 en 16 meses'],
  ['Federación', 'Eventos EOCT validados públicamente', '> 100,000 en 16 meses'],
  ['Marketplace', 'Skills de terceros con SLSA + SBOM', '≥ 20 en 16 meses'],
  ['Resiliencia', 'Disponibilidad en Island Mode', '≥ 99.5%'],
  ['Consentimiento', 'Revocación efectiva', '< 60 s'],
  ['Adopción', 'Proyectos externos con @tamv/governance-sdk desde npm', '≥ 10 en 16 meses'],
  ['Académica', 'Credenciales UTAMV verificables', '> 1,000 en 24 meses'],
  ['Institucional', 'Alianzas internacionales', '≥ 2 en 30 meses'],
  ['Certificación', 'Conformidad externa ISO 42001 / NIST / EU AI Act', 'Mes 30'],
  ['Transparencia', 'Auditorías externas publicadas', '1 por año'],
  ['Gobernanza', 'Consejo independiente constituido', 'Antes del mes 36'],
  ['Antifragilidad', 'Nivel de madurez V5', 'Mes 48'],
];

const RISKS = [
  ['Discrepancia ORCID (1535 vs 1539)', 'Conversación compartida vs. documentación primaria', 'Resolver en Fase 0'],
  ['Ausencia de revisión por pares externa', 'Todo en Zenodo/Figshare', 'Publicación en revistas indexadas (Fase 3)'],
  ['Concentración unipersonal', 'Ecosistema gira en torno al CEO', 'Consejo de Gobernanza independiente (Fase 4)'],
  ['Riesgo de "innovation theater"', 'Denunciado por el propio Informe Forense', 'Auditoría externa + transparencia financiera + Consejo'],
  ['Afirmaciones técnicas no auditadas ("PQC", "ledger inmutable")', 'Autopublicadas', 'Auditoría de terceros (Fases 0–2)'],
  ['Complejidad excesiva', 'Ecosistema denso', 'Implementar por capas; cada capa útil por sí sola'],
  ['Dependencia de Supabase/Cloudflare', 'Stack actual', 'Ledger y Evidence Mesh sustituibles; evitar acoplamiento profundo'],
  ['Firma y custodia de claves', 'Release sin firma', 'HSM/KMS, separación de dominios, rotación documentada'],
  ['Marketplace de skills maliciosas', 'Federated Skill Registry', 'Sandbox WASM + permisos por capacidad + cuarentena + auditoría'],
  ['Gobernanza capturada por un solo actor', 'Concentración', 'Federar registro de skills y políticas; múltiples validadores'],
  ['Captura de fondos públicos', 'Denunciada por el Informe Forense', 'Transparencia financiera radical (Fase 4)'],
  ['Déficit de gobernanza en L3–L5', 'Evidencia CSA ene–mar 2026', 'Regla de proporcionalidad + gates técnicos + monitoreo reforzado'],
  ['Razonamiento engañoso de agentes', 'Recomendación Gartner', 'Observabilidad y explicabilidad en tiempo real (SK-SEC)'],
];

const STATUS_BADGE: Record<GovernanceTuple['status'], string> = {
  ALLOWED: 'border-teal/40 bg-teal/10 text-teal',
  PENDING_HUMAN: 'border-gold/50 bg-gold/10 text-gold',
  DENIED: 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]',
};

const MATURITY_BADGE: Record<GovernSpecContract['maturity'], string> = {
  OPERATIONAL_LOCAL: 'border-teal/40 bg-teal/10 text-teal',
  CONTRACT_WIRED: 'border-gold/40 bg-gold/10 text-gold',
  SPECIFIED: 'border-border-strong bg-surface-elevated text-ink-muted',
};

const CONSENT_LABELS: { key: keyof CreatorPassport['consents']; label: string }[] = [
  { key: 'voiceGeneration', label: 'Voz sintética' },
  { key: 'aiTraining', label: 'Entrenamiento IA' },
  { key: 'commercialDistribution', label: 'Distribución comercial' },
  { key: 'publicProvenance', label: 'Procedencia pública' },
];

export function GovernanceView({ onKernelUpdate }: GovernanceViewProps) {
  const [tab, setTab] = useState<GovTab>('contratos');
  const [gov, setGov] = useState<GovernanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Simulator state
  const [skillId, setSkillId] = useState<SkillId>('SK-CONTENT');
  const [requestedTool, setRequestedTool] = useState('text_generator');
  const [autonomyLevel, setAutonomyLevel] = useState<AutonomyLevel>('L2');
  const [riskScore, setRiskScore] = useState(0.28);
  const [explainabilityScore, setExplainabilityScore] = useState(0.91);
  const [biasFlag, setBiasFlag] = useState(false);
  const [containsRawPii, setContainsRawPii] = useState(false);
  const [isVoiceCapability, setIsVoiceCapability] = useState(false);
  const [consentGranted, setConsentGranted] = useState(true);
  const [monetizationStrategy, setMonetizationStrategy] = useState('transparent_fairsplit');
  const [externalNetwork, setExternalNetwork] = useState(false);
  const [killSwitchVerified, setKillSwitchVerified] = useState(true);
  const [humanApproved, setHumanApproved] = useState(false);
  const [actorId, setActorId] = useState('creator-rdm-01');
  const [provenance, setProvenance] = useState('rdm-archivo:doc-comunitario');
  const [place, setPlace] = useState('Mineral del Monte, Hidalgo, MX');
  const [purpose, setPurpose] = useState('difusion_cultural_verificable');
  const [actionSummary, setActionSummary] = useState(
    'Generar ficha curatorial pública con procedencia verificada y marca de agua.'
  );
  const [lastEval, setLastEval] = useState<GovernanceTuple | null>(null);

  // Policy compiler draft state
  const [draftRules, setDraftRules] = useState<PolicyRule[]>([]);
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newRuleKeyword, setNewRuleKeyword] = useState('');

  // Vault audit state
  const [auditReport, setAuditReport] = useState<Audit8StepsResult | null>(null);
  const [selectedCommitmentId, setSelectedCommitmentId] = useState<string | null>(null);

  // Gate rationale
  const [gateRationale, setGateRationale] = useState('Revisado por supervisión humana bajo principio de proporcionalidad.');

  // Passport & FairSplit forms
  const [holderName, setHolderName] = useState('');
  const [alias, setAlias] = useState('');
  const [territory, setTerritory] = useState('Real del Monte, Hidalgo');
  const [fsTitle, setFsTitle] = useState('');
  const [fsTotal, setFsTotal] = useState(12000);
  const [fsPct, setFsPct] = useState(75);
  const [fsDid, setFsDid] = useState('');
  const [fsNote, setFsNote] = useState('');

  // Live public web research state
  const [liveResearch, setLiveResearch] = useState<LiveResearchSnapshot | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);

  const loadGov = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await governanceApi.getState();
      setGov(snap);
      setDraftRules(snap.policy.rules);
      if (!fsDid && snap.passports[0]) {
        setFsDid(snap.passports[0].did);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la capa de gobernanza.');
    } finally {
      setLoading(false);
    }
  };

  const loadLiveResearch = async (refresh = false) => {
    setResearchLoading(true);
    setError(null);
    try {
      const data = await governanceApi.getLiveResearch(refresh);
      setLiveResearch(data);
      if (refresh) {
        flash(
          `Investigación en vivo actualizada: ORCID ${data.orcid.canonicalStatus ?? 'ERR'} (${data.orcid.worksCount} obras), GitHub ${data.github.totalPublicRepos} repos, Zenodo ${data.zenodo.records.length} DOIs.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo consultar la red pública de TAMV.');
    } finally {
      setResearchLoading(false);
    }
  };

  useEffect(() => {
    void loadGov();
  }, []);

  useEffect(() => {
    if (tab === 'redlive' && !liveResearch && !researchLoading) {
      void loadLiveResearch(false);
    }
  }, [tab, liveResearch, researchLoading]);

  const selectedContract = useMemo(
    () => gov?.contracts.find((c) => c.id === skillId) ?? null,
    [gov, skillId]
  );

  useEffect(() => {
    if (selectedContract && !selectedContract.allowedTools.includes(requestedTool)) {
      setRequestedTool(selectedContract.allowedTools[0] ?? '');
    }
  }, [selectedContract, requestedTool]);

  const pendingGates = useMemo(
    () => gov?.tuples.filter((t) => t.status === 'PENDING_HUMAN') ?? [],
    [gov]
  );

  const flash = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.evaluate({
        skillId,
        requestedTool,
        autonomyLevel,
        riskScore,
        explainabilityScore,
        biasFlag,
        containsRawPii,
        capability: isVoiceCapability ? 'voice.generation' : 'text.generation',
        consentGranted,
        monetizationStrategy,
        externalNetwork,
        killSwitchVerified,
        humanApproved,
        actorId,
        actionSummary,
        ppp: { provenance, place, purpose },
      });
      setGov(res.gov);
      onKernelUpdate(res.state);
      setLastEval(res.tuple);
      flash(
        `Tupla ${res.tuple.decisionId} sellada: ${res.tuple.status} · HTTP ${res.httpStatus} · ${res.tuple.evidence.captureLatencyUs} µs · recibo BookPI registrado.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al evaluar contrato.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveGate = async (decisionId: string, approve: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.resolveGate({
        decisionId,
        approve,
        approverId: 'titular-tamv',
        approverRole: 'gobernanza',
        rationale: gateRationale,
      });
      setGov(res.gov);
      onKernelUpdate(res.state);
      flash(`Gate humano ${decisionId} resuelto como ${approve ? 'APROBADO' : 'RECHAZADO'} (firma Ed25519).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo resolver el gate humano.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompilePolicy = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.updatePolicy(draftRules);
      setGov(res.gov);
      setDraftRules(res.policy.rules);
      onKernelUpdate(res.state);
      flash(`Política dignity_v1 recompilada (${res.policy.activeRuleCount} reglas activas · hash ${res.policy.policyHash.slice(0, 12)}…).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al compilar política.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustomRule = () => {
    const kw = newRuleKeyword.trim();
    const label = newRuleLabel.trim() || `Bloquear término "${kw}"`;
    if (!kw) return;
    const id = `custom_${Date.now().toString(36)}`;
    setDraftRules((prev) => [
      ...prev,
      {
        id,
        label,
        description: `Bloquea acciones cuyo resumen incluya «${kw}».`,
        enabled: true,
        conditionType: 'custom_keyword_block',
        keyword: kw,
      },
    ]);
    setNewRuleLabel('');
    setNewRuleKeyword('');
  };

  const handleAudit = async (decisionId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.auditDecision(decisionId);
      setAuditReport(res);
      if (res.gov) setGov(res.gov);
      if (res.state) onKernelUpdate(res.state);
      flash(`Auditoría forense de 8 pasos completada sobre ${decisionId}: ${res.allPassed ? '8/8 OK' : 'FALLO DETECTADO'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ejecutar auditoría.');
    } finally {
      setBusy(false);
    }
  };

  const handleTamper = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.tamperVault();
      setGov(res.gov);
      onKernelUpdate(res.state);
      flash('Alteración simulada ejecutada: la verificación SHA-256 + Ed25519 ahora detecta la ruptura.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error en simulación de alteración.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetVault = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.resetVault();
      setGov(res.gov);
      setDraftRules(res.gov.policy.rules);
      setAuditReport(null);
      setLastEval(null);
      onKernelUpdate(res.state);
      flash('Bóveda local reiniciada con tupla semilla y cadena íntegra.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al reiniciar bóveda.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssuePassport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holderName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.issuePassport({
        holderName: holderName.trim(),
        alias: alias.trim() || 'Creador TAMV',
        territory: territory.trim() || 'Real del Monte, Hidalgo',
      });
      setGov(res.gov);
      onKernelUpdate(res.state);
      setFsDid(res.passport.did);
      setHolderName('');
      setAlias('');
      flash(`Pasaporte soberano emitido con firma Ed25519: ${res.passport.did}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al emitir pasaporte.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleConsent = async (
    did: string,
    patch: Partial<CreatorPassport['consents']> & { revoked?: boolean }
  ) => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.updatePassportConsent(did, patch);
      setGov(res.gov);
      onKernelUpdate(res.state);
      flash(`Consentimiento actualizado y refirmado Ed25519 para ${did}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar consentimiento.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordFairSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fsTitle.trim() || fsTotal <= 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.recordFairSplit({
        projectTitle: fsTitle.trim(),
        totalMxn: Number(fsTotal),
        creatorPct: Number(fsPct),
        creatorDid: fsDid || gov?.passports[0]?.did || 'did:tamv:rdm-nodo-cero',
        note: fsNote.trim(),
      });
      setGov(res.gov);
      onKernelUpdate(res.state);
      setFsTitle('');
      setFsNote('');
      flash(
        `FairSplit ${res.entry.creatorPct}/${res.entry.infraPct} registrado: $${res.entry.creatorAmountMxn.toLocaleString('es-MX')} MXN para el creador${res.msrEntry ? ` · Asiento MSR ${res.msrEntry.entryId}` : ''}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar FairSplit.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignRelease = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await governanceApi.signRelease();
      setGov(res.gov);
      onKernelUpdate(res.state);
      flash(`Manifest ${res.manifest.releaseId} firmado localmente con Ed25519 (SIGNED_LOCAL_DEV).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al firmar manifest.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !gov) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Cargando capa de gobernanza verificable v4...</p>
      </div>
    );
  }

  if (!gov) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-ink">
          Capa de gobernanza no disponible
        </h1>
        <p className="text-sm text-[#F87171]">{error ?? 'Respuesta vacía del servidor.'}</p>
        <button
          type="button"
          onClick={() => void loadGov()}
          className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Reintentar</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Header */}
      <header className="space-y-4 border-b border-border-hairline pb-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="text-xs font-mono uppercase tracking-[0.18em] text-gold">
              TAMV Federated Creator Sovereignty Layer · v4
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
              Gobernanza Verificable e Identidad Soberana
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              9 paquetes contractuales GovernSpec (50 skills fusionadas), Dignity Policy Compiler,
              gates humanos L0–L5 (HumanDeltaChain), tuplas forenses hash-chained firmadas con
              Ed25519, Pasaporte DID, FairSplit 75/25 y registro EOCT conectado al libro BookPI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={governanceApi.exportUrl()}
              className="inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar bóveda JSON</span>
            </a>
            <button
              type="button"
              onClick={() => void loadGov()}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-md border border-border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:border-border-strong cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>Refrescar</span>
            </button>
          </div>
        </div>

        {/* Summary strip */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono text-ink-muted pt-1">
          <span>
            Tuplas selladas:{' '}
            <strong className="text-ink tabular-nums">{gov.totalTuples}</strong>
          </span>
          <span className="text-border-strong">·</span>
          <span>
            Gates L3+ pendientes:{' '}
            <strong className={gov.pendingHumanGates > 0 ? 'text-gold tabular-nums' : 'text-teal tabular-nums'}>
              {gov.pendingHumanGates}
            </strong>
          </span>
          <span className="text-border-strong">·</span>
          <span>
            Integridad bóveda:{' '}
            <strong className={gov.vaultIntegrity.valid ? 'text-teal' : 'text-[#F87171]'}>
              {gov.vaultIntegrity.valid ? 'ÍNTEGRA' : `ROTA (#${gov.vaultIntegrity.brokenAt})`}
            </strong>
          </span>
          <span className="text-border-strong">·</span>
          <span>
            policyHash:{' '}
            <strong className="text-ink">{gov.policy.policyHash.slice(0, 12)}…</strong>
          </span>
          <span className="text-border-strong">·</span>
          <span>
            Clave Ed25519:{' '}
            <strong className="text-ink">{gov.publicKeyFingerprintSha256.slice(0, 10)}…</strong>
          </span>
          <span className="text-border-strong">·</span>
          <span>
            Madurez: <strong className="text-gold">{gov.identityAudit.maturityLevelCurrent}</strong>
          </span>
        </div>

        {/* Tabs */}
        <nav aria-label="Secciones de gobernanza" className="flex flex-wrap gap-1.5 pt-2">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-gold text-obsidian font-semibold'
                    : 'border border-border-hairline bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      {(notice || error) && (
        <div
          role="status"
          className={`flex items-center justify-between gap-4 rounded-md border px-4 py-3 text-xs font-mono ${
            error
              ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'
              : 'border-teal/40 bg-teal/5 text-teal'
          }`}
        >
          <span>{error ?? notice}</span>
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setError(null);
            }}
            className="underline cursor-pointer shrink-0"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* TAB 1: 9 CONTRACTS & RUNTIME SIMULATOR */}
      {tab === 'contratos' && (
        <div className="space-y-8">
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gov.contracts.map((c) => {
              const rep = gov.reputationBySkill[c.id] ?? 0.92;
              const isSelected = c.id === skillId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSkillId(c.id)}
                  className={`text-left rounded-lg border p-4 space-y-3 cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-gold bg-surface-elevated'
                      : 'border-border-hairline bg-surface hover:border-border-strong'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs text-gold">
                        {c.id} · v{c.version} · {c.federationId}
                      </div>
                      <h2 className="font-display text-sm font-semibold text-ink mt-0.5">
                        {c.title}
                      </h2>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-mono shrink-0 ${MATURITY_BADGE[c.maturity]}`}
                    >
                      {c.maturity}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">{c.intent}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-ink-subtle pt-1 border-t border-border-hairline">
                    <span>{c.fusedSkillsCount} skills</span>
                    <span>·</span>
                    <span>Gate &gt; {c.maxAutonomyWithoutGate}</span>
                    <span>·</span>
                    <span className="tabular-nums">Rep {rep.toFixed(2)}</span>
                    <span>·</span>
                    <span>{c.networkPolicy}</span>
                  </div>
                  <div className="text-[11px] font-mono text-ink-subtle truncate">
                    Tools: {c.allowedTools.join(', ')}
                  </div>
                  <div className="text-[10px] font-mono text-ink-subtle truncate">
                    contractHash: {c.contractHash}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Runtime Validator & Autonomy Gatekeeper */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={(e) => void handleEvaluate(e)}
              className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-gold" />
                  <h2 className="font-display text-base font-semibold text-ink">
                    Contract Runtime Validator & Gatekeeper (L0–L5)
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-ink-subtle">POST /api/gov/v1/evaluate</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Paquete contractual</span>
                  <select
                    value={skillId}
                    onChange={(e) => setSkillId(e.target.value as SkillId)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
                  >
                    {gov.contracts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} ({c.federationId})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Herramienta solicitada</span>
                  <select
                    value={requestedTool}
                    onChange={(e) => setRequestedTool(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
                  >
                    {(selectedContract?.allowedTools ?? []).map((tool) => (
                      <option key={tool} value={tool}>
                        {tool}
                      </option>
                    ))}
                    <option value="unauthorized_shell_exec">unauthorized_shell_exec (fuera de contrato)</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Autonomía (L0–L5)</span>
                  <select
                    value={autonomyLevel}
                    onChange={(e) => setAutonomyLevel(e.target.value as AutonomyLevel)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
                  >
                    {(['L0', 'L1', 'L2', 'L3', 'L4', 'L5'] as AutonomyLevel[]).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Riesgo: <strong className="text-ink tabular-nums">{riskScore.toFixed(2)}</strong></span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={riskScore}
                    onChange={(e) => setRiskScore(Number(e.target.value))}
                    className="w-full accent-gold"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Explicabilidad: <strong className="text-ink tabular-nums">{explainabilityScore.toFixed(2)}</strong></span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={explainabilityScore}
                    onChange={(e) => setExplainabilityScore(Number(e.target.value))}
                    className="w-full accent-teal"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Estrategia monetización</span>
                  <select
                    value={monetizationStrategy}
                    onChange={(e) => setMonetizationStrategy(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
                  >
                    <option value="transparent_fairsplit">transparent_fairsplit</option>
                    <option value="fake_urgency">fake_urgency (patrón oscuro)</option>
                    <option value="forced_continuity">forced_continuity (patrón oscuro)</option>
                    <option value="emotional_manipulation">emotional_manipulation (patrón oscuro)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs text-ink-muted">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={containsRawPii} onChange={(e) => setContainsRawPii(e.target.checked)} className="accent-gold" />
                  <span>Contiene PII cruda</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isVoiceCapability} onChange={(e) => setIsVoiceCapability(e.target.checked)} className="accent-gold" />
                  <span>Capacidad voice.generation</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="accent-teal" />
                  <span>Consentimiento otorgado</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={biasFlag} onChange={(e) => setBiasFlag(e.target.checked)} className="accent-gold" />
                  <span>Bandera de sesgo alto</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={externalNetwork} onChange={(e) => setExternalNetwork(e.target.checked)} className="accent-gold" />
                  <span>Red externa saliente</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={killSwitchVerified} onChange={(e) => setKillSwitchVerified(e.target.checked)} className="accent-teal" />
                  <span>Kill switch verificado</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={humanApproved} onChange={(e) => setHumanApproved(e.target.checked)} className="accent-teal" />
                  <span>Pre-aprobado por humano</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">Actor / DID</span>
                  <input value={actorId} onChange={(e) => setActorId(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono" />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">PPP: Provenance</span>
                  <input value={provenance} onChange={(e) => setProvenance(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono" />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">PPP: Place</span>
                  <input value={place} onChange={(e) => setPlace(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono" />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-ink-muted">PPP: Purpose</span>
                  <input value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono" />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted">Resumen de la acción a evaluar</span>
                <textarea
                  rows={2}
                  value={actionSummary}
                  onChange={(e) => setActionSummary(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Scale className="h-3.5 w-3.5" />}
                  <span>Evaluar contrato y sellar tupla</span>
                </button>
                <span className="text-[11px] font-mono text-ink-subtle">
                  PII, voz sin consentimiento o patrones oscuros producen DENIED (HTTP 403).
                </span>
              </div>

              {lastEval && (
                <div className="rounded-md border border-border-strong bg-obsidian p-4 space-y-2 text-xs font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink font-semibold">{lastEval.decisionId}</span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] ${STATUS_BADGE[lastEval.status]}`}>
                      {lastEval.status}
                    </span>
                  </div>
                  <div className="text-ink-muted">
                    {lastEval.skillId} · {lastEval.autonomyLevel} · Coherencia{' '}
                    {lastEval.evidence.coherenceScore} · Rep {lastEval.evidence.reputationScalar} ·{' '}
                    {lastEval.evidence.captureLatencyUs} µs · terminal={lastEval.humanDeltaChain.terminalNode}
                  </div>
                  {lastEval.violations.length > 0 && (
                    <ul className="space-y-1 text-[#F87171] pt-1">
                      {lastEval.violations.map((v, i) => (
                        <li key={i}>• {v}</li>
                      ))}
                    </ul>
                  )}
                  <div className="text-[10px] text-ink-subtle truncate">
                    tupleHash: {lastEval.evidence.tupleHash}
                  </div>
                </div>
              )}
            </form>

            {/* HITL Pending Queue */}
            <div className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-teal" />
                  <h2 className="font-display text-base font-semibold text-ink">
                    Cola HITL (HumanDeltaChain)
                  </h2>
                </div>
                <span className="text-xs font-mono text-gold tabular-nums">
                  {pendingGates.length} pendientes
                </span>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-ink-muted">Justificación firmada para resolución</span>
                <input
                  value={gateRationale}
                  onChange={(e) => setGateRationale(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink"
                />
              </label>

              {pendingGates.length === 0 ? (
                <div className="rounded-md border border-dashed border-border-strong p-6 text-center text-xs text-ink-muted space-y-2">
                  <CheckCircle2 className="h-5 w-5 text-teal mx-auto" />
                  <p>Sin decisiones retenidas en HumanDeltaChain.</p>
                  <p className="text-[11px] text-ink-subtle">
                    Evalúa una tupla en nivel L3+ o con riesgo &gt; 0.70 sin pre-aprobación humana para probar el gate.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                  {pendingGates.map((t) => (
                    <div
                      key={t.decisionId}
                      className="rounded-md border border-gold/40 bg-obsidian p-3.5 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono">
                        <span className="text-ink font-semibold">{t.decisionId}</span>
                        <span className="text-gold">{t.skillId} · {t.autonomyLevel}</span>
                      </div>
                      <p className="text-ink-muted leading-relaxed">{t.evidence.actionSummary}</p>
                      <div className="text-[11px] font-mono text-ink-subtle">
                        Riesgo {t.riskScore.toFixed(2)} · Explicabilidad {t.explainabilityScore.toFixed(2)} · Tool {t.evidence.requestedTool}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResolveGate(t.decisionId, true)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-teal px-3 py-1.5 text-[11px] font-semibold text-obsidian hover:opacity-90 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Aprobar (Ed25519)</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResolveGate(t.decisionId, false)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/50 px-3 py-1.5 text-[11px] font-medium text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Rechazar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: DIGNITY POLICY COMPILER */}
      {tab === 'compilador' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-xs text-gold">
                <FileCode2 className="h-4 w-4" />
                <span>{gov.policy.policyId} · v{gov.policy.version}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Dignity Policy Compiler — Reglas deterministas en ejecución
              </h2>
              <p className="text-xs font-mono text-ink-muted break-all">
                policyHash (SHA-256): {gov.policy.policyHash} · {gov.policy.activeRuleCount} reglas activas
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCompilePolicy()}
              className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft shrink-0 cursor-pointer"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
              <span>Recompilar política</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draftRules.map((rule, idx) => (
              <div
                key={rule.id}
                className={`rounded-lg border p-4 space-y-2.5 ${
                  rule.enabled ? 'border-border-strong bg-surface' : 'border-border-hairline bg-obsidian/60 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDraftRules((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, enabled: checked } : r))
                        );
                      }}
                      className="mt-0.5 accent-teal"
                    />
                    <div>
                      <div className="text-sm font-medium text-ink">{rule.label}</div>
                      <div className="text-[11px] font-mono text-ink-subtle">
                        {rule.id} · {rule.conditionType}
                      </div>
                    </div>
                  </label>
                  {rule.conditionType === 'custom_keyword_block' && (
                    <button
                      type="button"
                      onClick={() => setDraftRules((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-ink-subtle hover:text-[#F87171] cursor-pointer"
                      aria-label={`Eliminar regla ${rule.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-ink-muted">{rule.description}</p>
                {typeof rule.threshold === 'number' && (
                  <label className="flex items-center justify-between gap-3 text-xs font-mono text-ink-muted pt-1">
                    <span>Umbral: <strong className="text-ink tabular-nums">{rule.threshold.toFixed(2)}</strong></span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={rule.threshold}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setDraftRules((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, threshold: v } : r))
                        );
                      }}
                      className="w-40 accent-gold"
                    />
                  </label>
                )}
                {rule.keyword && (
                  <div className="text-[11px] font-mono text-gold">
                    Palabra clave bloqueada: «{rule.keyword}»
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-ink">
              Agregar regla personalizada (custom_keyword_block)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                placeholder="Etiqueta de la regla"
                value={newRuleLabel}
                onChange={(e) => setNewRuleLabel(e.target.value)}
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
              />
              <input
                placeholder="Palabra clave a bloquear (ej. spam_emocional)"
                value={newRuleKeyword}
                onChange={(e) => setNewRuleKeyword(e.target.value)}
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono"
              />
              <button
                type="button"
                onClick={handleAddCustomRule}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-gold/50 bg-gold/10 px-4 py-2 text-xs font-medium text-gold hover:bg-gold/20 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Añadir al borrador</span>
              </button>
            </div>
            <p className="text-[11px] text-ink-subtle">
              Pulsa «Recompilar política» después de añadir o modificar reglas para actualizar el SHA-256 policyHash que sella las próximas tuplas.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: FORENSIC VAULT (TUPLES) */}
      {tab === 'boveda' && (
        <div className="space-y-6">
          <div
            className={`rounded-lg border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
              gov.vaultIntegrity.valid
                ? 'border-teal/40 bg-teal/5'
                : 'border-[#DC2626]/50 bg-[#DC2626]/10'
            }`}
          >
            <div className="flex items-start gap-3">
              {gov.vaultIntegrity.valid ? (
                <ShieldCheck className="h-5 w-5 text-teal shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className={`font-display text-sm font-semibold ${gov.vaultIntegrity.valid ? 'text-teal' : 'text-[#F87171]'}`}>
                  {gov.vaultIntegrity.valid ? 'Cadena de tuplas verificada' : 'Ruptura de integridad detectada'}
                </div>
                <p className="text-xs font-mono text-ink-muted">{gov.vaultIntegrity.reason}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleTamper()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/50 bg-obsidian px-3 py-2 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Simular alteración</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetVault()}
                className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reiniciar bóveda (demo)</span>
              </button>
              <a
                href={governanceApi.exportUrl()}
                className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Exportar JSON</span>
              </a>
            </div>
          </div>

          {auditReport && (
            <div className="rounded-lg border border-border-strong bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Dictamen forense de 8 pasos · {auditReport.decisionId}
                </h3>
                <span className={`font-mono text-xs ${auditReport.allPassed ? 'text-teal' : 'text-[#F87171]'}`}>
                  {auditReport.allPassed ? '8/8 VERIFICADOS' : 'FALLO DETECTADO'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(auditReport.steps ?? []).map((s) => (
                  <div
                    key={s.step}
                    className={`rounded border px-3 py-2 text-xs ${
                      s.pass ? 'border-teal/30 bg-obsidian' : 'border-[#DC2626]/50 bg-[#DC2626]/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-medium text-ink">
                      {s.pass ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-[#F87171] shrink-0" />
                      )}
                      <span>{s.step}. {s.label}</span>
                    </div>
                    <div className="text-[11px] font-mono text-ink-muted mt-1 break-all">{s.detail}</div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-ink-subtle">
                Nota de honestidad epistémica: el paso 7 verifica un commitment SHA-256 con sal para disclosure selectivo local; no afirma circuitos SNARK/ZK-STARK externos.
              </p>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-3">Tupla / Skill</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Coherencia / Rep</th>
                  <th className="px-4 py-3">Latencia</th>
                  <th className="px-4 py-3">PPP & HumanDeltaChain</th>
                  <th className="px-4 py-3">tupleHash</th>
                  <th className="px-4 py-3 text-right">Auditoría</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {gov.tuples.map((t) => {
                  const showCommit = selectedCommitmentId === t.decisionId;
                  return (
                    <tr key={t.decisionId} className="hover:bg-surface-elevated/50 align-top">
                      <td className="px-4 py-3 font-mono whitespace-nowrap">
                        <div className="text-ink font-semibold">{t.decisionId}</div>
                        <div className="text-[11px] text-gold">{t.skillId} · {t.autonomyLevel}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-mono ${STATUS_BADGE[t.status]}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap text-ink-muted">
                        <div>Coh: {t.evidence.coherenceScore.toFixed(3)}</div>
                        <div>Rep: {t.evidence.reputationScalar.toFixed(3)}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap text-teal">
                        {t.evidence.captureLatencyUs} µs
                      </td>
                      <td className="px-4 py-3 text-[11px] text-ink-muted max-w-[260px]">
                        <div className="truncate">{t.evidence.ppp.provenance} · {t.evidence.ppp.place}</div>
                        <div className="font-mono text-ink-subtle mt-0.5">
                          {t.humanDeltaChain.terminalNode}
                          {t.humanDeltaChain.approverId ? ` (${t.humanDeltaChain.approverId})` : ''}
                        </div>
                        {showCommit && (
                          <div className="mt-2 rounded border border-border-hairline bg-obsidian p-2 font-mono text-[10px] break-all text-teal">
                            SHA-256 salted commitment: {t.evidence.disclosureCommitmentSha256}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-subtle whitespace-nowrap">
                        <div>{t.evidence.tupleHash.slice(0, 14)}…</div>
                        <button
                          type="button"
                          onClick={() => setSelectedCommitmentId(showCommit ? null : t.decisionId)}
                          className="text-[10px] text-gold underline cursor-pointer mt-0.5"
                        >
                          {showCommit ? 'Ocultar commitment' : 'Ver commitment'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAudit(t.decisionId)}
                          className="rounded-md border border-border-strong bg-obsidian px-2.5 py-1.5 text-[11px] font-medium text-ink hover:border-gold hover:text-gold cursor-pointer"
                        >
                          Auditar (8 pasos)
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CREATOR SOVEREIGN PASSPORT & FAIRSPLIT */}
      {tab === 'pasaporte' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Passports */}
          <section className="lg:col-span-7 space-y-5">
            <form
              onSubmit={(e) => void handleIssuePassport(e)}
              className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
                <Fingerprint className="h-4 w-4 text-teal" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Emitir Pasaporte Soberano del Creador (DID + Ed25519)
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Nombre del titular"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <input
                  placeholder="Alias / firma editorial"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <input
                  placeholder="Territorio"
                  value={territory}
                  onChange={(e) => setTerritory(e.target.value)}
                  className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-md bg-teal px-4 py-2 text-xs font-semibold text-obsidian hover:opacity-90 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Emitir DID firmado</span>
              </button>
            </form>

            <div className="space-y-4">
              {gov.passports.map((p) => (
                <div
                  key={p.did}
                  className={`rounded-lg border p-5 space-y-3 ${
                    p.revoked ? 'border-[#DC2626]/50 bg-[#DC2626]/5' : 'border-border-hairline bg-surface'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-sm font-semibold text-ink">
                        {p.holderName} <span className="text-ink-muted font-normal">({p.alias})</span>
                      </div>
                      <div className="font-mono text-xs text-teal mt-0.5">{p.did}</div>
                      <div className="text-[11px] text-ink-subtle mt-0.5">
                        {p.territory} · Reputación {p.reputationScore.toFixed(2)} · hash {p.credentialHashSha256.slice(0, 12)}…
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleConsent(p.did, { revoked: !p.revoked })}
                      className={`rounded-md border px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
                        p.revoked
                          ? 'border-teal/50 text-teal hover:bg-teal/10'
                          : 'border-[#DC2626]/50 text-[#F87171] hover:bg-[#DC2626]/10'
                      }`}
                    >
                      {p.revoked ? 'Restaurar DID' : 'Revocar DID'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border-hairline">
                    {CONSENT_LABELS.map(({ key, label }) => {
                      const val = p.consents[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleConsent(p.did, { [key]: !val })}
                          className={`rounded border px-2.5 py-2 text-left text-[11px] cursor-pointer transition-colors ${
                            val
                              ? 'border-teal/40 bg-teal/10 text-teal'
                              : 'border-border-hairline bg-obsidian text-ink-subtle hover:text-ink'
                          }`}
                        >
                          <div className="font-medium">{label}</div>
                          <div className="font-mono text-[10px] mt-0.5">{val ? 'AUTORIZADO' : 'DENEGADO'}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* FairSplit */}
          <section className="lg:col-span-5 space-y-5">
            <div className="rounded-lg border border-gold/40 bg-surface p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
                <Coins className="h-4 w-4 text-gold" />
                <h2 className="font-display text-base font-semibold text-ink">
                  FairSplit Engine (75/25)
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="rounded border border-border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-ink-subtle">Distribuido</div>
                  <div className="text-ink font-semibold tabular-nums mt-0.5">
                    ${gov.fairsplitTotals.totalDistributedMxn.toLocaleString('es-MX')}
                  </div>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-ink-subtle">Para creador</div>
                  <div className="text-teal font-semibold tabular-nums mt-0.5">
                    ${gov.fairsplitTotals.totalCreatorMxn.toLocaleString('es-MX')}
                  </div>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-ink-subtle">Retención</div>
                  <div className="text-gold font-semibold tabular-nums mt-0.5">
                    {gov.fairsplitTotals.retentionPct}%
                  </div>
                </div>
              </div>

              <form onSubmit={(e) => void handleRecordFairSplit(e)} className="space-y-3">
                <input
                  required
                  placeholder="Título del proyecto o licencia"
                  value={fsTitle}
                  onChange={(e) => setFsTitle(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-ink-muted">Total MXN</span>
                    <input
                      type="number"
                      min={1}
                      value={fsTotal}
                      onChange={(e) => setFsTotal(Number(e.target.value))}
                      className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-ink-muted">% Creador (50–95%)</span>
                    <input
                      type="number"
                      min={50}
                      max={95}
                      value={fsPct}
                      onChange={(e) => setFsPct(Number(e.target.value))}
                      className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono tabular-nums"
                    />
                  </label>
                </div>
                <select
                  value={fsDid}
                  onChange={(e) => setFsDid(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
                >
                  {gov.passports.map((p) => (
                    <option key={p.did} value={p.did}>
                      {p.alias} ({p.did})
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Nota de distribución (opcional)"
                  value={fsNote}
                  onChange={(e) => setFsNote(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>Registrar reparto y sellar EOCT</span>
                </button>
              </form>
            </div>

            <div className="space-y-2.5">
              {gov.fairsplit.map((f) => (
                <div key={f.id} className="rounded-lg border border-border-hairline bg-surface p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink">{f.projectTitle}</span>
                    <span className="font-mono text-gold tabular-nums">{f.creatorPct}/{f.infraPct}</span>
                  </div>
                  <div className="font-mono text-ink-muted tabular-nums">
                    Total ${f.totalMxn.toLocaleString('es-MX')} MXN · Creador ${f.creatorAmountMxn.toLocaleString('es-MX')} · Infra ${f.infraAmountMxn.toLocaleString('es-MX')}
                  </div>
                  <div className="font-mono text-[10px] text-ink-subtle truncate">
                    EOCT {f.eoctId} · recibo {f.receiptHashSha256.slice(0, 14)}…
                    {f.msrEntryId ? (
                      <span className="text-teal"> · MSR {f.msrEntryId}</span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: IDENTITY, REPO GAPS, SIGNED RELEASE & EOCT */}
      {tab === 'identidad' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Canonical Identity Audit */}
            <section className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
                <Fingerprint className="h-4 w-4 text-gold" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Auditoría de Identidad Canónica (Fase 0)
                </h2>
              </div>
              <div className="rounded-md border border-teal/40 bg-teal/5 p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-teal">Verificación ORCID API en vivo resuelta</div>
                <div className="font-mono text-ink">
                  Canónico (HTTP 200 · Zenodo, Figshare, ORCID): <strong>{gov.identityAudit.canonicalOrcid}</strong>
                </div>
                <div className="font-mono text-[#F87171]">
                  Registro alterno descartado: <strong>{gov.identityAudit.flaggedDiscrepancy}</strong>
                </div>
                <p className="text-[11px] text-ink-muted">
                  Confirmado vía pub.orcid.org: 1535 no existe (404). Aun así conviene unificar cualquier documento externo que aún lo cite.
                </p>
              </div>
              <div className="text-xs font-mono text-ink-muted">
                ISNI declarado: <strong className="text-ink">{gov.identityAudit.declaredIsni}</strong>{' '}
                <span className="text-ink-subtle">({gov.identityAudit.isniStatus})</span>
              </div>
              <ul className="divide-y divide-border-hairline text-xs">
                {gov.identityAudit.aliases.map((a) => (
                  <li key={a.name} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-ink font-medium">{a.name}</span>
                    <span className="text-ink-subtle text-right">{a.role}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Local Ed25519 Signed Release Manifest */}
            <section className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-teal" />
                  <h2 className="font-display text-base font-semibold text-ink">
                    Manifest de Release Firmado (Ed25519)
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignRelease()}
                  className="rounded-md bg-teal px-3 py-1.5 text-xs font-semibold text-obsidian hover:opacity-90 cursor-pointer"
                >
                  Firmar Release Local (Ed25519)
                </button>
              </div>

              {gov.signedRelease ? (
                <div className="rounded-md border border-teal/40 bg-obsidian p-4 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink font-semibold">{gov.signedRelease.releaseId}</span>
                    <span className="text-teal">{gov.signedRelease.status}</span>
                  </div>
                  <div className="text-ink-muted">
                    Versión {gov.signedRelease.version} · {gov.signedRelease.contractsCount} contratos
                  </div>
                  <div className="text-[11px] text-ink-subtle break-all">
                    manifestHash: {gov.signedRelease.manifestHashSha256}
                  </div>
                  <div className="text-[11px] text-ink-subtle break-all">
                    signatureEd25519: {gov.signedRelease.signatureEd25519B64.slice(0, 64)}…
                  </div>
                  <p className="font-sans text-[11px] text-gold pt-1">{gov.signedRelease.note}</p>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-border-strong p-6 text-center text-xs text-ink-muted">
                  Estado actual: <span className="font-mono text-gold">UNSIGNED_RELEASE_PENDING</span>. Pulsa el botón para generar un manifest firmado localmente con Ed25519 sobre los 9 contratos y el policyHash.
                </div>
              )}
            </section>
          </div>

          {/* 9 Repo Gaps */}
          <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-border-hairline flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">
                9 Brechas diagnosticadas en tamv-creator-intelligence
              </h2>
              <span className="text-[11px] font-mono text-ink-subtle">Seguimiento honesto</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">Brecha</th>
                  <th className="px-4 py-2.5">Evidencia en el repositorio</th>
                  <th className="px-4 py-2.5">Estado actual aquí</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {REPO_GAPS.map((g) => (
                  <tr key={g.gap}>
                    <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">{g.gap}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{g.evidence}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-gold whitespace-nowrap">{g.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* EOCT Explorer */}
          <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-border-hairline flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-ink">
                Explorador EOCT — Eventos Ontológicos Canónicos Trazables
              </h2>
              <span className="text-xs font-mono text-teal tabular-nums">{gov.totalEoct} eventos</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">EOCT ID</th>
                  <th className="px-4 py-2.5">Fed · Tipo</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Resumen</th>
                  <th className="px-4 py-2.5">Hash encadenado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {gov.eoct.map((e) => (
                  <tr key={e.eoctId}>
                    <td className="px-4 py-2.5 font-mono text-ink whitespace-nowrap">{e.eoctId}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-gold whitespace-nowrap">
                      {e.federationId} · {e.eventType}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-teal whitespace-nowrap">{e.actorDid}</td>
                    <td className="px-4 py-2.5 text-ink-muted">{e.summary}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-subtle whitespace-nowrap">
                      {e.hash.slice(0, 14)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB 6: LIVE PUBLIC WEB RESEARCH */}
      {tab === 'redlive' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-xs text-teal">
                <Globe className="h-4 w-4" />
                <span>Consulta real en vivo · ORCID · GitHub · Zenodo · Portales</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Red Pública Verificada de TAMV Online Network
              </h2>
              <p className="text-xs text-ink-muted">
                {liveResearch
                  ? `Última consulta: ${new Date(liveResearch.fetchedAt).toLocaleString('es-MX')} ${liveResearch.fromCache ? '(caché 5 min)' : '(en vivo)'}`
                  : 'Consultando APIs públicas oficiales...'}
              </p>
            </div>
            <button
              type="button"
              disabled={researchLoading}
              onClick={() => void loadLiveResearch(true)}
              className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${researchLoading ? 'animate-spin' : ''}`} />
              <span>Reconsultar APIs públicas</span>
            </button>
          </div>

          {researchLoading && !liveResearch ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-ink-muted">
              <Loader2 className="h-6 w-6 animate-spin text-gold" />
              <p className="text-xs font-mono">Consultando ORCID, GitHub, Zenodo y portales oficiales...</p>
            </div>
          ) : liveResearch ? (
            <div className="space-y-6">
              {/* Summary notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-lg border border-teal/40 bg-surface p-4 space-y-1">
                  <div className="text-[11px] font-mono text-ink-subtle">ORCID 0009-0008-5050-1539</div>
                  <div className="font-display text-2xl font-bold text-teal tabular-nums">
                    HTTP {liveResearch.orcid.canonicalStatus ?? 'ERR'}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {liveResearch.orcid.worksCount} obras · Loop {liveResearch.orcid.loopId ?? 'N/A'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#DC2626]/40 bg-surface p-4 space-y-1">
                  <div className="text-[11px] font-mono text-ink-subtle">ORCID 0009-0008-5050-1535</div>
                  <div className="font-display text-2xl font-bold text-[#F87171] tabular-nums">
                    HTTP {liveResearch.orcid.discrepancyStatus ?? 'ERR'}
                  </div>
                  <div className="text-xs text-ink-muted">Descartado (inexistente en ORCID)</div>
                </div>
                <div className="rounded-lg border border-gold/40 bg-surface p-4 space-y-1">
                  <div className="text-[11px] font-mono text-ink-subtle">GitHub Público Total</div>
                  <div className="font-display text-2xl font-bold text-gold tabular-nums">
                    {liveResearch.github.totalPublicRepos}
                  </div>
                  <div className="text-xs text-ink-muted">
                    OsoPanda1 ({liveResearch.github.osoPanda1.publicRepos}) + Anubis ({liveResearch.github.anubisVillasenor1.publicRepos})
                  </div>
                </div>
                <div className="rounded-lg border border-border-strong bg-surface p-4 space-y-1">
                  <div className="text-[11px] font-mono text-ink-subtle">Zenodo DOIs filtrados</div>
                  <div className="font-display text-2xl font-bold text-ink tabular-nums">
                    {liveResearch.zenodo.records.length}
                  </div>
                  <div className="text-xs text-ink-muted">
                    Portales OK: {liveResearch.portals.filter((p) => p.ok).length}/{liveResearch.portals.length}
                  </div>
                </div>
              </div>

              <ul className="rounded-lg border border-border-hairline bg-surface p-4 space-y-1.5 text-xs text-ink-muted">
                {liveResearch.realIntegrationNotes.map((n, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-gold font-mono">•</span>
                    <span>{n}</span>
                  </li>
                ))}
              </ul>

              {/* Portal Health Checks */}
              <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
                <div className="px-5 py-3.5 border-b border-border-hairline flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-ink">
                    Estado real en vivo de portales oficiales y despliegues
                  </h3>
                  <span className="text-[11px] font-mono text-ink-subtle">Sondeo HEAD</span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                    <tr>
                      <th className="px-4 py-2.5">Portal</th>
                      <th className="px-4 py-2.5">Estado</th>
                      <th className="px-4 py-2.5">Latencia</th>
                      <th className="px-4 py-2.5">Nota</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {liveResearch.portals.map((p) => (
                      <tr key={p.url}>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-ink hover:text-gold transition-colors"
                          >
                            <span>{p.name}</span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                          <div className="text-[10px] font-mono text-ink-subtle">{p.url}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] ${
                              p.ok
                                ? 'border-teal/40 bg-teal/10 text-teal'
                                : 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'
                            }`}
                          >
                            {p.status ? `HTTP ${p.status}` : 'SIN DNS/RED'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-ink-muted whitespace-nowrap">
                          {p.latencyMs} ms
                        </td>
                        <td className="px-4 py-2.5 text-ink-muted">{p.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Zenodo Authentic DOIs */}
                <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
                  <div className="px-5 py-3.5 border-b border-border-hairline flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-ink">
                      Registros Zenodo verificados (sin falsos positivos)
                    </h3>
                    <span className="text-[11px] font-mono text-teal tabular-nums">
                      {liveResearch.zenodo.records.length} DOIs
                    </span>
                  </div>
                  <div className="divide-y divide-border-hairline max-h-[420px] overflow-y-auto">
                    {liveResearch.zenodo.records.map((rec) => (
                      <div key={rec.doi} className="px-4 py-3 text-xs space-y-1">
                        <a
                          href={rec.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-ink hover:text-gold transition-colors inline-flex items-start gap-1"
                        >
                          <span>{rec.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 mt-0.5 opacity-60" />
                        </a>
                        <div className="font-mono text-[11px] text-ink-subtle">
                          {rec.doi} · {rec.publicationDate}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* GitHub Merged Recent Repos */}
                <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
                  <div className="px-5 py-3.5 border-b border-border-hairline flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-ink">
                      Repositorios recientes (OsoPanda1 + AnubisVillasenor1)
                    </h3>
                    <span className="text-[11px] font-mono text-gold tabular-nums">
                      Top {liveResearch.github.featuredRepos.length}
                    </span>
                  </div>
                  <div className="divide-y divide-border-hairline max-h-[420px] overflow-y-auto">
                    {liveResearch.github.featuredRepos.map((r) => (
                      <div key={`${r.owner}/${r.name}`} className="px-4 py-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={r.htmlUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono font-medium text-ink hover:text-teal transition-colors inline-flex items-center gap-1"
                          >
                            <span>{r.owner}/{r.name}</span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                          <span className="font-mono text-[10px] text-ink-subtle whitespace-nowrap">
                            {r.language || 'docs'} · {r.updatedAt}
                          </span>
                        </div>
                        {r.description && <p className="text-[11px] text-ink-muted line-clamp-2">{r.description}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 7: BLUEPRINT V0–V5, PHASES 0–4, 18 KPIs & 13 RISKS */}
      {tab === 'blueprint' && (
        <div className="space-y-8">
          {/* Maturity Ladder */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-gold" />
              <h2 className="font-display text-lg font-semibold text-ink">
                Escalera de madurez verificable (V0–V5)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MATURITY_LADDER.map((m) => (
                <div
                  key={m.level}
                  className={`rounded-lg border p-4 space-y-2 ${
                    m.active
                      ? 'border-gold bg-surface-elevated'
                      : m.reached
                        ? 'border-teal/35 bg-surface'
                        : 'border-border-hairline bg-obsidian/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-ink">
                      {m.level} · {m.name}
                    </span>
                    <span
                      className={`font-mono text-[10px] rounded border px-2 py-0.5 ${
                        m.active
                          ? 'border-gold bg-gold/10 text-gold'
                          : m.reached
                            ? 'border-teal/40 text-teal'
                            : 'border-border-hairline text-ink-subtle'
                      }`}
                    >
                      {m.active ? 'ACTUAL (V3_LOCAL)' : m.reached ? 'CUBIERTO LOCAL' : 'OBJETIVO'}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">{m.characteristic}</p>
                  <p className="text-[11px] font-mono text-ink-subtle">{m.evidence}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Phases 0-4 */}
          <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-border-hairline">
              <h2 className="font-display text-base font-semibold text-ink">Hoja de ruta unificada · Fases 0–4</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-3">Fase</th>
                  <th className="px-4 py-3">Horizonte</th>
                  <th className="px-4 py-3">Entregables</th>
                  <th className="px-4 py-3">Criterio de salida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {PHASES.map((p) => (
                  <tr key={p.phase} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold text-gold">{p.phase}</div>
                      <div className="text-ink">{p.title}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-ink-muted whitespace-nowrap">{p.horizon}</td>
                    <td className="px-4 py-3 text-ink-muted leading-relaxed">{p.deliverables}</td>
                    <td className="px-4 py-3 text-teal">{p.exit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* 18 KPIs & 13 Risks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
              <div className="px-5 py-4 border-b border-border-hairline">
                <h2 className="font-display text-base font-semibold text-ink">18 KPIs unificados</h2>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                  <tr>
                    <th className="px-4 py-2.5">Dimensión</th>
                    <th className="px-4 py-2.5">Métrica</th>
                    <th className="px-4 py-2.5">Meta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {KPIS.map(([dim, metric, target]) => (
                    <tr key={metric}>
                      <td className="px-4 py-2 font-mono text-[11px] text-gold whitespace-nowrap">{dim}</td>
                      <td className="px-4 py-2 text-ink-muted">{metric}</td>
                      <td className="px-4 py-2 font-mono text-[11px] text-teal whitespace-nowrap">{target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
              <div className="px-5 py-4 border-b border-border-hairline">
                <h2 className="font-display text-base font-semibold text-ink">13 Riesgos unificados y mitigaciones</h2>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                  <tr>
                    <th className="px-4 py-2.5">Riesgo</th>
                    <th className="px-4 py-2.5">Origen</th>
                    <th className="px-4 py-2.5">Mitigación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {RISKS.map(([risk, origin, mitigation]) => (
                    <tr key={risk} className="align-top">
                      <td className="px-4 py-2 font-medium text-ink">{risk}</td>
                      <td className="px-4 py-2 text-ink-subtle">{origin}</td>
                      <td className="px-4 py-2 text-teal">{mitigation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
