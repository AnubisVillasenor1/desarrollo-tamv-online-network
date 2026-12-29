import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cloud, Download, Loader2, LogOut, Trash2, Upload, X } from 'lucide-react';
import { kernelApi, type LiveKernelState } from '../lib/runtimeApi';
import { useFirebaseAuth } from '../lib/firestoreAuth';
import {
  deleteCloudSnapshot,
  listCloudSnapshots,
  saveCloudSnapshot,
  type CloudSnapshotEntry,
} from '../lib/cloudSync';

interface BackupRestoreModalProps {
  open: boolean;
  onClose: () => void;
  kernel: LiveKernelState | null;
  onRestored: (nextState: LiveKernelState) => void;
}

interface ParsedBackupPreview {
  raw: Record<string, unknown>;
  filename: string;
  exportedAt: string;
  checksumPresent: boolean;
  counts: {
    recibosBookPi: number;
    expedientes: number;
    tuplasGobernanza: number;
    claims: number;
    asientosMsr: number;
  };
}

export function BackupRestoreModal({ open, onClose, kernel, onRestored }: BackupRestoreModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser } = useFirebaseAuth();
  const [cloudSnaps, setCloudSnaps] = useState<CloudSnapshotEntry[]>([]);
  const [cloudBusy, setCloudBusy] = useState(false);

  const refreshCloud = async () => {
    if (!authReady || !user) return;
    try {
      const items = await listCloudSnapshots();
      setCloudSnaps(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron leer las instantáneas en la nube.');
    }
  };

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setError(null);
      setSuccess(null);
    } else if (authReady && user) {
      void refreshCloud();
    }
  }, [open, authReady, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccess(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text) as Record<string, any>;
      if (json.schema !== 'tamv.unified-backup.v1') {
        throw new Error('Formato no válido: se requiere un archivo tamv.unified-backup.v1.');
      }
      setPreview({
        raw: json,
        filename: file.name,
        exportedAt: String(json.exportedAt || 'desconocida'),
        checksumPresent: Boolean(json.integrity?.snapshotSha256),
        counts: {
          recibosBookPi: Array.isArray(json.kernel?.ledger) ? json.kernel.ledger.length : 0,
          expedientes: Array.isArray(json.kernel?.expedientes) ? json.kernel.expedientes.length : 0,
          tuplasGobernanza: Array.isArray(json.governance?.tuples) ? json.governance.tuples.length : 0,
          claims: Array.isArray(json.desarrollo?.claims) ? json.desarrollo.claims.length : 0,
          asientosMsr: Array.isArray(json.desarrollo?.msrEntries) ? json.desarrollo.msrEntries.length : 0,
        },
      });
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'No se pudo leer el archivo JSON.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRestore = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await kernelApi.restoreUnifiedBackup(preview.raw);
      onRestored(res.state);
      setSuccess('Respaldo restaurado y verificado. BookPI, Gobernanza y Hub TAMV quedaron sincronizados.');
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al restaurar respaldo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!user) return;
    setCloudBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(kernelApi.getUnifiedBackupUrl());
      if (!res.ok) throw new Error('No se pudo generar el respaldo local para indexar.');
      const bundle = await res.json();
      const sha = String(bundle?.integrity?.snapshotSha256 || '');
      const counts = bundle?.integrity?.counts ?? {};
      await saveCloudSnapshot({
        label: `Respaldo ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
        snapshotSha256: sha,
        bookPiCount: Number(counts.recibosBookPi ?? kernel?.ledger.length ?? 0),
        toipCount: Number(counts.registrosToip ?? 0),
        obsCount: Number(counts.eventosObs ?? 0),
        summaryNote: 'Metadatos SHA-256 sincronizados en Firestore (sin llaves privadas).',
      });
      await refreshCloud();
      setSuccess('Metadatos SHA-256 guardados en Firestore para tu cuenta.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar en la nube.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDeleteCloud = async (id: string) => {
    setCloudBusy(true);
    try {
      await deleteCloudSnapshot(id);
      await refreshCloud();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la instantánea.');
    } finally {
      setCloudBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 backdrop-blur-sm px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Respaldo y restauración local JSON"
    >
      <div
        className="w-full max-w-lg rounded-lg border border-border-strong bg-surface shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-hairline px-5 py-4">
          <div>
            <div className="font-mono text-[10px] text-gold">PERSISTENCIA LOCAL JSON</div>
            <h2 className="font-display text-lg font-semibold text-ink">Respaldo y restauración</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diálogo"
            className="rounded p-1 text-ink-subtle hover:text-ink cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-xs leading-relaxed text-ink-muted">
            Exporta un paquete JSON unificado con suma SHA-256 que incluye BookPI, expedientes RDM-TOS, propuestas de Isabella, tuplas de Gobernanza, pasaportes DID, FairSplit, Claim Ledger y asientos MSR 0.3.0. No incluye llaves privadas Ed25519.
          </p>

          {kernel && (
            <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="rounded border border-border-hairline bg-obsidian p-2.5 text-center">
                <div className="text-[10px] text-ink-subtle">BookPI</div>
                <div className="text-sm font-semibold text-ink">{kernel.ledger.length}</div>
              </div>
              <div className="rounded border border-border-hairline bg-obsidian p-2.5 text-center">
                <div className="text-[10px] text-ink-subtle">Expedientes</div>
                <div className="text-sm font-semibold text-ink">{kernel.expedientes.length}</div>
              </div>
              <div className="rounded border border-border-hairline bg-obsidian p-2.5 text-center">
                <div className="text-[10px] text-ink-subtle">Propuestas</div>
                <div className="text-sm font-semibold text-ink">{kernel.propuestasIsabella.length}</div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#F87171]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 rounded-md border border-teal/40 bg-teal/5 p-3 text-xs text-teal">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <div className="space-y-3 border-t border-border-hairline pt-4">
            <a
              href={kernelApi.getUnifiedBackupUrl()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gold px-4 py-2.5 text-xs font-semibold text-obsidian hover:bg-gold-soft transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Descargar respaldo completo (.json)</span>
            </a>

            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            {!preview ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-border-strong px-4 py-2.5 text-xs font-medium text-ink hover:border-teal hover:text-teal cursor-pointer transition-colors"
              >
                <Upload className="h-4 w-4" />
                <span>Cargar archivo JSON para restaurar</span>
              </button>
            ) : (
              <div className="rounded-md border border-teal/40 bg-obsidian p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <div className="font-mono text-teal font-semibold">{preview.filename}</div>
                    <div className="font-mono text-[10px] text-ink-subtle">
                      Exportado: {preview.exportedAt.slice(0, 19).replace('T', ' ')} · SHA-256: {preview.checksumPresent ? 'presente' : 'ausente'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className="text-[11px] font-mono text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[10px] tabular-nums text-ink-muted">
                  <div>BookPI: {preview.counts.recibosBookPi}</div>
                  <div>Expedientes: {preview.counts.expedientes}</div>
                  <div>Tuplas: {preview.counts.tuplasGobernanza}</div>
                  <div>Claims: {preview.counts.claims}</div>
                  <div>Asientos MSR: {preview.counts.asientosMsr}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRestore()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-teal px-4 py-2 text-xs font-semibold text-obsidian hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  <span>{busy ? 'Validando y restaurando...' : 'Confirmar restauración local'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-border-hairline pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-teal">
                <Cloud className="h-3.5 w-3.5" />
                <span>Índice en la nube (Firestore)</span>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1 text-[11px] text-ink-subtle hover:text-ink cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  <span>Salir</span>
                </button>
              )}
            </div>
            {authError && (
              <div className="text-[11px] text-[#F87171]">{authError}</div>
            )}
            {!user ? (
              <button
                type="button"
                disabled={signingIn || !authReady}
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-teal/50 bg-teal/10 px-4 py-2 text-xs font-medium text-teal hover:bg-teal/20 disabled:opacity-60 cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>{signingIn ? 'Conectando...' : 'Iniciar sesión con Google para sincronizar metadatos'}</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="text-[11px] text-ink-subtle truncate">
                  Cuenta: <span className="font-mono text-ink-muted">{user.displayName || user.email}</span>
                </div>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void handleSaveCloud()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-teal/50 bg-teal/10 px-4 py-2 text-xs font-semibold text-teal hover:bg-teal/20 disabled:opacity-60 cursor-pointer"
                >
                  {cloudBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Cloud className="h-3.5 w-3.5" />}
                  <span>Guardar digest SHA-256 en la nube</span>
                </button>
                {cloudSnaps.length > 0 && (
                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                    {cloudSnaps.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-2 rounded border border-border-hairline bg-obsidian px-2.5 py-1.5 text-[10px] font-mono">
                        <div className="min-w-0">
                          <div className="text-ink truncate">{s.label}</div>
                          <div className="text-ink-subtle">SHA:{s.snapshotSha256.slice(0, 10)} · B:{s.bookPiCount} T:{s.toipCount} O:{s.obsCount}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCloud(s.id)}
                          aria-label="Eliminar instantánea"
                          className="text-ink-subtle hover:text-[#F87171] cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
