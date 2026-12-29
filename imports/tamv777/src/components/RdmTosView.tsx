import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { kernelApi, type LiveKernelState, type RdmRole } from '../lib/runtimeApi';

interface RdmTosViewProps {
  kernel: LiveKernelState;
  onKernelUpdate: (next: LiveKernelState) => void;
}

export function RdmTosView({ kernel, onKernelUpdate }: RdmTosViewProps) {
  const [rol, setRol] = useState<RdmRole>('operador');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Expediente form
  const [titulo, setTitulo] = useState('');
  const [clasificacion, setClasificacion] = useState<'comunitario' | 'patrimonio' | 'operativo' | 'sensible'>('patrimonio');
  const [contenido, setContenido] = useState('');

  // Alert form
  const [alertTitulo, setAlertTitulo] = useState('');
  const [alertNivel, setAlertNivel] = useState<'info' | 'atencion' | 'critica'>('atencion');
  const [alertDesc, setAlertDesc] = useState('');

  // Economy form
  const [ecoTipo, setEcoTipo] = useState<'ingreso' | 'egreso'>('ingreso');
  const [ecoConcepto, setEcoConcepto] = useState('');
  const [ecoMonto, setEcoMonto] = useState('2500');
  const [ecoCategoria, setEcoCategoria] = useState('Turismo');

  const handleCreateExpediente = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await kernelApi.createExpediente({
        rol,
        titulo,
        territorio: 'Real del Monte',
        clasificacion,
        contenido,
        autor: `Rol ${rol}`,
      });
      onKernelUpdate(res.state);
      setTitulo('');
      setContenido('');
      setNotice(`Expediente ${res.record.id} creado y firmado (${res.record.receiptId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear expediente.');
    }
  };

  const handleUpdateStatus = async (id: string, estado: 'abierto' | 'en_revision' | 'resuelto') => {
    setError(null);
    setNotice(null);
    try {
      const res = await kernelApi.updateExpedienteStatus(id, { rol, estado });
      onKernelUpdate(res.state);
      setNotice(`Expediente ${id} actualizado a v${res.record.version} (${estado}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Acceso denegado o error de actualización.');
    }
  };

  const handleCreateAlert = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await kernelApi.createAlert({
        rol,
        titulo: alertTitulo,
        nivel: alertNivel,
        territorio: 'Real del Monte',
        descripcion: alertDesc,
      });
      onKernelUpdate(res.state);
      setAlertTitulo('');
      setAlertDesc('');
      setNotice(`Alerta ${res.alerta.id} emitida.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No tienes permiso para emitir alertas.');
    }
  };

  const handleResolveAlert = async (id: string) => {
    const next = await kernelApi.resolveAlert(id);
    onKernelUpdate(next);
  };

  const handleCreateEconomy = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await kernelApi.createEconomyEntry({
        rol,
        tipo: ecoTipo,
        concepto: ecoConcepto,
        montoMxn: Number(ecoMonto),
        categoria: ecoCategoria,
        territorio: 'Real del Monte',
        autor: `Rol ${rol}`,
      });
      onKernelUpdate(res.state);
      setEcoConcepto('');
      setNotice(`Movimiento ${res.entry.id} firmado en BookPI.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el movimiento.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-12 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-border-hairline pb-8">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono text-teal">
            RDM-TOS · Sistema Operativo Territorial de Real del Monte, Hidalgo
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Expedientes, alertas y economía local
          </h1>
          <p className="text-sm sm:text-base text-ink-muted">
            Cambia el rol activo para probar en tiempo real la matriz de permisos territoriales del servidor (por ejemplo, intenta crear o editar con el rol <span className="font-mono text-ink">auditor</span> para ver el bloqueo HTTP 403).
          </p>
        </div>

        <div className="space-y-1.5 shrink-0">
          <div className="text-xs font-mono text-ink-subtle">Rol activo en el servidor</div>
          <div className="inline-flex flex-wrap rounded-md border border-border-hairline bg-surface p-0.5">
            {(['territorio', 'operador', 'auditor', 'gobernanza'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRol(r);
                  setError(null);
                  setNotice(null);
                }}
                className={`px-3 py-1.5 text-xs font-mono rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                  rol === r ? 'bg-gold text-obsidian font-semibold' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-[#DC2626]/50 bg-[#DC2626]/10 p-3.5 text-sm text-[#F87171]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-teal/40 bg-teal/5 p-3.5 text-sm text-teal">
          {notice}
        </div>
      )}

      {/* Expedientes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 rounded-lg border border-border-hairline bg-surface p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">Nuevo expediente</h2>
          <input
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Título del expediente"
            className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
          />
          <select
            value={clasificacion}
            onChange={(e) =>
              setClasificacion(e.target.value as 'comunitario' | 'patrimonio' | 'operativo' | 'sensible')
            }
            className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
          >
            <option value="comunitario">Comunitario</option>
            <option value="patrimonio">Patrimonio</option>
            <option value="operativo">Operativo</option>
            <option value="sensible">Sensible</option>
          </select>
          <textarea
            rows={4}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            placeholder="Detalle (cualquier CURP, correo o teléfono se redactará automáticamente en servidor)..."
            className="w-full rounded-md border border-border-hairline bg-obsidian p-3 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            disabled={!titulo.trim() || !contenido.trim()}
            onClick={() => void handleCreateExpediente()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-gold px-4 py-2 text-xs font-semibold text-obsidian hover:bg-gold-soft disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Crear expediente</span>
          </button>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Expedientes activos ({kernel.expedientes.length})
          </h2>
          <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
            {kernel.expedientes.map((exp) => (
              <div key={exp.id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs text-ink-subtle">
                      <span className="text-gold">{exp.id}</span> · v{exp.version} · {exp.clasificacion} · {exp.territorio}
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-ink">{exp.titulo}</h3>
                  </div>
                  <select
                    aria-label={`Estado de ${exp.id}`}
                    value={exp.estado}
                    onChange={(e) =>
                      void handleUpdateStatus(exp.id, e.target.value as 'abierto' | 'en_revision' | 'resuelto')
                    }
                    className="rounded-md border border-border-hairline bg-obsidian px-2.5 py-1.5 font-mono text-xs text-ink focus:border-gold focus:outline-none cursor-pointer"
                  >
                    <option value="abierto">abierto</option>
                    <option value="en_revision">en_revision</option>
                    <option value="resuelto">resuelto</option>
                  </select>
                </div>
                <p className="text-sm text-ink-muted whitespace-pre-line">{exp.contenido}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-subtle pt-1">
                  <span>Autor: {exp.autor}</span>
                  <span className="text-teal">Recibo {exp.receiptId}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Alertas & Economía Local */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Alertas */}
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Alertas territoriales ({kernel.alertas.filter((a) => a.estado === 'activa').length} activas)
          </h2>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={alertTitulo}
                onChange={(e) => setAlertTitulo(e.target.value)}
                placeholder="Título de alerta"
                className="sm:col-span-2 rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
              />
              <select
                value={alertNivel}
                onChange={(e) => setAlertNivel(e.target.value as 'info' | 'atencion' | 'critica')}
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              >
                <option value="info">info</option>
                <option value="atencion">atención</option>
                <option value="critica">crítica</option>
              </select>
            </div>
            <input
              type="text"
              value={alertDesc}
              onChange={(e) => setAlertDesc(e.target.value)}
              placeholder="Descripción breve o acción preventiva"
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
            />
            <button
              type="button"
              disabled={!alertTitulo.trim()}
              onClick={() => void handleCreateAlert()}
              className="rounded-md border border-border-strong px-4 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold disabled:opacity-50 cursor-pointer"
            >
              Emitir alerta
            </button>
          </div>

          <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
            {kernel.alertas.map((a) => (
              <div key={a.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs text-ink-subtle">
                    <span className={a.estado === 'resuelta' ? 'text-teal' : a.nivel === 'critica' ? 'text-[#F87171]' : 'text-gold'}>
                      {a.estado === 'resuelta' ? 'resuelta' : a.nivel}
                    </span>
                    {' · '}
                    {a.id}
                  </div>
                  <div className="text-sm font-medium text-ink">{a.titulo}</div>
                  {a.descripcion && <p className="text-xs text-ink-muted">{a.descripcion}</p>}
                </div>
                {a.estado === 'activa' && (
                  <button
                    type="button"
                    onClick={() => void handleResolveAlert(a.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-border-strong px-2.5 py-1.5 text-xs text-teal hover:border-teal shrink-0 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Resolver</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Economía Local */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-semibold text-ink">Economía local</h2>
            <span className="font-mono text-xl font-semibold tabular-nums text-gold">
              ${kernel.balanceMxn.toLocaleString('es-MX')} MXN
            </span>
          </div>

          <div className="rounded-lg border border-border-hairline bg-surface p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={ecoTipo}
                onChange={(e) => setEcoTipo(e.target.value as 'ingreso' | 'egreso')}
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              >
                <option value="ingreso">Ingreso (+)</option>
                <option value="egreso">Egreso (−)</option>
              </select>
              <input
                type="number"
                min="1"
                value={ecoMonto}
                onChange={(e) => setEcoMonto(e.target.value)}
                placeholder="Monto MXN"
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 font-mono text-sm text-ink focus:border-gold focus:outline-none"
              />
              <input
                type="text"
                value={ecoCategoria}
                onChange={(e) => setEcoCategoria(e.target.value)}
                placeholder="Categoría"
                className="rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={ecoConcepto}
              onChange={(e) => setEcoConcepto(e.target.value)}
              placeholder="Concepto del movimiento"
              className="w-full rounded-md border border-border-hairline bg-obsidian px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
            />
            <button
              type="button"
              disabled={!ecoConcepto.trim() || Number(ecoMonto) <= 0}
              onClick={() => void handleCreateEconomy()}
              className="rounded-md border border-border-strong px-4 py-2 text-xs font-medium text-ink hover:border-gold hover:text-gold disabled:opacity-50 cursor-pointer"
            >
              Registrar movimiento firmado
            </button>
          </div>

          <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline bg-surface">
            {kernel.economia.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-ink">{m.concepto}</div>
                  <div className="font-mono text-[11px] text-ink-subtle">
                    {m.categoria} · {m.receiptId}
                  </div>
                </div>
                <span className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${m.tipo === 'ingreso' ? 'text-teal' : 'text-gold'}`}>
                  {m.tipo === 'ingreso' ? '+' : '−'}${m.montoMxn.toLocaleString('es-MX')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
