import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Loader2,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  clearCachedDriveToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from '../lib/firebaseAuth';
import {
  createDriveFolder,
  deleteDriveFilePermanently,
  DriveAuthError,
  fetchDriveAbout,
  fetchDriveActivity,
  fetchDriveFiles,
  fetchSharedDrives,
  formatDriveBytes,
  formatMimeLabel,
  readDriveFileText,
  renameDriveFile,
  trashDriveFile,
  uploadJsonToDrive,
  type DriveAbout,
  type DriveActivityItem,
  type DriveFile,
  type SharedDrive,
} from '../lib/driveApi';
import { kernelApi, type LiveKernelState } from '../lib/runtimeApi';
import type { LiveNavSection } from './TopBar';

interface DriveViewProps {
  kernel: LiveKernelState;
  onKernelUpdate: (next: LiveKernelState) => void;
  onNavigate: (section: LiveNavSection) => void;
}

type DriveCategory = 'all' | 'folders' | 'docs' | 'sheets' | 'code' | 'images' | 'starred' | 'trash';
type DriveTab = 'archivos' | 'compartidas' | 'actividad';

interface PendingMutation {
  kind: 'trash' | 'restore' | 'delete' | 'rename' | 'backup';
  file?: DriveFile;
  newName?: string;
}

const ACTION_LABEL: Record<string, string> = {
  create: 'Creación',
  edit: 'Edición',
  move: 'Movimiento',
  rename: 'Renombrado',
  delete: 'Eliminación',
  restore: 'Restauración',
  permissionChange: 'Cambio de permisos',
  comment: 'Comentario',
};

function GoogleSignInButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="gsi-material-button"
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            style={{ display: 'block' }}
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {loading ? 'Conectando...' : 'Sign in with Google'}
        </span>
      </div>
    </button>
  );
}

export function DriveView({ kernel, onKernelUpdate, onNavigate }: DriveViewProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [tab, setTab] = useState<DriveTab>('archivos');
  const [about, setAbout] = useState<DriveAbout | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [sharedDrives, setSharedDrives] = useState<SharedDrive[]>([]);
  const [activities, setActivities] = useState<DriveActivityItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [category, setCategory] = useState<DriveCategory>('all');
  const [search, setSearch] = useState('');
  const [activeSharedDrive, setActiveSharedDrive] = useState<SharedDrive | null>(null);
  const [folderStack, setFolderStack] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: 'Mi unidad' },
  ]);

  const [selectedFile, setSelectedFile] = useState<DriveFile | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);

  const currentFolder = folderStack[folderStack.length - 1];

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthError = useCallback((err: unknown) => {
    if (err instanceof DriveAuthError && err.status === 401) {
      clearCachedDriveToken();
      setToken(null);
      setNeedsAuth(true);
      setAuthNotice('Tu sesión de Google Drive expiró. Vuelve a iniciar sesión para continuar.');
      return true;
    }
    return false;
  }, []);

  const loadDriveOverview = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      setDataError(null);
      try {
        const [aboutRes, filesRes, drivesRes, actRes] = await Promise.allSettled([
          fetchDriveAbout(activeToken),
          fetchDriveFiles(activeToken, {
            folderId: currentFolder?.id,
            search,
            category,
            sharedDriveId: activeSharedDrive?.id ?? null,
          }),
          fetchSharedDrives(activeToken),
          fetchDriveActivity(activeToken),
        ]);

        if (aboutRes.status === 'fulfilled') setAbout(aboutRes.value);
        else if (handleAuthError(aboutRes.reason)) return;

        if (filesRes.status === 'fulfilled') setFiles(filesRes.value.files ?? []);
        else {
          if (handleAuthError(filesRes.reason)) return;
          setDataError(
            filesRes.reason instanceof Error
              ? filesRes.reason.message
              : 'No se pudieron cargar los archivos de Drive.'
          );
        }

        if (drivesRes.status === 'fulfilled') setSharedDrives(drivesRes.value);
        if (actRes.status === 'fulfilled') setActivities(actRes.value);
      } finally {
        setLoadingData(false);
      }
    },
    [currentFolder?.id, search, category, activeSharedDrive?.id, handleAuthError]
  );

  useEffect(() => {
    if (!token) return;
    void loadDriveOverview(token);
  }, [token, loadDriveOverview]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await signInWithGoogleDrive();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err: unknown) {
      console.error('Drive login error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const rawMessage = err instanceof Error ? err.message : '';

      if (code === 'auth/popup-blocked') {
        setAuthNotice(
          'El navegador bloqueó la ventana emergente de Google. Habilita las ventanas emergentes para este sitio e inténtalo de nuevo.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          `Este dominio (${window.location.hostname}) no está autorizado en Firebase Auth (${code}). Agrégalo en los dominios autorizados del proyecto.`
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthNotice(
          `La ventana de Google se cerró antes de completar la autorización (${code}). Si viste una advertencia de permisos o no elegiste cuenta, vuelve a intentarlo.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthNotice(
          `El proveedor de Google no está habilitado en Firebase Authentication (${code}).`
        );
      } else {
        const detail = [code, rawMessage].filter(Boolean).join(' · ');
        setAuthNotice(
          `No se pudo completar el inicio de sesión con Google Drive${detail ? ` (${detail})` : ''}.`
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutGoogleDrive();
    setUser(null);
    setToken(null);
    setAbout(null);
    setFiles([]);
    setSharedDrives([]);
    setActivities([]);
    setSelectedFile(null);
    setPreviewText(null);
    setNeedsAuth(true);
  };

  const handleOpenFile = async (file: DriveFile) => {
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      setSelectedFile(null);
      setPreviewText(null);
      setCategory('all');
      setSearch('');
      setFolderStack((prev) => [...prev, { id: file.id, name: file.name }]);
      return;
    }

    setSelectedFile(file);
    setPreviewText(null);
    setPreviewError(null);
    if (!token) return;

    const readable =
      file.mimeType.startsWith('text/') ||
      file.mimeType === 'application/json' ||
      file.mimeType === 'application/vnd.google-apps.document' ||
      file.mimeType === 'application/vnd.google-apps.spreadsheet' ||
      file.mimeType === 'application/vnd.google-apps.presentation' ||
      /\.(md|txt|json|csv|ts|tsx|js|py|sql|yml|yaml)$/i.test(file.name);

    if (!readable) {
      setPreviewError('Vista previa de texto disponible para Google Docs, Sheets, Slides, JSON, CSV, Markdown y código.');
      return;
    }

    setPreviewLoading(true);
    try {
      const text = await readDriveFileText(token, file);
      setPreviewText(text);
    } catch (err) {
      if (!handleAuthError(err)) {
        setPreviewError(err instanceof Error ? err.message : 'No se pudo leer este archivo.');
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!token || !newFolderName.trim()) return;
    setMutationBusy(true);
    setDataError(null);
    try {
      const created = await createDriveFolder(token, newFolderName.trim(), currentFolder?.id);
      setNewFolderName('');
      setShowNewFolder(false);
      setNotice(`Carpeta «${created.name}» creada en Google Drive.`);
      await loadDriveOverview(token);
    } catch (err) {
      if (!handleAuthError(err)) {
        setDataError(err instanceof Error ? err.message : 'No se pudo crear la carpeta.');
      }
    } finally {
      setMutationBusy(false);
    }
  };

  const handleImportToRdm = async () => {
    if (!selectedFile) return;
    setMutationBusy(true);
    setDataError(null);
    try {
      const body = previewText
        ? `Referencia Google Drive: ${selectedFile.name}\nEnlace: ${selectedFile.webViewLink || 'N/A'}\n\nExtracto:\n${previewText.slice(0, 1200)}`
        : `Referencia Google Drive: ${selectedFile.name} (${formatMimeLabel(selectedFile.mimeType)})\nEnlace: ${selectedFile.webViewLink || 'N/A'}`;
      const res = await kernelApi.createExpediente({
        rol: 'operador',
        titulo: `Drive: ${selectedFile.name}`,
        territorio: 'Real del Monte',
        clasificacion: 'operativo',
        contenido: body,
        autor: user?.displayName || 'Usuario Drive',
      });
      onKernelUpdate(res.state);
      setNotice(`Expediente ${res.record.id} creado en RDM-TOS a partir de «${selectedFile.name}».`);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'No se pudo importar al expediente.');
    } finally {
      setMutationBusy(false);
    }
  };

  const executeConfirmedMutation = async () => {
    if (!token || !pendingMutation) return;
    setMutationBusy(true);
    setDataError(null);
    try {
      if (pendingMutation.kind === 'backup') {
        const bundleRes = await fetch(kernelApi.getExportUrl('json'));
        const bundleText = await bundleRes.text();
        const fileName = `tamv-bookpi-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        const uploaded = await uploadJsonToDrive(token, {
          fileName,
          content: bundleText,
          mimeType: 'application/json',
          parentFolderId: currentFolder?.id,
        });
        const receiptRes = await kernelApi.appendReceipt({
          actor: user?.email || 'Titular Drive',
          federation: 'F2',
          action: 'drive:respaldo_bookpi',
          payloadSummary: `Respaldo BookPI subido a Drive: ${uploaded.name} (${uploaded.id})`,
        });
        onKernelUpdate(receiptRes.state);
        setNotice(`Respaldo firmado «${uploaded.name}» guardado en Google Drive y registrado en BookPI.`);
      } else if (pendingMutation.kind === 'trash' && pendingMutation.file) {
        await trashDriveFile(token, pendingMutation.file.id, true);
        setNotice(`«${pendingMutation.file.name}» movido a la papelera.`);
        setSelectedFile(null);
        setPreviewText(null);
      } else if (pendingMutation.kind === 'restore' && pendingMutation.file) {
        await trashDriveFile(token, pendingMutation.file.id, false);
        setNotice(`«${pendingMutation.file.name}» restaurado de la papelera.`);
        setSelectedFile(null);
      } else if (pendingMutation.kind === 'delete' && pendingMutation.file) {
        await deleteDriveFilePermanently(token, pendingMutation.file.id);
        setNotice(`«${pendingMutation.file.name}» eliminado permanentemente.`);
        setSelectedFile(null);
        setPreviewText(null);
      } else if (pendingMutation.kind === 'rename' && pendingMutation.file && pendingMutation.newName) {
        const updated = await renameDriveFile(token, pendingMutation.file.id, pendingMutation.newName);
        setSelectedFile((prev) => (prev ? { ...prev, name: updated.name } : null));
        setNotice(`Archivo renombrado a «${updated.name}».`);
      }

      setPendingMutation(null);
      await loadDriveOverview(token);
    } catch (err) {
      if (!handleAuthError(err)) {
        setDataError(err instanceof Error ? err.message : 'La operación en Google Drive falló.');
      }
      setPendingMutation(null);
    } finally {
      setMutationBusy(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center justify-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Verificando sesión de Google Drive...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-20">
        <div className="rounded-xl border border-border-hairline bg-surface p-8 sm:p-10 space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg border border-border-strong bg-obsidian text-gold">
            <HardDrive className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
              Conecta Google Drive con TAMV OS
            </h1>
            <p className="text-sm leading-relaxed text-ink-muted max-w-xl mx-auto">
              Con tu permiso, la aplicación accede a tus archivos, carpetas, unidades compartidas, cuota de almacenamiento y actividad reciente en Google Drive para consultar documentos reales, importarlos como expedientes en RDM-TOS y respaldar paquetes firmados BookPI.
            </p>
          </div>

          {authNotice && (
            <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">
              {authNotice}
            </div>
          )}

          <div className="flex justify-center pt-2">
            <GoogleSignInButton onClick={() => void handleLogin()} loading={isLoggingIn} />
          </div>

          <p className="text-xs text-ink-subtle">
            El token de acceso se mantiene únicamente en memoria de la sesión actual y se elimina al cerrar sesión.
          </p>
        </div>
      </div>
    );
  }

  const usedPct =
    about?.storageQuota?.limit && Number(about.storageQuota.limit) > 0
      ? Math.min(
          100,
          Math.round((Number(about.storageQuota.usage || 0) / Number(about.storageQuota.limit)) * 100)
        )
      : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-8 pb-20">
      {/* Header + Account quota */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-border-hairline pb-7">
        <div className="space-y-2">
          <div className="text-xs font-mono text-gold">
            Google Drive conectado · {about?.user?.emailAddress || user?.email}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Bóveda documental en Google Drive
          </h1>
          {about?.storageQuota && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-ink-muted pt-1">
              <span>
                Usado: <span className="text-ink tabular-nums">{formatDriveBytes(about.storageQuota.usage)}</span>
                {about.storageQuota.limit ? ` / ${formatDriveBytes(about.storageQuota.limit)}` : ''}
                {usedPct !== null ? ` (${usedPct}%)` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>Drive: {formatDriveBytes(about.storageQuota.usageInDrive)}</span>
              <span aria-hidden="true">·</span>
              <span>Papelera: {formatDriveBytes(about.storageQuota.usageInDriveTrash)}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPendingMutation({ kind: 'backup' })}
            className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Respaldar BookPI en Drive</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolder((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-2 text-xs font-medium text-ink hover:border-gold whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Nueva carpeta</span>
          </button>
          <button
            type="button"
            onClick={() => token && void loadDriveOverview(token)}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline px-3 py-2 text-xs text-ink-muted hover:text-ink whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-hairline px-3 py-2 text-xs text-ink-subtle hover:text-[#F87171] whitespace-nowrap cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      {showNewFolder && (
        <div className="rounded-lg border border-border-hairline bg-surface p-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder={`Nombre de la nueva carpeta dentro de «${currentFolder.name}»`}
            className="flex-1 min-w-[220px] rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            disabled={mutationBusy || !newFolderName.trim()}
            onClick={() => void handleCreateFolder()}
            className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
          >
            Crear carpeta
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolder(false)}
            className="text-xs text-ink-subtle hover:text-ink cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      {dataError && (
        <div className="rounded-md border border-[#DC2626]/50 bg-[#DC2626]/10 p-3.5 text-xs text-[#F87171]">
          {dataError}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-teal/40 bg-teal/5 p-3.5 flex items-center justify-between gap-3 text-xs text-teal">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">
            Ocultar
          </button>
        </div>
      )}

      {/* Primary Drive tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5">
          {([
            { id: 'archivos', label: 'Archivos' },
            { id: 'compartidas', label: `Unidades compartidas (${sharedDrives.length})` },
            { id: 'actividad', label: `Actividad reciente (${activities.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                tab === t.id ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'archivos' && (
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en Google Drive..."
              className="w-full rounded-md border border-border-hairline bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* TAB 1: Archivos */}
      {tab === 'archivos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-ink-muted">
              {folderStack.length > 1 && (
                <button
                  type="button"
                  onClick={() => setFolderStack((prev) => prev.slice(0, -1))}
                  className="inline-flex items-center gap-1 text-gold hover:text-gold-soft mr-2 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Subir</span>
                </button>
              )}
              {folderStack.map((crumb, idx) => (
                <span key={`${crumb.id ?? 'root'}-${idx}`} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span className="text-ink-subtle">/</span>}
                  <button
                    type="button"
                    onClick={() => setFolderStack((prev) => prev.slice(0, idx + 1))}
                    className={`cursor-pointer hover:text-ink ${
                      idx === folderStack.length - 1 ? 'text-ink font-semibold' : ''
                    }`}
                  >
                    {crumb.name}
                  </button>
                </span>
              ))}
              {activeSharedDrive && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSharedDrive(null);
                    setFolderStack([{ id: null, name: 'Mi unidad' }]);
                  }}
                  className="ml-3 text-[11px] text-teal hover:underline cursor-pointer"
                >
                  Volver a Mi unidad
                </button>
              )}
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap gap-1">
              {([
                { id: 'all', label: 'Todos' },
                { id: 'folders', label: 'Carpetas' },
                { id: 'docs', label: 'Docs/PDF' },
                { id: 'sheets', label: 'Hojas' },
                { id: 'code', label: 'Código/Texto' },
                { id: 'images', label: 'Imágenes' },
                { id: 'starred', label: 'Destacados' },
                { id: 'trash', label: 'Papelera' },
              ] as const).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-2.5 py-1 text-xs rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                    category === c.id
                      ? 'bg-gold text-obsidian font-semibold'
                      : 'text-ink-muted hover:text-ink bg-surface border border-border-hairline'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className={`${selectedFile ? 'lg:col-span-7' : 'lg:col-span-12'} overflow-x-auto rounded-lg border border-border-hairline bg-surface`}>
              {loadingData ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="h-10 rounded-md bg-surface-elevated animate-pulse" />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="p-10 text-center text-sm text-ink-muted">
                  No se encontraron archivos en esta vista de Google Drive.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
                    <tr>
                      <th className="py-3 px-4 font-medium">Nombre</th>
                      <th className="py-3 px-4 font-medium">Tipo</th>
                      <th className="py-3 px-4 font-medium text-right">Tamaño</th>
                      <th className="py-3 px-4 font-medium text-right">Modificado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {files.map((file) => {
                      const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                      const isSelected = selectedFile?.id === file.id;
                      return (
                        <tr
                          key={file.id}
                          onClick={() => void handleOpenFile(file)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-surface-elevated/80' : 'hover:bg-surface-elevated/40'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isFolder ? (
                                <Folder className="h-4 w-4 text-gold shrink-0" />
                              ) : (
                                <FileText className="h-4 w-4 text-teal shrink-0" />
                              )}
                              <span className="font-medium text-ink truncate max-w-xs">
                                {file.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-ink-muted whitespace-nowrap">
                            {formatMimeLabel(file.mimeType)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-subtle whitespace-nowrap">
                            {isFolder ? '—' : formatDriveBytes(file.size)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-ink-subtle whitespace-nowrap">
                            {file.modifiedTime ? file.modifiedTime.slice(0, 10) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {selectedFile && (
              <aside className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] text-gold">
                      {formatMimeLabel(selectedFile.mimeType)}
                      {selectedFile.shared ? ' · compartido' : ''}
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold text-ink break-words">
                      {selectedFile.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar panel de archivo"
                    onClick={() => setSelectedFile(null)}
                    className="text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs font-mono border-y border-border-hairline py-3">
                  <div>
                    <dt className="text-ink-subtle">Tamaño</dt>
                    <dd className="text-ink">{formatDriveBytes(selectedFile.size)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-subtle">Modificado</dt>
                    <dd className="text-ink">{selectedFile.modifiedTime?.slice(0, 10) || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-ink-subtle">Propietario</dt>
                    <dd className="text-ink truncate">
                      {selectedFile.owners?.[0]?.displayName || selectedFile.owners?.[0]?.emailAddress || '—'}
                    </dd>
                  </div>
                </dl>

                {/* Preview */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-ink">Contenido</div>
                  {previewLoading ? (
                    <div className="flex items-center gap-2 text-xs font-mono text-gold py-4">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Descargando contenido desde Drive...</span>
                    </div>
                  ) : previewError ? (
                    <p className="text-xs text-ink-muted">{previewError}</p>
                  ) : previewText !== null ? (
                    <pre className="max-h-56 overflow-auto rounded-md border border-border-hairline bg-obsidian p-3 font-mono text-[11px] leading-relaxed text-ink-muted whitespace-pre-wrap">
                      {previewText || '(Archivo vacío)'}
                    </pre>
                  ) : null}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-border-hairline">
                  {selectedFile.webViewLink && (
                    <a
                      href={selectedFile.webViewLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-border-strong px-3 py-1.5 text-xs text-ink hover:border-gold"
                    >
                      <span>Abrir en Drive</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={mutationBusy}
                    onClick={() => void handleImportToRdm()}
                    className="inline-flex items-center gap-1 rounded-md bg-teal/15 border border-teal/40 px-3 py-1.5 text-xs font-medium text-teal hover:bg-teal/25 cursor-pointer"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>Crear expediente RDM-TOS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameInput(selectedFile.name);
                      setPendingMutation({
                        kind: 'rename',
                        file: selectedFile,
                        newName: selectedFile.name,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-border-hairline px-3 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Renombrar</span>
                  </button>
                  {selectedFile.trashed ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPendingMutation({ kind: 'restore', file: selectedFile })}
                        className="rounded-md border border-teal/40 px-3 py-1.5 text-xs text-teal cursor-pointer"
                      >
                        Restaurar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingMutation({ kind: 'delete', file: selectedFile })}
                        className="inline-flex items-center gap-1 rounded-md border border-[#DC2626]/50 px-3 py-1.5 text-xs text-[#F87171] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Eliminar definitivo</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingMutation({ kind: 'trash', file: selectedFile })}
                      className="inline-flex items-center gap-1 rounded-md border border-[#DC2626]/50 px-3 py-1.5 text-xs text-[#F87171] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Papelera</span>
                    </button>
                  )}
                </div>
              </aside>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Unidades compartidas */}
      {tab === 'compartidas' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {sharedDrives.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-border-hairline bg-surface p-10 text-center text-sm text-ink-muted">
              No tienes unidades compartidas disponibles en esta cuenta.
            </div>
          ) : (
            sharedDrives.map((sd) => (
              <button
                key={sd.id}
                type="button"
                onClick={() => {
                  setActiveSharedDrive(sd);
                  setFolderStack([{ id: sd.id, name: sd.name }]);
                  setCategory('all');
                  setTab('archivos');
                }}
                className="rounded-lg border border-border-hairline bg-surface p-5 text-left hover:border-gold transition-colors cursor-pointer space-y-2"
              >
                <Folder className="h-6 w-6 text-gold" />
                <div className="font-display text-lg font-semibold text-ink">{sd.name}</div>
                <div className="font-mono text-xs text-ink-subtle">{sd.id}</div>
              </button>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Actividad reciente */}
      {tab === 'actividad' && (
        <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
          {activities.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-muted">
              No hay eventos recientes de actividad en Google Drive.
            </div>
          ) : (
            activities.map((act, idx) => {
              const actionKey = Object.keys(act.primaryActionDetail || {})[0] || 'actividad';
              const target = act.targets?.[0]?.driveItem;
              const ts = act.timestamp || act.timeRange?.endTime || '';
              return (
                <div key={idx} className="p-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <Clock className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink truncate">
                        {ACTION_LABEL[actionKey] || actionKey}
                        {target?.title ? ` · ${target.title}` : ''}
                      </div>
                      <div className="text-xs text-ink-subtle font-mono">
                        {act.actors?.[0]?.user?.knownUser?.isCurrentUser
                          ? 'Tú'
                          : act.actors?.[0]?.user?.knownUser?.personName || 'Usuario'}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-ink-subtle whitespace-nowrap">
                    {ts ? ts.slice(0, 16).replace('T', ' ') : '—'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Link back to live ecosystem */}
      <div className="text-xs text-ink-subtle pt-2 border-t border-border-hairline flex flex-wrap items-center justify-between gap-2">
        <span>
          Respaldos actuales registrados en BookPI:{' '}
          <span className="font-mono text-teal">
            {kernel.ledger.filter((r) => r.action === 'drive:respaldo_bookpi').length}
          </span>
        </span>
        <button
          type="button"
          onClick={() => onNavigate('rdm')}
          className="text-gold hover:text-gold-soft cursor-pointer"
        >
          Ver expedientes importados en RDM-TOS →
        </button>
      </div>

      {/* Explicit Confirmation Modal for ALL Drive mutations */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 backdrop-blur-sm px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-border-strong bg-surface p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-ink">
              {pendingMutation.kind === 'backup' && 'Subir respaldo BookPI a Google Drive'}
              {pendingMutation.kind === 'trash' && 'Mover archivo a la papelera'}
              {pendingMutation.kind === 'restore' && 'Restaurar archivo'}
              {pendingMutation.kind === 'delete' && 'Eliminar permanentemente'}
              {pendingMutation.kind === 'rename' && 'Renombrar archivo'}
            </h3>

            <p className="text-sm text-ink-muted">
              {pendingMutation.kind === 'backup' &&
                `Se creará un archivo JSON firmado con los ${kernel.ledger.length} recibos de BookPI dentro de «${currentFolder.name}».`}
              {pendingMutation.kind === 'trash' &&
                `¿Confirmas mover «${pendingMutation.file?.name}» a la papelera de Google Drive?`}
              {pendingMutation.kind === 'restore' &&
                `¿Confirmas restaurar «${pendingMutation.file?.name}» desde la papelera?`}
              {pendingMutation.kind === 'delete' &&
                `¿Confirmas eliminar permanentemente «${pendingMutation.file?.name}»? Esta acción no se puede deshacer.`}
              {pendingMutation.kind === 'rename' &&
                `Indica el nuevo nombre para «${pendingMutation.file?.name}».`}
            </p>

            {pendingMutation.kind === 'rename' && (
              <input
                type="text"
                value={renameInput}
                onChange={(e) => {
                  setRenameInput(e.target.value);
                  setPendingMutation({ ...pendingMutation, newName: e.target.value });
                }}
                className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              />
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={mutationBusy}
                onClick={() => setPendingMutation(null)}
                className="rounded-md border border-border-strong px-4 py-2 text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  mutationBusy ||
                  (pendingMutation.kind === 'rename' && !renameInput.trim())
                }
                onClick={() => void executeConfirmedMutation()}
                className={`rounded-md px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  pendingMutation.kind === 'delete' || pendingMutation.kind === 'trash'
                    ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                    : 'bg-gold text-obsidian hover:bg-gold-soft'
                }`}
              >
                {mutationBusy ? 'Ejecutando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
