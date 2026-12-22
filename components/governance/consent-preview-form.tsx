"use client";

import { useState, type FormEvent } from "react";
import type { ConsentPreview } from "@/lib/governance/consent-simulator";

const initial = {
  actionId: "profile.export",
  actionLabel: "Exportar mis datos",
  purpose: "Permitir al usuario descargar una copia de sus propios datos.",
  dataCategories: "perfil\npublicaciones propias",
  recipients: "el usuario autenticado",
  permissions: "leer los datos propios\ngenerar archivo de exportación",
  retention: "El archivo se genera para descarga y no se almacena en el servidor.",
  revocation: "Cancelar antes de iniciar la generación; borrar el archivo descargado desde el dispositivo.",
  impact: "moderate" as const,
  reversible: true,
  humanApprovalRequired: false,
};

export function ConsentPreviewForm() {
  const [values, setValues] = useState(initial);
  const [preview, setPreview] = useState<ConsentPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function update<K extends keyof typeof initial>(key: K, value: (typeof initial)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const response = await fetch("/api/governance/consent/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...values,
          dataCategories: values.dataCategories.split("\n").map((v) => v.trim()).filter(Boolean),
          recipients: values.recipients.split("\n").map((v) => v.trim()).filter(Boolean),
          permissions: values.permissions.split("\n").map((v) => v.trim()).filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok && response.status !== 422) throw new Error(data?.error ?? "No fue posible generar la vista previa.");
      setPreview(data as ConsentPreview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado.");
    } finally {
      setBusy(false);
    }
  }

  const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-600";
  const labelClass = "block text-sm font-medium text-slate-800";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className={labelClass} htmlFor="actionLabel">Acción que se solicita</label>
          <input id="actionLabel" required maxLength={180} className={fieldClass} value={values.actionLabel} onChange={(e) => update("actionLabel", e.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="purpose">Finalidad</label>
          <textarea id="purpose" required maxLength={500} rows={3} className={fieldClass} value={values.purpose} onChange={(e) => update("purpose", e.target.value)} />
        </div>
        {([
          ["dataCategories", "Datos utilizados (uno por línea)"],
          ["recipients", "Destinatarios (uno por línea)"],
          ["permissions", "Permisos solicitados (uno por línea)"],
        ] as const).map(([key, label]) => (
          <div key={key}>
            <label className={labelClass} htmlFor={key}>{label}</label>
            <textarea id={key} required rows={2} className={fieldClass} value={values[key]} onChange={(e) => update(key, e.target.value)} />
          </div>
        ))}
        <div>
          <label className={labelClass} htmlFor="retention">Retención y conservación</label>
          <textarea id="retention" required rows={2} className={fieldClass} value={values.retention} onChange={(e) => update("retention", e.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="revocation">Cómo cancelar o revocar</label>
          <textarea id="revocation" required rows={2} className={fieldClass} value={values.revocation} onChange={(e) => update("revocation", e.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="impact">Impacto declarado</label>
          <select id="impact" className={fieldClass} value={values.impact} onChange={(e) => update("impact", e.target.value as typeof values.impact)}>
            <option value="low">Bajo</option>
            <option value="moderate">Moderado</option>
            <option value="high">Alto</option>
            <option value="critical">Crítico</option>
          </select>
        </div>
        <div className="space-y-3">
          <label className="flex items-start gap-3 text-sm text-slate-800">
            <input type="checkbox" className="mt-1" checked={values.reversible} onChange={(e) => update("reversible", e.target.checked)} />
            La acción es reversible y existe un mecanismo probado para revertirla.
          </label>
          <label className="flex items-start gap-3 text-sm text-slate-800">
            <input type="checkbox" className="mt-1" checked={values.humanApprovalRequired} onChange={(e) => update("humanApprovalRequired", e.target.checked)} />
            Se exigirá aprobación humana antes de ejecutar la acción.
          </label>
        </div>
        <button type="submit" disabled={busy} className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {busy ? "Evaluando…" : "Generar explicación verificable"}
        </button>
        {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
      </form>

      <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-lg font-semibold text-slate-950">Vista previa para la persona usuaria</h2>
        {!preview ? <p className="mt-3 text-sm text-slate-600">Completa los campos y genera la explicación. Este paso no autoriza ni ejecuta la acción.</p> : (
          <div className="mt-4 space-y-4">
            <p className={preview.ready ? "font-semibold text-emerald-800" : "font-semibold text-red-800"}>
              {preview.ready ? "Información suficiente para revisión humana" : "Bloqueado: faltan garantías"}
            </p>
            {preview.blockers.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-red-800">{preview.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul> : null}
            <dl className="space-y-3 text-sm">
              <div><dt className="font-semibold">Finalidad</dt><dd>{preview.explanation.purpose}</dd></div>
              <div><dt className="font-semibold">Datos</dt><dd>{preview.explanation.data.join(", ")}</dd></div>
              <div><dt className="font-semibold">Destinatarios</dt><dd>{preview.explanation.recipients.join(", ")}</dd></div>
              <div><dt className="font-semibold">Permisos</dt><dd>{preview.explanation.permissions.join(", ")}</dd></div>
              <div><dt className="font-semibold">Retención</dt><dd>{preview.explanation.retention}</dd></div>
              <div><dt className="font-semibold">Revocación</dt><dd>{preview.explanation.revocation}</dd></div>
              <div><dt className="font-semibold">Reversibilidad</dt><dd>{preview.explanation.reversibility}</dd></div>
              <div><dt className="font-semibold">Supervisión humana</dt><dd>{preview.explanation.humanApproval}</dd></div>
            </dl>
            <div className="break-all rounded-lg bg-white p-3 text-xs text-slate-700">
              <p className="font-semibold">SHA-256 del resumen de política</p>
              <code>{preview.policyDigest}</code>
            </div>
            <p className="text-xs text-slate-600">{preview.disclaimer}</p>
          </div>
        )}
      </section>
    </div>
  );
}
