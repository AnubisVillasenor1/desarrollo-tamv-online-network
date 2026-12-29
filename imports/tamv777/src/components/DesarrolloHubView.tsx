import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coins,
  Copy,
  Database,
  ExternalLink,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sigma,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  desarrolloApi,
  type ClaimLedgerEntry,
  type DesarrolloSnapshot,
  type PatVerificationResult,
  type QuarantineEvalResult,
} from '../lib/desarrolloApi';
import type { LiveKernelState } from '../lib/runtimeApi';
import type { LiveNavSection } from './TopBar';

interface DesarrolloHubViewProps {
  onKernelUpdate: (next: LiveKernelState) => void;
  onNavigate: (section: LiveNavSection) => void;
}

type HubTab = 'resumen' | 'claims' | 'modulos' | 'hcu' | 'quarantine' | 'msr';

const TABS: { id: HubTab; label: string }[] = [
  { id: 'resumen', label: 'Matriz Real (61 funcs)' },
  { id: 'claims', label: 'Claim Ledger (v1)' },
  { id: 'modulos', label: 'Grupos, Módulos & 41 Skills' },
  { id: 'hcu', label: 'Grafo HCU (21 Átomos)' },
  { id: 'quarantine', label: 'Quarantine & PAT Math' },
  { id: 'msr', label: 'MSR Fiat Ledger (0.3.0)' },
];

const LEVEL_BADGE: Record<string, string> = {
  e2e: 'border-teal/40 bg-teal/10 text-teal',
  tested: 'border-gold/40 bg-gold/10 text-gold',
  external: 'border-border-strong bg-surface-elevated text-ink',
  partial: 'border-gold/30 bg-obsidian text-gold',
  missing: 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]',
};

export function DesarrolloHubView({ onKernelUpdate, onNavigate }: DesarrolloHubViewProps) {
  const [tab, setTab] = useState<HubTab>('resumen');
  const [hub, setHub] = useState<DesarrolloSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [skillQuery, setSkillQuery] = useState('');
  const [hcuDomain, setHcuDomain] = useState<string>('all');

  // Claim Ledger form
  const [claimId, setClaimId] = useState('claim:desarrollo-merge-2026');
  const [claimText, setClaimText] = useState('');
  const [claimStatus, setClaimStatus] = useState<ClaimLedgerEntry['status']>('implemented');
  const [sourceLocator, setSourceLocator] = useState('https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network');
  const [sourcePassage, setSourcePassage] = useState('');
  const [contraryNote, setContraryNote] = useState('');
  const [claimOwner, setClaimOwner] = useState('TAMV OS Hub');

  // PAT & Quarantine state
  const [patResult, setPatResult] = useState<PatVerificationResult | null>(null);
  const [qAuthor, setQAuthor] = useState('TAMV Agent <agent@tamv.local>');
  const [qPath, setQPath] = useState('services/isabella/kernel.ts');
  const [qSnippet, setQSnippet] = useState('const apiKey = "sk_live_demo"; eval(input);');
  const [qResult, setQResult] = useState<QuarantineEvalResult | null>(null);

  // MSR Fiat form
  const [msrCurrency, setMsrCurrency] = useState<'MXN' | 'USD' | 'EUR'>('MXN');
  const [msrDesc, setMsrDesc] = useState('');
  const [msrRef, setMsrRef] = useState('PILOT-MSR-002');
  const [msrAmount, setMsrAmount] = useState(8000);
  const [msrCreatorPct, setMsrCreatorPct] = useState(75);

  const loadHub = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await desarrolloApi.getState();
      setHub(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el Hub Unificado TAMV.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHub();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setError(null);
  };

  const areas = useMemo(
    () => (hub ? [...new Set(hub.functionalStatus.functions.map((f) => f.area))] : []),
    [hub]
  );

  const filteredFunctions = useMemo(() => {
    if (!hub) return [];
    return hub.functionalStatus.functions.filter((f) => {
      if (levelFilter !== 'all' && f.level !== levelFilter) return false;
      if (areaFilter !== 'all' && f.area !== areaFilter) return false;
      return true;
    });
  }, [hub, levelFilter, areaFilter]);

  const filteredSkills = useMemo(() => {
    if (!hub) return [];
    const q = skillQuery.trim().toLowerCase();
    if (!q) return hub.skills;
    return hub.skills.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.contractId.toLowerCase().includes(q) ||
        s.federationId.toLowerCase().includes(q)
    );
  }, [hub, skillQuery]);

  const filteredAtoms = useMemo(() => {
    if (!hub) return [];
    if (hcuDomain === 'all') return hub.hcuModel.atoms;
    return hub.hcuModel.atoms.filter((a) => a.domainId === hcuDomain);
  }, [hub, hcuDomain]);

  const handleCopyCitation = () => {
    if (!hub) return;
    const text = `Castillo Trejo, E. O. (ORCID ${hub.citation.orcid}). ${hub.citation.title}. ${hub.citation.repositoryCode} (Apache-2.0).`;
    void navigator.clipboard?.writeText(text);
    flash('Cita CITATION.cff copiada al portapapeles.');
  };

  const handleAddClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await desarrolloApi.addClaim({
        claimId,
        claim: claimText,
        status: claimStatus,
        sourceLocator,
        sourcePassage,
        contraryNote,
        owner: claimOwner,
        tags: ['desarrollo-tamv', claimStatus],
      });
      setHub(res.hub);
      onKernelUpdate(res.state);
      setClaimId(`claim:evidencia-${Date.now().toString(36)}`);
      setClaimText('');
      setSourcePassage('');
      setContraryNote('');
      flash(`Afirmación ${res.entry.claimId} validada contra tamv.claim-ledger.entry.v1 y sellada en BookPI.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la afirmación.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPat = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await desarrolloApi.verifyPat();
      setPatResult(res.result);
      onKernelUpdate(res.state);
      flash(
        `Verificación PAT completada: ${res.result.allPassed ? '3/3 PASS' : 'FALLO'} (ridge maxErr=${res.result.ridge.maxAbsError}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo verificar vectores PAT.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuarantineEval = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await desarrolloApi.evaluateQuarantine({
        author: qAuthor,
        filePath: qPath,
        snippet: qSnippet,
      });
      setQResult(res.result);
      onKernelUpdate(res.state);
      flash(`Quarantine gate ejecutado: ${res.result.verdict} (recibo BookPI emitido).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo evaluar cuarentena.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordMsr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msrDesc.trim() || msrAmount <= 0) return;
    const creatorAmt = Number(((msrAmount * msrCreatorPct) / 100).toFixed(2));
    const infraAmt = Number((msrAmount - creatorAmt).toFixed(2));
    setBusy(true);
    setError(null);
    try {
      const res = await desarrolloApi.recordMsr({
        currency: msrCurrency,
        description: msrDesc.trim(),
        reference: msrRef.trim() || 'MSR-MANUAL',
        postings: [
          { account: `caja:ingresos_piloto_${msrCurrency.toLowerCase()}`, debit: Number(msrAmount), credit: 0 },
          { account: `creador:participacion_${msrCurrency.toLowerCase()}`, debit: 0, credit: creatorAmt },
          { account: `infraestructura:tamv_${msrCurrency.toLowerCase()}`, debit: 0, credit: infraAmt },
        ],
      });
      setHub(res.hub);
      onKernelUpdate(res.state);
      setMsrDesc('');
      flash(`Asiento MSR ${res.entry.entryId} balanceado (${msrCurrency} ${res.entry.totalDebit.toLocaleString('es-MX')}) y sellado en BookPI.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar asiento MSR.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !hub) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Fusionando artefactos de desarrollo-tamv-online-network...</p>
      </div>
    );
  }

  if (!hub) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-ink">Hub Unificado no disponible</h1>
        <p className="text-sm text-[#F87171]">{error ?? 'Respuesta vacía del servidor.'}</p>
        <button
          type="button"
          onClick={() => void loadHub()}
          className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian cursor-pointer"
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
              Fusión Canónica · AnubisVillasenor1/desarrollo-tamv-online-network (Apache-2.0)
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
              Hub Unificado TAMV Online Network
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Integra directamente los artefactos verificados del repositorio principal sin duplicar un segundo
              runtime Next.js: matriz de 61 funciones, 540 mejoras / 180 controles, Claim Ledger v1, 7 grupos
              F1–F7 (proposal-only), 41 skills mapeadas a GovernSpec, grafo HCU de 21 átomos, Quarantine Gate,
              verificador matemático PAT y libro contable fiat MSR 0.3.0 conectado a BookPI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCitation}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copiar CITATION.cff</span>
            </button>
            <a
              href={hub.sourceRepo}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline bg-surface px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:border-border-strong"
            >
              <span>Ver repo fuente</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Interconnect quick links & KPI strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-ink-muted pt-1">
          <span>Controles maestro: <strong className="text-teal tabular-nums">{hub.controlEvidence.counts.improvements}/{hub.controlEvidence.counts.controls}</strong></span>
          <span className="text-border-strong">·</span>
          <span>ISRK/SSAC: <strong className="text-teal tabular-nums">{hub.isrkPhase4.pass}/{hub.isrkPhase4.total}</strong></span>
          <span className="text-border-strong">·</span>
          <span>Skills mapeadas: <strong className="text-gold tabular-nums">{hub.skillsCount}</strong></span>
          <span className="text-border-strong">·</span>
          <span>Claims v1: <strong className="text-ink tabular-nums">{hub.claims.length}</strong></span>
          <span className="text-border-strong">·</span>
          <span>Átomos HCU: <strong className="text-ink tabular-nums">{hub.hcuModel.atoms.length}</strong></span>
          <span className="text-border-strong">·</span>
          <button type="button" onClick={() => onNavigate('gobernanza')} className="inline-flex items-center gap-1 text-gold hover:underline cursor-pointer">
            <span>Abrir Gobernanza</span><ArrowRight className="h-3 w-3" />
          </button>
          <button type="button" onClick={() => onNavigate('federacion')} className="inline-flex items-center gap-1 text-teal hover:underline cursor-pointer">
            <span>Ver 3D F1–F7</span><ArrowRight className="h-3 w-3" />
          </button>
          <button type="button" onClick={() => onNavigate('auditoria')} className="inline-flex items-center gap-1 text-ink hover:underline cursor-pointer">
            <span>Auditoría GitHub</span><ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {/* Tabs */}
        <nav aria-label="Secciones del Hub TAMV" className="flex flex-wrap gap-1.5 pt-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-gold text-obsidian font-semibold'
                  : 'border border-border-hairline bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
              }`}
            >
              {t.label}
            </button>
          ))}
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

      {/* TAB 1: RESUMEN & FUNCTIONAL MATRIX */}
      {tab === 'resumen' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-teal/40 bg-surface p-4 space-y-1">
              <div className="text-[11px] font-mono text-ink-subtle">Catálogo Maestro (18 dominios)</div>
              <div className="font-display text-2xl font-bold text-teal tabular-nums">
                {hub.controlEvidence.counts.improvements} mejoras
              </div>
              <div className="text-xs font-mono text-ink-muted">
                {hub.controlEvidence.counts.controls} controles · {hub.controlEvidence.counts.failures} fallos · {hub.controlEvidence.counts.secretLeaks} fugas
              </div>
            </div>
            <div className="rounded-lg border border-gold/40 bg-surface p-4 space-y-1">
              <div className="text-[11px] font-mono text-ink-subtle">ISRK Fase 4 (SSAC)</div>
              <div className="font-display text-2xl font-bold text-gold tabular-nums">
                {hub.isrkPhase4.pass}/{hub.isrkPhase4.total} PASS
              </div>
              <div className="text-xs font-mono text-ink-muted">Matriz de supervivencia 7F × 2R</div>
            </div>
            <div className="rounded-lg border border-border-strong bg-surface p-4 space-y-1">
              <div className="text-[11px] font-mono text-ink-subtle">Production Readiness</div>
              <div className="font-display text-2xl font-bold text-ink tabular-nums">
                {hub.productionReadiness.checks.filter((c) => c.ok).length}/{hub.productionReadiness.checks.length} OK
              </div>
              <div className="text-xs font-mono text-ink-muted">Migraciones + rutas verificadas</div>
            </div>
            <div className="rounded-lg border border-border-hairline bg-surface p-4 space-y-1">
              <div className="text-[11px] font-mono text-ink-subtle">Estado funcional honesto</div>
              <div className="font-display text-2xl font-bold text-ink tabular-nums">
                {hub.functionalStatus.functions.length} funcs
              </div>
              <div className="text-xs font-mono text-ink-muted">Revisado {hub.functionalStatus.reviewedAt}</div>
            </div>
          </div>

          <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-ink">
                Matriz funcional real (functional-status.json)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-xs text-ink font-mono"
                >
                  <option value="all">Todas las áreas ({areas.length})</option>
                  {areas.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <select
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                  className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-xs text-ink font-mono"
                >
                  <option value="all">Todos los niveles</option>
                  {Object.entries(hub.functionalStatus.levels).map(([k, desc]) => (
                    <option key={k} value={k}>{k} — {desc}</option>
                  ))}
                </select>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">Área</th>
                  <th className="px-4 py-2.5">Función</th>
                  <th className="px-4 py-2.5">Nivel</th>
                  <th className="px-4 py-2.5">Evidencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredFunctions.map((f, i) => (
                  <tr key={`${f.area}-${i}`}>
                    <td className="px-4 py-2.5 font-mono text-gold whitespace-nowrap">{f.area}</td>
                    <td className="px-4 py-2.5 text-ink">{f.name}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-mono ${LEVEL_BADGE[f.level] ?? 'border-border-hairline text-ink-muted'}`}>
                        {f.level}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-subtle max-w-[320px] truncate">{f.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-ink">
                18 Dominios del Catálogo Maestro (540 mejoras / 180 controles)
              </h3>
              <span className="font-mono text-[10px] text-ink-subtle truncate max-w-xs">{hub.controlEvidence.catalogDigest}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {hub.controlEvidence.domains.map((d) => (
                <div key={d.code} className="rounded border border-border-hairline bg-obsidian px-3 py-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-gold">{d.code} · {d.federation}</div>
                    <div className="text-ink">{d.name}</div>
                  </div>
                  <span className="font-mono text-[11px] text-teal tabular-nums whitespace-nowrap">
                    {d.positivePassed}/{d.improvements}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CLAIM LEDGER v1 */}
      {tab === 'claims' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={(e) => void handleAddClaim(e)} className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-5 space-y-3.5 h-fit">
            <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
              <BookOpen className="h-4 w-4 text-gold" />
              <h2 className="font-display text-base font-semibold text-ink">
                Registrar afirmación (Claim Ledger v1)
              </h2>
            </div>
            <p className="text-[11px] text-ink-subtle">
              Esquema exacto: <span className="font-mono text-ink-muted">{hub.claimSchemaVersion}</span>. La integridad SHA-256 no prueba veracidad ni estado en producción.
            </p>
            <input
              required
              value={claimId}
              onChange={(e) => setClaimId(e.target.value)}
              placeholder="claim:mi-identificador"
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono"
            />
            <textarea
              required
              rows={3}
              value={claimText}
              onChange={(e) => setClaimText(e.target.value)}
              placeholder="Redacta una afirmación concreta y verificable..."
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={claimStatus}
                onChange={(e) => setClaimStatus(e.target.value as ClaimLedgerEntry['status'])}
                className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
              >
                {['proposed', 'specified', 'implemented', 'tested', 'needs_review', 'rejected'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                value={claimOwner}
                onChange={(e) => setClaimOwner(e.target.value)}
                placeholder="Responsable"
                className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink"
              />
            </div>
            <input
              required
              value={sourceLocator}
              onChange={(e) => setSourceLocator(e.target.value)}
              placeholder="URL o ruta de fuente"
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono"
            />
            <textarea
              required
              rows={2}
              value={sourcePassage}
              onChange={(e) => setSourcePassage(e.target.value)}
              placeholder="Cita textual o evidencia de respaldo..."
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
            />
            <input
              value={contraryNote}
              onChange={(e) => setContraryNote(e.target.value)}
              placeholder="Evidencia en contra o limitación (opcional)"
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Validar esquema y sellar en BookPI</span>
            </button>
          </form>

          <section className="lg:col-span-7 space-y-3">
            {hub.claims.map((c) => (
              <div key={c.claimId} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                  <span className="text-gold font-semibold">{c.claimId}</span>
                  <span className="rounded border border-teal/40 bg-teal/10 px-2 py-0.5 text-[10px] text-teal">
                    {c.status}
                  </span>
                </div>
                <p className="text-ink leading-relaxed">{c.claim}</p>
                <div className="text-[11px] font-mono text-ink-muted">
                  Fuente: {c.sources[0]?.locator}
                </div>
                {c.contraryEvidence.length > 0 && (
                  <div className="rounded border border-[#DC2626]/30 bg-[#DC2626]/5 px-3 py-2 text-[11px] text-[#F87171]">
                    Contraevidencia: {c.contraryEvidence[0].passage}
                  </div>
                )}
                <div className="text-[10px] font-mono text-ink-subtle pt-1 border-t border-border-hairline truncate">
                  integritySha256: {c.integritySha256}
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 3: GROUPS, MODULES, ISABELLA CAPABILITIES & 41 SKILLS */}
      {tab === 'modulos' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                7 Grupos de trabajo canónicos F1–F7 (proposal-only)
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">{hub.communityGroups.noteEs}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {hub.communityGroups.groups.map((g) => (
                <div key={g.id} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-gold font-semibold">{g.federationCode}</span>
                    <span className="rounded border border-border-strong px-2 py-0.5 text-[10px] text-ink-muted">{g.decisionAuthority}</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink">{g.nameEs}</div>
                  <p className="text-ink-muted leading-relaxed">{g.purposeEs}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">
              6 Módulos comunitarios y licencias SPDX verificadas
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hub.communityModules.modules.map((m) => (
                <div key={m.id} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-teal">{m.federationCodes.join(', ')}</span>
                    <span className="text-gold">{m.state}</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink">{m.nameEs}</div>
                  <p className="text-[11px] text-ink-subtle">No incluye: {m.notIncludedEs[0]}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-border-hairline bg-surface overflow-x-auto">
            <div className="px-5 py-4 border-b border-border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-gold" />
                <h2 className="font-display text-base font-semibold text-ink">
                  {hub.skillsCount} Skills reales (.agents/skills/tamv-*) mapeadas a GovernSpec
                </h2>
              </div>
              <input
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
                placeholder="Buscar skill, SK-* o federación..."
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-1.5 text-xs text-ink font-mono sm:w-72"
              />
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-obsidian/70 font-mono text-[11px] text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">Skill ID</th>
                  <th className="px-4 py-2.5">Contrato GovernSpec</th>
                  <th className="px-4 py-2.5">Descripción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredSkills.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2 font-mono text-ink whitespace-nowrap">{s.id}</td>
                    <td className="px-4 py-2 font-mono text-[11px] whitespace-nowrap">
                      <span className="text-gold">{s.contractId}</span>
                      <span className="text-ink-subtle"> · {s.federationId}</span>
                    </td>
                    <td className="px-4 py-2 text-ink-muted">{s.description || s.title}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB 4: HCU 21 ATOMS */}
      {tab === 'hcu' && (
        <div className="space-y-6">
          <div className="rounded-lg border border-gold/40 bg-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-xs text-gold">
                <Database className="h-4 w-4" />
                <span>{hub.hcuModel.status} · 7 dominios × 3 átomos</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Grafo HCU Heptafederado (21 átomos provisionales)
              </h2>
              <p className="text-xs text-ink-muted max-w-3xl">{hub.hcuModel.noteEs}</p>
            </div>
            <select
              value={hcuDomain}
              onChange={(e) => setHcuDomain(e.target.value)}
              className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono shrink-0"
            >
              <option value="all">Todos los dominios (21)</option>
              {hub.hcuModel.domains.map((d) => (
                <option key={d.id} value={d.id}>{d.federationCode} — {d.nameEs}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAtoms.map((a) => {
              const dom = hub.hcuModel.domains.find((d) => d.id === a.domainId);
              return (
                <div key={a.id} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-gold">{dom?.federationCode ?? 'F?'} · {dom?.nameEs}</span>
                    <span className="text-[10px] text-ink-subtle">sintético</span>
                  </div>
                  <div className="font-display text-sm font-semibold text-ink">{a.nameEs}</div>
                  <p className="text-ink-muted">{a.descriptionEs}</p>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[10px] pt-1 border-t border-border-hairline">
                    <div>Infl X: <strong className="text-ink tabular-nums">{a.influenceX}</strong></div>
                    <div>Riesgo Y: <strong className="text-[#F87171] tabular-nums">{a.riskY}</strong></div>
                    <div>Evid Z: <strong className="text-teal tabular-nums">{a.evidenceZ}</strong></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: QUARANTINE POLICY & PAT LINEAR ALGEBRA VERIFIER */}
      {tab === 'quarantine' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Quarantine Gate */}
          <form onSubmit={(e) => void handleQuarantineEval(e)} className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border-hairline pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-gold" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Quarantine Policy Gate ({hub.quarantinePolicySummary.mode})
                </h2>
              </div>
              <span className="font-mono text-[10px] text-ink-subtle">
                {hub.quarantinePolicySummary.riskyPatternsCount} regex · {hub.quarantinePolicySummary.sensitivePathsCount} rutas
              </span>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-ink-muted">Autor / Bot / Agente</span>
              <select
                value={qAuthor}
                onChange={(e) => setQAuthor(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono"
              >
                {hub.quarantinePolicySummary.allowedAuthors.map((a) => (
                  <option key={a} value={a}>Titular: {a}</option>
                ))}
                {hub.quarantinePolicySummary.allowedBots.map((a) => (
                  <option key={a} value={a}>Bot permitido: {a}</option>
                ))}
                {hub.quarantinePolicySummary.knownAgents.map((a) => (
                  <option key={a} value={a}>Agente (cuarentena): {a}</option>
                ))}
                <option value="external-unknown <anon@example.com>">Autor desconocido (fail-closed)</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-ink-muted">Ruta del archivo modificado</span>
              <input value={qPath} onChange={(e) => setQPath(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-ink-muted">Fragmento de código a inspeccionar</span>
              <textarea rows={3} value={qSnippet} onChange={(e) => setQSnippet(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink font-mono" />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Evaluar política fail-closed</span>
            </button>
            {qResult && (
              <div className="rounded-md border border-border-strong bg-obsidian p-4 space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between">
                  <span className="text-ink font-semibold">Veredicto</span>
                  <span className={
                    qResult.verdict === 'ALLOW' ? 'text-teal' : qResult.verdict === 'REVIEW_REQUIRED' ? 'text-gold' : 'text-[#F87171]'
                  }>
                    {qResult.verdict}
                  </span>
                </div>
                <ul className="font-sans text-ink-muted space-y-1">
                  {qResult.reasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}
          </form>

          {/* PAT Linear Algebra Verifier */}
          <section className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border-hairline pb-3">
              <div className="flex items-center gap-2">
                <Sigma className="h-4 w-4 text-teal" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Verificador Matemático PAT (float64)
                </h2>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleVerifyPat()}
                className="rounded-md bg-teal px-3 py-1.5 text-xs font-semibold text-obsidian hover:opacity-90 cursor-pointer"
              >
                Ejecutar cálculo real
              </button>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Ejecuta en el servidor eliminación gaussiana para regresión Ridge{' '}
              <span className="font-mono text-ink">(XᵀX + λI)⁻¹ XᵀY</span>, residual ortogonal de Procrustes{' '}
              <span className="font-mono text-ink">‖QᵀQ - I‖F</span> y ordenamiento por similitud coseno contra los vectores oficiales{' '}
              <span className="font-mono text-gold">tamv-pat-vectors-1.json</span> (tolerancia 5×10⁻⁶).
            </p>
            {patResult ? (
              <div className="space-y-3 font-mono text-xs">
                <div className={`rounded-md border p-3 flex items-center justify-between ${patResult.allPassed ? 'border-teal/40 bg-teal/5 text-teal' : 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    {patResult.allPassed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {patResult.allPassed ? '3/3 VECTORES NUMÉRICOS VERIFICADOS' : 'ERROR NUMÉRICO'}
                  </span>
                  <span>tol={patResult.tolerance}</span>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian p-3 space-y-1">
                  <div className="text-gold">1. Ridge Regression · {patResult.ridge.pass ? 'PASS' : 'FAIL'}</div>
                  <div className="text-ink-muted">maxAbsError: {patResult.ridge.maxAbsError}</div>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian p-3 space-y-1">
                  <div className="text-gold">2. Procrustes Alignment · {patResult.procrustes.pass ? 'PASS' : 'FAIL'}</div>
                  <div className="text-ink-muted">
                    ‖QᵀQ - I‖F: {patResult.procrustes.orthogonalityErrorFrob} · ‖YQ - X‖F: {patResult.procrustes.fitResidualFrob}
                  </div>
                </div>
                <div className="rounded border border-border-hairline bg-obsidian p-3 space-y-1">
                  <div className="text-gold">3. Cosine Retrieval Ranking · {patResult.retrieval.pass ? 'PASS' : 'FAIL'}</div>
                  <div className="text-ink-muted">
                    maxAbsError: {patResult.retrieval.maxAbsError} · order=[{patResult.retrieval.computedOrder.join(', ')}]
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-border-strong p-8 text-center text-xs text-ink-muted">
                Pulsa «Ejecutar cálculo real» para comprobar los tensores numéricos en el servidor Node y sellar el recibo en BookPI.
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 6: MSR 0.3.0 FIAT DOUBLE-ENTRY LEDGER */}
      {tab === 'msr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={(e) => void handleRecordMsr(e)} className="lg:col-span-5 rounded-lg border border-gold/40 bg-surface p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
              <Coins className="h-4 w-4 text-gold" />
              <h2 className="font-display text-base font-semibold text-ink">
                TAMV MSR 0.3.0 — Partida doble fiat
              </h2>
            </div>
            <div className="rounded border border-border-hairline bg-obsidian p-3 text-[11px] text-ink-muted flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />
              <span>Sin criptomonedas, tokens, minería ni gas. Registro contable interno piloto en moneda fiat (MXN, USD, EUR); no constituye regalía legal ni promesa de pago.</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Moneda</span>
                <select value={msrCurrency} onChange={(e) => setMsrCurrency(e.target.value as 'MXN' | 'USD' | 'EUR')} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono">
                  <option value="MXN">MXN</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Referencia</span>
                <input value={msrRef} onChange={(e) => setMsrRef(e.target.value)} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">Monto total</span>
                <input type="number" min={1} value={msrAmount} onChange={(e) => setMsrAmount(Number(e.target.value))} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono tabular-nums" />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-ink-muted">% Creador</span>
                <input type="number" min={1} max={99} value={msrCreatorPct} onChange={(e) => setMsrCreatorPct(Number(e.target.value))} className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs text-ink font-mono tabular-nums" />
              </label>
            </div>
            <input required value={msrDesc} onChange={(e) => setMsrDesc(e.target.value)} placeholder="Concepto contable piloto" className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink" />
            <button type="submit" disabled={busy} className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer">
              <Layers className="h-3.5 w-3.5" />
              <span>Registrar asiento balanceado</span>
            </button>
          </form>

          <section className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap gap-3 font-mono text-xs">
              {Object.entries(hub.msrTotalsByCurrency).map(([cur, total]) => (
                <div key={cur} className="rounded-lg border border-border-hairline bg-surface px-4 py-3">
                  <div className="text-[10px] text-ink-subtle">Acumulado {cur}</div>
                  <div className="text-base font-bold text-teal tabular-nums">${total.toLocaleString('es-MX')} {cur}</div>
                </div>
              ))}
              {hub.msrIntegrity && (
                <div className="rounded-lg border border-border-hairline bg-surface px-4 py-3">
                  <div className="text-[10px] text-ink-subtle">Integridad cadena</div>
                  <div className={`text-xs font-semibold mt-1 ${hub.msrIntegrity.valid ? 'text-teal' : 'text-[#F87171]'}`}>
                    {hub.msrIntegrity.valid ? `Íntegro (${hub.msrIntegrity.checked})` : 'Alterado'}
                  </div>
                </div>
              )}
            </div>
            <div className="space-y-3">
              {hub.msrEntries.map((e) => (
                <div key={e.entryId} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <span className="text-ink font-semibold">
                      {e.entryId} · {e.reference}
                      {e.reference.startsWith('FS-') && (
                        <span className="ml-2 text-[10px] text-gold">FairSplit</span>
                      )}
                    </span>
                    <span className="text-teal tabular-nums">BALANCEADO {e.currency} ${e.totalDebit.toLocaleString('es-MX')}</span>
                  </div>
                  <div className="text-ink-muted">{e.description}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] pt-1 border-t border-border-hairline">
                    {e.postings.map((p, i) => (
                      <div key={i} className="rounded bg-obsidian px-2.5 py-1.5 text-ink-subtle">
                        <div className="truncate text-ink">{p.account}</div>
                        <div className="tabular-nums">D: {p.debit} · C: {p.credit}</div>
                      </div>
                    ))}
                  </div>
                  <div className="text-[10px] font-mono text-ink-subtle truncate">hash: {e.hash}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
