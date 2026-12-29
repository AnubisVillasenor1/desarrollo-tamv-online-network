import { useState } from 'react';
import { PanoramaView } from './PanoramaView';
import { ProfilesView } from './ProfilesView';
import { ConstellationView } from './ConstellationView';
import { FederationsView } from './FederationsView';
import { RepoActivityCharts } from './RepoActivityCharts';
import type { GitHubProfile, RepoRecord, TamvDataset } from '../types';

interface ArchiveHubViewProps {
  data: TamvDataset;
  profiles: {
    OsoPanda1: GitHubProfile;
    AnubisVillasenor1: GitHubProfile;
  };
  repos: RepoRecord[];
  lastSyncedLabel: string;
}

type ArchiveTab = 'panorama' | 'actividad' | 'perfiles' | 'constelacion' | 'federaciones';

export function ArchiveHubView({
  data,
  profiles,
  repos,
  lastSyncedLabel,
}: ArchiveHubViewProps) {
  const [subTab, setSubTab] = useState<ArchiveTab>('panorama');
  const [selectedSlug, setSelectedSlug] = useState<string | null>('md-x4-md-x5');

  const handleOpenProject = (slug: string) => {
    setSelectedSlug(slug);
    setSubTab('constelacion');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      <div className="border-b border-border-hairline bg-surface/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-ink-subtle">
            Archivo forense GitHub · OsoPanda1 + AnubisVillasenor1
          </div>
          <div className="inline-flex flex-wrap rounded-md border border-border-hairline bg-obsidian p-0.5">
            {([
              { id: 'panorama', label: 'Panorama' },
              { id: 'actividad', label: `Actividad (${repos.length})` },
              { id: 'perfiles', label: `Repos (${repos.length})` },
              { id: 'constelacion', label: 'Constelación (27)' },
              { id: 'federaciones', label: 'Registro (66)' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                  subTab === t.id ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'panorama' && (
        <PanoramaView
          data={data}
          repos={repos}
          lastSyncedLabel={lastSyncedLabel}
          onNavigate={(section) => {
            if (section === 'perfiles' || section === 'constelacion' || section === 'federaciones') {
              setSubTab(section);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          onOpenProject={handleOpenProject}
        />
      )}
      {subTab === 'actividad' && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <RepoActivityCharts repos={repos} />
        </div>
      )}
      {subTab === 'perfiles' && <ProfilesView profiles={profiles} repos={repos} />}
      {subTab === 'constelacion' && (
        <ConstellationView
          projects={data.ecosistema.proyectos}
          selectedSlug={selectedSlug}
          onSelectSlug={setSelectedSlug}
        />
      )}
      {subTab === 'federaciones' && <FederationsView data={data} />}
    </div>
  );
}
