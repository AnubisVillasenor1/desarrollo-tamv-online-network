import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { EcosystemProject } from '../types';

interface ConstellationViewProps {
  projects: EcosystemProject[];
  selectedSlug: string | null;
  onSelectSlug: (slug: string | null) => void;
}

const CATEGORY_LABEL: Record<string, string> = {
  architecture: 'Arquitectura',
  ai: 'IA y Gobernanza',
  academia: 'Academia y Cultura',
  territory: 'Territorio',
};

const MATURITY_LABEL: Record<string, string> = {
  core: 'Core',
  active: 'Activo',
  alpha: 'Alpha',
};

interface NodePos {
  project: EcosystemProject;
  x: number;
  y: number;
  ring: number;
}

export function ConstellationView({
  projects,
  selectedSlug,
  onSelectSlug,
}: ConstellationViewProps) {
  const [query, setQuery] = useState('');
  const [maturityFilter, setMaturityFilter] = useState<'all' | 'core' | 'active' | 'alpha'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'architecture' | 'ai' | 'academia' | 'territory'>('all');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const cx = 420;
  const cy = 300;

  const nodes: NodePos[] = useMemo(() => {
    const core = projects.filter((p) => p.madurez === 'core');
    const active = projects.filter((p) => p.madurez === 'active');
    const alpha = projects.filter((p) => p.madurez === 'alpha');

    const result: NodePos[] = [];
    core.forEach((project, idx) => {
      const angle = idx * Math.PI - Math.PI / 6;
      const r = core.length > 1 ? 66 : 0;
      result.push({ project, x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r, ring: 0 });
    });
    active.forEach((project, idx) => {
      const angle = (idx / active.length) * Math.PI * 2 - Math.PI / 2;
      const rx = 185;
      const ry = 148;
      result.push({ project, x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry, ring: 1 });
    });
    alpha.forEach((project, idx) => {
      const angle = (idx / alpha.length) * Math.PI * 2 - Math.PI / 2 + 0.14;
      const rx = 345;
      const ry = 248;
      result.push({ project, x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry, ring: 2 });
    });
    return result;
  }, [projects]);

  const edges = useMemo(() => {
    const bySlug = new Map(nodes.map((n) => [n.project.slug, n]));
    const coreMdx = bySlug.get('md-x4-md-x5');
    const coreBook = bySlug.get('bookpi');
    const hubIsa = bySlug.get('isabella-villasenor-ai');

    const lines: { from: NodePos; to: NodePos; key: string; primary: boolean }[] = [];
    if (coreMdx && coreBook) {
      lines.push({ from: coreMdx, to: coreBook, key: 'core-link', primary: true });
    }
    nodes.forEach((n) => {
      if (n.ring === 1 && coreMdx && coreBook) {
        const anchor = n.project.categoria === 'ai' || n.project.categoria === 'architecture' ? coreMdx : coreBook;
        lines.push({ from: n, to: anchor, key: `${n.project.slug}-${anchor.project.slug}`, primary: true });
      }
      if (n.ring === 2) {
        const anchor =
          n.project.categoria === 'ai' && hubIsa
            ? hubIsa
            : n.project.categoria === 'architecture' && coreMdx
            ? coreMdx
            : coreBook ?? coreMdx;
        if (anchor) {
          lines.push({ from: n, to: anchor, key: `${n.project.slug}-${anchor.project.slug}`, primary: false });
        }
      }
    });
    return lines;
  }, [nodes]);

  const matchesFilter = (p: EcosystemProject) => {
    if (maturityFilter !== 'all' && p.madurez !== maturityFilter) return false;
    if (categoryFilter !== 'all' && p.categoria !== categoryFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return `${p.titulo} ${p.subtitulo} ${p.descripcion}`.toLowerCase().includes(q);
    }
    return true;
  };

  const filteredProjects = projects.filter(matchesFilter);
  const selectedProject =
    projects.find((p) => p.slug === selectedSlug) ??
    projects.find((p) => p.slug === 'md-x4-md-x5') ??
    projects[0];

  const activeFocusSlug = hoveredSlug ?? selectedProject?.slug ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="space-y-2 border-b border-border-hairline pb-8">
        <div className="text-xs font-mono text-gold">Constelación de los 27 proyectos unificados</div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Mapa orbital del ecosistema TAMV
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
          Tres anillos concéntricos según la madurez declarada en origen: núcleo (<span className="text-gold">MD-X4/MD-X5</span> y <span className="text-gold">BookPI</span>), seis sistemas activos en el anillo medio y diecinueve módulos alpha en la órbita exterior. Selecciona cualquier nodo para abrir su expediente con límites declarados.
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar proyecto..."
            className="w-full rounded-md border border-border-hairline bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5">
            {([
              { id: 'all', label: 'Todos (27)' },
              { id: 'core', label: 'Core (2)' },
              { id: 'active', label: 'Activos (6)' },
              { id: 'alpha', label: 'Alpha (19)' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMaturityFilter(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                  maturityFilter === t.id ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | 'architecture' | 'ai' | 'academia' | 'territory')
            }
            className="rounded-md border border-border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none cursor-pointer"
          >
            <option value="all">Todas las categorías</option>
            <option value="architecture">Arquitectura</option>
            <option value="ai">IA y Gobernanza</option>
            <option value="academia">Academia y Cultura</option>
            <option value="territory">Territorio</option>
          </select>
        </div>
      </div>

      {/* Main Split: Orbital Map + Dossier Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-8 rounded-lg border border-border-hairline bg-surface p-3 sm:p-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-2 text-xs text-ink-subtle font-mono">
            <span>Haz clic en un nodo para inspeccionar</span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold" /> Core</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-teal" /> Activo</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#64748B]" /> Alpha</span>
            </div>
          </div>

          <div className="w-full overflow-hidden rounded-md bg-obsidian border border-border-hairline/70 flex-1 flex items-center justify-center">
            <svg
              viewBox="0 0 840 600"
              className="w-full h-auto max-h-[560px]"
              role="img"
              aria-label="Grafo orbital de los 27 proyectos del ecosistema TAMV"
            >
              {/* Concentric orbital guide ellipses */}
              <ellipse cx={cx} cy={cy} rx={66} ry={66} fill="none" stroke="#212A36" strokeDasharray="3 5" strokeWidth="1" />
              <ellipse cx={cx} cy={cy} rx={185} ry={148} fill="none" stroke="#212A36" strokeWidth="1" />
              <ellipse cx={cx} cy={cy} rx={345} ry={248} fill="none" stroke="#18202B" strokeWidth="1" />

              {/* Ring labels */}
              <text x={cx} y={cy - 156} textAnchor="middle" fill="#66758A" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                Proyectos activos (6)
              </text>
              <text x={cx} y={cy - 256} textAnchor="middle" fill="#4E5C70" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                Órbita alpha (19)
              </text>

              {/* Edges */}
              {edges.map((e) => {
                const connected =
                  activeFocusSlug === e.from.project.slug || activeFocusSlug === e.to.project.slug;
                return (
                  <line
                    key={e.key}
                    x1={e.from.x}
                    y1={e.from.y}
                    x2={e.to.x}
                    y2={e.to.y}
                    stroke={connected ? '#D4A853' : e.primary ? '#293444' : '#18202B'}
                    strokeWidth={connected ? 1.5 : 0.85}
                    strokeOpacity={connected ? 0.9 : 0.7}
                  />
                );
              })}

              {/* Nodes */}
              {nodes.map((n) => {
                const visible = matchesFilter(n.project);
                const selected = selectedProject?.slug === n.project.slug;
                const hovered = hoveredSlug === n.project.slug;
                const radius = n.ring === 0 ? 13 : n.ring === 1 ? 9 : 6.5;
                const fill =
                  n.ring === 0 ? '#D4A853' : n.ring === 1 ? '#2DD4BF' : '#64748B';
                const labelY = n.y >= cy ? n.y + radius + 13 : n.y - radius - 8;
                const shortTitle = n.project.titulo.length > 22 ? `${n.project.titulo.slice(0, 20)}…` : n.project.titulo;

                return (
                  <g
                    key={n.project.slug}
                    transform={`translate(${n.x}, ${n.y})`}
                    onClick={() => onSelectSlug(n.project.slug)}
                    onMouseEnter={() => setHoveredSlug(n.project.slug)}
                    onMouseLeave={() => setHoveredSlug(null)}
                    className="cursor-pointer"
                    opacity={visible ? 1 : 0.16}
                  >
                    {(selected || hovered) && (
                      <circle
                        r={radius + 6}
                        fill="none"
                        stroke={selected ? '#D4A853' : '#EEF2F6'}
                        strokeWidth={1.5}
                        strokeOpacity={0.8}
                      />
                    )}
                    <circle r={radius} fill={fill} stroke="#090C10" strokeWidth={1.5} />
                    <text
                      x={0}
                      y={labelY - n.y}
                      textAnchor="middle"
                      fill={selected || hovered ? '#EEF2F6' : n.ring === 0 ? '#E5C47B' : '#93A1B3'}
                      fontSize={n.ring === 0 ? 11.5 : n.ring === 1 ? 10.5 : 9}
                      fontWeight={selected || n.ring === 0 ? 600 : 400}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {shortTitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Project Dossier */}
        <aside className="lg:col-span-4 rounded-lg border border-border-hairline bg-surface p-6 flex flex-col justify-between gap-6">
          {selectedProject ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-ink-subtle">
                    <span className={selectedProject.madurez === 'core' ? 'text-gold' : selectedProject.madurez === 'active' ? 'text-teal' : 'text-ink-muted'}>
                      {MATURITY_LABEL[selectedProject.madurez] ?? selectedProject.madurez}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABEL[selectedProject.categoria] ?? selectedProject.categoria}</span>
                  </div>
                  {selectedSlug && (
                    <button
                      type="button"
                      aria-label="Cerrar selección"
                      onClick={() => onSelectSlug(null)}
                      className="text-ink-subtle hover:text-ink cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink leading-tight">
                    {selectedProject.titulo}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-gold/90">
                    {selectedProject.subtitulo}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-ink-muted">
                  {selectedProject.descripcion}
                </p>

                <div className="border-t border-border-hairline pt-4 space-y-2">
                  <div className="text-xs font-medium text-ink">Límites declarados en origen</div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {selectedProject.limites}
                  </p>
                </div>
              </div>

              <div className="border-t border-border-hairline pt-4 flex items-center justify-between gap-3 text-xs font-mono">
                <span className="text-ink-subtle">
                  Verificación: <span className="text-ink-muted">{selectedProject.verificacion === 'unverified' ? 'no auditada externamente' : selectedProject.verificacion}</span>
                </span>
                {selectedProject.urlFuente && (
                  <a
                    href={selectedProject.urlFuente}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-gold hover:text-gold-soft shrink-0"
                  >
                    <span>Fuente</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-muted">Selecciona un nodo para consultar su expediente.</p>
          )}
        </aside>
      </div>

      {/* Full Catalog Grid */}
      <div className="space-y-5">
        <div className="flex items-end justify-between border-b border-border-hairline pb-3">
          <h2 className="font-display text-xl font-semibold text-ink">
            Catálogo completo ({filteredProjects.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
          {filteredProjects.map((p) => {
            const isSelected = selectedProject?.slug === p.slug;
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => {
                  onSelectSlug(p.slug);
                  window.scrollTo({ top: 140, behavior: 'smooth' });
                }}
                className={`text-left border-t pt-4 pb-2 transition-colors cursor-pointer ${
                  isSelected ? 'border-gold' : 'border-border-hairline hover:border-border-strong'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono text-ink-subtle">
                  <span className={p.madurez === 'core' ? 'text-gold' : p.madurez === 'active' ? 'text-teal' : 'text-ink-muted'}>
                    {MATURITY_LABEL[p.madurez]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{CATEGORY_LABEL[p.categoria]}</span>
                </div>
                <h3 className={`mt-1.5 font-display text-base font-semibold ${isSelected ? 'text-gold' : 'text-ink'}`}>
                  {p.titulo}
                </h3>
                <p className="mt-1 text-xs text-ink-muted line-clamp-2">{p.subtitulo}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
