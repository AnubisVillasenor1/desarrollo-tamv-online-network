import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, GitCommitHorizontal, Loader2, RefreshCw } from 'lucide-react';
import type { RepoRecord } from '../types';

type Granularity = 'mensual' | 'trimestral' | 'anual';
type OwnerFilter = 'todos' | 'OsoPanda1' | 'AnubisVillasenor1';
type ForkFilter = 'todos' | 'originales' | 'forks';

interface ActivityPoint {
  period: string;
  osoPushed: number;
  anubisPushed: number;
  totalPushed: number;
  created: number;
  cumulativeRepos: number;
  sizeMb: number;
}

interface WeeklyCommitPoint {
  semana: string;
  commits: number;
}

interface RepoCommitSummary {
  fullName: string;
  status: 'ok' | 'pending' | 'error';
  total52w: number;
}

const TOOLTIP_STYLE = {
  backgroundColor: '#12161C',
  border: '1px solid #2A313C',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#F1F5F9',
};

function toPeriodKey(iso: string, granularity: Granularity): string | null {
  if (!iso || iso.length < 7) return null;
  const year = iso.slice(0, 4);
  const month = Number(iso.slice(5, 7));
  if (!/^\d{4}$/.test(year) || Number.isNaN(month) || month < 1 || month > 12) return null;
  if (granularity === 'anual') return year;
  if (granularity === 'trimestral') {
    const q = Math.ceil(month / 3);
    return `${year}-T${q}`;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

interface RepoActivityChartsProps {
  repos: RepoRecord[];
  compact?: boolean;
}

export function RepoActivityCharts({ repos, compact = false }: RepoActivityChartsProps) {
  const [granularity, setGranularity] = useState<Granularity>('mensual');
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('todos');
  const [forkFilter, setForkFilter] = useState<ForkFilter>('todos');

  // Optional live GitHub API weekly commit participation state
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [weeklyCommits, setWeeklyCommits] = useState<WeeklyCommitPoint[] | null>(null);
  const [commitSummaries, setCommitSummaries] = useState<RepoCommitSummary[]>([]);
  const [commitFetchedAt, setCommitFetchedAt] = useState<string | null>(null);

  const filteredRepos = useMemo(() => {
    return repos.filter((r) => {
      if (ownerFilter !== 'todos' && r.owner !== ownerFilter) return false;
      if (forkFilter === 'originales' && r.fork) return false;
      if (forkFilter === 'forks' && !r.fork) return false;
      return true;
    });
  }, [repos, ownerFilter, forkFilter]);

  const { series, languageData, totals } = useMemo(() => {
    const periodMap = new Map<
      string,
      { osoPushed: number; anubisPushed: number; created: number; sizeKb: number }
    >();

    const ensure = (key: string) => {
      let row = periodMap.get(key);
      if (!row) {
        row = { osoPushed: 0, anubisPushed: 0, created: 0, sizeKb: 0 };
        periodMap.set(key, row);
      }
      return row;
    };

    const langMap = new Map<string, { language: string; repos: number; sizeMb: number }>();

    let totalSizeKb = 0;
    let totalStars = 0;
    let totalForks = 0;
    let pushed2026 = 0;

    for (const r of filteredRepos) {
      totalSizeKb += r.sizeKb || 0;
      totalStars += r.stars || 0;
      totalForks += r.forks || 0;
      const pushIso = r.pushedAt || r.updatedAt || r.createdAt;
      if (pushIso.startsWith('2026')) pushed2026 += 1;

      const pushKey = toPeriodKey(pushIso, granularity);
      if (pushKey) {
        const entry = ensure(pushKey);
        if (r.owner === 'OsoPanda1') entry.osoPushed += 1;
        else entry.anubisPushed += 1;
        entry.sizeKb += r.sizeKb || 0;
      }

      const createKey = toPeriodKey(r.createdAt, granularity);
      if (createKey) {
        ensure(createKey).created += 1;
      }

      const lang = r.language || 'Sin especificar';
      const lRow = langMap.get(lang) ?? { language: lang, repos: 0, sizeMb: 0 };
      lRow.repos += 1;
      lRow.sizeMb = Number((lRow.sizeMb + (r.sizeKb || 0) / 1024).toFixed(1));
      langMap.set(lang, lRow);
    }

    const sortedKeys = Array.from(periodMap.keys()).sort();
    const displayKeys =
      granularity === 'mensual' ? sortedKeys.filter((k) => k >= '2024-01') : sortedKeys;

    let runningTotal = 0;
    // Count repos created strictly before the displayed window so the cumulative curve stays accurate
    if (granularity === 'mensual') {
      for (const k of sortedKeys) {
        if (k < '2024-01') {
          runningTotal += periodMap.get(k)?.created ?? 0;
        }
      }
    }

    const builtSeries: ActivityPoint[] = displayKeys.map((period) => {
      const row = periodMap.get(period)!;
      runningTotal += row.created;
      return {
        period,
        osoPushed: row.osoPushed,
        anubisPushed: row.anubisPushed,
        totalPushed: row.osoPushed + row.anubisPushed,
        created: row.created,
        cumulativeRepos: runningTotal,
        sizeMb: Number((row.sizeKb / 1024).toFixed(1)),
      };
    });

    const topLanguages = Array.from(langMap.values())
      .sort((a, b) => b.repos - a.repos)
      .slice(0, 8);

    return {
      series: builtSeries,
      languageData: topLanguages,
      totals: {
        count: filteredRepos.length,
        sizeMb: Number((totalSizeKb / 1024).toFixed(1)),
        stars: totalStars,
        forks: totalForks,
        pushed2026,
      },
    };
  }, [filteredRepos, granularity]);

  const fetchLiveCommits = async () => {
    setLoadingCommits(true);
    setCommitError(null);
    const candidates = [...filteredRepos]
      .filter((r) => !r.fork)
      .sort((a, b) => (b.pushedAt || '').localeCompare(a.pushedAt || ''))
      .slice(0, 8);

    if (candidates.length === 0) {
      setCommitError('No hay repositorios originales en el filtro actual.');
      setLoadingCommits(false);
      return;
    }

    try {
      const aggregate = new Array<number>(52).fill(0);
      const summaries: RepoCommitSummary[] = [];
      let anySuccess = false;

      for (const repo of candidates) {
        try {
          const res = await fetch(
            `https://api.github.com/repos/${repo.fullName}/stats/participation`,
            { headers: { Accept: 'application/vnd.github+json' } }
          );
          if (res.status === 202) {
            summaries.push({ fullName: repo.fullName, status: 'pending', total52w: 0 });
            continue;
          }
          if (!res.ok) {
            summaries.push({ fullName: repo.fullName, status: 'error', total52w: 0 });
            continue;
          }
          const json = (await res.json()) as { all?: number[] };
          if (Array.isArray(json.all) && json.all.length === 52) {
            let sum = 0;
            json.all.forEach((val, idx) => {
              const n = Number(val) || 0;
              aggregate[idx] += n;
              sum += n;
            });
            anySuccess = true;
            summaries.push({ fullName: repo.fullName, status: 'ok', total52w: sum });
          } else {
            summaries.push({ fullName: repo.fullName, status: 'error', total52w: 0 });
          }
        } catch {
          summaries.push({ fullName: repo.fullName, status: 'error', total52w: 0 });
        }
      }

      setCommitSummaries(summaries);
      if (!anySuccess) {
        setWeeklyCommits(null);
        setCommitError(
          'GitHub API está calculando las estadísticas (HTTP 202) o aplicó límite de tasa. Intenta de nuevo en unos segundos.'
        );
      } else {
        const now = Date.now();
        const points: WeeklyCommitPoint[] = aggregate.map((commits, i) => {
          const weekDate = new Date(now - (51 - i) * 7 * 86_400_000);
          return {
            semana: weekDate.toISOString().slice(5, 10),
            commits,
          };
        });
        setWeeklyCommits(points);
        setCommitFetchedAt(new Date().toISOString().slice(11, 19));
      }
    } finally {
      setLoadingCommits(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-gold">
            Recharts · Serie temporal verificable ({repos.length} repositorios)
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Evolución temporal de actividad en el ecosistema TAMV
          </h2>
          <p className="text-sm text-ink-muted max-w-3xl">
            Basado en metadatos reales de GitHub (<span className="font-mono text-xs text-ink">pushedAt</span>, <span className="font-mono text-xs text-ink">createdAt</span> y <span className="font-mono text-xs text-ink">sizeKb</span>). No se inventan conteos de commits fuera de línea; puedes consultar commits semanales reales bajo demanda.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-md border border-border-hairline bg-obsidian p-0.5">
            {([
              { id: 'mensual', label: 'Mensual' },
              { id: 'trimestral', label: 'Trimestral' },
              { id: 'anual', label: 'Anual' },
            ] as const).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`rounded-sm px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                  granularity === g.id ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por cuenta GitHub"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value as OwnerFilter)}
            className="rounded-md border border-border-strong bg-obsidian px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="todos">Ambas cuentas ({repos.length})</option>
            <option value="OsoPanda1">OsoPanda1</option>
            <option value="AnubisVillasenor1">AnubisVillasenor1</option>
          </select>

          <select
            aria-label="Filtrar por tipo de repositorio"
            value={forkFilter}
            onChange={(e) => setForkFilter(e.target.value as ForkFilter)}
            className="rounded-md border border-border-strong bg-obsidian px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="todos">Todos</option>
            <option value="originales">Solo originales</option>
            <option value="forks">Solo forks</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="rounded-lg border border-border-hairline bg-surface p-3.5">
          <div className="text-[10px] uppercase text-ink-subtle">Repos filtrados</div>
          <div className="mt-1 text-xl font-bold text-ink">{totals.count}</div>
        </div>
        <div className="rounded-lg border border-border-hairline bg-surface p-3.5">
          <div className="text-[10px] uppercase text-ink-subtle">Con push en 2026</div>
          <div className="mt-1 text-xl font-bold text-gold">{totals.pushed2026}</div>
        </div>
        <div className="rounded-lg border border-border-hairline bg-surface p-3.5">
          <div className="text-[10px] uppercase text-ink-subtle">Volumen total</div>
          <div className="mt-1 text-xl font-bold text-teal">{totals.sizeMb} MB</div>
        </div>
        <div className="rounded-lg border border-border-hairline bg-surface p-3.5">
          <div className="text-[10px] uppercase text-ink-subtle">Estrellas / Forks</div>
          <div className="mt-1 text-xl font-bold text-ink">
            {totals.stars} <span className="text-xs text-ink-subtle">/ {totals.forks}</span>
          </div>
        </div>
      </div>

      {/* Primary Composed Chart: Pushed activity stacked by owner + cumulative repo growth */}
      <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-ink">
              Actividad por último push (<span className="font-mono text-xs text-gold">pushedAt</span>) y crecimiento acumulado
            </h3>
            <p className="text-[11px] text-ink-subtle">
              {granularity === 'mensual'
                ? 'Ventana mensual 2024–2026 (cambia a Trimestral o Anual para ver desde 2015).'
                : 'Serie histórica completa según fecha de corte.'}
            </p>
          </div>
        </div>
        <div className={compact ? 'h-64 w-full' : 'h-80 w-full'}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="period"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={{ stroke: '#2A313C' }}
                tickLine={false}
                minTickGap={18}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fill: '#2DD4BF', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={{ color: '#D4AF37', fontWeight: 600, marginBottom: 4 }}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: '#CBD5E1' }} />
              <Bar
                yAxisId="left"
                dataKey="osoPushed"
                name="OsoPanda1 (push)"
                stackId="push"
                fill="#D4AF37"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="anubisPushed"
                name="AnubisVillasenor1 (push)"
                stackId="push"
                fill="#2DD4BF"
                radius={[3, 3, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="cumulativeRepos"
                name="Repos acumulados"
                stroke="#E2E8F0"
                strokeWidth={2}
                dot={{ r: 2, fill: '#E2E8F0' }}
                activeDot={{ r: 4, fill: '#D4AF37' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Row: Volume Area Chart + Top Languages Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-ink">
            Volumen de repositorios activos por periodo (MB)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <defs>
                  <linearGradient id="tamvSizeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#2DD4BF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={{ stroke: '#2A313C' }}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Area
                  type="monotone"
                  dataKey="sizeMb"
                  name="Tamaño (MB)"
                  stroke="#2DD4BF"
                  strokeWidth={2}
                  fill="url(#tamvSizeGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-ink">
            Distribución por lenguaje principal (Top 8)
          </h3>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={languageData}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 20, bottom: 4 }}
              >
                <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="language"
                  width={95}
                  tick={{ fill: '#E2E8F0', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="repos"
                  name="Repositorios"
                  fill="#D4AF37"
                  radius={[0, 3, 3, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live On-Demand Commits from GitHub API */}
      <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-ink flex items-center gap-2">
              <GitCommitHorizontal className="h-4 w-4 text-gold" />
              <span>Commits semanales en vivo (GitHub API pública)</span>
            </h3>
            <p className="text-xs text-ink-subtle">
              Consulta bajo demanda <span className="font-mono">/stats/participation</span> en los 8 repositorios originales más activos del filtro actual (sin datos simulados).
            </p>
          </div>
          <button
            type="button"
            disabled={loadingCommits}
            onClick={() => void fetchLiveCommits()}
            className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loadingCommits ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{loadingCommits ? 'Consultando GitHub...' : 'Consultar commits reales'}</span>
          </button>
        </div>

        {commitError && (
          <div className="flex items-start gap-2 rounded-md border border-gold/40 bg-gold/10 px-3 py-2.5 text-xs text-gold">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{commitError}</span>
          </div>
        )}

        {weeklyCommits && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-teal">
              <span>
                Total 52 semanas (repos respondidos OK):{' '}
                {weeklyCommits.reduce((acc, p) => acc + p.commits, 0)} commits
              </span>
              {commitFetchedAt && <span className="text-ink-subtle">Corte: {commitFetchedAt} UTC</span>}
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyCommits} margin={{ top: 6, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid stroke="#1E2530" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="semana"
                    tick={{ fill: '#94A3B8', fontSize: 10 }}
                    axisLine={{ stroke: '#2A313C' }}
                    tickLine={false}
                    minTickGap={20}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="commits" name="Commits semanales" fill="#D4AF37" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {commitSummaries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-border-hairline text-[11px] font-mono">
            {commitSummaries.map((s) => (
              <div
                key={s.fullName}
                className="rounded border border-border-hairline bg-obsidian px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <span className="truncate text-ink-muted" title={s.fullName}>
                  {s.fullName.split('/')[1]}
                </span>
                <span
                  className={
                    s.status === 'ok'
                      ? 'text-teal font-semibold shrink-0'
                      : s.status === 'pending'
                        ? 'text-gold shrink-0'
                        : 'text-[#F87171] shrink-0'
                  }
                >
                  {s.status === 'ok' ? `${s.total52w}` : s.status === 'pending' ? '202' : 'err'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
