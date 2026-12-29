import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { LiveKernelState } from '../lib/runtimeApi';
import type { EcosystemProject, RepoRecord } from '../types';
import type { LiveNavSection } from './TopBar';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  kernel: LiveKernelState | null;
  repos: RepoRecord[];
  projects: EcosystemProject[];
  onNavigate: (section: LiveNavSection) => void;
}

interface SearchHit {
  id: string;
  grupo: 'BookPI' | 'Expedientes' | 'Alertas' | 'Isabella' | 'Proyectos' | 'Repos GitHub';
  titulo: string;
  detalle: string;
  target?: LiveNavSection;
  externalUrl?: string;
}

export function GlobalSearchModal({
  open,
  onClose,
  kernel,
  repos,
  projects,
  onNavigate,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];

    if (kernel) {
      for (const r of kernel.ledger) {
        if (
          !q ||
          `${r.id} ${r.action} ${r.payloadSummary} ${r.actor} ${r.federation} ${r.hash}`.toLowerCase().includes(q)
        ) {
          hits.push({
            id: `bpi-${r.id}`,
            grupo: 'BookPI',
            titulo: `#${r.index} · ${r.id} · ${r.action}`,
            detalle: r.payloadSummary,
            target: 'ecosistema',
          });
        }
      }
      for (const e of kernel.expedientes) {
        if (!q || `${e.id} ${e.titulo} ${e.contenido} ${e.clasificacion} ${e.estado}`.toLowerCase().includes(q)) {
          hits.push({
            id: `exp-${e.id}`,
            grupo: 'Expedientes',
            titulo: `${e.id} · ${e.titulo}`,
            detalle: `${e.estado} · ${e.clasificacion} · ${e.territorio}`,
            target: 'rdm',
          });
        }
      }
      for (const a of kernel.alertas) {
        if (!q || `${a.id} ${a.titulo} ${a.descripcion} ${a.nivel}`.toLowerCase().includes(q)) {
          hits.push({
            id: `alt-${a.id}`,
            grupo: 'Alertas',
            titulo: `${a.id} · ${a.titulo}`,
            detalle: `${a.nivel} · ${a.estado}`,
            target: 'rdm',
          });
        }
      }
      for (const p of kernel.propuestasIsabella) {
        if (!q || `${p.id} ${p.titulo} ${p.resumen} ${p.federacionObjetivo}`.toLowerCase().includes(q)) {
          hits.push({
            id: `isa-${p.id}`,
            grupo: 'Isabella',
            titulo: `${p.id} · ${p.titulo}`,
            detalle: `${p.estadoHitl} · ${p.federacionObjetivo} · riesgo ${p.riesgo}`,
            target: 'isabella',
          });
        }
      }
    }

    for (const pr of projects) {
      if (!q || `${pr.titulo} ${pr.subtitulo} ${pr.descripcion} ${pr.categoria}`.toLowerCase().includes(q)) {
        hits.push({
          id: `proj-${pr.slug}`,
          grupo: 'Proyectos',
          titulo: pr.titulo,
          detalle: `${pr.madurez} · ${pr.subtitulo}`,
          target: 'archivo',
        });
      }
    }

    for (const repo of repos) {
      if (!q || `${repo.name} ${repo.description} ${repo.language} ${repo.owner}`.toLowerCase().includes(q)) {
        hits.push({
          id: `repo-${repo.owner}-${repo.id}`,
          grupo: 'Repos GitHub',
          titulo: `${repo.owner}/${repo.name}`,
          detalle: `${repo.language} · ${repo.description || 'Sin descripción'}`,
          externalUrl: repo.url,
        });
      }
    }

    return q ? hits.slice(0, 36) : hits.slice(0, 18);
  }, [query, kernel, repos, projects]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-obsidian/80 backdrop-blur-sm px-4 pt-16 sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buscador global de TAMV OS"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-lg border border-border-strong bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border-hairline px-4 py-3.5">
          <Search className="h-4 w-4 text-gold shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar recibos BookPI, expedientes, propuestas, 27 proyectos o 163 repos..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <button
            type="button"
            aria-label="Cerrar búsqueda"
            onClick={onClose}
            className="text-ink-subtle hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-border-hairline">
          {results.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              Sin coincidencias para «{query}».
            </div>
          ) : (
            results.map((hit) =>
              hit.externalUrl ? (
                <a
                  key={hit.id}
                  href={hit.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={onClose}
                  className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-surface-elevated/60 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-teal">{hit.grupo}</div>
                    <div className="text-sm font-medium text-ink truncate">{hit.titulo}</div>
                    <div className="text-xs text-ink-muted truncate">{hit.detalle}</div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-ink-subtle shrink-0 mt-1" />
                </a>
              ) : (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    if (hit.target) onNavigate(hit.target);
                    onClose();
                  }}
                  className="w-full text-left flex items-start justify-between gap-4 px-4 py-3 hover:bg-surface-elevated/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-gold">{hit.grupo}</div>
                    <div className="text-sm font-medium text-ink truncate">{hit.titulo}</div>
                    <div className="text-xs text-ink-muted truncate">{hit.detalle}</div>
                  </div>
                  <span className="text-[11px] font-mono text-ink-subtle shrink-0 mt-1">
                    Ir →
                  </span>
                </button>
              )
            )
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border-hairline bg-obsidian/60 px-4 py-2 text-[11px] font-mono text-ink-subtle">
          <span>{results.length} resultados mostrados</span>
          <span>ESC para cerrar · Ctrl/⌘ + K para abrir</span>
        </div>
      </div>
    </div>
  );
}
