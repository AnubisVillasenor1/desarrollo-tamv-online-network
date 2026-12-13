/** Aviso visible cuando la base de datos no responde: no es lo mismo que "vacío". */
export function DataUnavailable({ english }: { english: boolean }) {
  return (
    <p className="editorial-caveat" role="alert">
      {english
        ? "The records database is not responding, so this list cannot be shown right now. This does not mean it is empty."
        : "La base de datos de registros no responde, así que esta lista no puede mostrarse ahora. No significa que esté vacía."}
    </p>
  );
}
