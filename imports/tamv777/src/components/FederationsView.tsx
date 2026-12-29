import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { TamvDataset } from '../types';

interface FederationsViewProps {
  data: TamvDataset;
}

const CHAIN_NOTES: Record<string, string> = {
  authn: 'Verificación de identidad del solicitante antes de exponer rutas o contextos internos.',
  'tenant + scopes': 'Delimitación estricta del espacio de trabajo y permisos de alcance mínimo.',
  CROWN: 'Evaluación soberana de titularidad, jurisdicción y política institucional aplicable.',
  consent: 'Comprobación explícita de consentimiento vigente del usuario o comunidad portadora.',
  risk: 'Clasificación de riesgo operativo de la solicitud antes de acceder a modelos o datos.',
  'hypercore mode': 'Determinación del modo de ejecución (normal, restringido o modo isla).',
  'authorized cache': 'Consulta únicamente sobre caché previamente autorizada para el mismo scope.',
  retrieval: 'Recuperación documental y vectorial acotada a colecciones permitidas.',
  'execution (CPU/GPU)': 'Cómputo o inferencia del modelo bajo cuota y aislamiento de prompt.',
  Veritas: 'Comprobación de integridad y consistencia de la respuesta frente a fuentes.',
  'final authz': 'Segunda compuerta de autorización antes de emitir cualquier efecto externo.',
  'BookPI / MSR receipt': 'Emisión de recibo criptográfico encadenado para trazabilidad auditable.',
  delivery: 'Entrega controlada del resultado acompañado de su referencia de auditoría.',
};

const STATUS_SHORT: Record<string, string> = {
  'Comprobada en un servidor local': 'Comprobada local',
  'Implementada con pruebas automatizadas, sin recorrido de extremo a extremo': 'Pruebas auto (sin E2E)',
  'Implementada, requiere configurar un servicio externo': 'Req. servicio externo',
  Parcial: 'Parcial',
  'No implementada': 'No implementada',
};

export function FederationsView({ data }: FederationsViewProps) {
  const [readingMode, setReadingMode] = useState<'isabella' | 'trki'>('isabella');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [areaFilter, setAreaFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fnQuery, setFnQuery] = useState('');

  const { federaciones, funciones } = data;
  const activeStepName = federaciones.cadena[activeStepIdx];

  const areas = useMemo(
    () => Array.from(new Set(funciones.funciones.map((f) => f.area))),
    [funciones.funciones]
  );

  const statuses = useMemo(
    () => Object.keys(funciones.meta.conteo),
    [funciones.meta.conteo]
  );

  const filteredFns = useMemo(() => {
    const q = fnQuery.trim().toLowerCase();
    return funciones.funciones.filter((f) => {
      if (areaFilter !== 'all' && f.area !== areaFilter) return false;
      if (statusFilter !== 'all' && f.estado !== statusFilter) return false;
      if (q) {
        return `${f.area} ${f.funcion} ${f.estado} ${f.evidencia}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [funciones.funciones, areaFilter, statusFilter, fnQuery]);

  const statusTone = (estado: string) => {
    if (estado === 'Comprobada en un servidor local') return 'text-teal';
    if (estado.startsWith('Implementada con pruebas')) return 'text-gold';
    if (estado === 'Parcial') return 'text-[#F59E0B]';
    if (estado === 'No implementada') return 'text-ink-subtle';
    return 'text-ink-muted';
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <div className="space-y-2 border-b border-border-hairline pb-8">
        <div className="text-xs font-mono text-gold">Arquitectura heptafederada y auditoría funcional</div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
          Heptafederación F1–F7 y registro de funciones
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-[68ch]">
          {federaciones.principio}
        </p>
      </div>

      {/* Dual Reading Toggle */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">Las siete federaciones</h2>
            <p className="mt-1 text-sm text-ink-muted">
              El repositorio documenta dos lecturas complementarias sobre F1–F7: cognitiva/operativa (Isabella) y estructural de contratos (TRKI).
            </p>
          </div>
          <div className="inline-flex rounded-md border border-border-hairline bg-surface p-0.5 self-start">
            <button
              type="button"
              onClick={() => setReadingMode('isabella')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                readingMode === 'isabella' ? 'bg-surface-elevated text-gold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Lectura Isabella
            </button>
            <button
              type="button"
              onClick={() => setReadingMode('trki')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer transition-colors ${
                readingMode === 'trki' ? 'bg-surface-elevated text-teal' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Lectura TRKI
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 border-t border-border-hairline pt-6">
          {readingMode === 'isabella'
            ? federaciones.lecturas.isabella.map((f) => (
                <div key={f.id} className="space-y-2 border-b border-border-hairline pb-5">
                  <div className="font-mono text-xs text-gold">{f.id}</div>
                  <h3 className="font-display text-lg font-semibold text-ink">{f.nombre}</h3>
                  <p className="text-sm text-ink-muted leading-relaxed">{f.responsabilidad}</p>
                  <p className="text-xs font-mono text-ink-subtle pt-1">{f.enRepo}</p>
                </div>
              ))
            : federaciones.lecturas.trki.map((f) => (
                <div key={f.id} className="space-y-2 border-b border-border-hairline pb-5">
                  <div className="font-mono text-xs text-teal">{f.id}</div>
                  <h3 className="font-display text-lg font-semibold text-ink">{f.nombre}</h3>
                  <p className="text-xs font-mono text-ink-muted leading-relaxed">{f.foco}</p>
                  <p className="text-xs text-ink-subtle pt-1">
                    {federaciones.subsistemas.filter((s) => s.federacion === f.id).length} subsistemas mapeados
                  </p>
                </div>
              ))}
        </div>
      </section>

      {/* 13-Stage Causal Chain */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Cadena causal de 13 etapas</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Secuencia fail-closed obligatoria antes de entregar cualquier efecto o respuesta gobernada. Haz clic en una etapa para revisar su función.
          </p>
        </div>

        <div className="rounded-lg border border-border-hairline bg-surface p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {federaciones.cadena.map((step, idx) => {
              const active = idx === activeStepIdx;
              return (
                <div key={step} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveStepIdx(idx)}
                    className={`rounded-md px-3 py-2 text-xs font-mono whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-gold text-obsidian font-semibold'
                        : 'bg-surface-elevated text-ink-muted hover:text-ink border border-border-hairline'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')} · {step}
                  </button>
                  {idx < federaciones.cadena.length - 1 && (
                    <ArrowRight className="h-3.5 w-3.5 text-ink-subtle shrink-0" aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-border-hairline pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-xs text-gold">
                Etapa {String(activeStepIdx + 1).padStart(2, '0')} de {federaciones.cadena.length} · {activeStepName}
              </div>
              <p className="text-sm text-ink-muted max-w-3xl">
                {CHAIN_NOTES[activeStepName] ?? 'Compuerta de control dentro de la cadena causal TAMV.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                disabled={activeStepIdx === 0}
                className="rounded-md border border-border-strong px-3 py-1.5 text-xs text-ink hover:border-gold disabled:opacity-40 cursor-pointer"
              >
                Anterior
              </button>
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => Math.min(federaciones.cadena.length - 1, i + 1))}
                disabled={activeStepIdx === federaciones.cadena.length - 1}
                className="rounded-md border border-border-strong px-3 py-1.5 text-xs text-ink hover:border-gold disabled:opacity-40 cursor-pointer"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* TRKI Subsystems & Explicitly Unimplemented Goals */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold text-ink">
              Subsistemas TRKI ({federaciones.subsistemas.length})
            </h2>
            <span className="font-mono text-xs text-ink-subtle tabular-nums">
              {federaciones.meta.estadoTrki.partial} parciales · {federaciones.meta.estadoTrki.specified} especificados
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
                <tr>
                  <th className="py-2.5 px-3.5 font-medium">ID</th>
                  <th className="py-2.5 px-3.5 font-medium">Subsistema</th>
                  <th className="py-2.5 px-3.5 font-medium">Fed.</th>
                  <th className="py-2.5 px-3.5 font-medium">Estado</th>
                  <th className="py-2.5 px-3.5 font-medium">Mapeo en repo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {federaciones.subsistemas.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-elevated/35 transition-colors">
                    <td className="py-2.5 px-3.5 font-mono text-ink-subtle whitespace-nowrap">{s.id}</td>
                    <td className="py-2.5 px-3.5">
                      <div className="font-medium text-ink">{s.nombre}</div>
                      <div className="text-ink-subtle">{s.responsabilidad}</div>
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-gold whitespace-nowrap">{s.federacion}</td>
                    <td className={`py-2.5 px-3.5 font-mono whitespace-nowrap ${s.estado === 'partial' ? 'text-teal' : 'text-ink-subtle'}`}>
                      {s.estado === 'partial' ? 'parcial' : 'especificado'}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-ink-muted max-w-xs truncate" title={s.mapeo}>
                      {s.mapeo}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Objetivos no implementados
          </h2>
          <p className="text-xs leading-relaxed text-ink-muted">
            Componentes que figuran en la documentación de arquitectura objetivo pero aún no están construidos ni desplegados.
          </p>
          <ul className="divide-y divide-border-hairline border-y border-border-hairline">
            {federaciones.objetivoNoImplementado.map((item) => (
              <li key={item} className="py-3 text-sm text-ink-muted leading-snug">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 66-Function Versioned Status Ledger */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Registro versionado de funciones ({funciones.meta.total})
          </h2>
          <p className="text-xs text-ink-muted max-w-3xl">{funciones.meta.nota}</p>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle" />
            <input
              type="text"
              value={fnQuery}
              onChange={(e) => setFnQuery(e.target.value)}
              placeholder="Buscar función o comando de evidencia..."
              className="w-full rounded-md border border-border-hairline bg-surface pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-gold focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar por área"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="rounded-md border border-border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none cursor-pointer"
          >
            <option value="all">Todas las áreas</option>
            {areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border-hairline bg-surface px-3 py-2 text-xs text-ink focus:border-gold focus:outline-none cursor-pointer"
          >
            <option value="all">Todos los estados</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{STATUS_SHORT[s] ?? s}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border-hairline bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-surface-elevated/60 text-ink-subtle">
              <tr>
                <th className="py-3 px-4 font-medium">Área</th>
                <th className="py-3 px-4 font-medium">Función</th>
                <th className="py-3 px-4 font-medium">Estado verificado</th>
                <th className="py-3 px-4 font-medium">Evidencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {filteredFns.map((row, idx) => (
                <tr key={`${row.area}-${idx}`} className="hover:bg-surface-elevated/35 transition-colors">
                  <td className="py-3 px-4 font-medium text-ink-muted whitespace-nowrap">{row.area}</td>
                  <td className="py-3 px-4 text-ink">{row.funcion}</td>
                  <td className={`py-3 px-4 font-mono whitespace-nowrap ${statusTone(row.estado)}`}>
                    {STATUS_SHORT[row.estado] ?? row.estado}
                  </td>
                  <td className="py-3 px-4 font-mono text-ink-subtle whitespace-nowrap">
                    {row.evidencia.replace(/`/g, '')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
