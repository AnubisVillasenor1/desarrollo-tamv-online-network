import { useEffect, useState } from 'react';
import { Check, Lock, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  createBookPiEntry,
  evaluateRbacAbac,
  redactMexicanPii,
  validateMdX4Contract,
  verifyBookPiChain,
  type ActionId,
  type BookPiEntry,
  type ResourceId,
  type RoleId,
} from '../lib/governance';

type LabTab = 'bookpi' | 'mdx4' | 'hitl' | 'rbac';

const DEFAULT_CONTRACT = JSON.stringify(
  {
    tenant: 'rdm-nodo-cero',
    federation: 'F3',
    action: 'publish_verified',
    sovereigntyMode: 'territorial-mx',
    consentGranted: true,
    humanApproved: true,
    expiresAt: new Date(Date.now() + 86400 * 1000 * 7).toISOString(),
  },
  null,
  2
);

const DEFAULT_PII_SAMPLE =
  'Solicitud territorial para vecino en Real del Monte. Contacto: maria.lopez@ejemplo.mx, tel 771 452 9081. CURP: LOMA850412MHGRRP09, RFC: LOMA850412AB3, CLABE: 012180001234567890.';

export function LaboratoryView() {
  const [tab, setTab] = useState<LabTab>('bookpi');

  // BookPI chain state
  const [chain, setChain] = useState<BookPiEntry[]>([]);
  const [actor, setActor] = useState('Edwin Castillo · Titular');
  const [federation, setFederation] = useState('F2');
  const [actionName, setActionName] = useState('registrar_analisis_ecosistema');
  const [payloadSummary, setPayloadSummary] = useState('Lectura unificada de 163 repositorios en GitHub.');
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; brokenAt: number | null; reason: string } | null>(null);

  // MD-X4 validator state
  const [contractText, setContractText] = useState(DEFAULT_CONTRACT);
  const contractResult = validateMdX4Contract(contractText);

  // Isabella HITL & PII state
  const [proposalText, setProposalText] = useState(DEFAULT_PII_SAMPLE);
  const [hitlStage, setHitlStage] = useState<'draft' | 'reviewed' | 'approved' | 'rejected'>('draft');
  const [hitlReceipt, setHitlReceipt] = useState<string | null>(null);
  const piiResult = redactMexicanPii(proposalText);

  // RBAC/ABAC state
  const [role, setRole] = useState<RoleId>('agente_ia');
  const [resource, setResource] = useState<ResourceId>('contratos_mdx4');
  const [action, setAction] = useState<ActionId>('aprobar');
  const [consentActive, setConsentActive] = useState(true);
  const [islandMode, setIslandMode] = useState(false);
  const rbacResult = evaluateRbacAbac({ role, resource, action, consentActive, islandMode });

  const seedInitialChain = async () => {
    const g = await createBookPiEntry(null, {
      actor: 'TAMV Atlas',
      federation: 'F1',
      action: 'genesis_snapshot',
      payloadSummary: 'Inicio de cadena local BookPI/MSR con SHA-256 canónico.',
    });
    const second = await createBookPiEntry(g, {
      actor: 'Edwin Castillo · Titular',
      federation: 'F2',
      action: 'sync_profiles',
      payloadSummary: 'Vinculación verificada: OsoPanda1 (149) + AnubisVillasenor1 (14).',
    });
    setChain([g, second]);
    setVerifyResult(await verifyBookPiChain([g, second]));
  };

  useEffect(() => {
    void seedInitialChain();
  }, []);

  const handleAppendBlock = async () => {
    if (!actionName.trim() || !payloadSummary.trim()) return;
    const prev = chain.length > 0 ? chain[chain.length - 1] : null;
    const next = await createBookPiEntry(prev, {
      actor: actor || 'Titular',
      federation,
      action: actionName,
      payloadSummary,
    });
    const updated = [...chain, next];
    setChain(updated);
    setVerifyResult(await verifyBookPiChain(updated));
    setPayloadSummary('');
  };

  const handleTamper = async () => {
    if (chain.length === 0) return;
    const targetIdx = Math.min(1, chain.length - 1);
    const altered = chain.map((entry, idx) =>
      idx === targetIdx
        ? { ...entry, payloadSummary: `${entry.payloadSummary} [MODIFICADO SIN FIRMA]` }
        : entry
    );
    setChain(altered);
    setVerifyResult(await verifyBookPiChain(altered));
  };

  const handleVerifyNow = async () => {
    setVerifyResult(await verifyBookPiChain(chain));
  };

  const handleApproveHitl = async () => {
    const prev = chain.length > 0 ? chain[chain.length - 1] : null;
    const receipt = await createBookPiEntry(prev, {
      actor: 'Revisor humano · HITL',
      federation: 'F3',
      action: 'approve_redacted_proposal',
      payloadSummary: piiResult.redactedText.slice(0, 140),
    });
    const updated = [...chain, receipt];
    setChain(updated);
    setVerifyResult(await verifyBookPiChain(updated));
    setHitlReceipt(receipt.hash);
    setHitlStage('approved');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2 border-b border-border-hairline pb-8">
        <div className="text-xs font-mono text-gold">Núcleo ejecutable local en navegador (Web Crypto API)</div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Laboratorio de gobernanza TAMV
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
          Implementaciones deterministas reales inspiradas en el núcleo de <span className="font-mono text-ink">analisis-de-perfil-github</span>. Todos los hashes, validaciones y redacciones se ejecutan en vivo en tu navegador sin enviar datos a terceros.
        </p>
      </div>

      {/* Segmented module switcher */}
      <div className="flex flex-wrap gap-2 border-b border-border-hairline pb-4">
        {([
          { id: 'bookpi', label: '01. Cadena BookPI (SHA-256)' },
          { id: 'mdx4', label: '02. Validador MD-X4 fail-closed' },
          { id: 'hitl', label: '03. Isabella HITL y PII MX' },
          { id: 'rbac', label: '04. Evaluador RBAC / ABAC' },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-gold text-obsidian font-semibold'
                : 'border border-border-hairline bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* MODULE 1: BookPI Hash Chain */}
      {tab === 'bookpi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 rounded-lg border border-border-hairline bg-surface p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">Emitir nuevo recibo</h2>
            <p className="text-xs text-ink-muted">
              Cada registro se serializa en JSON canónico con llaves ordenadas y se enlaza al hash SHA-256 del bloque previo.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-ink-subtle mb-1">Actor</label>
                <input
                  type="text"
                  value={actor}
                  onChange={(e) => setActor(e.target.value)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-ink-subtle mb-1">Federación</label>
                  <select
                    value={federation}
                    onChange={(e) => setFederation(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                  >
                    {['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-ink-subtle mb-1">Acción</label>
                  <input
                    type="text"
                    value={actionName}
                    onChange={(e) => setActionName(e.target.value)}
                    className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 font-mono text-xs text-ink focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-ink-subtle mb-1">Resumen verificable</label>
                <textarea
                  rows={3}
                  value={payloadSummary}
                  onChange={(e) => setPayloadSummary(e.target.value)}
                  placeholder="Describe la decisión o evidencia que deseas encadenar..."
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleAppendBlock()}
                className="rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
              >
                Firmar y encadenar
              </button>
              <button
                type="button"
                onClick={() => void handleTamper()}
                className="rounded-md border border-border-strong px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-[#F87171] hover:border-[#DC2626] cursor-pointer"
              >
                Simular alteración
              </button>
              <button
                type="button"
                onClick={() => void seedInitialChain()}
                className="inline-flex items-center gap-1 rounded-md border border-border-hairline px-3 py-2 text-xs text-ink-subtle hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reiniciar</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {verifyResult && (
              <div
                className={`rounded-lg border p-4 flex items-center justify-between gap-4 ${
                  verifyResult.valid
                    ? 'border-teal/40 bg-teal/5 text-teal'
                    : 'border-[#DC2626]/50 bg-[#DC2626]/10 text-[#F87171]'
                }`}
              >
                <div className="flex items-center gap-3 text-sm">
                  {verifyResult.valid ? (
                    <ShieldCheck className="h-5 w-5 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 shrink-0" />
                  )}
                  <span>{verifyResult.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleVerifyNow()}
                  className="text-xs font-medium underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reverificar
                </button>
              </div>
            )}

            <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
              {chain.map((entry, idx) => {
                const broken = verifyResult?.brokenAt === idx;
                return (
                  <div
                    key={`${entry.index}-${entry.timestamp}`}
                    className={`p-4 space-y-2 ${broken ? 'bg-[#DC2626]/5' : ''}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className={broken ? 'text-[#F87171] font-semibold' : 'text-gold'}>
                        Bloque #{entry.index} · {entry.federation} · {entry.action}
                      </span>
                      <span className="text-ink-subtle tabular-nums">{entry.timestamp.slice(0, 19).replace('T', ' ')}Z</span>
                    </div>
                    <p className="text-sm text-ink">{entry.payloadSummary}</p>
                    <div className="text-[11px] font-mono text-ink-subtle space-y-0.5 break-all">
                      <div>actor: {entry.actor}</div>
                      <div>prev:  {entry.prevHash}</div>
                      <div className="text-teal">hash:  {entry.hash}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: MD-X4 Fail-Closed Contract Validator */}
      {tab === 'mdx4' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="contract-json" className="text-sm font-semibold text-ink">
                Contrato JSON de operación
              </label>
              <button
                type="button"
                onClick={() => setContractText(DEFAULT_CONTRACT)}
                className="text-xs text-gold hover:text-gold-soft cursor-pointer"
              >
                Restaurar ejemplo válido
              </button>
            </div>
            <textarea
              id="contract-json"
              rows={13}
              value={contractText}
              onChange={(e) => setContractText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-ink focus:border-gold focus:outline-none"
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div
              className={`rounded-lg border p-5 flex items-center justify-between ${
                contractResult.decision === 'PERMIT'
                  ? 'border-teal/40 bg-teal/5'
                  : 'border-[#DC2626]/50 bg-[#DC2626]/10'
              }`}
            >
              <div>
                <div className="text-xs font-mono text-ink-subtle">Decisión fail-closed</div>
                <div className={`font-display text-2xl font-bold mt-0.5 ${contractResult.decision === 'PERMIT' ? 'text-teal' : 'text-[#F87171]'}`}>
                  {contractResult.decision}
                </div>
              </div>
              {contractResult.decision === 'PERMIT' ? (
                <ShieldCheck className="h-8 w-8 text-teal" />
              ) : (
                <Lock className="h-8 w-8 text-[#F87171]" />
              )}
            </div>

            <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
              {contractResult.checks.map((check) => (
                <div key={check.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-ink">{check.label}</div>
                    <div className="font-mono text-xs text-ink-subtle break-all">{check.detail}</div>
                  </div>
                  <span className={`font-mono text-xs shrink-0 ${check.pass ? 'text-teal' : 'text-[#F87171]'}`}>
                    {check.pass ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 3: Isabella HITL + Mexican PII Redaction */}
      {tab === 'hitl' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Propuesta de entrada</h2>
              <p className="text-xs text-ink-muted mt-1">
                Principio operativo: la IA propone; la persona decide. Antes de revisar, el filtro local redacta identificadores personales mexicanos (CURP, RFC, CLABE, correo y teléfono).
              </p>
            </div>

            <textarea
              rows={6}
              value={proposalText}
              onChange={(e) => {
                setProposalText(e.target.value);
                setHitlStage('draft');
                setHitlReceipt(null);
              }}
              className="w-full rounded-lg border border-border-hairline bg-surface p-4 text-sm leading-relaxed text-ink focus:border-gold focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span className="font-medium text-ink">Hallazgos detectados:</span>
              {piiResult.findings.length === 0 ? (
                <span className="text-teal">Sin PII detectada</span>
              ) : (
                piiResult.findings.map((f) => (
                  <span key={f.type} className="font-mono text-gold">
                    {f.type} ({f.count})
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <span className="text-ink-subtle">Salida sanitizada para revisión humana</span>
              <span className={hitlStage === 'approved' ? 'text-teal' : hitlStage === 'rejected' ? 'text-[#F87171]' : 'text-gold'}>
                {hitlStage === 'draft' && 'Pendiente de revisión'}
                {hitlStage === 'reviewed' && 'Revisada · esperando decisión'}
                {hitlStage === 'approved' && 'Aprobada con recibo'}
                {hitlStage === 'rejected' && 'Rechazada'}
              </span>
            </div>

            <div className="rounded-md border border-border-hairline bg-obsidian p-4 font-mono text-xs leading-relaxed text-ink">
              {piiResult.redactedText || '(Texto vacío)'}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {hitlStage === 'draft' && (
                <button
                  type="button"
                  onClick={() => setHitlStage('reviewed')}
                  className="rounded-md bg-surface-elevated border border-border-strong px-4 py-2 text-xs font-medium text-ink hover:border-gold cursor-pointer"
                >
                  Marcar como revisada
                </button>
              )}
              {(hitlStage === 'draft' || hitlStage === 'reviewed') && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleApproveHitl()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Aprobar y emitir recibo BookPI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHitlStage('rejected')}
                    className="rounded-md border border-[#DC2626]/60 px-4 py-2 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/10 cursor-pointer"
                  >
                    Rechazar
                  </button>
                </>
              )}
              {(hitlStage === 'approved' || hitlStage === 'rejected') && (
                <button
                  type="button"
                  onClick={() => {
                    setHitlStage('draft');
                    setHitlReceipt(null);
                  }}
                  className="rounded-md border border-border-strong px-4 py-2 text-xs text-ink hover:border-gold cursor-pointer"
                >
                  Nueva revisión
                </button>
              )}
            </div>

            {hitlReceipt && (
              <div className="border-t border-border-hairline pt-4 space-y-1">
                <div className="text-xs text-teal">Recibo BookPI añadido al módulo 01</div>
                <div className="font-mono text-[11px] text-ink-subtle break-all">sha256: {hitlReceipt}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODULE 4: RBAC / ABAC Policy Evaluator */}
      {tab === 'rbac' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-ink">Contexto de solicitud</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-ink-subtle mb-1">Rol</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleId)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  <option value="titular">Titular</option>
                  <option value="auditor">Auditor</option>
                  <option value="investigador">Investigador</option>
                  <option value="visitante">Visitante</option>
                  <option value="agente_ia">Agente IA</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-subtle mb-1">Recurso</label>
                <select
                  value={resource}
                  onChange={(e) => setResource(e.target.value as ResourceId)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  <option value="catalogo_publico">Catálogo público</option>
                  <option value="ledger_bookpi">Ledger BookPI</option>
                  <option value="contratos_mdx4">Contratos MD-X4</option>
                  <option value="datos_territoriales">Datos territoriales</option>
                  <option value="ejecucion_sistema">Ejecución sistema</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-subtle mb-1">Acción</label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as ActionId)}
                  className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  <option value="leer">Leer</option>
                  <option value="proponer">Proponer</option>
                  <option value="aprobar">Aprobar</option>
                  <option value="exportar">Exportar</option>
                  <option value="modificar">Modificar</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 border-t border-border-hairline pt-4">
              <label className="inline-flex items-center gap-2 text-sm text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentActive}
                  onChange={(e) => setConsentActive(e.target.checked)}
                  className="h-4 w-4 accent-[#D4A853]"
                />
                <span>Consentimiento explícito activo</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={islandMode}
                  onChange={(e) => setIslandMode(e.target.checked)}
                  className="h-4 w-4 accent-[#2DD4BF]"
                />
                <span>Modo isla (sin exportación)</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-lg border border-border-hairline bg-surface p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-ink-subtle">Regla aplicada: {rbacResult.ruleId}</span>
                <span className={`font-mono text-xs font-semibold ${rbacResult.allowed ? 'text-teal' : 'text-[#F87171]'}`}>
                  {rbacResult.allowed ? 'PERMITIDO' : 'DENEGADO'}
                </span>
              </div>

              <h3 className={`font-display text-3xl font-semibold ${rbacResult.allowed ? 'text-teal' : 'text-[#F87171]'}`}>
                {rbacResult.allowed ? 'Acceso autorizado' : 'Operación bloqueada'}
              </h3>

              <p className="text-sm leading-relaxed text-ink-muted">{rbacResult.reason}</p>
            </div>

            <div className="border-t border-border-hairline pt-4 text-xs font-mono text-ink-subtle">
              Supervisión humana obligatoria (HITL):{' '}
              <span className={rbacResult.requiresHitl ? 'text-gold' : 'text-ink-muted'}>
                {rbacResult.requiresHitl ? 'Sí' : 'No requerida'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
