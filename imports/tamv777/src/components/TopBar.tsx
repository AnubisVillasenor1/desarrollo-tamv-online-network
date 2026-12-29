import { useEffect, useRef, useState } from 'react';
import { ChevronDown, DatabaseBackup, Menu, RefreshCw, X } from 'lucide-react';
import tamvAtlasEmblem from '../assets/images/tamv_atlas_emblem_1798509131637.jpg';

export type LiveNavSection =
  | 'ecosistema'
  | 'hub'
  | 'hypercore'
  | 'gobernanza'
  | 'isabella'
  | 'rdm'
  | 'federacion'
  | 'drive'
  | 'archivo'
  | 'auditoria'
  | 'laboratorio'
  | 'observabilidad'
  | 'toip';

type DomainId = 'operacion' | 'inteligencia' | 'gobernanza_dom' | 'territorio' | 'evidencia';

interface NavDomainItem {
  id: LiveNavSection;
  label: string;
  desc: string;
}

interface NavDomain {
  id: DomainId;
  label: string;
  items: NavDomainItem[];
}

export const NAV_DOMAINS: NavDomain[] = [
  {
    id: 'operacion',
    label: 'Operación',
    items: [
      { id: 'ecosistema', label: 'Ecosistema', desc: 'Topología 3D, cadena causal y BookPI' },
      { id: 'federacion', label: 'Federación', desc: 'Router F1–F7 y circuit breakers' },
      { id: 'observabilidad', label: 'Obs y Ω', desc: 'Telemetría RED/SLO, Isabella Ω y Genesis v4' },
    ],
  },
  {
    id: 'inteligencia',
    label: 'Inteligencia',
    items: [
      { id: 'isabella', label: 'Isabella IA', desc: 'Asistente, gobernanza y cola HITL' },
      { id: 'hypercore', label: 'HyperCore', desc: 'HAAL V3.2, TSLEP/1 y TRKI/SSAC' },
    ],
  },
  {
    id: 'gobernanza_dom',
    label: 'Gobernanza',
    items: [
      { id: 'gobernanza', label: 'Gobernanza', desc: '9 contratos, Dignity, DID y FairSplit' },
      { id: 'hub', label: 'Hub TAMV', desc: 'Claims, PAT, Quarantine y MSR 0.3.0' },
    ],
  },
  {
    id: 'territorio',
    label: 'Territorio',
    items: [
      { id: 'rdm', label: 'RDM-TOS', desc: 'Expedientes, alertas y economía MXN' },
      { id: 'drive', label: 'Drive', desc: 'Bóveda OAuth Google Drive v3' },
    ],
  },
  {
    id: 'evidencia',
    label: 'Evidencia',
    items: [
      { id: 'laboratorio', label: 'Bytes y AIREP', desc: 'Parches byte-level, AIBoM y escalera 6 niveles' },
      { id: 'toip', label: 'TOIP-RPR', desc: 'PNSAO, SHA-256/512, Ed25519, Merkle y PQC' },
      { id: 'archivo', label: 'Archivo', desc: 'Catálogo GitHub OsoPanda1 y Anubis' },
      { id: 'auditoria', label: 'Auditoría', desc: 'Análisis reproducible de perfil GitHub' },
    ],
  },
];

interface TopBarProps {
  activeSection: LiveNavSection;
  onNavigate: (section: LiveNavSection) => void;
  onSync: () => void;
  onOpenBackup: () => void;
  syncing: boolean;
}

export function TopBar({ activeSection, onNavigate, onSync, onOpenBackup, syncing }: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DomainId | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  const activeDomain =
    NAV_DOMAINS.find((d) => d.items.some((i) => i.id === activeSection)) ?? NAV_DOMAINS[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdown(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleSelect = (id: LiveNavSection) => {
    onNavigate(id);
    setOpenDropdown(null);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-hairline bg-obsidian/94 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => handleSelect('ecosistema')}
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src={tamvAtlasEmblem}
            alt="Emblema oficial de TAMV Atlas Soberano"
            className="h-9 w-9 rounded-md object-cover ring-1 ring-gold/30 group-hover:ring-gold/80 transition-all"
          />
          <span className="flex flex-col items-start leading-none">
            <span className="font-display text-base font-bold tracking-tight text-ink group-hover:text-gold transition-colors">
              TAMV OS
            </span>
            <span className="hidden sm:inline font-mono text-[9px] uppercase tracking-[0.14em] text-gold/80 mt-0.5">
              Atlas Soberano
            </span>
          </span>
        </button>

        {/* 5 Domain Menus (Desktop) */}
        <nav
          ref={navRef}
          aria-label="Navegación principal por dominios"
          className="hidden md:flex items-center gap-2 lg:gap-4"
        >
          {NAV_DOMAINS.map((domain) => {
            const isDomainActive = activeDomain.id === domain.id;
            const isOpen = openDropdown === domain.id;
            return (
              <div key={domain.id} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => setOpenDropdown((prev) => (prev === domain.id ? null : domain.id))}
                  className={`relative inline-flex items-center gap-1 py-2 px-1 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isDomainActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{domain.label}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-gold' : isDomainActive ? 'text-gold/80' : 'text-ink-subtle'
                    }`}
                  />
                  <span
                    className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-gold transition-opacity duration-200 ${
                      isDomainActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-2 w-64 rounded-lg border border-border-strong bg-surface p-1.5 shadow-2xl"
                  >
                    {domain.items.map((item) => {
                      const active = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelect(item.id)}
                          className={`w-full rounded-md px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-surface-elevated text-gold'
                              : 'text-ink hover:bg-surface-elevated/70'
                          }`}
                        >
                          <div className="text-xs font-semibold">{item.label}</div>
                          <div className="mt-0.5 text-[11px] text-ink-subtle leading-snug">
                            {item.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBackup}
            title="Respaldo y restauración JSON local"
            aria-label="Respaldo y restauración JSON local"
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-2.5 lg:px-3 py-2 text-xs font-medium text-ink-muted hover:text-gold hover:border-gold/60 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <DatabaseBackup className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Respaldo</span>
          </button>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-md bg-gold px-3 sm:px-4 py-2 text-xs font-semibold text-obsidian whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:bg-gold-soft disabled:opacity-60 disabled:cursor-wait"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{syncing ? 'Sincronizando...' : 'Sincronizar GitHub'}</span>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-md border border-border-hairline text-ink hover:border-border-strong cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Contextual Active Domain Submenu Bar (Desktop) */}
      <div className="hidden md:block border-t border-border-hairline/70 bg-surface/65">
        <div className="mx-auto flex h-10 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle whitespace-nowrap">
            {activeDomain.label}
          </span>
          <span aria-hidden="true" className="h-3.5 w-px bg-border-hairline" />
          <div className="flex items-center gap-2">
            {activeDomain.items.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-surface-elevated text-gold border border-gold/30'
                      : 'text-ink-muted hover:text-ink border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline ml-auto font-mono text-[11px] text-ink-subtle truncate">
            {activeDomain.items.find((i) => i.id === activeSection)?.desc}
          </span>
        </div>
      </div>

      {/* Mobile Grouped Navigation */}
      {mobileOpen && (
        <nav aria-label="Navegación móvil" className="md:hidden border-t border-border-hairline bg-surface px-4 py-4 max-h-[75vh] overflow-y-auto space-y-4">
          {NAV_DOMAINS.map((domain) => (
            <div key={domain.id} className="space-y-1">
              <div className="px-3 font-mono text-[10px] uppercase tracking-wider text-ink-subtle">
                {domain.label}
              </div>
              {domain.items.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full min-h-[44px] rounded-md px-3 py-2 text-left transition-colors ${
                      active
                        ? 'bg-surface-elevated text-gold'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-elevated/60'
                    }`}
                  >
                    <div className="text-sm font-medium">{item.label}</div>
                    <div className="text-[11px] text-ink-subtle">{item.desc}</div>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      )}
    </header>
  );
}
