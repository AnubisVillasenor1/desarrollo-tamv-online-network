import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Fingerprint,
  GitBranch,
  GitCompareArrows,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  toipApi,
  type MerkleProofBundle,
  type OriginClassification,
  type SemanticProvenanceDiff,
  type ToipSnapshot,
  type ToipVerificationResult,
} from '../lib/toipApi';
import { obsApi, type PqcReadinessEntry } from '../lib/obsApi';
import type { LiveKernelState } from '../lib/runtimeApi';

type ToipTab = 'genealogia' | 'verificador' | 'diff' | 'rpr_pqc';

interface ToipViewProps {
  onKernelUpdate: (next: LiveKernelState) => void;
}

export function ToipView({ onKernelUpdate }: ToipViewProps) {
  const [tab, setTab] = useState<ToipTab>('genealogia');
  const [snap, setSnap] = useState<ToipSnapshot | null>(null);
  const [pqc, setPqc] = useState<PqcReadinessEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Register form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [issuer, setIssuer] = useState('tamv:anubis-villasenor');
  const [classification, setClassification] = useState<OriginClassification>('PRIMARY');
  const [parentId, setParentId] = useState('');
  const [registering, setRegistering] = useState(false);

  // Verify + Merkle proof
  const [verifyId, setVerifyId] = useState('');
  const [verifyContent, setVerifyContent] = useState('');
  const [verifyResult, setVerifyResult] = useState<ToipVerificationResult | null>(null);
  const [proof, setProof] = useState<MerkleProofBundle | null>(null);

  // Diff & Watermark
  const [diffParent, setDiffParent] = useState('');
  const [diffChild, setDiffChild] = useState('');
  const [diffResult, setDiffResult] = useState<SemanticProvenanceDiff | null>(null);
  const [wmRecordId, setWmRecordId] = useState('');
  const [wmInput, setWmInput] = useState('Extracto público con trazabilidad complementaria TOIP-RPR.');
  const [wmMarked, setWmMarked] = useState('');
  const [wmDetectText, setWmDetectText] = useState('');
  const [wmDetection, setWmDetection] = useState<{
    detected: boolean;
    recordId: string | null;
    markerHash: string | null;
    matchesRecord: boolean | null;
    disclaimer: string;
  } | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, o] = await Promise.all([toipApi.getState(), obsApi.getObsState()]);
      setSnap(t);
      setPqc(o.pqcReadiness);
      if (t.records.length > 0) {
        const first = t.records[0];
        const second = t.records[1] ?? first;
        setVerifyId((p) => p || first.recordId);
        setVerifyContent((p) => p || first.contentNormalized);
        setDiffParent((p) => p || first.recordId);
        setDiffChild((p) => p || second.recordId);
        setWmRecordId((p) => p || first.recordId);
        setParentId((p) => p || first.recordId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar TOIP-RPR 0.4.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistering(true);
    setError(null);
    setNotice(null);
    try {
      const res = await toipApi.register({
        title,
        content,
        issuer,
        classification,
        parents: classification === 'DERIVED' && parentId ? [parentId] : undefined,
      });
      setSnap(res.toip);
      onKernelUpdate(res.state);
      setTitle('');
      setContent('');
      setNotice(`Registro ${res.record.recordId} (${res.record.classification}) firmado con Ed25519 e indexado en Merkle.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar documento TOIP.');
    } finally {
      setRegistering(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    try {
      const [v, p] = await Promise.all([
        toipApi.verify(verifyId, verifyContent),
        toipApi.getMerkleProof(verifyId).catch(() => null),
      ]);
      setVerifyResult(v.verification);
      setProof(p?.proof ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo verificar el registro.');
    }
  };

  const handleDiff = async () => {
    setError(null);
    try {
      const res = await toipApi.diff(diffParent, diffChild);
      setDiffResult(res.diff);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo calcular el diff semántico.');
    }
  };

  const handleEmbed = async () => {
    setError(null);
    try {
      const res = await toipApi.embedWatermark(wmRecordId, wmInput);
      setWmMarked(res.result.markedText);
      setWmDetectText(res.result.markedText);
      setNotice(`Marcador invisible (${res.result.zeroWidthLength} chars) incrustado. Solo complementario, no reemplaza Ed25519.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al incrustar marcador.');
    }
  };

  const handleDetect = async () => {
    setError(null);
    try {
      const res = await toipApi.detectWatermark(wmDetectText);
      setWmDetection(res.detection);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al detectar marcador.');
    }
  };

  if (loading && !snap) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center gap-3 text-ink-muted">
        <Loader2 className="h-6 w-6 animate-spin text-gold" />
        <p className="text-sm font-mono">Cargando protocolo TOIP-RPR 0.4 y árbol Merkle...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-border-hairline pb-5">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-gold">
            TOIP-RPR 0.4 · Principio PNSAO
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            Integridad de Origen y Procedencia
          </h1>
          <p className="text-sm text-ink-muted max-w-3xl">
            Registro criptográfico local con SHA-256, SHA-512, firmas Ed25519 y pruebas Merkle. Separa estrictamente verificación de contenido, confianza del emisor, anclaje externo y revisión humana.
          </p>
        </div>
        {snap && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono shrink-0">
            <div className="rounded-md border border-border-hairline bg-surface px-3 py-2">
              <div className="text-[10px] text-ink-subtle">Registros</div>
              <div className="text-base font-bold text-ink">{snap.totalRecords}</div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-3 py-2">
              <div className="text-[10px] text-ink-subtle">Primarios / Deriv.</div>
              <div className="text-base font-bold text-gold">{snap.primaryCount} / {snap.derivedCount}</div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-3 py-2">
              <div className="text-[10px] text-ink-subtle">Cadena</div>
              <div className={`text-base font-bold ${snap.chainIntegrity.valid ? 'text-teal' : 'text-[#F87171]'}`}>
                {snap.chainIntegrity.valid ? 'Íntegra' : 'Alterada'}
              </div>
            </div>
            <div className="rounded-md border border-border-hairline bg-surface px-3 py-2">
              <div className="text-[10px] text-ink-subtle">Anclaje ext.</div>
              <div className="text-base font-bold text-ink-muted">Local</div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-[#DC2626]/40 bg-[#DC2626]/10 px-4 py-3 text-xs text-[#F87171] flex items-center gap-2">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-teal/40 bg-teal/10 px-4 py-3 text-xs text-teal flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border-hairline pb-3">
        {[
          { id: 'genealogia', label: 'Registro y Genealogía PNSAO', icon: GitBranch },
          { id: 'verificador', label: 'Verificador y Pruebas Merkle', icon: ShieldCheck },
          { id: 'diff', label: 'Diff Semántico y Marca de Agua', icon: GitCompareArrows },
          { id: 'rpr_pqc', label: 'Recibos RPR 0.4 y Matriz PQC', icon: Fingerprint },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ToipTab)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-surface-elevated text-gold border border-gold/40'
                  : 'text-ink-muted hover:text-ink border border-border-hairline'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'genealogia' && snap && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={(e) => void handleRegister(e)}
            className="lg:col-span-2 rounded-lg border border-border-hairline bg-surface p-5 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-ink">Registrar Documento TOIP-0.4</h2>
            <p className="text-xs text-ink-subtle">
              PNSAO estricto: <span className="text-gold font-mono">PRIMARY</span> prohíbe padres; <span className="text-teal font-mono">DERIVED</span> exige al menos un padre existente y no hereda autoridad primaria automáticamente.
            </p>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Clasificación</label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as OriginClassification)}
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink"
              >
                <option value="PRIMARY">PRIMARY (origen independiente sin padres)</option>
                <option value="DERIVED">DERIVED (exige parentId existente)</option>
              </select>
            </div>
            {classification === 'DERIVED' && (
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">Documento padre (PNSAO)</label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
                >
                  {snap.records.map((r) => (
                    <option key={r.recordId} value={r.recordId}>
                      {r.recordId} · {r.title.slice(0, 38)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Título</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="Ej. Anexo técnico de Real del Monte"
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Emisor (Issuer)</label>
              <input
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                required
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Contenido UTF-8</label>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
                placeholder="Texto original o derivado que será sellado con SHA-256 + SHA-512 + Ed25519..."
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={registering}
              className="w-full rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-60 cursor-pointer"
            >
              {registering ? 'Firmando y registrando...' : 'Sellar con SHA-256 / SHA-512 + Ed25519'}
            </button>
          </form>

          <div className="lg:col-span-3 space-y-3">
            <div className="rounded-lg border border-border-hairline bg-surface p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-subtle">Raíz Merkle local actual</div>
              <div className="mt-1 font-mono text-xs text-teal break-all">{snap.merkleRoot}</div>
              <div className="mt-2 font-mono text-[10px] text-ink-subtle">
                Huella llave pública Ed25519: {snap.keyFingerprintSha256.slice(0, 24)}…
              </div>
            </div>
            {snap.records.map((r) => (
              <div key={r.recordId} className="rounded-lg border border-border-hairline bg-surface p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink">{r.recordId}</span>
                    <span
                      className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] ${
                        r.classification === 'PRIMARY'
                          ? 'border-gold/40 bg-gold/10 text-gold'
                          : 'border-teal/40 bg-teal/10 text-teal'
                      }`}
                    >
                      {r.classification}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-ink-subtle">
                    {r.byteLength} B · Merkle #{r.merkleIndex}
                  </span>
                </div>
                <div className="text-sm font-semibold text-ink">{r.title}</div>
                <p className="text-xs text-ink-muted leading-relaxed">{r.contentPreview}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-ink-subtle pt-1 border-t border-border-hairline">
                  <span>Emisor: {r.issuer}</span>
                  <span>SHA-256: {r.sha256.slice(0, 14)}…</span>
                  <span>SHA-512: {r.sha512.slice(0, 14)}…</span>
                  {r.parents.length > 0 && <span className="text-teal">Padre(s): {r.parents.join(', ')}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'verificador' && snap && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">Verificar Contenido y Prueba Merkle</h2>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Registro TOIP</label>
              <select
                value={verifyId}
                onChange={(e) => {
                  const id = e.target.value;
                  setVerifyId(id);
                  const rec = snap.records.find((r) => r.recordId === id);
                  if (rec) setVerifyContent(rec.contentNormalized);
                }}
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              >
                {snap.records.map((r) => (
                  <option key={r.recordId} value={r.recordId}>
                    {r.recordId} · {r.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-ink-muted">Contenido candidato (altera una letra para probar detección)</label>
              <textarea
                rows={5}
                value={verifyContent}
                onChange={(e) => setVerifyContent(e.target.value)}
                className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleVerify()}
              className="rounded-md bg-teal px-4 py-2 text-xs font-semibold text-obsidian hover:opacity-90 cursor-pointer"
            >
              Ejecutar verificación independiente
            </button>
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">Estados Independientes de Verificación</h2>
            {!verifyResult ? (
              <p className="text-xs text-ink-subtle">Ejecuta una verificación para inspeccionar hashes, firma Ed25519, ancestros y ruta Merkle.</p>
            ) : (
              <div className="space-y-4">
                <div className={`rounded-md border px-3 py-2 text-xs font-mono font-bold ${
                  verifyResult.overallIntegrity === 'INTACT'
                    ? 'border-teal/40 bg-teal/10 text-teal'
                    : 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#F87171]'
                }`}>
                  Resultado integral: {verifyResult.overallIntegrity} · Autoridad primaria heredada: NO
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    ['SHA-256', verifyResult.contentVerifiedSha256],
                    ['SHA-512', verifyResult.contentVerifiedSha512],
                    ['Firma Ed25519', verifyResult.signatureVerified],
                    ['Ancestro PNSAO', verifyResult.ancestryVerified],
                    ['Prueba Merkle', verifyResult.merkleProofVerified],
                    ['Emisor confiable', verifyResult.issuerTrusted],
                    ['Anclaje externo', verifyResult.anchorVerified],
                    ['Aprobación humana', verifyResult.humanApproved],
                  ].map(([label, ok]) => (
                    <div key={String(label)} className="flex items-center justify-between rounded-md border border-border-hairline bg-obsidian px-3 py-2">
                      <span className="text-ink-muted">{label}</span>
                      <span className={`font-mono text-[11px] font-bold ${ok ? 'text-teal' : 'text-ink-subtle'}`}>
                        {ok ? 'SÍ' : 'NO'}
                      </span>
                    </div>
                  ))}
                </div>
                {proof && (
                  <div className="rounded-md border border-border-hairline bg-obsidian p-3 space-y-1 font-mono text-[10px]">
                    <div className="text-gold">Prueba de inclusión Merkle ({proof.steps.length} paso(s), árbol={proof.treeSize})</div>
                    <div className="text-ink-subtle break-all">Hoja: {proof.leafHash}</div>
                    <div className="text-teal break-all">Raíz: {proof.merkleRoot}</div>
                  </div>
                )}
                {verifyResult.notes.map((n, i) => (
                  <div key={i} className="text-[11px] text-ink-subtle flex gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />
                    <span>{n}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'diff' && snap && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">Diff Heurístico de Procedencia</h2>
            <p className="text-xs text-ink-subtle">Compara términos preservados, omitidos y añadidos entre dos documentos. No certifica veracidad.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={diffParent}
                onChange={(e) => setDiffParent(e.target.value)}
                className="rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              >
                {snap.records.map((r) => (
                  <option key={r.recordId} value={r.recordId}>{r.recordId} (origen)</option>
                ))}
              </select>
              <select
                value={diffChild}
                onChange={(e) => setDiffChild(e.target.value)}
                className="rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
              >
                {snap.records.map((r) => (
                  <option key={r.recordId} value={r.recordId}>{r.recordId} (derivado)</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleDiff()}
              className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
            >
              Calcular divergencia léxica
            </button>
            {diffResult && (
              <div className="space-y-3 pt-2 border-t border-border-hairline text-xs">
                <div className="grid grid-cols-3 gap-2 font-mono">
                  <div className="rounded border border-border-hairline bg-obsidian p-2">
                    <div className="text-[10px] text-ink-subtle">Retención</div>
                    <div className="text-sm font-bold text-teal">{Math.round(diffResult.retentionRatio * 100)}%</div>
                  </div>
                  <div className="rounded border border-border-hairline bg-obsidian p-2">
                    <div className="text-[10px] text-ink-subtle">Novedad</div>
                    <div className="text-sm font-bold text-gold">{Math.round(diffResult.noveltyRatio * 100)}%</div>
                  </div>
                  <div className="rounded border border-border-hairline bg-obsidian p-2">
                    <div className="text-[10px] text-ink-subtle">Delta palabras</div>
                    <div className="text-sm font-bold text-ink">{diffResult.wordCountDelta >= 0 ? `+${diffResult.wordCountDelta}` : diffResult.wordCountDelta}</div>
                  </div>
                </div>
                <div className="text-[11px] text-ink-muted">
                  <strong className="text-teal">Preservados ({diffResult.preservedTermsCount}):</strong> {diffResult.preservedSample.join(', ') || '—'}
                </div>
                <div className="text-[11px] text-ink-muted">
                  <strong className="text-[#F87171]">Omitidos ({diffResult.omittedTermsCount}):</strong> {diffResult.omittedSample.join(', ') || '—'}
                </div>
                <div className="text-[11px] text-ink-muted">
                  <strong className="text-gold">Añadidos ({diffResult.addedTermsCount}):</strong> {diffResult.addedSample.join(', ') || '—'}
                </div>
                <div className="text-[11px] text-ink-subtle italic">{diffResult.disclaimer}</div>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold" />
              <span>Marcador Invisible Complementario</span>
            </h2>
            <p className="text-xs text-ink-subtle">{snap.watermarkPolicy}</p>
            <select
              value={wmRecordId}
              onChange={(e) => setWmRecordId(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs font-mono text-ink"
            >
              {snap.records.map((r) => (
                <option key={r.recordId} value={r.recordId}>{r.recordId} · {r.title.slice(0, 42)}</option>
              ))}
            </select>
            <textarea
              rows={2}
              value={wmInput}
              onChange={(e) => setWmInput(e.target.value)}
              className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleEmbed()}
                className="rounded-md bg-gold px-3.5 py-2 text-xs font-semibold text-obsidian cursor-pointer"
              >
                Incrustar marcador
              </button>
              <button
                type="button"
                onClick={() => void handleDetect()}
                className="rounded-md border border-border-strong px-3.5 py-2 text-xs text-ink hover:border-teal cursor-pointer"
              >
                Detectar en texto inferior
              </button>
            </div>
            <textarea
              rows={2}
              value={wmDetectText}
              onChange={(e) => setWmDetectText(e.target.value)}
              placeholder={wmMarked ? 'Texto marcado listo para inspección...' : 'Pega un texto para inspeccionar si contiene marcador zero-width...'}
              className="w-full rounded-md border border-border-strong bg-obsidian px-3 py-2 text-xs text-ink"
            />
            {wmDetection && (
              <div className={`rounded-md border p-3 text-xs space-y-1 ${
                wmDetection.detected ? 'border-teal/40 bg-teal/10 text-teal' : 'border-border-hairline bg-obsidian text-ink-muted'
              }`}>
                <div className="font-mono font-bold">
                  {wmDetection.detected
                    ? `Detectado: ${wmDetection.recordId} (coincide=${wmDetection.matchesRecord ? 'SÍ' : 'NO'})`
                    : 'No se detectó marcador invisible.'}
                </div>
                <div className="text-[11px] text-ink-subtle">{wmDetection.disclaimer}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'rpr_pqc' && snap && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ink">Recibos de Investigación TOIP-RPR 0.4</h2>
            {snap.rprReceipts.map((rpr) => (
              <div key={rpr.rprId} className="rounded-md border border-border-hairline bg-obsidian p-4 space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-mono font-bold text-gold">{rpr.rprId} · {rpr.schema}</span>
                  <span className="font-mono text-[10px] text-ink-subtle">SHA-256: {rpr.receiptSha256.slice(0, 16)}…</span>
                </div>
                <div className="text-ink font-medium">{rpr.sourceAsset.title}</div>
                <div className="text-ink-muted">Investigador: {rpr.session.researcher}</div>
                <div className="text-[11px] text-ink-subtle">Licencia declarada: {rpr.sourceAsset.license}</div>
                <div className="pt-2 border-t border-border-hairline space-y-1">
                  {rpr.claims.map((c) => (
                    <div key={c.claimId} className="flex flex-wrap gap-2 text-[11px]">
                      <span className="font-mono text-teal">{c.claimId}</span>
                      <span className="text-ink-muted">{c.statement}</span>
                      <span className="font-mono text-gold">[{c.epistemicStatus}]</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ink">Matriz de Preparación PQC (Honestidad NIST)</h2>
            <p className="text-xs text-ink-subtle">
              En este entorno solo opera criptografía clásica moderna (Ed25519/SHA-256/SHA-512/HMAC). ML-KEM, ML-DSA y SLH-DSA están únicamente especificados en hoja de ruta; no se afirma PQC operacional.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-ink-subtle">
                    <th className="py-2 pr-3">Estándar</th>
                    <th className="py-2 pr-3">Algoritmo</th>
                    <th className="py-2 pr-3">Categoría</th>
                    <th className="py-2 pr-3">Estado real</th>
                    <th className="py-2">Nota técnica</th>
                  </tr>
                </thead>
                <tbody>
                  {pqc.map((row) => (
                    <tr key={row.standard} className="border-b border-border-hairline/60 align-top">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-ink whitespace-nowrap">{row.standard}</td>
                      <td className="py-2.5 pr-3 text-ink-muted whitespace-nowrap">{row.algorithm}</td>
                      <td className="py-2.5 pr-3 text-ink-subtle whitespace-nowrap">{row.category}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] ${
                          row.operationalStatus === 'active_local'
                            ? 'border-teal/40 bg-teal/10 text-teal'
                            : 'border-gold/40 bg-gold/10 text-gold'
                        }`}>
                          {row.operationalStatus === 'active_local' ? 'Activo local' : 'Solo planificado'}
                        </span>
                      </td>
                      <td className="py-2.5 text-ink-muted">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
