import { ConsentPreviewForm } from "@/components/governance/consent-preview-form";

export const metadata = {
  title: "Consentimiento digital legible | TAMV Online Network",
  description: "Simulador de comprensión del consentimiento: datos, finalidad, permisos, destinatarios, retención y revocación.",
};

export default function ConsentimientoLegiblePage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-blue-700">Gobernanza · C.R.O.W.N. · LATAMV</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Simulador de consentimiento legible</h1>
        <p className="mt-4 text-base leading-7 text-slate-700">
          Antes de solicitar una autorización, explica qué ocurrirá, qué datos se utilizarán,
          quién los recibirá, qué permisos se conceden, cuánto tiempo se conservarán y cómo
          revocar la decisión. Los impactos altos, las acciones irreversibles y los datos de
          destinatario o retención indefinidos se marcan como bloqueos.
        </p>
      </header>
      <ConsentPreviewForm />
      <aside className="mt-8 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <strong>Límite de seguridad:</strong> la vista previa ayuda a la comprensión y genera un
        digest de integridad del resumen; no prueba por sí sola comprensión, consentimiento
        voluntario, identidad, autoridad ni ejecución. El sistema que realiza la acción debe
        volver a validar todos esos controles en el punto de efecto.
      </aside>
    </main>
  );
}
