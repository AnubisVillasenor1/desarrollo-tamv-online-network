import { TamvAppShell } from "@/components/tamv-app-shell";
import { JsonlEvidenceGraphStore } from "@/lib/evidence/graph";
import path from "node:path";

export const dynamic = "force-dynamic";

export default async function EvidenceGraphPage() {
  const file = process.env.TAMV_EVIDENCE_GRAPH_FILE?.trim() || "./data/security/evidence-graph.jsonl";
  const store = new JsonlEvidenceGraphStore(path.resolve(/* turbopackIgnore: true */ file));
  let verification: { ok: boolean; count?: number; head?: string; error?: string } = { ok: false, error: "UNREADABLE" };
  let tail: Array<{ id: string; kind: string; ref: string; title: string; status: string; at: string; sealed: boolean }> = [];
  try {
    const v = store.verify();
    verification = v;
    if (v.ok) {
      const records = store.readAll();
      tail = records.slice(-20).reverse().map((r) => ({ id: r.id, kind: r.kind, ref: r.ref, title: r.title, status: r.status, at: r.at, sealed: Boolean(r.integrity?.signature) }));
    }
  } catch {
    verification = { ok: false, error: "UNREADABLE" };
  }

  return (
    <TamvAppShell locale="es">
      <section className="section">
        <div className="container" style={{ display: "grid", gap: 20 }}>
          <div className="card" style={{ padding: 20 }}>
            <p className="eyebrow">BOOKPI / EVIDENCE</p>
            <h1 style={{ marginTop: 0 }}>BookPI Evidence Graph</h1>
            <p>Estado local de la cadena de evidencia (SHA-256 + sello Ed25519 opcional). No es prueba de producción.</p>
            <p><strong>Estado:</strong> {verification.ok ? "Válida" : "Inválida / no disponible"}</p>
            <p><strong>Registros:</strong> {verification.ok ? verification.count : "—"}</p>
            <p><strong>Head hash:</strong> <code>{verification.ok ? verification.head : verification.error}</code></p>
            <p style={{ fontSize: 13, opacity: 0.8 }}>Fuente: store local JSONL (modo file). Para modo DB usar API protegida <code>/api/v1/governance/evidence</code>.</p>
          </div>
          <div className="card" style={{ padding: 20 }}>
            <h2 style={{ marginTop: 0 }}>Últimos registros (máx. 20)</h2>
            {tail.length === 0 ? <p>No hay registros locales.</p> : (
              <div style={{ overflowX: "auto" }}>
                <table className="doc-table">
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th><th>Ref</th><th>Título</th><th>Sello</th></tr></thead>
                  <tbody>
                    {tail.map((r) => (
                      <tr key={r.id}>
                        <td>{r.at}</td>
                        <td>{r.kind}</td>
                        <td>{r.status}</td>
                        <td><code>{r.ref}</code></td>
                        <td>{r.title}</td>
                        <td>{r.sealed ? "Ed25519" : "digest-only"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>
    </TamvAppShell>
  );
}
