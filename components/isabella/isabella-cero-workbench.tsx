"use client"

import { useState, type FormEvent } from "react"
import { ArrowRight, LoaderCircle, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react"

import type { IsabellaCeroV3Evaluation, IsabellaExecutionDomain } from "@/lib/isabella/cero-v3-evaluator"
import type { Locale } from "@/lib/i18n"

type ApiResponse = { success?: unknown } & Partial<IsabellaCeroV3Evaluation>

function isEvaluation(value: unknown): value is IsabellaCeroV3Evaluation {
  if (!value || typeof value !== "object") return false
  const result = value as Record<string, unknown>
  const timeUp = result.timeUp
  return result.success === true &&
    (result.status === "BLOCKED" || result.status === "REVIEW_REQUIRED") &&
    typeof result.sourceSha256 === "string" &&
    Array.isArray(result.findings) &&
    typeof result.factors === "object" && result.factors !== null &&
    typeof timeUp === "object" && timeUp !== null &&
    typeof (timeUp as Record<string, unknown>).triggered === "boolean"
}

const domainOptions: ReadonlyArray<{ value: IsabellaExecutionDomain; es: string; en: string }> = [
  { value: "DIGITAL_AI", es: "IA digital", en: "Digital AI" },
  { value: "INTEGRATED_PAI", es: "IA física integrada", en: "Integrated physical AI" },
  { value: "DISTRIBUTED_PAI", es: "IA física distribuida", en: "Distributed physical AI" },
]

const fieldClass = "w-full scroll-mt-32 rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring"

export function IsabellaCeroWorkbench({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const [intent, setIntent] = useState("")
  const [domain, setDomain] = useState<IsabellaExecutionDomain>("DIGITAL_AI")
  const [sourceCode, setSourceCode] = useState("")
  const [dataSummary, setDataSummary] = useState("")
  const [knowledgeReferences, setKnowledgeReferences] = useState("")
  const [xaiRationale, setXaiRationale] = useState("")
  const [result, setResult] = useState<IsabellaCeroV3Evaluation | null>(null)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError("")
    setResult(null)
    const payload = {
      intent,
      domain,
      sourceCode,
      dataSummary,
      knowledgeReferences: knowledgeReferences.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
      xaiRationale,
    }

    try {
      const response = await fetch("/api/isabella/cero-v3/evaluate", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      })
      const body = (await response.json().catch(() => null)) as ApiResponse | null
      if (!response.ok || !isEvaluation(body)) {
        setError(english ? "The review could not be completed. Check the fields and try again." : "No se pudo completar la revisión. Revisa los campos e inténtalo de nuevo.")
        return
      }
      setResult(body)
    } catch {
      setError(english ? "The review service is unavailable right now." : "El servicio de revisión no está disponible en este momento.")
    } finally {
      setPending(false)
    }
  }

  const labelClass = "text-sm font-semibold text-foreground"
  const helperClass = "text-xs leading-5 text-muted-foreground"

  return (
    <section aria-labelledby="isabella-cero-title" className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
      <header className="flex flex-col gap-3 border-b border-border bg-muted/50 p-5 md:flex-row md:items-start md:justify-between md:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-lg border border-primary/15 bg-background p-2 text-primary" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div>
            <p className="mb-1 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">ISABELLA-CERO-v3 · draft</p>
            <h2 id="isabella-cero-title" className="text-balance text-xl font-semibold tracking-tight">{english ? "Governance review workbench" : "Mesa de revisión gobernada"}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              {english
                ? "Local TypeScript AST review with DIKW context, explainable findings and physical-domain boundaries."
                : "Revisión AST local de TypeScript con contexto DIKW, hallazgos explicables y límites para dominios físicos."}
            </p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
          {english ? "NO EXECUTION · NO AUTHORIZATION" : "SIN EJECUCIÓN · SIN AUTORIZACIÓN"}
        </span>
      </header>

      <form onSubmit={submit} className="grid gap-5 p-5 md:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className={labelClass} htmlFor="cero-intent">{english ? "Review intent" : "Propósito de revisión"}</label>
            <input id="cero-intent" className={fieldClass} value={intent} onChange={(event) => setIntent(event.target.value)} minLength={4} maxLength={500} required />
            <p className={helperClass}>{english ? "Describe what the candidate should do; do not include credentials or private user data." : "Describe qué debería hacer el candidato; no incluyas credenciales ni datos privados."}</p>
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClass} htmlFor="cero-domain">{english ? "Impact domain" : "Dominio de impacto"}</label>
            <select id="cero-domain" className={fieldClass} value={domain} onChange={(event) => setDomain(event.target.value as IsabellaExecutionDomain)}>
              {domainOptions.map((option) => <option key={option.value} value={option.value}>{english ? option.en : option.es}</option>)}
            </select>
            <p className={helperClass}>{english ? "Physical domains stay in human review until a real interlock is connected." : "Los dominios físicos permanecen en revisión humana hasta conectar un interlock real."}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className={labelClass} htmlFor="cero-source">{english ? "Candidate TypeScript" : "TypeScript candidato"}</label>
          <textarea id="cero-source" className={`${fieldClass} min-h-56 resize-y font-mono text-xs leading-5`} value={sourceCode} onChange={(event) => setSourceCode(event.target.value)} maxLength={20_000} required spellCheck={false} aria-describedby="cero-source-help" />
          <p id="cero-source-help" className={helperClass}>{english ? "Up to 20,000 characters. Parsed only; never compiled, evaluated or executed. The source is not stored." : "Hasta 20.000 caracteres. Solo se analiza; nunca se compila, evalúa ni ejecuta. El código no se almacena."}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className={labelClass} htmlFor="cero-data">{english ? "Data / information summary" : "Resumen de datos e información"}</label>
            <textarea id="cero-data" className={`${fieldClass} min-h-24 resize-y`} value={dataSummary} onChange={(event) => setDataSummary(event.target.value)} maxLength={1_000} />
            <p className={helperClass}>{english ? "A digest is returned; the submitted text is not." : "Se devuelve un digest; el texto enviado no."}</p>
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClass} htmlFor="cero-knowledge">{english ? "Knowledge references" : "Referencias de conocimiento"}</label>
            <textarea id="cero-knowledge" className={`${fieldClass} min-h-24 resize-y`} value={knowledgeReferences} onChange={(event) => setKnowledgeReferences(event.target.value)} maxLength={1_000} aria-describedby="cero-knowledge-help" />
            <p id="cero-knowledge-help" className={helperClass}>{english ? "One reference per line. References are recorded as declarations, not verified facts." : "Una referencia por línea. Se registran como declaraciones, no como hechos verificados."}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className={labelClass} htmlFor="cero-rationale">{english ? "Human-readable rationale" : "Justificación legible para personas"}</label>
          <textarea id="cero-rationale" className={`${fieldClass} min-h-24 resize-y`} value={xaiRationale} onChange={(event) => setXaiRationale(event.target.value)} minLength={20} maxLength={800} required />
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className={helperClass}>{english ? "The evaluator cannot verify identity, confer authority, persist decisions or trigger hardware." : "El evaluador no verifica identidad, concede autoridad, persiste decisiones ni activa hardware."}</p>
          <button type="submit" disabled={pending || sourceCode.length === 0} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
            {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
            {pending ? (english ? "Reviewing…" : "Revisando…") : (english ? "Evaluate without executing" : "Evaluar sin ejecutar")}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mx-5 mb-5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive md:mx-6">{error}</p>}

      {result && (
        <section aria-labelledby="cero-result-title" aria-live="polite" className="border-t border-border bg-background p-5 md:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {result.status === "BLOCKED" ? <ShieldX className="text-destructive" size={20} aria-hidden="true" /> : <ShieldAlert className="text-primary" size={20} aria-hidden="true" />}
              <div>
                <h3 id="cero-result-title" className="font-semibold">{result.status === "BLOCKED" ? (english ? "Blocked by static policy" : "Bloqueado por política estática") : (english ? "Human review required" : "Requiere revisión humana")}</h3>
                <p className="text-sm text-muted-foreground">{english ? "This result is not an execution permit." : "Este resultado no es un permiso de ejecución."}</p>
                {result.timeUp.triggered && <p role="status" className="mt-1 text-xs text-destructive">{english ? "TIME UP containment is local only; no email or webhook was sent." : "La contención TIME UP es solo local; no se envió correo ni webhook."}</p>}
              </div>
            </div>
            <span className="rounded-full border border-border px-3 py-1 font-mono text-xs text-muted-foreground">ALLOW = 0</span>
          </div>

          <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(result.factors).map(([name, passed]) => (
              <div key={name} className="rounded-xl border border-border bg-card p-3">
                <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{name}</dt>
                <dd className={`mt-1 text-sm font-semibold ${passed ? "text-primary" : "text-destructive"}`}>{passed ? (english ? "PASS" : "PASA") : (english ? "UNVERIFIED / FAIL" : "NO VERIFICADO / FALLA")}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-4">
              <h4 className="font-semibold">{english ? "Explainable findings" : "Hallazgos explicables"}</h4>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{result.xai.explanation}</p>
              {result.findings.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {result.findings.map((finding, index) => (
                    <li key={`${finding.ruleId}-${finding.line}-${index}`} className="rounded-lg border border-border bg-background p-3 text-sm">
                      <span className="font-mono text-xs text-muted-foreground">{finding.ruleId} · {finding.line}:{finding.column}</span>
                      <p className="mt-1">{finding.explanation}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-3 text-sm text-muted-foreground">{english ? "No blocking AST findings." : "Sin hallazgos AST bloqueantes."}</p>}
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <h4 className="font-semibold">{english ? "DIKW and evidence posture" : "Postura DIKW y de evidencia"}</h4>
              <dl className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{english ? "Information" : "Información"}</dt><dd>{result.dikw.information}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{english ? "Knowledge" : "Conocimiento"}</dt><dd>{result.dikw.knowledge}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{english ? "Wisdom" : "Juicio"}</dt><dd>{result.dikw.wisdom}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{english ? "Physical interlock" : "Interlock físico"}</dt><dd>{result.physicalInterlock}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">PQC</dt><dd>{result.pqcPosture.status}</dd></div>
              </dl>
              <p className="mt-3 break-all rounded-lg bg-muted p-3 font-mono text-xs text-muted-foreground">SHA-256 · {result.sourceSha256}</p>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">{result.pqcPosture.note}</p>
            </div>
          </div>
        </section>
      )}
    </section>
  )
}
