import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import rawData from './data/tamvData.json';
import { TopBar, type LiveNavSection } from './components/TopBar';
import { LiveEcosystemView } from './components/LiveEcosystemView';
import { IsabellaView } from './components/IsabellaView';
import { RdmTosView } from './components/RdmTosView';
import { LiveFederationView } from './components/LiveFederationView';
import { HyperCoreView } from './components/HyperCoreView';
import { GovernanceView } from './components/GovernanceView';
import { DriveView } from './components/DriveView';
import { ArchiveHubView } from './components/ArchiveHubView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { ProfileAuditView } from './components/ProfileAuditView';
import { DesarrolloHubView } from './components/DesarrolloHubView';
import { BackupRestoreModal } from './components/BackupRestoreModal';
import { EvidenceLabView } from './components/EvidenceLabView';
import { ToipView } from './components/ToipView';
import { ObservabilityView } from './components/ObservabilityView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider } from './lib/firestoreAuth';
import { syncLiveGitHub } from './lib/githubSync';
import { kernelApi, type LiveKernelState } from './lib/runtimeApi';
import type { TamvDataset } from './types';

const INITIAL_DATA = rawData as unknown as TamvDataset;

export default function App() {
  const [section, setSection] = useState<LiveNavSection>('ecosistema');
  const [kernel, setKernel] = useState<LiveKernelState | null>(null);
  const [kernelError, setKernelError] = useState<string | null>(null);
  const [loadingKernel, setLoadingKernel] = useState(true);

  const [profiles, setProfiles] = useState(INITIAL_DATA.profiles);
  const [repos, setRepos] = useState(INITIAL_DATA.repos);
  const [lastSyncedLabel, setLastSyncedLabel] = useState(INITIAL_DATA.snapshotDate);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadKernel = async () => {
    setLoadingKernel(true);
    setKernelError(null);
    try {
      const state = await kernelApi.getState();
      setKernel(state);
    } catch (err) {
      setKernelError(
        err instanceof Error ? err.message : 'No se pudo conectar con el núcleo del servidor.'
      );
    } finally {
      setLoadingKernel(false);
    }
  };

  useEffect(() => {
    void loadKernel();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const live = await syncLiveGitHub();
      setProfiles(live.profiles);
      setRepos(live.repos);
      setLastSyncedLabel(`${live.syncedAt.slice(0, 10)} (en vivo)`);
      setSyncMessage(`Sincronizado con GitHub API: ${live.repos.length} repositorios públicos actualizados.`);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? `No se pudo actualizar desde GitHub API (${err.message}). Se conserva la instantánea verificada.`
          : 'No se pudo conectar con GitHub API. Se conserva la instantánea verificada.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <div className="min-h-screen flex flex-col bg-obsidian text-ink">
      <TopBar
        activeSection={section}
        onNavigate={setSection}
        onSync={() => void handleSync()}
        onOpenBackup={() => setBackupOpen(true)}
        syncing={syncing}
      />

      {(syncMessage || syncError) && (
        <div
          role="status"
          className={`border-b px-4 py-2.5 text-center text-xs font-mono ${
            syncError
              ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'
              : 'border-teal/30 bg-teal/5 text-teal'
          }`}
        >
          <span>{syncError ?? syncMessage}</span>
          <button
            type="button"
            onClick={() => {
              setSyncMessage(null);
              setSyncError(null);
            }}
            className="ml-4 underline cursor-pointer"
          >
            Ocultar
          </button>
        </div>
      )}

      <main className="flex-1">
        {section === 'auditoria' ? (
          <ProfileAuditView />
        ) : section === 'archivo' ? (
          <ArchiveHubView
            data={INITIAL_DATA}
            profiles={profiles}
            repos={repos}
            lastSyncedLabel={lastSyncedLabel}
          />
        ) : loadingKernel && !kernel ? (
          <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center justify-center gap-3 text-ink-muted">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
            <p className="text-sm font-mono">Conectando con el núcleo vivo de TAMV OS...</p>
          </div>
        ) : kernelError || !kernel ? (
          <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
            <h1 className="font-display text-2xl font-semibold text-ink">
              Núcleo del servidor no disponible
            </h1>
            <p className="text-sm text-[#F87171]">{kernelError}</p>
            <button
              type="button"
              onClick={() => void loadKernel()}
              className="inline-flex items-center gap-2 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reintentar conexión</span>
            </button>
          </div>
        ) : (
          <>
            {section === 'ecosistema' && (
              <LiveEcosystemView
                kernel={kernel}
                onKernelUpdate={setKernel}
                onNavigate={setSection}
                onOpenSearch={() => setSearchOpen(true)}
                repoCount={repos.length}
              />
            )}
            {section === 'isabella' && (
              <IsabellaView kernel={kernel} onKernelUpdate={setKernel} />
            )}
            {section === 'rdm' && (
              <RdmTosView kernel={kernel} onKernelUpdate={setKernel} />
            )}
            {section === 'federacion' && (
              <LiveFederationView
                kernel={kernel}
                onKernelUpdate={setKernel}
                onNavigate={setSection}
                repoCount={repos.length}
              />
            )}
            {section === 'hub' && (
              <DesarrolloHubView onKernelUpdate={setKernel} onNavigate={setSection} />
            )}
            {section === 'hypercore' && (
              <HyperCoreView onKernelUpdate={setKernel} />
            )}
            {section === 'gobernanza' && (
              <GovernanceView onKernelUpdate={setKernel} />
            )}
            {section === 'drive' && (
              <DriveView
                kernel={kernel}
                onKernelUpdate={setKernel}
                onNavigate={setSection}
              />
            )}
            {section === 'laboratorio' && (
              <EvidenceLabView kernel={kernel} onKernelUpdate={setKernel} />
            )}
            {section === 'toip' && (
              <ToipView onKernelUpdate={setKernel} />
            )}
            {section === 'observabilidad' && (
              <ObservabilityView />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-border-hairline bg-surface/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-ink-subtle">
          <div className="space-y-1">
            <div className="font-medium text-ink-muted">
              TAMV OS · Ecosistema vivo basado en OsoPanda1 y AnubisVillasenor1
            </div>
            <div>
              Titular único declarado: Edwin Oswaldo Castillo Trejo (Anubis Villaseñor) · Mineral del Monte, Hidalgo.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono">
            <a href="https://github.com/OsoPanda1" target="_blank" rel="noreferrer" className="hover:text-gold transition-colors">
              OsoPanda1
            </a>
            <a href="https://github.com/AnubisVillasenor1" target="_blank" rel="noreferrer" className="hover:text-teal transition-colors">
              AnubisVillasenor1
            </a>
            <a href={INITIAL_DATA.sourceRepo} target="_blank" rel="noreferrer" className="hover:text-ink transition-colors">
              analisis-de-perfil-github
            </a>
          </div>
        </div>
      </footer>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        kernel={kernel}
        repos={repos}
        projects={INITIAL_DATA.ecosistema.proyectos}
        onNavigate={(target) => {
          setSection(target);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <BackupRestoreModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        kernel={kernel}
        onRestored={(nextState) => {
          setKernel(nextState);
          setSyncError(null);
          setSyncMessage('Respaldo JSON unificado restaurado y verificado.');
        }}
      />
        </div>
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
