import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileCode2,
  Folder,
  GitFork,
  Lock,
  Power,
  Radar,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import {
  analyzeGitHubProfile,
  type GitHubProfilePayload,
  type GitHubRepositoryPayload,
  type ProfileAuditResult,
} from '../lib/analisisPerfil';
import {
  osopandaApi,
  type ClaimDomain,
  type EpistemicDimension,
  type GapStatus,
  type OsoPandaSnapshot,
  type RepoTreeItem,
} from '../lib/osopandaApi';

type ViewTab = 'matriz' | 'epistemico' | 'killswitch' | 'perfil';

const QUICK_USERS = ['AnubisVillasenor1', 'OsoPanda1'];

const STATUS_META: Record<GapStatus, { label: string; cls: string }> = {
  IMPLEMENTADO: { label: 'Implementado', cls: 'border-teal/40 bg-teal/10 text-teal' },
  PARCIAL: { label: 'Parcial / cubierto', cls: 'border-gold/40 bg-gold/10 text-gold-soft' },
  PENDIENTE: { label: 'Pendiente', cls: 'border-border-strong bg-obsidian text-ink-muted' },
  FORK_EXTERNO: { label: 'Fork externo', cls: 'border-border-hairline bg-obsidian/60 text-ink-subtle' },
  EXCLUIDO_SEGURIDAD: { label: 'Excluido (seguridad)', cls: 'border-crimson/40 bg-crimson/10 text-[#FCA5A5]' },
};

const TIER_LABEL: Record<string, { label: string; cls: string }> = {
  platinum: { label: 'Platino', cls: 'text-teal border-teal/40 bg-teal/10' },
  gold: { label: 'Oro', cls: 'text-gold-soft border-gold/40 bg-gold/10' },
  silver: { label: 'Plata', cls: 'text-ink border-border-strong bg-obsidian' },
  bronze: { label: 'Bronce', cls: 'text-ink-muted border-border-hairline bg-obsidian/70' },
  unrated: { label: 'Sin calificar', cls: 'text-ink-subtle border-border-hairline bg-obsidian/50' },
};

const CLAIM_DOMAINS: Array<{ id: ClaimDomain; label: string; highRisk: boolean }> = [
  { id: 'academic', label: 'Académico', highRisk: true },
  { id: 'territorial', label: 'Territorial', highRisk: true },
  { id: 'legal', label: 'Legal', highRisk: true },
  { id: 'medical', label: 'Médico', highRisk: true },
  { id: 'financial', label: 'Financiero', highRisk: true },
  { id: 'technical', label: 'Técnico', highRisk: false },
  { id: 'community', label: 'Comunitario', highRisk: false },
];

const EPISTEMIC_DOMAINS = [
  'technology',
  'engineering',
  'sciences',
  'education',
  'culture',
  'economics',
  'humanities',
  'mathematics',
  'medicine',
  'philosophy',
];

const DIM_KEYS: EpistemicDimension[] = [
  'methodological_rigor',
  'reproducibility',
  'citation_integrity',
  'peer_review_status',
  'data_transparency',
  'ai_provenance',
  'longevity_potential',
  'epistemological_novelty',
];

async function fetchGitHubJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    signal,
    cache: 'no-store',
  });
  if (response.status === 404) throw new Error('No se encontró ese perfil público.');
  if (response.status === 403 || response.status === 429)
    throw new Error('GitHub limitó temporalmente las consultas públicas. Espera y vuelve a intentarlo.');
  if (!response.ok) throw new Error(`GitHub respondió con HTTP ${response.status}.`);
  return response.json() as Promise<T>;
}

function fmt(value: number) {
  return new Intl.NumberFormat('es-MX').format(value);
}

function fmtDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
    : 'Sin datos';
}

export function ProfileAuditView() {
  const [tab, setTab] = useState<ViewTab>('matriz');

  // Snapshot from server /api/osopanda/v1/state
  const [osoState, setOsoState] = useState<OsoPandaSnapshot | null>(null);
  const [osoLoading, setOsoLoading] = useState(true);
  const [osoError, setOsoError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Gap matrix filters & live tree inspector
  const [gapSearch, setGapSearch] = useState('');
  const [gapFilter, setGapFilter] = useState<GapStatus | 'TODOS'>('TODOS');
  const [inspectedRepo, setInspectedRepo] = useState<{
    repo: string;
    loading: boolean;
    error: string | null;
    items: RepoTreeItem[];
  } | null>(null);

  // Epistemic 8D form
  const [epTitle, setEpTitle] = useState('Evaluación módulo LITLE / Open Science');
  const [epDomain, setEpDomain] = useState('engineering');
  const [epMethodology, setEpMethodology] = useState('Revisión determinista con evidencia reproducible local.');
  const [epTags, setEpTags] = useState('open-science, reproducible, tamv');
  const [epAiAssisted, setEpAiAssisted] = useState(false);
  const [epChain, setEpChain] = useState(true);
  const [epSig, setEpSig] = useState(true);
  const [epDims, setEpDims] = useState<Record<EpistemicDimension, number>>({
    methodological_rigor: 4,
    reproducibility: 4,
    citation_integrity: 4,
    peer_review_status: 2,
    data_transparency: 5,
    ai_provenance: 4,
    longevity_potential: 4,
    epistemological_novelty: 3,
  });

  // Claim Radar form
  const [clAssertion, setClAssertion] = useState('');
  const [clDomain, setClDomain] = useState<ClaimDomain>('territorial');
  const [clSource, setClSource] = useState('');
  const [clDoi, setClDoi] = useState('');
  const [clOrcid, setClOrcid] = useState('');
  const [clHasHash, setClHasHash] = useState(true);
  const [clContra, setClContra] = useState(false);

  // Kill-Switch form
  const [ksTrigger, setKsTrigger] = useState('Anomalía de sincronización detectada en F5');
  const [ksSeverity, setKsSeverity] = useState<'SEV-1' | 'SEV-2' | 'SEV-3'>('SEV-2');
  const [ksApprover, setKsApprover] = useState('Titular TAMV');
  const [ksNote, setKsNote] = useState('');

  // Public GitHub profile analyzer (existing feature preserved)
  const [username, setUsername] = useState('OsoPanda1');
  const [result, setResult] = useState<ProfileAuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function refreshOso() {
    setOsoLoading(true);
    setOsoError(null);
    try {
      const snap = await osopandaApi.getState();
      setOsoState(snap);
    } catch (err) {
      setOsoError(err instanceof Error ? err.message : 'No se pudo cargar el núcleo OsoPanda1.');
    } finally {
      setOsoLoading(false);
    }
  }

  useEffect(() => {
    void refreshOso();
  }, []);

  const filteredGapEntries = useMemo(() => {
    if (!osoState) return [];
    const q = gapSearch.trim().toLowerCase();
    return osoState.gapMatrix.entries.filter((entry) => {
      if (gapFilter !== 'TODOS' && entry.status !== gapFilter) return false;
      if (!q) return true;
      return `${entry.name} ${entry.tamvModule} ${entry.reason} ${entry.language}`.toLowerCase().includes(q);
    });
  }, [osoState, gapSearch, gapFilter]);

  async function handleInspectRepo(repo: string) {
    setInspectedRepo({ repo, loading: true, error: null, items: [] });
    try {
      const data = await osopandaApi.inspectRepoTree(repo);
      setInspectedRepo({ repo, loading: false, error: null, items: data.items });
    } catch (err) {
      setInspectedRepo({
        repo,
        loading: false,
        error: err instanceof Error ? err.message : 'Error al inspeccionar el repositorio.',
        items: [],
      });
    }
  }

  async function handleEvaluateEpistemic(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction('epistemic');
    setActionMsg(null);
    try {
      const res = await osopandaApi.evaluateEpistemic({
        title: epTitle,
        domain: epDomain,
        dimensions: epDims,
        methodology: epMethodology,
        tags: epTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        aiAssisted: epAiAssisted,
        hasEvidenceChain: epChain,
        hasCryptoSignature: epSig,
      });
      setOsoState(res.state);
      setActionMsg({
        kind: 'ok',
        text: `Perfil ${res.profile.litleId} registrado: ${res.profile.compositeScore}/5 (${TIER_LABEL[res.profile.tier]?.label ?? res.profile.tier}).`,
      });
    } catch (err) {
      setActionMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Error al evaluar.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEvaluateClaim(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction('claim');
    setActionMsg(null);
    try {
      const res = await osopandaApi.evaluateClaim({
        assertion: clAssertion,
        domain: clDomain,
        source: clSource,
        sourceDoi: clDoi || undefined,
        sourceOrcid: clOrcid || undefined,
        hasLocalEvidenceHash: clHasHash,
        contradictingEvidenceFound: clContra,
      });
      setOsoState(res.state);
      setActionMsg({
        kind: 'ok',
        text: `Claim ${res.claim.claimId} evaluado: ${res.claim.evidenceLevel} (confianza ${Math.round(res.claim.confidence * 100)} %).`,
      });
      setClAssertion('');
    } catch (err) {
      setActionMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Error en Claim Radar.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTriggerKs() {
    setBusyAction('ks-trigger');
    setActionMsg(null);
    try {
      const res = await osopandaApi.triggerKillSwitch(ksTrigger, ksSeverity);
      setOsoState(res.state);
      setActionMsg({ kind: 'ok', text: `Kill-Switch ${res.event.eventId} activado en estado egress-frozen.` });
    } catch (err) {
      setActionMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Error al activar Kill-Switch.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdvanceKs(eventId: string, requiresHuman: boolean) {
    setBusyAction('ks-advance');
    setActionMsg(null);
    try {
      const res = await osopandaApi.advanceKillSwitch(
        eventId,
        requiresHuman ? ksApprover.trim() : undefined,
        ksNote.trim() || undefined
      );
      setOsoState(res.state);
      setKsNote('');
      setActionMsg({
        kind: 'ok',
        text: `Paso ${res.completedStep.step} (${res.completedStep.code}) completado · estado: ${res.event.newState}.`,
      });
    } catch (err) {
      setActionMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Error al avanzar.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetKs() {
    setBusyAction('ks-reset');
    setActionMsg(null);
    try {
      const res = await osopandaApi.resetKillSwitch();
      setOsoState(res.state);
      setActionMsg({ kind: 'ok', text: 'Kill-Switch Nodo Cero restaurado a estado normal.' });
    } catch (err) {
      setActionMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Error al reiniciar.' });
    } finally {
      setBusyAction(null);
    }
  }

  async function analyze(loginValue = username) {
    const login = loginValue.trim();
    if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) {
      setError('El usuario no cumple el formato válido de GitHub.');
      setResult(null);
      return;
    }
    setUsername(login);
    setLoading(true);
    setError(null);
    setResult(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const encoded = encodeURIComponent(login);
      const [profile, repositories] = await Promise.all([
        fetchGitHubJson<GitHubProfilePayload>(`https://api.github.com/users/${encoded}`, controller.signal),
        fetchGitHubJson<GitHubRepositoryPayload[]>(
          `https://api.github.com/users/${encoded}/repos?per_page=100&sort=updated&type=owner`,
          controller.signal
        ),
      ]);
      if (!Array.isArray(repositories)) throw new Error('GitHub devolvió un formato de repositorios inesperado.');
      setResult(analyzeGitHubProfile(profile, repositories.slice(0, 100)));
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name === 'AbortError'
          ? 'La consulta excedió el límite de 8 segundos. Intenta de nuevo.'
          : cause instanceof Error
            ? cause.message
            : 'No se pudo consultar GitHub.'
      );
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  const activeKs = osoState?.killSwitch.activeEvent ?? null;
  const nextKsStep = activeKs?.steps.find((s) => s.status === 'pending') ?? null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 border-b border-border-hairline pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-teal">
              <ShieldCheck className="h-4 w-4" /> Auditoría OsoPanda1 · Integración consolidada
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Auditoría de Código e Integración GitHub
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-muted">
              Clasificación verificable de los {osoState?.gapMatrix.total ?? 149} repositorios de{' '}
              <span className="font-mono text-ink">@OsoPanda1</span>, exclusión explícita de forks con riesgo de
              seguridad y ejecución real de los subsistemas integrados (<span className="text-teal">LITLE 8D</span>,{' '}
              <span className="text-teal">Claim Radar</span>, <span className="text-teal">Kill-Switch 10 pasos</span>,{' '}
              sanitizador y rate limiter).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshOso()}
            disabled={osoLoading}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3.5 text-xs font-mono text-ink-muted hover:border-teal hover:text-teal"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${osoLoading ? 'animate-spin' : ''}`} />
            Recargar estado
          </button>
        </div>

        {/* Summary KPI Strip */}
        {osoState && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {(['IMPLEMENTADO', 'PARCIAL', 'PENDIENTE', 'FORK_EXTERNO', 'EXCLUIDO_SEGURIDAD'] as GapStatus[]).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setTab('matriz');
                    setGapFilter(st);
                  }}
                  className="rounded-md border border-border-hairline bg-surface px-3.5 py-3 text-left transition hover:border-border-strong"
                >
                  <div className="text-[11px] text-ink-subtle">{STATUS_META[st].label}</div>
                  <div className="mt-1 font-mono text-2xl tabular-nums text-ink">{osoState.gapMatrix.counts[st]}</div>
                </button>
              )
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              { id: 'matriz', label: 'Matriz OsoPanda1 (149)', icon: FileCode2 },
              { id: 'epistemico', label: 'LITLE 8D & Claim Radar', icon: Radar },
              { id: 'killswitch', label: 'Kill-Switch Nodo Cero', icon: Power },
              { id: 'perfil', label: 'Auditoría de perfil', icon: Activity },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setActionMsg(null);
                }}
                className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-gold bg-gold/15 text-gold-soft'
                    : 'border-border-hairline bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {osoError && (
        <div role="alert" className="mb-6 rounded-md border border-crimson/40 bg-crimson/10 p-4 text-sm text-[#FCA5A5]">
          {osoError}
        </div>
      )}

      {actionMsg && (
        <div
          role={actionMsg.kind === 'err' ? 'alert' : 'status'}
          className={`mb-6 flex items-center gap-2 rounded-md border px-4 py-3 text-sm ${
            actionMsg.kind === 'ok'
              ? 'border-teal/40 bg-teal/10 text-teal'
              : 'border-crimson/40 bg-crimson/10 text-[#FCA5A5]'
          }`}
        >
          {actionMsg.kind === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* ─── TAB 1: GAP MATRIX (149 REPOS) ─── */}
      {tab === 'matriz' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-lg border border-border-hairline bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                value={gapSearch}
                onChange={(e) => setGapSearch(e.target.value)}
                placeholder="Buscar repositorio, módulo o motivo (ej. litle, isabella, metodo4l, scraper)..."
                className="h-10 w-full rounded-md border border-border-strong bg-obsidian pl-9 pr-3 text-sm text-ink outline-none focus:border-teal"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['TODOS', 'IMPLEMENTADO', 'PARCIAL', 'PENDIENTE', 'FORK_EXTERNO', 'EXCLUIDO_SEGURIDAD'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setGapFilter(st)}
                    className={`rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition ${
                      gapFilter === st
                        ? 'border-teal bg-teal/15 text-teal'
                        : 'border-border-hairline bg-obsidian text-ink-muted hover:text-ink'
                    }`}
                  >
                    {st === 'TODOS' ? 'Todos' : STATUS_META[st].label}
                  </button>
                )
              )}
            </div>
          </div>

          <div className={`grid gap-5 ${inspectedRepo ? 'lg:grid-cols-[1.4fr_0.6fr]' : ''}`}>
            <div className="overflow-hidden rounded-lg border border-border-hairline bg-surface">
              <div className="max-h-[560px] overflow-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-border-hairline bg-obsidian text-[11px] font-mono uppercase tracking-wider text-ink-subtle">
                    <tr>
                      <th className="px-4 py-3">Repositorio</th>
                      <th className="px-3 py-3">Estado</th>
                      <th className="px-3 py-3">Destino TAMV / Motivo</th>
                      <th className="px-3 py-3 text-right">Código</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {filteredGapEntries.map((entry) => (
                      <tr key={entry.name} className="align-top hover:bg-obsidian/40">
                        <td className="px-4 py-3">
                          <a
                            href={entry.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-xs font-medium text-ink hover:text-gold"
                          >
                            {entry.name}
                            <ArrowUpRight className="h-3 w-3 text-ink-subtle" />
                          </a>
                          <div className="mt-1 font-mono text-[10px] text-ink-subtle">
                            {entry.language || 'Sin lenguaje'} · {fmt(entry.sizeKb)} KB
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] ${STATUS_META[entry.status].cls}`}
                          >
                            {STATUS_META[entry.status].label}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="text-xs font-medium text-ink">{entry.tamvModule}</div>
                          <p className="mt-1 max-w-md text-xs leading-5 text-ink-muted">{entry.reason}</p>
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {entry.status !== 'EXCLUIDO_SEGURIDAD' ? (
                            <button
                              type="button"
                              onClick={() => void handleInspectRepo(entry.name)}
                              className="rounded border border-border-strong bg-obsidian px-2.5 py-1 font-mono text-[10px] text-ink-muted hover:border-teal hover:text-teal"
                            >
                              Ver archivos
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#FCA5A5]">
                              <Lock className="h-3 w-3" /> Bloqueado
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!osoLoading && filteredGapEntries.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-sm text-ink-muted">
                          No hay repositorios que coincidan con el filtro actual.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-border-hairline px-4 py-2.5 text-xs text-ink-subtle">
                <span>Mostrando {filteredGapEntries.length} de {osoState?.gapMatrix.total ?? 0} repositorios</span>
                <span>Los repositorios de riesgo/scraping se excluyen explícitamente</span>
              </div>
            </div>

            {inspectedRepo && (
              <div className="h-fit rounded-lg border border-border-strong bg-surface p-4">
                <div className="flex items-center justify-between border-b border-border-hairline pb-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-teal">Árbol en vivo (GitHub)</div>
                    <h3 className="truncate font-mono text-sm font-semibold text-ink">{inspectedRepo.repo}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedRepo(null)}
                    className="rounded border border-border-hairline px-2 py-1 text-[11px] text-ink-muted hover:text-ink"
                  >
                    Cerrar
                  </button>
                </div>
                {inspectedRepo.loading && (
                  <div className="flex items-center gap-2 py-8 text-xs text-ink-muted">
                    <RefreshCw className="h-4 w-4 animate-spin text-gold" /> Consultando raíz del repositorio...
                  </div>
                )}
                {inspectedRepo.error && (
                  <p className="py-6 text-xs text-[#FCA5A5]">{inspectedRepo.error}</p>
                )}
                {!inspectedRepo.loading && !inspectedRepo.error && (
                  <ul className="mt-3 max-h-[460px] divide-y divide-border-hairline overflow-auto">
                    {inspectedRepo.items.map((item) => (
                      <li key={item.path} className="flex items-center justify-between gap-2 py-2 text-xs">
                        <a
                          href={item.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-w-0 items-center gap-2 text-ink-muted hover:text-teal"
                        >
                          {item.type === 'dir' ? (
                            <Folder className="h-3.5 w-3.5 shrink-0 text-gold" />
                          ) : (
                            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
                          )}
                          <span className="truncate font-mono">{item.name}</span>
                        </a>
                        <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
                          {item.type === 'dir' ? 'dir' : `${fmt(item.size)} B`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── TAB 2: LITLE 8D EPISTEMIC FILTER & CLAIM RADAR ─── */}
      {tab === 'epistemico' && osoState && (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* LITLE 8D */}
          <div className="rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 border-b border-border-hairline pb-4">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-teal">
                  <Scale className="h-3.5 w-3.5" /> litle-trust-fabric · Filtro Epistémico 8D
                </div>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">Evaluar obra o módulo</h2>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase text-ink-subtle">Promedio local</div>
                <div className="font-mono text-lg text-gold-soft">
                  {osoState.epistemic.aggregation.averageCompositeScore.toFixed(2)} / 5
                </div>
              </div>
            </div>

            <form onSubmit={(e) => void handleEvaluateEpistemic(e)} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr]">
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Título</label>
                  <input
                    value={epTitle}
                    onChange={(e) => setEpTitle(e.target.value)}
                    required
                    maxLength={140}
                    className="mt-1 h-10 w-full rounded-md border border-border-strong bg-obsidian px-3 text-sm text-ink outline-none focus:border-teal"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Dominio</label>
                  <select
                    value={epDomain}
                    onChange={(e) => setEpDomain(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-border-strong bg-obsidian px-2 text-sm text-ink outline-none focus:border-teal"
                  >
                    {EPISTEMIC_DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {DIM_KEYS.map((dim) => (
                  <div key={dim} className="rounded-md border border-border-hairline bg-obsidian/60 px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-muted">{osoState.epistemic.labelsEs[dim]}</span>
                      <span className="font-mono font-semibold text-teal">{epDims[dim]}/5</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={1}
                      value={epDims[dim]}
                      onChange={(e) => setEpDims((prev) => ({ ...prev, [dim]: Number(e.target.value) }))}
                      className="mt-1.5 w-full accent-teal"
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={epMethodology}
                  onChange={(e) => setEpMethodology(e.target.value)}
                  placeholder="Metodología aplicada"
                  className="h-9 rounded-md border border-border-strong bg-obsidian px-3 text-xs text-ink outline-none focus:border-teal"
                />
                <input
                  value={epTags}
                  onChange={(e) => setEpTags(e.target.value)}
                  placeholder="Etiquetas separadas por coma"
                  className="h-9 rounded-md border border-border-strong bg-obsidian px-3 text-xs text-ink outline-none focus:border-teal"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={epChain} onChange={(e) => setEpChain(e.target.checked)} />
                  Cadena de evidencia
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={epSig} onChange={(e) => setEpSig(e.target.checked)} />
                  Firma criptográfica local
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={epAiAssisted}
                    onChange={(e) => setEpAiAssisted(e.target.checked)}
                  />
                  Asistido por IA
                </label>
              </div>

              <button
                type="submit"
                disabled={busyAction === 'epistemic'}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-gold px-4 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60"
              >
                {busyAction === 'epistemic' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Scale className="h-3.5 w-3.5" />
                )}
                Calcular puntaje LITLE y registrar en BookPI
              </button>
            </form>

            <div className="mt-6 border-t border-border-hairline pt-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-ink-subtle">
                Evaluaciones recientes ({osoState.epistemic.profiles.length})
              </h3>
              <ul className="mt-3 max-h-60 space-y-2 overflow-auto">
                {osoState.epistemic.profiles.map((p) => (
                  <li
                    key={p.litleId}
                    className="flex items-center justify-between gap-3 rounded-md border border-border-hairline bg-obsidian/50 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{p.title}</div>
                      <div className="font-mono text-[10px] text-ink-subtle">
                        {p.litleId} · {p.domain} · {fmtDate(p.evaluatedAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-sm text-ink">{p.compositeScore.toFixed(2)}</span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          TIER_LABEL[p.tier]?.cls ?? ''
                        }`}
                      >
                        {TIER_LABEL[p.tier]?.label ?? p.tier}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* CLAIM RADAR */}
          <div className="rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
            <div className="border-b border-border-hairline pb-4">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-gold-soft">
                <Radar className="h-3.5 w-3.5" /> isabella-mexa-rh · Claim Radar
              </div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">
                Auditar afirmación (recuperación ≠ prueba)
              </h2>
              <p className="mt-1 text-xs leading-5 text-ink-muted">
                En dominios de alto riesgo (académico, territorial, legal, médico y financiero), la recuperación técnica
                jamás se clasifica como prueba definitiva sin revisión humana.
              </p>
            </div>

            <form onSubmit={(e) => void handleEvaluateClaim(e)} className="mt-4 space-y-3">
              <div>
                <label className="text-[11px] font-mono uppercase text-ink-subtle">Afirmación a auditar</label>
                <textarea
                  value={clAssertion}
                  onChange={(e) => setClAssertion(e.target.value)}
                  required
                  rows={2}
                  maxLength={600}
                  placeholder="Ej. El nodo F5 reduce el tiempo de respuesta territorial en 40 %..."
                  className="mt-1 w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-sm text-ink outline-none focus:border-gold"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Dominio</label>
                  <select
                    value={clDomain}
                    onChange={(e) => setClDomain(e.target.value as ClaimDomain)}
                    className="mt-1 h-10 w-full rounded-md border border-border-strong bg-obsidian px-2 text-sm text-ink outline-none focus:border-gold"
                  >
                    {CLAIM_DOMAINS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                        {d.highRisk ? ' (alto riesgo)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Fuente declarada</label>
                  <input
                    value={clSource}
                    onChange={(e) => setClSource(e.target.value)}
                    placeholder="Acta, repositorio, informe..."
                    className="mt-1 h-10 w-full rounded-md border border-border-strong bg-obsidian px-3 text-sm text-ink outline-none focus:border-gold"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={clDoi}
                  onChange={(e) => setClDoi(e.target.value)}
                  placeholder="DOI opcional (ej. 10.5281/zenodo.123456)"
                  className="h-9 rounded-md border border-border-strong bg-obsidian px-3 font-mono text-xs text-ink outline-none focus:border-gold"
                />
                <input
                  value={clOrcid}
                  onChange={(e) => setClOrcid(e.target.value)}
                  placeholder="ORCID opcional (0000-0000-0000-0000)"
                  className="h-9 rounded-md border border-border-strong bg-obsidian px-3 font-mono text-xs text-ink outline-none focus:border-gold"
                />
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={clHasHash} onChange={(e) => setClHasHash(e.target.checked)} />
                  Hash local conservado
                </label>
                <label className="flex items-center gap-2 text-[#FCA5A5]">
                  <input type="checkbox" checked={clContra} onChange={(e) => setClContra(e.target.checked)} />
                  Se encontró evidencia contradictoria
                </label>
              </div>
              <button
                type="submit"
                disabled={busyAction === 'claim'}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-teal/50 bg-teal/15 px-4 text-xs font-semibold text-teal hover:bg-teal/20 disabled:opacity-60"
              >
                {busyAction === 'claim' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Radar className="h-3.5 w-3.5" />
                )}
                Evaluar en Claim Radar
              </button>
            </form>

            <div className="mt-6 border-t border-border-hairline pt-4">
              <h3 className="text-xs font-mono uppercase tracking-wider text-ink-subtle">
                Afirmaciones auditadas ({osoState.claimRadar.claims.length})
              </h3>
              <ul className="mt-3 max-h-72 space-y-2.5 overflow-auto">
                {osoState.claimRadar.claims.map((c) => (
                  <li key={c.claimId} className="rounded-md border border-border-hairline bg-obsidian/50 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-ink-subtle">
                        {c.claimId} · {c.domain}
                        {c.isHighRisk ? ' · ALTO RIESGO' : ''}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                          c.evidenceLevel === 'contradicts'
                            ? 'border-crimson/40 bg-crimson/10 text-[#FCA5A5]'
                            : c.evidenceLevel === 'unavailable'
                              ? 'border-border-strong text-ink-subtle'
                              : 'border-gold/40 bg-gold/10 text-gold-soft'
                        }`}
                      >
                        {c.evidenceLevel} · {Math.round(c.confidence * 100)} %
                      </span>
                    </div>
                    <p className="mt-1.5 text-ink">{c.assertion}</p>
                    <p className="mt-1 text-[11px] leading-4 text-ink-muted">{c.caveat}</p>
                    <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[10px] text-ink-subtle">
                      <span>DOI: {c.sourceDoi ? (c.doiFormatValid ? 'válido' : 'formato inválido') : 'no declarado'}</span>
                      <span>
                        ORCID: {c.sourceOrcid ? (c.orcidFormatValid ? 'válido' : 'formato inválido') : 'no declarado'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 3: NODE ZERO 10-STEP KILL-SWITCH ─── */}
      {tab === 'killswitch' && osoState && (
        <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <div className="h-fit space-y-5 rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
            <div className="border-b border-border-hairline pb-4">
              <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#FCA5A5]">
                <ShieldAlert className="h-3.5 w-3.5" /> isabella-mexa-rh · Nodo Cero
              </div>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">Kill-Switch de Recuperación (10 pasos)</h2>
              <p className="mt-1 text-xs leading-5 text-ink-muted">
                Preserva metadatos forenses antes de aislar, nunca reinicia a ciegas y exige aprobación humana en los
                pasos 4, 7 y 9.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-md border border-border-hairline bg-obsidian p-3">
                <div className="text-[10px] uppercase text-ink-subtle">Estado</div>
                <div
                  className={`mt-1 font-mono text-xs font-semibold ${
                    osoState.killSwitch.state === 'normal' ? 'text-teal' : 'text-gold-soft'
                  }`}
                >
                  {osoState.killSwitch.state}
                </div>
              </div>
              <div className="rounded-md border border-border-hairline bg-obsidian p-3">
                <div className="text-[10px] uppercase text-ink-subtle">RTO objetivo</div>
                <div className="mt-1 font-mono text-sm text-ink">{osoState.killSwitch.rtoMinutes} min</div>
              </div>
              <div className="rounded-md border border-border-hairline bg-obsidian p-3">
                <div className="text-[10px] uppercase text-ink-subtle">RPO objetivo</div>
                <div className="mt-1 font-mono text-sm text-ink">{osoState.killSwitch.rpoMinutes} min</div>
              </div>
            </div>

            {!activeKs ? (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Motivo / disparador</label>
                  <input
                    value={ksTrigger}
                    onChange={(e) => setKsTrigger(e.target.value)}
                    maxLength={180}
                    className="mt-1 h-10 w-full rounded-md border border-border-strong bg-obsidian px-3 text-sm text-ink outline-none focus:border-gold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-ink-subtle">Severidad</label>
                  <div className="mt-1 flex gap-2">
                    {(['SEV-1', 'SEV-2', 'SEV-3'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setKsSeverity(s)}
                        className={`flex-1 rounded-md border py-2 font-mono text-xs ${
                          ksSeverity === s
                            ? 'border-crimson/50 bg-crimson/15 text-[#FCA5A5]'
                            : 'border-border-hairline bg-obsidian text-ink-muted'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyAction === 'ks-trigger'}
                  onClick={() => void handleTriggerKs()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-crimson/50 bg-crimson/20 px-4 text-xs font-semibold text-[#FCA5A5] hover:bg-crimson/30"
                >
                  <Power className="h-3.5 w-3.5" /> Activar protocolo controlado
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-md border border-gold/40 bg-obsidian/70 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-gold-soft">{activeKs.eventId}</span>
                  <span className="font-mono text-[#FCA5A5]">{activeKs.severity}</span>
                </div>
                <p className="text-xs text-ink">{activeKs.trigger}</p>

                {nextKsStep && (
                  <div className="space-y-2 border-t border-border-hairline pt-3">
                    <div className="text-[11px] font-mono text-teal">
                      Siguiente paso: {nextKsStep.step}. {nextKsStep.code}
                    </div>
                    <p className="text-xs text-ink-muted">{nextKsStep.action}</p>
                    {nextKsStep.humanRequired && (
                      <>
                        <p className="rounded border border-gold/30 bg-gold/10 p-2 text-[11px] text-gold-soft">
                          {nextKsStep.humanInstruction}
                        </p>
                        <input
                          value={ksApprover}
                          onChange={(e) => setKsApprover(e.target.value)}
                          placeholder="Nombre o rol del aprobador humano"
                          className="h-9 w-full rounded border border-border-strong bg-obsidian px-3 text-xs text-ink outline-none focus:border-gold"
                        />
                      </>
                    )}
                    <input
                      value={ksNote}
                      onChange={(e) => setKsNote(e.target.value)}
                      placeholder="Nota operativa opcional"
                      className="h-9 w-full rounded border border-border-strong bg-obsidian px-3 text-xs text-ink outline-none focus:border-teal"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyAction === 'ks-advance'}
                        onClick={() => void handleAdvanceKs(activeKs.eventId, nextKsStep.humanRequired)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded bg-gold px-3 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60"
                      >
                        {nextKsStep.humanRequired ? 'Aprobar y ejecutar paso' : 'Ejecutar paso automático'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResetKs()}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded border border-border-strong px-3 text-xs text-ink-muted hover:text-ink"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
            <h3 className="font-display text-lg font-semibold text-ink">Secuencia de recuperación verificada</h3>
            <ol className="mt-4 space-y-2.5">
              {(activeKs?.steps ?? osoState.killSwitch.history[0]?.steps ?? []).length > 0 ? (
                (activeKs?.steps ?? osoState.killSwitch.history[0].steps).map((s) => (
                  <li
                    key={s.step}
                    className={`flex items-start gap-3 rounded-md border px-3.5 py-2.5 text-xs ${
                      s.status === 'completed'
                        ? 'border-teal/30 bg-teal/5'
                        : nextKsStep?.step === s.step
                          ? 'border-gold/50 bg-gold/10'
                          : 'border-border-hairline bg-obsidian/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold ${
                        s.status === 'completed'
                          ? 'bg-teal text-obsidian'
                          : s.humanRequired
                            ? 'border border-gold/60 text-gold-soft'
                            : 'border border-border-strong text-ink-subtle'
                      }`}
                    >
                      {s.step}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-medium text-ink">{s.code}</span>
                        <span className="font-mono text-[10px] text-ink-subtle">
                          {s.status === 'completed'
                            ? `OK · ${s.approvedBy}`
                            : s.humanRequired
                              ? 'PUERTA HUMANA'
                              : 'AUTOMÁTICO'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-ink-muted">{s.action}</p>
                      {s.note && <p className="mt-1 font-mono text-[10px] text-teal">Nota: {s.note}</p>}
                    </div>
                  </li>
                ))
              ) : (
                <li className="rounded-md border border-dashed border-border-strong p-6 text-center text-sm text-ink-muted">
                  Activa un evento controlado en el panel izquierdo para recorrer los 10 pasos secuenciales del
                  Kill-Switch Nodo Cero.
                </li>
              )}
            </ol>
          </div>
        </div>
      )}

      {/* ─── TAB 4: ORIGINAL PUBLIC GITHUB PROFILE AUDITOR ─── */}
      {tab === 'perfil' && (
        <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
          <div className="h-fit rounded-lg border border-border-hairline bg-surface p-5 sm:p-6">
            <label htmlFor="profile-audit-user" className="text-xs font-mono uppercase tracking-wider text-ink-muted">
              Usuario de GitHub
            </label>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void analyze();
              }}
            >
              <input
                id="profile-audit-user"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                maxLength={39}
                autoComplete="off"
                spellCheck={false}
                placeholder="octocat"
                className="h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-obsidian px-3 font-mono text-sm text-ink outline-none focus:border-teal"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 items-center gap-2 rounded-md bg-gold px-4 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:cursor-wait disabled:opacity-60"
              >
                {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                {loading ? 'Analizando' : 'Analizar'}
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_USERS.map((login) => (
                <button
                  key={login}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setUsername(login);
                    void analyze(login);
                  }}
                  className="rounded-md border border-border-hairline px-3 py-2 font-mono text-[11px] text-ink-muted hover:border-teal hover:text-teal disabled:opacity-50"
                >
                  @{login}
                </button>
              ))}
            </div>
            <div className="mt-5 border-l-2 border-gold/70 pl-3 text-xs leading-5 text-ink-subtle">
              La API pública de GitHub tiene límites por IP. Esta vista consulta como máximo 100 repositorios por
              análisis; no equivale a una auditoría de seguridad.
            </div>
            {error && (
              <div
                role="alert"
                className="mt-5 rounded-md border border-crimson/40 bg-crimson/10 p-4 text-sm text-[#FCA5A5]"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4" /> No se completó el análisis
                </div>
                <p className="mt-2 leading-5">{error}</p>
                <button type="button" onClick={() => void analyze()} className="mt-3 underline underline-offset-4">
                  Reintentar
                </button>
              </div>
            )}
          </div>

          <div className="min-w-0">
            {loading && (
              <div
                role="status"
                className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-border-hairline bg-surface p-8 text-center"
              >
                <RefreshCw className="h-7 w-7 animate-spin text-gold" />
                <p className="mt-4 font-mono text-xs uppercase tracking-wider text-ink-muted">
                  Consultando API pública de GitHub
                </p>
                <p className="mt-2 text-xs text-ink-subtle">Tiempo máximo: 8 segundos</p>
              </div>
            )}
            {!loading && !result && !error && (
              <div className="flex min-h-72 flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface/40 p-8 text-center">
                <Activity className="h-8 w-8 text-ink-subtle" />
                <h2 className="mt-4 font-display text-xl font-semibold">Informe en vivo</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-ink-muted">
                  Introduce un usuario y ejecuta el análisis para generar métricas y recomendaciones basadas en datos
                  públicos.
                </p>
              </div>
            )}
            {result && !loading && (
              <div className="overflow-hidden rounded-lg border border-border-hairline bg-surface">
                <div className="flex flex-col gap-5 border-b border-border-hairline p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="min-w-0">
                    <div className="text-xs font-mono uppercase tracking-wider text-teal">
                      Informe calculado · {fmtDate(result.generatedAt)}
                    </div>
                    <h2 className="mt-2 truncate font-display text-2xl font-semibold text-ink">
                      {result.profile.name || result.profile.login}
                    </h2>
                    <a
                      href={result.profile.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-mono text-ink-muted underline underline-offset-4 hover:text-gold"
                    >
                      @{result.profile.login}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                    {result.profile.bio && (
                      <p className="mt-3 max-w-xl text-sm leading-5 text-ink-muted">{result.profile.bio}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="relative grid h-24 w-24 shrink-0 place-items-center rounded-full border-4 border-border-strong">
                      <svg
                        viewBox="0 0 100 100"
                        className="absolute inset-0 h-full w-full -rotate-90"
                        aria-hidden="true"
                      >
                        <circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="7" />
                        <circle
                          cx="50"
                          cy="50"
                          r="43"
                          fill="none"
                          stroke="#2DD4BF"
                          strokeWidth="7"
                          strokeDasharray={2 * Math.PI * 43}
                          strokeDashoffset={2 * Math.PI * 43 * (1 - result.score.value / 100)}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="font-mono text-2xl font-semibold text-ink">{result.score.value}</span>
                    </div>
                    <div>
                      <div className="text-xs font-mono uppercase tracking-wider text-ink-muted">Índice público / 100</div>
                      <div className="mt-2 text-sm text-ink">
                        {result.score.passedChecks} de {result.score.totalChecks} controles
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 border-b border-border-hairline sm:grid-cols-4">
                  {[
                    {
                      label: 'Repos propios',
                      value: result.metrics.ownedNonForkNonArchivedRepositories,
                      icon: Activity,
                    },
                    { label: 'Estrellas', value: result.metrics.starsAcrossAnalyzedRepositories, icon: Star },
                    { label: 'Seguidores', value: result.profile.followers, icon: Users },
                    { label: 'Forks', value: result.metrics.forksAcrossAnalyzedRepositories, icon: GitFork },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="border-b border-r border-border-hairline p-4 last:border-r-0 sm:border-b-0"
                    >
                      <metric.icon className="h-4 w-4 text-gold" />
                      <div className="mt-3 text-xs text-ink-subtle">{metric.label}</div>
                      <div className="mt-1 font-mono text-2xl tabular-nums text-ink">{fmt(metric.value)}</div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
                  <div>
                    <h3 className="font-display text-lg font-semibold">Señales observadas</h3>
                    <dl className="mt-4 space-y-3 text-sm">
                      <div>
                        <dt className="text-xs text-ink-subtle">Lenguajes</dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {result.metrics.languages.length ? (
                            result.metrics.languages.map((language) => (
                              <span
                                key={language}
                                className="rounded border border-border-hairline px-2 py-1 text-xs text-ink-muted"
                              >
                                {language}
                              </span>
                            ))
                          ) : (
                            <span className="text-ink-muted">Sin datos</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-subtle">Último push</dt>
                        <dd className="mt-1 flex items-center gap-2 text-ink-muted">
                          <Clock3 className="h-3.5 w-3.5" />
                          {fmtDate(result.metrics.lastPushAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-subtle">Cuenta creada</dt>
                        <dd className="mt-1 text-ink-muted">
                          {fmtDate(result.profile.createdAt)}
                          {result.profile.accountAgeDays !== null ? ` · ${fmt(result.profile.accountAgeDays)} días` : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-subtle">Repositorios reportados / analizados</dt>
                        <dd className="mt-1 text-ink-muted">
                          {fmt(result.profile.publicRepositoriesReported)} / {fmt(result.metrics.repositoriesAnalyzed)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold">Recomendaciones prioritarias</h3>
                    <ul className="mt-4 space-y-3">
                      {result.recommendations.slice(0, 4).map((item) => (
                        <li key={item.id} className="border-l-2 border-border-strong pl-3">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium text-ink">{item.label}</p>
                            <span className="shrink-0 font-mono text-[10px] text-ink-subtle">+{item.impact} pt</span>
                          </div>
                          <p className="mt-1 text-xs leading-5 text-ink-muted">{item.advice}</p>
                        </li>
                      ))}
                      {result.recommendations.length === 0 && (
                        <li className="flex items-center gap-2 text-sm text-teal">
                          <CheckCircle2 className="h-4 w-4" />
                          Todos los controles de esta rúbrica se cumplen.
                        </li>
                      )}
                    </ul>
                  </div>
                </div>

                <details className="border-t border-border-hairline">
                  <summary className="cursor-pointer px-5 py-4 text-xs font-mono uppercase tracking-wider text-ink-muted hover:text-gold">
                    Desglose de los 13 controles
                  </summary>
                  <ul className="divide-y divide-border-hairline px-5 pb-2">
                    {result.score.checks.map((check) => (
                      <li key={check.id} className="flex items-start gap-3 py-3">
                        {check.passed ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-ink">{check.label}</p>
                          {!check.passed && <p className="mt-1 text-xs leading-5 text-ink-muted">{check.advice}</p>}
                        </div>
                        <span className="shrink-0 font-mono text-xs text-ink-subtle">{check.weight} pt</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <p className="border-t border-border-hairline px-5 py-4 text-xs leading-5 text-ink-subtle">
                  {result.evidenceBoundary} Los datos corresponden a los primeros 100 repositorios devueltos por GitHub;
                  las cifras de adopción no certifican calidad ni seguridad.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
