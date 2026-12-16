"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Printer, RotateCcw, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { scoreGovernanceControls, type GovernanceAnswer } from "@/lib/governance/self-assessment";
import styles from "./governance-self-assessment.module.css";

const QUESTIONS = [
  { id: "owner", weight: 3, critical: true, dimension: "trust", es: "¿Una persona responsable puede explicar y responder por el sistema?", en: "Can an accountable person explain and answer for the system?", detailEs: "Identifica quién aprueba su uso, atiende incidentes y puede detenerlo.", detailEn: "Identify who approves its use, handles incidents, and can stop it." },
  { id: "purpose", weight: 2, critical: false, dimension: "utility", es: "¿El propósito, las personas afectadas y los usos prohibidos están definidos?", en: "Are the purpose, affected people, and prohibited uses defined?", detailEs: "Describe también dónde no debe usarse y qué decisiones no puede tomar.", detailEn: "Also describe where it must not be used and which decisions it cannot make." },
  { id: "utility", weight: 2, critical: false, dimension: "utility", es: "¿El sistema demuestra un beneficio medible frente a una alternativa sin IA?", en: "Does the system show measurable benefit over a non-AI alternative?", detailEs: "Define indicadores, una línea base y también costos y posibles efectos adversos.", detailEn: "Define measures, a baseline, costs, and potential adverse effects." },
  { id: "data", weight: 2, critical: false, dimension: "trust", es: "¿Se conocen el origen, los permisos y los límites de los datos?", en: "Are data sources, permissions, and limitations understood?", detailEs: "Incluye privacidad, calidad, representatividad, retención y derechos aplicables.", detailEn: "Include privacy, quality, representativeness, retention, and applicable rights." },
  { id: "impact", weight: 2, critical: false, dimension: "trust", es: "¿Se evalúan impactos y escenarios de error antes de cada cambio relevante?", en: "Are impacts and failure scenarios assessed before material changes?", detailEs: "Conserva pruebas y aumenta el rigor según el impacto potencial.", detailEn: "Keep evidence and scale rigor with the potential impact." },
  { id: "human", weight: 3, critical: true, dimension: "trust", es: "¿La supervisión humana corresponde al impacto y puede cambiar el resultado?", en: "Is human oversight proportionate to the impact and able to change outcomes?", detailEs: "Quien revisa necesita contexto, tiempo, autoridad y una vía de anulación real.", detailEn: "Reviewers need context, time, authority, and a real way to override." },
  { id: "monitoring", weight: 2, critical: false, dimension: "trust", es: "¿Hay monitoreo con responsables, umbrales y revisión periódica?", en: "Is there monitoring with owners, thresholds, and periodic review?", detailEs: "Considera errores, cambios de rendimiento, incidentes y quejas de las personas.", detailEn: "Consider errors, performance changes, incidents, and people’s complaints." },
  { id: "stop", weight: 3, critical: true, dimension: "trust", es: "¿Existe una forma probada de pausar, revertir o escalar una decisión?", en: "Is there a tested way to pause, roll back, or escalate a decision?", detailEs: "Asegura que una persona autorizada pueda actuar cuando falle un control.", detailEn: "Ensure an authorised person can act when a control fails." },
  { id: "redress", weight: 2, critical: false, dimension: "trust", es: "¿Las personas pueden pedir explicación, corrección o revisión?", en: "Can people request an explanation, correction, or review?", detailEs: "Publica un canal accesible y define quién recibe y resuelve esas solicitudes.", detailEn: "Provide an accessible channel and name who receives and resolves requests." },
] as const;

const ANSWERS: { value: GovernanceAnswer; es: string; en: string }[] = [
  { value: "yes", es: "Sí, con evidencia", en: "Yes, with evidence" },
  { value: "partial", es: "Parcialmente", en: "Partly" },
  { value: "no", es: "No", en: "No" },
  { value: "unknown", es: "No lo sé", en: "I don’t know" },
  { value: "not_applicable", es: "No aplica", en: "Not applicable" },
];

export function GovernanceSelfAssessment({ locale = "es" }: { locale?: Locale }) {
  const english = locale === "en";
  const [answers, setAnswers] = useState<Record<string, GovernanceAnswer>>({});
  const [step, setStep] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const question = QUESTIONS[step];
  const answeredCount = Object.keys(answers).length;
  const score = scoreGovernanceControls(QUESTIONS.map(({ id, weight, dimension }) => ({ weight, dimension, answer: answers[id] ?? null })));
  const followUps = QUESTIONS.filter(({ id }) => {
    const answer = answers[id];
    return answer !== undefined && answer !== "yes" && answer !== "not_applicable";
  }).sort((left, right) => Number(right.critical) - Number(left.critical) || right.weight - left.weight);

  function reset() {
    setAnswers({});
    setStep(0);
    setShowResults(false);
  }

  return (
    <section className={styles.assessment} id="autoevaluacion" aria-labelledby="assessment-title" lang={locale}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{english ? "PRACTICAL TOOL · 4 MIN" : "HERRAMIENTA PRÁCTICA · 4 MIN"}</p>
        <div className={styles.titleRow}>
          <div>
            <h2 id="assessment-title">{english ? "Check your AI governance" : "Revisa la gobernanza de tu IA"}</h2>
            <p className={styles.intro}>{english ? "A short, evidence-minded review to help your team find its next control to improve." : "Una revisión breve y orientada a la evidencia para que tu equipo identifique su siguiente control por mejorar."}</p>
          </div>
          <ShieldCheck className={styles.mark} aria-hidden="true" />
        </div>
        <p className={styles.disclaimer}>{english ? "A self-assessment, not an audit, legal opinion, certification, or compliance score. It separates utility from trust, drawing on the supplied AGILE, HAIG, AI-governance, control-stack, and agent-accountability readings without reproducing an external index or standard." : "Es una autoevaluación, no una auditoría, opinión legal, certificación ni puntaje de cumplimiento. Separa utilidad de confianza e integra ideas de las lecturas adjuntas sobre AGILE, HAIG, gobernanza de IA, control operativo y responsabilidad por sistemas construidos con agentes; no reproduce ningún índice ni estándar externo."}</p>
      </header>

      {!showResults ? (
        <div className={styles.body}>
          <div className={styles.progressTop}>
            <span>{english ? `Question ${step + 1} of ${QUESTIONS.length}` : `Pregunta ${step + 1} de ${QUESTIONS.length}`}</span>
            <span>{english ? `${answeredCount} answered` : `${answeredCount} respondidas`}</span>
          </div>
          <div className={styles.progressTrack} role="progressbar" aria-label={english ? "Assessment progress" : "Progreso de la evaluación"} aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={answeredCount}>
            <span style={{ width: `${(answeredCount / QUESTIONS.length) * 100}%` }} />
          </div>
          <fieldset className={styles.question}>
            <legend>{english ? question.en : question.es}</legend>
            <p>{english ? question.detailEn : question.detailEs}</p>
            <div className={styles.options}>
              {ANSWERS.map(({ value, es, en }) => (
                <label className={styles.option} key={value}>
                  <input type="radio" name={`assessment-${question.id}`} value={value} checked={answers[question.id] === value} onChange={() => setAnswers((current) => ({ ...current, [question.id]: value }))} />
                  <span>{english ? en : es}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className={styles.controls}>
            <button className={styles.secondaryButton} type="button" disabled={step === 0} onClick={() => setStep((current) => current - 1)}><ArrowLeft aria-hidden="true" />{english ? "Previous" : "Anterior"}</button>
            {step < QUESTIONS.length - 1 ? (
              <button className={styles.primaryButton} type="button" disabled={!answers[question.id]} onClick={() => setStep((current) => current + 1)}>{english ? "Next" : "Siguiente"}<ArrowRight aria-hidden="true" /></button>
            ) : (
              <button className={styles.primaryButton} type="button" disabled={answeredCount < QUESTIONS.length} onClick={() => setShowResults(true)}>{english ? "See next steps" : "Ver siguientes pasos"}<ArrowRight aria-hidden="true" /></button>
            )}
          </div>
          <p className={styles.privacyNote}>{english ? "Your answers stay in this tab. They are not sent or saved." : "Tus respuestas permanecen en esta pestaña. No se envían ni se guardan."}</p>
        </div>
      ) : (
        <div className={styles.results} aria-live="polite">
          <div className={styles.scorePanel}>
            <p className={styles.eyebrow}>{english ? "TWO SEPARATE DIMENSIONS" : "DOS DIMENSIONES SEPARADAS"}</p>
            <div className={styles.scoreMetrics}>
              {([
                { key: "utility", label: english ? "Reported utility" : "Utilidad reportada" },
                { key: "trust", label: english ? "Trust and controls" : "Confianza y controles" },
              ] as const).map(({ key, label }) => (
                <div className={styles.scoreMetric} key={key}>
                  <p className={styles.metricLabel}>{label}</p>
                  <p className={styles.scoreValue}>{score.dimensions[key].percentage === null ? "—" : `${score.dimensions[key].percentage}%`}</p>
                  <p className={styles.metricNote}>{english ? `${score.dimensions[key].applicable} applicable control${score.dimensions[key].applicable === 1 ? "" : "s"}` : `${score.dimensions[key].applicable} control${score.dimensions[key].applicable === 1 ? " aplicable" : "es aplicables"}`}</p>
                </div>
              ))}
            </div>
            <p className={styles.metricNote}>{score.applicable === 0 ? (english ? "No controls were applicable. Review the not-applicable selections before interpreting this assessment." : "No hubo controles aplicables. Revisa las respuestas “No aplica” antes de interpretar el resultado.") : (english ? `${score.attention} control${score.attention === 1 ? " needs" : "s need"} verification or improvement.` : `${score.attention} control${score.attention === 1 ? " requiere" : "es requieren"} verificación o mejora.`)}</p>
            <p className={styles.metricNote}>{english ? "Utility does not compensate for weak trust controls, or vice versa." : "La utilidad no compensa controles de confianza débiles, ni viceversa."}</p>
          </div>
          <div className={styles.nextSteps}>
            <h3>{english ? "Suggested next steps" : "Siguientes pasos sugeridos"}</h3>
            {score.applicable === 0 ? (
              <p className={styles.positive}>{english ? "The assessment cannot infer coverage from not-applicable answers alone." : "La autoevaluación no puede inferir cobertura solo a partir de respuestas “No aplica”."}</p>
            ) : followUps.length ? (
              <ol>{followUps.map((item) => <li key={item.id}><span className={item.critical ? styles.priority : styles.standard}>{english ? item.critical ? "Human review" : "Follow up" : item.critical ? "Revisión humana" : "Seguimiento"}</span><strong>{english ? item.en : item.es}</strong><p>{english ? item.detailEn : item.detailEs}</p></li>)}</ol>
            ) : (
              <p className={styles.positive}>{english ? "You reported evidence for every applicable control. Have an independent, qualified human review the evidence before relying on this result." : "Reportaste evidencia para todos los controles aplicables. Pide a una persona competente e independiente que revise la evidencia antes de confiar en este resultado."}</p>
            )}
          </div>
          <p className={styles.disclaimer}>{english ? "Percentages describe your selections only; evidence was not checked. A strong result does not establish safety or compliance. Assess higher-impact uses with qualified human reviewers and applicable local requirements." : "Los porcentajes describen solo tus respuestas; la evidencia no fue comprobada. Un resultado alto no demuestra seguridad ni cumplimiento. Evalúa los usos de mayor impacto con personas revisoras competentes y las obligaciones locales aplicables."}</p>
          <div className={styles.controls}>
            <button className={styles.secondaryButton} type="button" onClick={reset}><RotateCcw aria-hidden="true" />{english ? "Start over" : "Empezar de nuevo"}</button>
            <button className={styles.primaryButton} type="button" onClick={() => window.print()}><Printer aria-hidden="true" />{english ? "Print summary" : "Imprimir resumen"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
