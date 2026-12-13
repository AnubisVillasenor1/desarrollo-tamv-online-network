"use client";

/** Última barrera de las páginas: sin detalles internos y con salida. */
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Este servicio no está disponible ahora</h1>
      <p>No se pudo cargar la página, probablemente porque un servicio de datos no responde. No se ha perdido nada.</p>
      {error.digest && <p className="text-sm opacity-70">Referencia: {error.digest}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="rounded-xl border px-4 py-2 font-semibold" onClick={() => retry()}>Reintentar</button>
        <a className="rounded-xl border px-4 py-2 font-semibold" href="/isabella">Preguntar a Isabella</a>
      </div>
    </main>
  );
}
