import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Layers, ShieldCheck } from 'lucide-react';
import { RepoActivityCharts } from './RepoActivityCharts';
import type { NavSection, RepoRecord, TamvDataset } from '../types';

interface PanoramaViewProps {
  data: TamvDataset;
  repos: RepoRecord[];
  lastSyncedLabel: string;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (slug: string) => void;
}

const STATUS_META: { key: string; label: string; colorClass: string }[] = [
  {
    key: 'Comprobada en un servidor local',
    label: 'Comprobada en servidor local',
    colorClass: 'bg-teal',
  },
  {
    key: 'Implementada con pruebas automatizadas, sin recorrido de extremo a extremo',
    label: 'Pruebas automatizadas (sin E2E)',
    colorClass: 'bg-gold',
  },
  {
    key: 'Implementada, requiere configurar un servicio externo',
    label: 'Requiere servicio externo',
    colorClass: 'bg-[#64748B]',
  },
  {
    key: 'Parcial',
    label: 'Implementación parcial',
    colorClass: 'bg-[#B45309]',
  },
  {
    key: 'No implementada',
    label: 'No implementada',
    colorClass: 'bg-[#334155]',
  },
];

export function PanoramaView({
  data,
  repos,
  lastSyncedLabel,
  onNavigate,
  onOpenProject,
}: PanoramaViewProps) {
  const [hoveredYear, setHoveredYear] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [rdmImgFailed, setRdmImgFailed] = useState(false);
  const [sealImgFailed, setSealImgFailed] = useState(false);

  const stats = useMemo(() => {
    const originals = repos.filter((r) => !r.fork).length;
    const forks = repos.length - originals;
    const tsCount = repos.filter((r) => r.language === 'TypeScript').length;
    const years = ['2022', '2023', '2024', '2025', '2026'];
    const byYear = years.map((year) => {
      const yearRepos = repos.filter((r) => r.createdAt.startsWith(year));
      const oso = yearRepos.filter((r) => r.owner === 'OsoPanda1').length;
      const anubis = yearRepos.filter((r) => r.owner === 'AnubisVillasenor1').length;
      const ts = yearRepos.filter((r) => r.language === 'TypeScript').length;
      return { year, total: yearRepos.length, oso, anubis, ts };
    });
    const maxYearTotal = Math.max(...byYear.map((b) => b.total), 1);
    return { originals, forks, tsCount, byYear, maxYearTotal };
  }, [repos]);

  const activeYearData = stats.byYear.find((y) => y.year === hoveredYear) ?? stats.byYear[stats.byYear.length - 1];
  const coreProjects = data.ecosistema.proyectos.filter((p) => p.madurez === 'core' || p.madurez === 'active');

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Split Section */}
      <section className="relative overflow-hidden border-b border-border-hairline">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted font-mono">
                  <span>OsoPanda1 · AnubisVillasenor1</span>
                  <span aria-hidden="true">/</span>
                  <span>Corte {lastSyncedLabel}</span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.06] text-ink max-w-xl">
                  El ecosistema oculto tras dos perfiles de GitHub
                </h1>

                <p className="text-base sm:text-[17px] leading-relaxed text-ink-muted max-w-[60ch]">
                  Lectura forense unificada de <strong className="font-semibold text-ink">Edwin Oswaldo Castillo Trejo</strong> (Anubis Villaseñor): cómo una trayectoria de 2022 a 2026 evolucionó desde automatización en Telegram y contratos TON hasta una arquitectura soberana de 27 proyectos, heptafederación F1–F7 y gobernanza de inteligencia artificial.
                </p>

                <p className="text-xs font-mono text-gold">
                  Regla editorial: especificado ≠ implementado ≠ probado ≠ en producción
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('constelacion')}
                  className="inline-flex items-center gap-2 rounded-md bg-gold px-5 py-2.5 text-sm font-semibold text-obsidian whitespace-nowrap shrink-0 cursor-pointer hover:bg-gold-soft transition-colors"
                >
                  <span>Explorar constelación</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratorio')}
                  className="inline-flex items-center gap-2 rounded-md border border-border-strong px-5 py-2.5 text-sm font-medium text-ink whitespace-nowrap shrink-0 cursor-pointer hover:border-gold/70 hover:text-gold transition-colors"
                >
                  <span>Abrir laboratorio ejecutable</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[340px] lg:min-h-[420px] overflow-hidden rounded-lg border border-border-hairline bg-surface">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/tamv_hero_obsidian_1798339218267.jpg"
                    alt="Cámara subterránea en basalto volcánico con líneas de latón inspirada en Mineral del Monte"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface via-obsidian to-[#1B1912]">
                    <Layers className="h-12 w-12 text-gold/60" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                  <div className="text-xs text-ink-muted">
                    <div className="font-medium text-ink">Mineral del Monte · Pachuca, Hidalgo</div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">
                      ORCID {data.ecosistema.fundador.orcid} · ISNI {data.ecosistema.fundador.isni}
                    </div>
                  </div>
                  <a
                    href={data.sourceRepo}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-gold hover:text-gold-soft whitespace-nowrap shrink-0"
                  >
                    <span>Fuente</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column tabular KPI strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-t border-border-hairline pt-8 gap-6 sm:gap-8">
            <div>
              <div className="text-xs text-ink-muted">Repositorios públicos</div>
              <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-ink">
                {repos.length}
              </div>
              <div className="mt-1 text-xs text-ink-subtle font-mono tabular-nums">
                {stats.originals} originales · {stats.forks} forks
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Proyectos unificados</div>
              <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-ink">
                {data.ecosistema.meta.total}
              </div>
              <div className="mt-1 text-xs text-ink-subtle font-mono tabular-nums">
                {data.ecosistema.meta.madurez.core} core · {data.ecosistema.meta.madurez.active} activos · {data.ecosistema.meta.madurez.alpha} alpha
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Dominancia TypeScript</div>
              <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-gold">
                {Math.round((stats.tsCount / Math.max(repos.length, 1)) * 100)}%
              </div>
              <div className="mt-1 text-xs text-ink-subtle font-mono tabular-nums">
                {stats.tsCount} de {repos.length} repositorios
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Funciones registradas</div>
              <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-teal">
                {data.funciones.meta.total}
              </div>
              <div className="mt-1 text-xs text-ink-subtle font-mono tabular-nums">
                {data.funciones.meta.conteo['Comprobada en un servidor local'] ?? 0} comprobadas local
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Recharts Activity & Commits Timeline (163 repos) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <RepoActivityCharts repos={repos} compact />
      </section>

      {/* Era Evolution Chart + Cross-Account Bridge Topology */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Evolution 2022–2026 */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                  Dos épocas, una migración técnica
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted max-w-[58ch]">
                  Entre 2022 y 2024 predominaron Python, bots de Telegram y herramientas TON. En 2025–2026 la producción se disparó hacia TypeScript, gobernanza de IA y territorio digital.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-border-hairline bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-border-hairline">
                <div className="text-xs text-ink-muted font-mono">
                  Año activo: <span className="text-ink font-semibold">{activeYearData.year}</span>
                  {' · '}
                  <span className="text-ink tabular-nums">{activeYearData.total} repos</span>
                  {' · '}
                  <span className="text-gold tabular-nums">{activeYearData.ts} en TypeScript</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> OsoPanda1
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-teal" /> AnubisVillasenor1
                  </span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-5 gap-4 sm:gap-6 items-end h-56">
                {stats.byYear.map((row) => {
                  const osoH = (row.oso / stats.maxYearTotal) * 100;
                  const anuH = (row.anubis / stats.maxYearTotal) * 100;
                  const isActive = activeYearData.year === row.year;
                  return (
                    <button
                      key={row.year}
                      type="button"
                      onMouseEnter={() => setHoveredYear(row.year)}
                      onFocus={() => setHoveredYear(row.year)}
                      onClick={() => setHoveredYear(row.year)}
                      className="group flex h-full flex-col justify-end items-center gap-2 cursor-pointer focus:outline-none"
                    >
                      <span className={`font-mono text-xs tabular-nums transition-colors ${isActive ? 'text-ink font-semibold' : 'text-ink-subtle'}`}>
                        {row.total}
                      </span>
                      <div className="relative flex w-full max-w-[60px] flex-1 flex-col justify-end rounded-t-sm overflow-hidden bg-surface-elevated/50">
                        {row.anubis > 0 && (
                          <div
                            style={{ height: `${Math.max(anuH, 4)}%` }}
                            className={`w-full bg-teal transition-opacity duration-200 ${isActive ? 'opacity-100' : 'opacity-80 group-hover:opacity-100'}`}
                          />
                        )}
                        {row.oso > 0 && (
                          <div
                            style={{ height: `${Math.max(osoH, 2)}%` }}
                            className={`w-full bg-gold transition-opacity duration-200 ${isActive ? 'opacity-100' : 'opacity-75 group-hover:opacity-100'}`}
                          />
                        )}
                      </div>
                      <span className={`font-mono text-xs tabular-nums ${isActive ? 'text-gold font-semibold' : 'text-ink-muted'}`}>
                        {row.year}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-border-hairline grid grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-ink-subtle">Era Telegram / TON (2022–2024)</div>
                  <div className="mt-1 font-mono text-sm text-ink tabular-nums">
                    {repos.filter((r) => r.createdAt.slice(0, 4) <= '2024').length} repositorios antecedentes
                  </div>
                </div>
                <div>
                  <div className="text-ink-subtle">Era TAMV Soberano (2025–2026)</div>
                  <div className="mt-1 font-mono text-sm text-gold tabular-nums">
                    {repos.filter((r) => r.createdAt.slice(0, 4) >= '2025').length} repositorios activos
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Cross-Account Bridge Repos */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Puentes entre ambas cuentas
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Tres repositorios vinculan bidireccionalmente a OsoPanda1 y AnubisVillasenor1, confirmando un solo núcleo arquitectónico.
              </p>
            </div>

            <div className="flex-1 divide-y divide-border-hairline border-y border-border-hairline">
              {data.bridges.map((bridge) => (
                <div key={bridge.name} className="py-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={`https://github.com/${bridge.origin}/${bridge.name}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-sm font-medium text-ink hover:text-gold transition-colors break-all"
                    >
                      {bridge.name}
                    </a>
                    <span className="font-mono text-xs text-ink-subtle tabular-nums shrink-0">
                      {bridge.sizeMb.toFixed(1)} MB
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className={bridge.origin === 'OsoPanda1' ? 'text-gold' : 'text-teal'}>
                      {bridge.origin}
                    </span>
                    <ArrowRight className="h-3 w-3 text-ink-subtle shrink-0" />
                    <span className={bridge.target === 'OsoPanda1' ? 'text-gold' : 'text-teal'}>
                      {bridge.target} (fork)
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">{bridge.role}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('perfiles')}
              className="inline-flex items-center gap-2 text-sm font-medium text-gold hover:text-gold-soft cursor-pointer self-start"
            >
              <span>Inspeccionar los {repos.length} repositorios</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Core & Active Ecosystem Strip */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border-hairline pb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              Núcleo y proyectos activos
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              Los 8 pilares con madurez core o activa dentro del catálogo unificado de 27 proyectos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('constelacion')}
            className="text-sm font-medium text-gold hover:text-gold-soft whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver los 27 proyectos
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-8">
          {coreProjects.map((project) => (
            <button
              key={project.slug}
              type="button"
              onClick={() => onOpenProject(project.slug)}
              className="group flex flex-col justify-between text-left border-t border-border-hairline pt-4 cursor-pointer hover:border-gold transition-colors"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-ink-subtle font-mono">
                  <span className={project.madurez === 'core' ? 'text-gold' : 'text-teal'}>
                    {project.madurez === 'core' ? 'Core' : 'Activo'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{project.categoria}</span>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-ink group-hover:text-gold transition-colors">
                  {project.titulo}
                </h3>
                <p className="mt-1 text-xs font-medium text-ink-muted">{project.subtitulo}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-muted line-clamp-3">
                  {project.descripcion}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-ink-muted group-hover:text-gold transition-colors">
                <span>Abrir expediente</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Honest Functional Evidence Breakdown + Territorial Twin Visual */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Estado real de las {data.funciones.meta.total} funciones
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Sin métricas inventadas ni puntajes inflados. El registro versionado distingue explícitamente entre lo comprobado en local, lo probado de forma unitaria, lo que depende de servicios externos y lo pendiente.
              </p>
            </div>

            <div className="space-y-4">
              {STATUS_META.map((item) => {
                const count = data.funciones.meta.conteo[item.key] ?? 0;
                const pct = Math.round((count / data.funciones.meta.total) * 100);
                return (
                  <div key={item.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-muted">{item.label}</span>
                      <span className="font-mono tabular-nums text-ink">
                        {count} <span className="text-ink-subtle">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-sm bg-surface-elevated overflow-hidden">
                      <div
                        className={`h-full ${item.colorClass}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('federaciones')}
              className="inline-flex items-center gap-2 text-sm font-medium text-gold hover:text-gold-soft cursor-pointer self-start"
            >
              <span>Auditar tabla de funciones y Heptafederación</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-lg border border-border-hairline bg-surface">
              {!rdmImgFailed ? (
                <img
                  src="/src/assets/images/rdm_territorial_twin_1798339218465.jpg"
                  alt="Vista arquitectónica nocturna de Real del Monte, Hidalgo entre neblina de montaña"
                  referrerPolicy="no-referrer"
                  onError={() => setRdmImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-surface-elevated">
                  <ShieldCheck className="h-12 w-12 text-teal/60" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 space-y-2">
                <div className="text-xs font-mono text-teal">Anclaje territorial · Nodo Cero</div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-ink">
                  Real del Monte como laboratorio vivo
                </h3>
                <p className="text-sm text-ink-muted max-w-lg">
                  Más de una decena de repositorios aterrizan la arquitectura en turismo inteligente, patrimonio cultural y preservación comunitaria en Hidalgo.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Open Research Topics & Founder Sovereignty Record */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="border-b border-border-hairline pb-4">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                Seis líneas abiertas de investigación
              </h2>
            </div>

            <div className="divide-y divide-border-hairline">
              {data.ecosistema.topicos.map((topic, idx) => (
                <div key={topic.slug} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4">
                    <div className="font-mono text-xs text-ink-subtle tabular-nums">
                      0{idx + 1}. {topic.area}
                    </div>
                    <h3 className="mt-1 font-display text-base font-semibold text-ink">
                      {topic.titulo}
                    </h3>
                  </div>
                  <div className="sm:col-span-8 space-y-1.5">
                    <p className="text-sm leading-relaxed text-ink-muted">{topic.pregunta}</p>
                    <div className="text-xs text-ink-subtle">{topic.formato}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md border border-border-hairline bg-obsidian">
                  {!sealImgFailed ? (
                    <img
                      src="/src/assets/images/sovereign_seal_emblem_1798339218376.jpg"
                      alt="Emblema heptagonal tallado en obsidiana y oro representando siete federaciones"
                      referrerPolicy="no-referrer"
                      onError={() => setSealImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-gold font-display font-bold">
                      7
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-mono text-gold">Titular único declarado</div>
                  <h3 className="font-display text-lg font-semibold text-ink leading-tight mt-0.5">
                    {data.ecosistema.fundador.nombre}
                  </h3>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-ink-muted">
                {data.ecosistema.fundador.afiliacion}
              </p>

              <dl className="space-y-2 border-t border-border-hairline pt-4 text-xs font-mono">
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-subtle">ORCID</dt>
                  <dd className="text-ink tabular-nums">{data.ecosistema.fundador.orcid}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-subtle">ISNI</dt>
                  <dd className="text-ink tabular-nums">{data.ecosistema.fundador.isni}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-subtle">Firma técnica</dt>
                  <dd className="text-ink">Anubis Villaseñor</dd>
                </div>
              </dl>

              <div className="border-t border-border-hairline pt-4 space-y-1.5">
                <div className="text-xs font-medium text-ink">Líneas de trabajo</div>
                <ul className="space-y-1 text-xs text-ink-muted">
                  {data.ecosistema.fundador.lineas.map((linea) => (
                    <li key={linea} className="leading-relaxed">
                      · {linea}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
