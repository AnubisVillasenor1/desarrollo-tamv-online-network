import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import type { GitHubProfile, RepoRecord } from '../types';

interface ProfilesViewProps {
  profiles: {
    OsoPanda1: GitHubProfile;
    AnubisVillasenor1: GitHubProfile;
  };
  repos: RepoRecord[];
}

export function ProfilesView({ profiles, repos }: ProfilesViewProps) {
  const [query, setQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'OsoPanda1' | 'AnubisVillasenor1'>('all');
  const [originFilter, setOriginFilter] = useState<'all' | 'orig' | 'fork'>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [epochFilter, setEpochFilter] = useState<'all' | 'modern' | 'legacy'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'size' | 'name'>('updated');

  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    repos.forEach((r) => counts.set(r.language, (counts.get(r.language) ?? 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [repos]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repos
      .filter((r) => {
        if (ownerFilter !== 'all' && r.owner !== ownerFilter) return false;
        if (originFilter === 'orig' && r.fork) return false;
        if (originFilter === 'fork' && !r.fork) return false;
        if (langFilter !== 'all' && r.language !== langFilter) return false;
        if (epochFilter === 'modern' && r.createdAt.slice(0, 4) < '2025') return false;
        if (epochFilter === 'legacy' && r.createdAt.slice(0, 4) > '2024') return false;
        if (q) {
          const hay = `${r.name} ${r.description} ${r.language} ${r.owner}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
        if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
        if (sortBy === 'size') return b.sizeKb - a.sizeKb;
        return a.name.localeCompare(b.name);
      });
  }, [repos, query, ownerFilter, originFilter, langFilter, epochFilter, sortBy]);

  const profileStats = useMemo(() => {
    const calc = (login: 'OsoPanda1' | 'AnubisVillasenor1') => {
      const list = repos.filter((r) => r.owner === login);
      const orig = list.filter((r) => !r.fork).length;
      const fork = list.length - orig;
      const ts = list.filter((r) => r.language === 'TypeScript').length;
      const py = list.filter((r) => r.language === 'Python').length;
      const totalMb = list.reduce((acc, r) => acc + r.sizeKb, 0) / 1024;
      return { total: list.length, orig, fork, ts, py, totalMb };
    };
    return {
      OsoPanda1: calc('OsoPanda1'),
      AnubisVillasenor1: calc('AnubisVillasenor1'),
    };
  }, [repos]);

  const formatSize = (kb: number) => {
    if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
    return `${kb} KB`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <div className="space-y-2 border-b border-border-hairline pb-8">
        <div className="text-xs font-mono text-gold">Análisis comparativo de identidad y repositorios</div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Dos cuentas, un solo arquitecto
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
          Comparación estructural entre el repositorio histórico <span className="font-mono text-ink">OsoPanda1</span> (creado en diciembre 2022) y el perfil curatorial de gobernanza <span className="font-mono text-ink">AnubisVillasenor1</span> (creado en octubre 2026).
        </p>
      </div>

      {/* Side-by-side profile comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {(['OsoPanda1', 'AnubisVillasenor1'] as const).map((login) => {
          const p = profiles[login];
          const s = profileStats[login];
          const isAnubis = login === 'AnubisVillasenor1';
          return (
            <div
              key={login}
              className="rounded-lg border border-border-hairline bg-surface p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className={`text-xs font-mono ${isAnubis ? 'text-teal' : 'text-gold'}`}>
                      @{p.login} · Desde {p.createdAt.slice(0, 10)}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                      {p.name}
                    </h2>
                    <p className="mt-1 text-xs text-ink-subtle">
                      {[p.company, p.location].filter(Boolean).join(' · ') || 'Sin ubicación'}
                    </p>
                  </div>
                  <a
                    href={p.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-gold whitespace-nowrap shrink-0"
                  >
                    <span>GitHub</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>

                <p className="text-sm leading-relaxed text-ink-muted whitespace-pre-line">
                  {p.bio || 'Sin biografía pública.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-border-hairline pt-5">
                <div>
                  <div className="text-xs text-ink-subtle">Públicos</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">{s.total}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-subtle">Originales</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">{s.orig}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-subtle">TypeScript</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-gold">{s.ts}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-subtle">Volumen</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">
                    {s.totalMb >= 1000 ? `${(s.totalMb / 1024).toFixed(1)} GB` : `${Math.round(s.totalMb)} MB`}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Language distribution bar chart */}
      <div className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Distribución de lenguajes</h2>
            <p className="text-xs text-ink-muted mt-1">
              Haz clic en un lenguaje para filtrar el explorador de repositorios.
            </p>
          </div>
          {langFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setLangFilter('all')}
              className="text-xs font-medium text-gold hover:text-gold-soft cursor-pointer"
            >
              Limpiar filtro ({langFilter})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3.5">
          {languages.map(([lang, count]) => {
            const pct = Math.round((count / Math.max(repos.length, 1)) * 100);
            const selected = langFilter === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => setLangFilter(selected ? 'all' : lang)}
                className="group text-left space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className={selected ? 'text-gold font-semibold' : 'text-ink-muted group-hover:text-ink'}>
                    {lang}
                  </span>
                  <span className="font-mono tabular-nums text-ink-subtle">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-sm bg-surface-elevated overflow-hidden">
                  <div
                    className={`h-full transition-colors ${selected ? 'bg-gold' : lang === 'TypeScript' ? 'bg-gold/80' : lang === 'Python' ? 'bg-teal/80' : 'bg-[#64748B]'}`}
                    style={{ width: `${Math.max(pct, 2)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Repository Explorer */}
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, descripción o lenguaje..."
              className="w-full rounded-md border border-border-hairline bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5">
              {([
                { id: 'all', label: 'Ambos' },
                { id: 'OsoPanda1', label: 'OsoPanda1' },
                { id: 'AnubisVillasenor1', label: 'Anubis' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOwnerFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                    ownerFilter === tab.id ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5">
              {([
                { id: 'all', label: 'Todos' },
                { id: 'orig', label: 'Originales' },
                { id: 'fork', label: 'Forks' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOriginFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                    originFilter === tab.id ? 'bg-surface-elevated text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5">
              {([
                { id: 'all', label: 'Todas las eras' },
                { id: 'modern', label: '2025–2026' },
                { id: 'legacy', label: '2022–2024' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEpochFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                    epochFilter === tab.id ? 'bg-surface-elevated text-teal' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Ordenar repositorios"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updated' | 'created' | 'size' | 'name')}
              className="rounded-md border border-border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none cursor-pointer"
            >
              <option value="updated">Más recientes</option>
              <option value="created">Fecha de creación</option>
              <option value="size">Mayor tamaño</option>
              <option value="name">Alfabético</option>
            </select>
          </div>
        </div>

        <div className="text-xs font-mono text-ink-subtle tabular-nums">
          Mostrando {filtered.length} de {repos.length} repositorios
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-border-hairline bg-surface p-10 text-center space-y-3">
            <p className="text-sm text-ink-muted">Ningún repositorio coincide con los filtros actuales.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOwnerFilter('all');
                setOriginFilter('all');
                setLangFilter('all');
                setEpochFilter('all');
              }}
              className="rounded-md border border-border-strong px-4 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-hairline bg-surface-elevated/60 text-xs text-ink-subtle">
                <tr>
                  <th className="py-3 px-4 font-medium">Repositorio</th>
                  <th className="py-3 px-4 font-medium">Cuenta</th>
                  <th className="py-3 px-4 font-medium">Lenguaje</th>
                  <th className="py-3 px-4 font-medium">Origen</th>
                  <th className="py-3 px-4 font-medium text-right">Tamaño</th>
                  <th className="py-3 px-4 font-medium text-right">Actualizado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filtered.map((repo) => (
                  <tr key={`${repo.owner}-${repo.id}`} className="hover:bg-surface-elevated/40 transition-colors">
                    <td className="py-3 px-4 max-w-md">
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-[13px] font-medium text-ink hover:text-gold transition-colors"
                      >
                        <span>{repo.name}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 opacity-60" />
                      </a>
                      {repo.description && (
                        <p className="mt-0.5 text-xs text-ink-muted line-clamp-1">{repo.description}</p>
                      )}
                    </td>
                    <td className={`py-3 px-4 font-mono text-xs whitespace-nowrap ${repo.owner === 'AnubisVillasenor1' ? 'text-teal' : 'text-gold'}`}>
                      {repo.owner}
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">{repo.language}</td>
                    <td className="py-3 px-4 text-xs text-ink-subtle whitespace-nowrap">
                      {repo.fork ? 'Fork' : 'Original'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-ink-muted whitespace-nowrap">
                      {formatSize(repo.sizeKb)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-ink-subtle whitespace-nowrap">
                      {repo.updatedAt.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
