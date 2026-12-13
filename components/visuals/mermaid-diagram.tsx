"use client"

import { useEffect, useId, useRef, useState } from "react"
import type { Locale } from "@/lib/i18n"

let mermaidConfigured = false

const DIAGRAM = {
  es: `flowchart LR
  A[Pregunta] --> B[Fuente versionada]
  B --> C[Registro de evidencia]
  C --> D[Verificación técnica]
  D --> E[Interpretación humana]
  D --> F[Límites visibles]
  E --> G[Decisión responsable]
  F --> G`,
  en: `flowchart LR
  A[Question] --> B[Versioned source]
  B --> C[Evidence record]
  C --> D[Technical verification]
  D --> E[Human interpretation]
  D --> F[Visible limits]
  E --> G[Responsible decision]
  F --> G`,
} satisfies Record<Locale, string>

export function MermaidDiagram({ locale = "es" }: { locale?: Locale }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const english = locale === "en"

  useEffect(() => {
    let disposed = false

    async function renderDiagram() {
      try {
        const { default: mermaid } = await import("mermaid")
        if (disposed || !containerRef.current) return

        if (!mermaidConfigured) {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: "base",
            flowchart: { htmlLabels: false, curve: "basis", useMaxWidth: true },
            themeVariables: {
              background: "#0e2234",
              primaryColor: "#17324a",
              primaryTextColor: "#fffefa",
              primaryBorderColor: "#56b8ae",
              lineColor: "#56b8ae",
              secondaryColor: "#142a3b",
              tertiaryColor: "#0e2234",
              fontFamily: "DM Sans, Arial, sans-serif",
              fontSize: "15px",
            },
          })
          mermaidConfigured = true
        }

        const { svg, bindFunctions } = await mermaid.render(`tamv-mermaid-${id}`, DIAGRAM[locale])
        if (disposed || !containerRef.current) return
        containerRef.current.innerHTML = svg
        bindFunctions?.(containerRef.current)
        setStatus("ready")
      } catch {
        if (!disposed) setStatus("error")
      }
    }

    void renderDiagram()
    return () => {
      disposed = true
    }
  }, [id, locale])

  return (
    <div className="mermaid-diagram-card" lang={locale}>
      <div className="mermaid-diagram-meta">
        <span>{english ? "METHOD FLOW · INTERACTIVE SOURCE" : "FLUJO DEL MÉTODO · FUENTE REPRODUCIBLE"}</span>
        <span className="mermaid-diagram-status" role="status" aria-live="polite">
          {status === "loading"
            ? english ? "Rendering diagram" : "Generando diagrama"
            : status === "ready"
              ? english ? "Diagram ready" : "Diagrama listo"
              : english ? "Text version available below" : "Versión textual disponible debajo"}
        </span>
      </div>
      <div
        ref={containerRef}
        className="mermaid-diagram-render"
        role="img"
        aria-label={english
          ? "Method flow: question, versioned source, evidence record, technical verification, human interpretation, visible limits, responsible decision."
          : "Flujo del método: pregunta, fuente versionada, registro de evidencia, verificación técnica, interpretación humana, límites visibles y decisión responsable."}
      />
      <ol className="mermaid-diagram-steps">
        {(english
          ? ["Question", "Versioned source", "Evidence record", "Technical verification", "Human interpretation", "Visible limits", "Responsible decision"]
          : ["Pregunta", "Fuente versionada", "Registro de evidencia", "Verificación técnica", "Interpretación humana", "Límites visibles", "Decisión responsable"]
        ).map((step) => <li key={step}>{step}</li>)}
      </ol>
      <details className="mermaid-diagram-source">
        <summary>{english ? "View Mermaid source" : "Ver código Mermaid"}</summary>
        <pre><code>{DIAGRAM[locale]}</code></pre>
      </details>
    </div>
  )
}
