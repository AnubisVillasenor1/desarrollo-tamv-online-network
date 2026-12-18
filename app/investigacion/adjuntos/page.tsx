import { SOURCE_REGISTRY, registryHash } from "../../../lib/research/source-registry.ts";
import { secp256k1AnchorReport, TAMV_CRYPTO_INVENTORY } from "../../../lib/architecture/on-spend-risk.ts";

export const dynamic = "force-static";

const MECHANISMS = [
  { name: "CROWN 6 factores", state: "Implementado y probado", detail: "ALLOW = I∧A∧P∧E∧S∧V; factor sin evidencia cuenta ausente." },
  { name: "Scratchpad Isabella", state: "Implementado y probado", detail: "Valida el plan pre-emisión; no auto-concede identidad ni autoridad." },
  { name: "MSR journal nativo", state: "Implementado y probado en host", detail: "C11 con fork/replay/rollback; Zephyr experimental, no probado en placa." },
  { name: "MSR-F SQL", state: "Ya existía en remoto", detail: "Migraciones 0032/0033; el adjunto 0029 no se reaplica." },
  { name: "ProgramGen", state: "Evaluador de manifiestos", detail: "Puertas anti-trampa sin ejecutar código; entrenamiento no implementado." },
  { name: "Riesgo on-spend ECC", state: "Calculadora modelo", detail: "Anclas reportadas de Khattar et al.; no es medición ni capacidad TAMV." },
  { name: "Puerta formal Lean 4", state: "Verificador de recibos", detail: "Exige sorry=0 y axiomas estándar; Lean no se ejecuta aquí." },
  { name: "Auditoría HCU A1–A7", state: "Implementado y probado", detail: "Integridad, rangos, procedencia, sello y huérfanos del hipergrafo." },
  { name: "MapAnything / PQC", state: "Especificado, no implementado", detail: "Solo manifiesto espacial y ruta ML-KEM/ML-DSA declarada." },
] as const;

export default function AdjuntosPage() {
  const anchors = secp256k1AnchorReport();
  return (
    <main style={{ background: "#0B0D11", color: "#F4EFE6", minHeight: "100vh", padding: "3rem 1.5rem", fontFamily: "Georgia, serif" }}>
      <section style={{ maxWidth: 980, margin: "0 auto" }}>
        <p style={{ color: "#38B7A6", letterSpacing: "0.18em", textTransform: "uppercase", fontSize: 12 }}>
          TAMV Online Network · Investigación
        </p>
        <h1 style={{ fontSize: 40, lineHeight: 1.1 }}>Adjuntos incorporados en código</h1>
        <p style={{ color: "#C9C2B4", lineHeight: 1.7 }}>
          Dieciséis adjuntos revisados el 13 de diciembre de 2026, convertidos en
          evaluadores deterministas con pruebas. La evidencia precede al claim:
          cada mecanismo declara si está implementado, probado, reportado por
          terceros o solo especificado. Los PDF de terceros y el CV no se
          redistribuyen desde este sitio; se registra su procedencia y hash.
        </p>
        <p style={{ color: "#D6A54A", fontFamily: "monospace", fontSize: 13 }}>
          Registro: {registryHash()}
        </p>
        <p>
          <a href="/api/v1/attachments/evaluate" style={{ color: "#38B7A6" }}>
            API de evaluación (POST autenticado, GET registro)
          </a>
        </p>

        <h2 style={{ marginTop: 48 }}>Mecanismos y estado honesto</h2>
        <ul style={{ lineHeight: 1.8, paddingLeft: 20 }}>
          {MECHANISMS.map((m) => (
            <li key={m.name}>
              <strong>{m.name}</strong> — {m.state}. {m.detail}
            </li>
          ))}
        </ul>

        <h2 style={{ marginTop: 48 }}>Anclas on-spend secp256k1 (reportadas)</h2>
        <ul style={{ lineHeight: 1.8, paddingLeft: 20 }}>
          {anchors.map((a) => (
            <li key={a.id}>
              {a.label}: modelo {a.model_latency_seconds} s con {a.wpa_count} WPA;
              coherente con lo reportado: {a.coherent ? "sí" : "no"}. {a.source}
            </li>
          ))}
        </ul>

        <h2 style={{ marginTop: 48 }}>Inventario cripto frente a Shor</h2>
        <ul style={{ lineHeight: 1.8, paddingLeft: 20 }}>
          {TAMV_CRYPTO_INVENTORY.map((item) => (
            <li key={item.primitive}>
              <strong>{item.primitive}</strong> ({item.use}): {item.shorClass}. Estado: {item.status}.
            </li>
          ))}
        </ul>

        <h2 style={{ marginTop: 48 }}>Registro de fuentes (16)</h2>
        <ol style={{ lineHeight: 1.7, paddingLeft: 20 }}>
          {SOURCE_REGISTRY.map((source) => (
            <li key={source.name} style={{ marginBottom: 16 }}>
              <strong>{source.title}</strong>
              <br />
              <span style={{ color: "#C9C2B4" }}>{source.summary}</span>
              <br />
              <span style={{ fontFamily: "monospace", fontSize: 12, color: "#9B9587" }}>
                {source.name} · {source.bytes} B · sha256 {source.sha256.slice(0, 16)}…
                {source.arxivId ? ` · arXiv:${source.arxivId}` : ""}
                {source.duplicateOf ? ` · duplicado de ${source.duplicateOf}` : ""}
                {` · redistribuible: ${source.redistribute ? "sí" : "no"}`}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
