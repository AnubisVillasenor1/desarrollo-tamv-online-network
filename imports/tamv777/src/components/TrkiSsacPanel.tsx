import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { hypercoreApi, type SignedF1PolicyDecision } from '../lib/hypercoreApi';
import type { LiveKernelState } from '../lib/runtimeApi';

interface RailVerdict {
  ok: boolean;
  code: string;
  verifier: string;
  policyVersion: string;
  evidenceIds: string[];
  evaluatedAt: string;
}

interface HonestMetrics {
  policyVersion: string;
  consentEpoch: number;
  factoryExecutions: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  requestsPerSecond60s: number;
  governedCacheEntries: number;
  pureCacheEntries: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

interface SsacSnapshot {
  activeSurvivorId: string | null;
  globalAuthorityAllowed: boolean;
  states: Record<string, 'CONNECTED' | 'DEGRADED' | 'ISLAND' | 'QUARANTINED' | 'RECOVERY_PENDING'>;
  leases: Record<string, { leaseId: string; runtimeId: string; expiresAt: string; signatureEd25519B64: string }>;
  subsystems24: {
    id: string;
    federationId: string;
    name: string;
    role: string;
    status: 'OPERATIONAL_LOCAL' | 'CONTRACT_WIRED' | 'SPECIFIED';
  }[];
  publicKeyPemPreview: string;
}

interface TamvIwEnvelope {
  protocol: 'TAMV-IW/2.2';
  watermarkId: string;
  actorId: string;
  tenantId: string;
  artifactHashSha512: string;
  issuedAt: string;
  nonceB64: string;
  authTagB64: string;
  encryptedPayloadB64: string;
  ed25519SignatureB64: string;
  publicKeySpkiPem: string;
}

interface TrkiSsacPanelProps {
  onKernelUpdate: (next: LiveKernelState) => void;
  activeF1Token: SignedF1PolicyDecision | null;
  onEmitBanner: (kind: 'ok' | 'err', text: string) => void;
}

const RUNTIME_IDS = [
  'F1-A', 'F1-B', 'F2-A', 'F2-B', 'F3-A', 'F3-B',
  'F4-A', 'F4-B', 'F5-A', 'F5-B', 'F6-A', 'F6-B', 'F7-A', 'F7-B',
];

const SSAC_STYLE: Record<string, string> = {
  CONNECTED: 'border-teal/40 bg-teal/10 text-teal',
  ISLAND: 'border-gold bg-gold/15 text-gold',
  DEGRADED: 'border-gold/40 bg-gold/5 text-gold',
  QUARANTINED: 'border-[#DC2626]/60 bg-[#DC2626]/10 text-[#F87171]',
  RECOVERY_PENDING: 'border-border-strong bg-surface-elevated text-ink-muted',
};

export function TrkiSsacPanel({ onKernelUpdate, activeF1Token, onEmitBanner }: TrkiSsacPanelProps) {
  const [metrics, setMetrics] = useState<HonestMetrics | null>(null);
  const [ssac, setSsac] = useState<SsacSnapshot | null>(null);
  const [busy, setBusy] = useState(false);

  // H-01 / H-02 / H-03 Pipeline workbench
  const [prompt, setPrompt] = useState('Resume el estado del archivo patrimonial del Panteón Inglés.');
  const [risk, setRisk] = useState<'low' | 'medium' | 'high' | 'critical'>('low');
  const [deadlineMs, setDeadlineMs] = useState(1200);
  const [consentGranted, setConsentGranted] = useState(true);
  const [inputPolicyAllow, setInputPolicyAllow] = useState(true);
  const [simHang, setSimHang] = useState(false);
  const [simVerifierFail, setSimVerifierFail] = useState(false);
  const [pipeResult, setPipeResult] = useState<{
    httpStatus: number;
    code: string;
    cacheHit: boolean;
    mode: string;
    elapsedMs: number;
    answer?: string;
    checks: Record<string, RailVerdict>;
    reason: string;
  } | null>(null);

  // TAMV-IW/2.2 Watermark crypto
  const [iwPayload, setIwPayload] = useState('Dictamen patrimonial Real del Monte · TRKI Genesis V2.2');
  const [spoofActor, setSpoofActor] = useState(false);
  const [iwEnvelope, setIwEnvelope] = useState<TamvIwEnvelope | null>(null);
  const [iwVerify, setIwVerify] = useState<{
    valid: boolean;
    plaintext?: string;
    checks: { sha512Ok: boolean; ed25519Ok: boolean; gcmOk: boolean };
    reason: string;
  } | null>(null);

  // SSAC survivor selector
  const [survivorId, setSurvivorId] = useState('F7-B');

  const loadTrki = async () => {
    const res = await fetch('/api/trki/v1/state');
    const data = (await res.json()) as { metrics: HonestMetrics; ssac: SsacSnapshot };
    setMetrics(data.metrics);
    setSsac(data.ssac);
  };

  useEffect(() => {
    void loadTrki();
  }, []);

  const ensureToken = async (): Promise<SignedF1PolicyDecision> => {
    if (activeF1Token) return activeF1Token;
    const issued = await hypercoreApi.issuePolicy({
      orgId: 'rdm-nodo-cero',
      federationId: 'F1',
      runtimeId: 'F1-A',
      modelId: 'tamv-policy-det',
      action: 'watermark:seal',
    });
    onKernelUpdate(issued.state);
    return issued.policyToken;
  };

  const runPipeline = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/trki/v1/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          risk,
          deadlineMs,
          consentGranted,
          inputPolicyAllow,
          simulateHangingAdapter: simHang,
          simulateVerifierFail: simVerifierFail,
          f1Token: activeF1Token || undefined,
        }),
      });
      const data = await res.json();
      setPipeResult(data.result);
      if (data.metrics) setMetrics(data.metrics);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner(
        data.result?.httpStatus === 200 ? 'ok' : 'err',
        `HTTP ${data.result?.httpStatus} · ${data.result?.code} · ${data.result?.reason}`
      );
    } finally {
      setBusy(false);
    }
  };

  const bumpConsent = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/trki/v1/cache/bump-consent', { method: 'POST' });
      const data = await res.json();
      setMetrics(data.metrics);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner('ok', `Consentimiento rotado a epoch ${data.consentEpoch}; caché gobernada vaciada.`);
    } finally {
      setBusy(false);
    }
  };

  const sealWatermark = async () => {
    setBusy(true);
    setIwVerify(null);
    try {
      const tok = spoofActor ? null : await ensureToken();
      const res = await fetch('/api/trki/v1/watermark/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payload: iwPayload,
          policyToken: tok,
          spoofActorAttempt: spoofActor,
        }),
      });
      const data = await res.json();
      if (data.envelope) setIwEnvelope(data.envelope);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner(data.ok ? 'ok' : 'err', data.reason);
    } finally {
      setBusy(false);
    }
  };

  const verifyWatermark = async (tamper = false) => {
    if (!iwEnvelope) return;
    setBusy(true);
    try {
      const env = tamper
        ? { ...iwEnvelope, artifactHashSha512: 'f'.repeat(128) }
        : iwEnvelope;
      const res = await fetch('/api/trki/v1/watermark/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelope: env }),
      });
      const data = await res.json();
      setIwVerify(data);
    } finally {
      setBusy(false);
    }
  };

  const simulate13Compromised = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/trki/v1/ssac/compromise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ survivorId }),
      });
      const data = await res.json();
      setSsac(data.ssac);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner('err', data.outcome.detail);
    } finally {
      setBusy(false);
    }
  };

  const reintegrate = async (id: string, verified: boolean) => {
    setBusy(true);
    try {
      const res = await fetch('/api/trki/v1/ssac/reintegrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ runtimeId: id, verifiedIntegrity: verified }),
      });
      const data = await res.json();
      setSsac(data.ssac);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner(verified ? 'ok' : 'err', data.outcome.reason);
    } finally {
      setBusy(false);
    }
  };

  const restoreAll = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/trki/v1/ssac/restore', { method: 'POST' });
      const data = await res.json();
      setSsac(data.ssac);
      if (data.state) onKernelUpdate(data.state);
      onEmitBanner('ok', data.outcome.detail);
    } finally {
      setBusy(false);
    }
  };

  if (!metrics || !ssac) {
    return <div className="text-xs font-mono text-ink-muted py-12 text-center">Cargando TRKI Genesis V2.2 y SSAC 1/14...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Identity statement from user */}
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-5 space-y-1.5">
        <div className="font-mono text-[11px] text-gold">Identidad TAMV Online Network</div>
        <p className="text-sm leading-relaxed text-ink">
          «TAMV Online Network es un ecosistema tecnológico independiente que nace del pueblo y para el pueblo, arraigado en el orgullo latinoamericano y en la convicción de que la innovación no pertenece exclusivamente a los grandes centros de poder.»
        </p>
      </div>

      {/* Honest Metrics strip (H-09) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 border-b border-border-hairline pb-5 text-xs font-mono">
        <div>
          <div className="text-ink-subtle">Política / Consent</div>
          <div className="mt-1 text-ink font-semibold">{metrics.policyVersion} · e{metrics.consentEpoch}</div>
        </div>
        <div>
          <div className="text-ink-subtle">factoryExecutions</div>
          <div className="mt-1 text-gold font-semibold tabular-nums">{metrics.factoryExecutions}</div>
        </div>
        <div>
          <div className="text-ink-subtle">Cache Hits / Misses</div>
          <div className="mt-1 text-teal font-semibold tabular-nums">
            {metrics.cacheHits} / {metrics.cacheMisses} ({Math.round(metrics.cacheHitRate * 100)}%)
          </div>
        </div>
        <div>
          <div className="text-ink-subtle">req/s (ventana 60s)</div>
          <div className="mt-1 text-ink font-semibold tabular-nums">{metrics.requestsPerSecond60s}</div>
        </div>
        <div>
          <div className="text-ink-subtle">p50 / p95 / p99</div>
          <div className="mt-1 text-ink font-semibold tabular-nums">
            {metrics.p50Ms} / {metrics.p95Ms} / {metrics.p99Ms} ms
          </div>
        </div>
      </div>

      {/* H-01 / H-02 / H-03 + TAMV-IW/2.2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-ink">
              Pipeline blindado (H-01 · H-02 · H-03 · H-08)
            </h2>
            <button
              type="button"
              onClick={() => void bumpConsent()}
              className="inline-flex items-center gap-1 rounded-sm border border-border-strong px-2.5 py-1 text-[11px] font-mono text-gold hover:border-gold cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Invalidar caché (consent++)
            </button>
          </div>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
          />
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <label className="space-y-1">
              <span className="text-ink-subtle">Riesgo</span>
              <select
                value={risk}
                onChange={(e) => setRisk(e.target.value as typeof risk)}
                className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-ink-subtle">Deadline real (ms)</span>
              <input
                type="number"
                min={150}
                max={4000}
                value={deadlineMs}
                onChange={(e) => setDeadlineMs(Number(e.target.value))}
                className="w-full rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 text-ink"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={consentGranted} onChange={(e) => setConsentGranted(e.target.checked)} className="accent-gold" />
              <span>Consentimiento vigente</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={inputPolicyAllow} onChange={(e) => setInputPolicyAllow(e.target.checked)} className="accent-gold" />
              <span>CROWN inputPolicy ALLOW</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={simHang} onChange={(e) => setSimHang(e.target.checked)} className="accent-gold" />
              <span>Simular adapter colgado (H-02)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={simVerifierFail} onChange={(e) => setSimVerifierFail(e.target.checked)} className="accent-gold" />
              <span>Fallar verificador Veritas (H-03)</span>
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runPipeline()}
            className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Ejecutar pipeline CROWN → Caché → Deadline → Veritas</span>
          </button>

          {pipeResult && (
            <div className="space-y-2 rounded-md border border-border-hairline bg-obsidian p-3 text-[11px] font-mono">
              <div className={pipeResult.httpStatus === 200 ? 'text-teal' : 'text-[#F87171]'}>
                HTTP {pipeResult.httpStatus} · {pipeResult.code} · modo={pipeResult.mode} · cacheHit={String(pipeResult.cacheHit)} · {pipeResult.elapsedMs}ms
              </div>
              <div className="text-ink-muted">{pipeResult.reason}</div>
              {pipeResult.answer && <div className="text-ink">{pipeResult.answer}</div>}
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(pipeResult.checks).map(([k, v]) => (
                  <span
                    key={k}
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 ${
                      v.ok ? 'border-teal/40 text-teal' : 'border-[#DC2626]/50 text-[#F87171]'
                    }`}
                  >
                    {v.ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                    {k}: {v.code}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* TAMV-IW/2.2 Crypto */}
        <div className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-ink">
              TAMV-IW/2.2 · AES-256-GCM + Ed25519 + SHA-512
            </h2>
            <p className="text-[11px] text-ink-subtle">
              Corrige las 2 debilidades de TRKI: cifrado real (no Base64) y rechazo de actor spoofeado.
            </p>
          </div>
          <textarea
            rows={2}
            value={iwPayload}
            onChange={(e) => setIwPayload(e.target.value)}
            className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-xs text-ink"
          />
          <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
            <input type="checkbox" checked={spoofActor} onChange={(e) => setSpoofActor(e.target.checked)} className="accent-gold" />
            <span>Simular actor falsificado sin token F1</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void sealWatermark()}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal/15 border border-teal/40 px-3 py-2 text-xs font-medium text-teal hover:bg-teal/25 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Firmar y cifrar</span>
            </button>
            {iwEnvelope && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void verifyWatermark(false)}
                  className="inline-flex items-center gap-1 rounded-md border border-border-strong px-3 py-2 text-xs text-ink cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-teal" />
                  <span>Verificar</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void verifyWatermark(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DC2626]/50 px-3 py-2 text-xs text-[#F87171] cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Alterar SHA-512</span>
                </button>
              </>
            )}
          </div>
          {iwEnvelope && (
            <div className="rounded-md border border-border-hairline bg-obsidian p-3 font-mono text-[10px] text-ink-muted space-y-1">
              <div className="text-gold">{iwEnvelope.watermarkId} · {iwEnvelope.actorId}</div>
              <div className="truncate">SHA-512: {iwEnvelope.artifactHashSha512}</div>
              <div className="truncate">Ed25519: {iwEnvelope.ed25519SignatureB64}</div>
            </div>
          )}
          {iwVerify && (
            <div
              className={`rounded-md border p-3 font-mono text-[11px] ${
                iwVerify.valid
                  ? 'border-teal/40 bg-teal/5 text-teal'
                  : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
              }`}
            >
              <div>{iwVerify.reason}</div>
              {iwVerify.plaintext && <div className="text-ink mt-1">Texto: {iwVerify.plaintext}</div>}
            </div>
          )}
        </div>
      </div>

      {/* SSAC 1/14 Survival */}
      <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">
              Supervivencia autónoma SSAC 1/14 · IHDR-Ω 4.0
            </h2>
            <p className="text-xs text-ink-muted">
              Si 13 de 14 runtimes se comprometen, el superviviente opera en modo ISLAND con su Sovereign Capability Lease (Ed25519) sin emitir decisiones globales por mayoría.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={survivorId}
              onChange={(e) => setSurvivorId(e.target.value)}
              className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-2 text-xs font-mono text-ink"
            >
              {RUNTIME_IDS.map((id) => (
                <option key={id} value={id}>Superviviente: {id}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void simulate13Compromised()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626]/60 bg-[#DC2626]/15 px-3 py-2 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/25 cursor-pointer"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Simular compromiso 13/14</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void restoreAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-teal/40 px-3 py-2 text-xs text-teal cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Restaurar los 14</span>
            </button>
          </div>
        </div>

        <div className="text-xs font-mono text-ink-muted">
          Autoridad de mayoría global:{' '}
          <span className={ssac.globalAuthorityAllowed ? 'text-teal font-semibold' : 'text-[#F87171] font-semibold'}>
            {ssac.globalAuthorityAllowed ? 'ACTIVA (14/14 íntegros)' : 'BLOQUEADA (un único superviviente no emite decisiones globales)'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {RUNTIME_IDS.map((id) => {
            const st = ssac.states[id] || 'CONNECTED';
            const lease = ssac.leases[id];
            return (
              <div key={id} className={`rounded-md border p-2.5 space-y-1.5 text-[11px] font-mono ${SSAC_STYLE[st]}`}>
                <div className="flex items-center justify-between font-semibold">
                  <span>{id}</span>
                  <span className="text-[9px]">{st}</span>
                </div>
                {lease && <div className="text-[9px] opacity-75 truncate">{lease.leaseId}</div>}
                {st === 'QUARANTINED' && (
                  <div className="flex gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => void reintegrate(id, false)}
                      className="flex-1 rounded-sm border border-current/40 py-0.5 text-[9px] cursor-pointer"
                    >
                      Sin verif.
                    </button>
                    <button
                      type="button"
                      onClick={() => void reintegrate(id, true)}
                      className="flex-1 rounded-sm border border-teal/60 text-teal py-0.5 text-[9px] cursor-pointer"
                    >
                      Verificar
                    </button>
                  </div>
                )}
                {st === 'RECOVERY_PENDING' && (
                  <button
                    type="button"
                    onClick={() => void reintegrate(id, true)}
                    className="w-full rounded-sm border border-teal/60 text-teal py-0.5 text-[9px] cursor-pointer"
                  >
                    Completar verif.
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 24 TRKI Subsystems Matrix */}
      <div className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">
          24 subsistemas TRKI Genesis V2.2 (F1–F7)
        </h2>
        <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
              <tr>
                <th className="py-2.5 px-4 font-medium">ID</th>
                <th className="py-2.5 px-4 font-medium">Fed.</th>
                <th className="py-2.5 px-4 font-medium">Subsistema</th>
                <th className="py-2.5 px-4 font-medium">Estado real</th>
                <th className="py-2.5 px-4 font-medium">Función</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {ssac.subsystems24.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-4 font-mono text-ink-subtle whitespace-nowrap">{s.id}</td>
                  <td className="py-2.5 px-4 font-mono text-gold whitespace-nowrap">{s.federationId}</td>
                  <td className="py-2.5 px-4 font-medium text-ink whitespace-nowrap">{s.name}</td>
                  <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                    <span
                      className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${
                        s.status === 'OPERATIONAL_LOCAL'
                          ? 'border-teal/40 bg-teal/5 text-teal'
                          : s.status === 'CONTRACT_WIRED'
                            ? 'border-gold/40 bg-gold/5 text-gold'
                            : 'border-border-hairline text-ink-subtle'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-ink-muted">{s.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
