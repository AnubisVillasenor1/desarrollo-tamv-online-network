"use client";

import { useEffect, useState } from "react";
import { Activity, Database, Globe, Network, ShieldCheck } from "lucide-react";

type WiringData = {
  schema?: string;
  operationalVerification?: string;
  connections?: {
    corpus?: { connected?: boolean; documents?: number };
    model?: { configured?: boolean; modelId?: string };
    missionStore?: { mode?: string; configured?: boolean };
    capabilities?: { total?: number; implemented?: number; partial?: number; notImplemented?: number };
    publicAsk?: { languages?: number };
    federation?: { summary?: { implemented?: number; partial?: number; notImplemented?: number } };
  };
  limits?: string[];
};

export function IsabellaWiringStatus() {
  const [data, setData] = useState<WiringData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/isabella/status", { headers: { Accept: "application/json" }, cache: "no-store" })
      .then(async (r) => {
        const payload = await r.json().catch(() => null) as { success?: unknown; data?: WiringData } | null;
        if (!active) return;
        if (!r.ok || payload?.success !== true || !payload.data) {
          setError("No se pudo cargar el estado de cableado.");
          return;
        }
        setData(payload.data);
      })
      .catch(() => { if (active) setError("No se pudo cargar el estado de cableado."); });
    return () => { active = false; };
  }, []);

  const c = data?.connections;
  const cards = [
    { icon: Database, label: "Corpus local", value: c?.corpus?.connected ? `Conectado (${c.corpus.documents ?? 0} docs)` : "No disponible", ok: Boolean(c?.corpus?.connected) },
    { icon: Globe, label: "Modelo externo", value: c?.model?.configured ? `Configurado (${c.model.modelId ?? "gateway"})` : "No configurado", ok: Boolean(c?.model?.configured) },
    { icon: Activity, label: "Misiones", value: c?.missionStore?.configured ? `Modo ${c.missionStore.mode ?? "file"}` : "Sin configurar", ok: Boolean(c?.missionStore?.configured) },
    { icon: Network, label: "Capacidades", value: c?.capabilities ? `${c.capabilities.implemented ?? 0} impl / ${c.capabilities.partial ?? 0} parciales / ${c.capabilities.notImplemented ?? 0} no impl` : "Sin datos", ok: (c?.capabilities?.implemented ?? 0) > 0 },
    { icon: ShieldCheck, label: "Consulta pública", value: c?.publicAsk?.languages ? `${c.publicAsk.languages} idiomas` : "Sin datos", ok: (c?.publicAsk?.languages ?? 0) > 0 },
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7" aria-labelledby="isabella-wiring-title">
      <h2 id="isabella-wiring-title" className="text-xl font-semibold tracking-tight text-slate-950">Cableado e interconexión (estado local)</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Estado observado por el orquestador local de Isabella. No prueba despliegue, red externa, DB real ni certificación.</p>
      {error && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-slate-700"><Icon size={16} aria-hidden="true" /><span className="text-xs font-semibold uppercase tracking-wide">{card.label}</span></div>
              <p className={`mt-2 text-sm font-medium ${card.ok ? "text-emerald-800" : "text-amber-800"}`}>{data ? card.value : "Cargando…"}</p>
            </div>
          );
        })}
      </div>
      {data?.limits?.length ? (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-slate-500">
          {data.limits.slice(0, 3).map((limit) => <li key={limit}>{limit}</li>)}
        </ul>
      ) : null}
    </section>
  );
}
