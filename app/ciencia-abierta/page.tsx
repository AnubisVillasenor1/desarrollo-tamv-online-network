import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, BookOpen, CheckCircle2, ShieldCheck } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { resolveLocale } from "@/lib/i18n"
import { localizedMetadata } from "@/lib/seo"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return localizedMetadata("/ciencia-abierta", locale, english
    ? {
        title: "Open Science, Governance and Public Accountability",
        description: "A public, evidence-calibrated introduction to TAMV Online Network: mission, origins, architecture, limitations, and outlook.",
        openGraph: { locale: "en_US", title: "TAMV Online Network — Open Science profile" },
      }
    : {
        title: "Ciencia abierta, gobernanza y rendición de cuentas",
        description: "Presentación pública y crítica de TAMV Online Network: misión, orígenes, arquitectura, límites y pronóstico.",
        openGraph: { locale: "es_MX", title: "TAMV Online Network — Perfil de ciencia abierta" },
      })
}

const sections = {
  es: [
    {
      title: "Misión",
      body: "Desarrollar infraestructura digital accesible, auditable y culturalmente situada que conecte conocimiento, software, investigación y participación comunitaria, manteniendo transparencia sobre capacidades, límites, riesgos y decisiones.",
    },
    {
      title: "Visión",
      body: "Consolidar una plataforma latinoamericana sostenible para colaboración digital y ciencia abierta, con reglas explícitas para los sistemas inteligentes, trazabilidad de cambios y una distinción clara entre funciones disponibles y propuestas en desarrollo.",
    },
    {
      title: "Qué es TAMV",
      body: "TAMV significa Tecnología Avanzada Mexicana Versátil. Es una iniciativa tecnológica independiente nacida en Real del Monte, Hidalgo, México. El repositorio integra una aplicación Next.js, React y TypeScript, APIs, esquemas PostgreSQL, pruebas, documentación, herramientas de gobernanza y componentes de evidencia criptográfica MSR/BookPI.",
    },
    {
      title: "Orígenes y autoría",
      body: "El proyecto identifica como fundador e impulsor a Edwin Oswaldo Castillo Trejo, también conocido públicamente como Anubis Villaseñor y The Alfa RedHat. La sección Orígenes del portal documenta el contexto territorial, la trayectoria declarada y las fuentes públicas. Los perfiles y DOI ayudan a localizar registros, pero no acreditan por sí solos revisión por pares, grados académicos ni respaldo institucional.",
    },
    {
      title: "Qué puede aportar a Open Science",
      body: "TAMV puede contribuir publicando código y documentación versionados, procedencia de datos, licencias claras, métodos reproducibles, pruebas, decisiones de gobernanza y limitaciones conocidas. El objetivo debe ser que investigadores y comunidades puedan inspeccionar y reproducir resultados, no que acepten afirmaciones por autoridad.",
    },
  ],
  en: [
    {
      title: "Mission",
      body: "Develop accessible, auditable, culturally grounded digital infrastructure connecting knowledge, software, research, and community participation while remaining transparent about capabilities, limits, risks, and decisions.",
    },
    {
      title: "Vision",
      body: "Build a sustainable Latin American platform for digital collaboration and open science, with explicit rules for intelligent systems, traceable changes, and a clear distinction between available functions and proposals still in development.",
    },
    {
      title: "What TAMV is",
      body: "TAMV stands for Tecnología Avanzada Mexicana Versátil. It is an independent technology initiative originating in Real del Monte, Hidalgo, Mexico. The repository includes a Next.js, React, and TypeScript application, APIs, PostgreSQL schemas, tests, documentation, governance tools, and MSR/BookPI cryptographic evidence components.",
    },
    {
      title: "Origins and authorship",
      body: "The project identifies Edwin Oswaldo Castillo Trejo, also publicly known as Anubis Villaseñor and The Alfa RedHat, as its founder and lead initiator. The Origins section documents the territorial context, self-reported trajectory, and public sources. Profiles and DOIs help locate records but do not, by themselves, establish peer review, academic degrees, or institutional endorsement.",
    },
    {
      title: "Potential contribution to Open Science",
      body: "TAMV can contribute by publishing versioned code and documentation, data provenance, clear licensing, reproducible methods, tests, governance decisions, and known limitations. The goal should be to let researchers and communities inspect and reproduce results, not to ask them to accept claims on authority.",
    },
  ],
} as const

export default async function OpenSciencePage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  const content = sections[english ? "en" : "es"]

  return (
    <TamvAppShell locale={locale}>
      <main className="mx-auto w-full max-w-6xl px-5 py-10 text-slate-900 sm:px-8 lg:py-16">
        <header className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-blue-50 p-7 shadow-sm sm:p-12">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-blue-800">
            {english ? "Public profile · Open Science · Mexico / Latin America" : "Perfil público · Ciencia abierta · México / Latinoamérica"}
          </p>
          <h1 className="max-w-4xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            TAMV Online Network
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-700">
            {english
              ? "Technology, research, digital memory, and responsible AI governance — presented with evidence, limits, and room for independent scrutiny."
              : "Tecnología, investigación, memoria digital y gobernanza responsable de IA: presentadas con evidencia, límites y espacio para el escrutinio independiente."}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/origenes" className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-5 py-3 font-semibold text-white transition hover:bg-blue-900">
              {english ? "Origins and founder" : "Orígenes y fundador"} <ArrowUpRight aria-hidden="true" size={18} />
            </Link>
            <a href="https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/docs/public/tamv-online-network-open-science-profile-2026-12-15.md" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 transition hover:bg-slate-50">
              {english ? "Read the full public document" : "Leer el documento público completo"} <BookOpen aria-hidden="true" size={18} />
            </a>
          </div>
        </header>

        <section className="mt-10 grid gap-4 sm:grid-cols-2">
          {content.map((item, index) => (
            <article key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold tracking-[0.18em] text-blue-800">{String(index + 1).padStart(2, "0")}</p>
              <h2 className="mt-3 text-xl font-semibold text-slate-950">{item.title}</h2>
              <p className="mt-3 leading-7 text-slate-700">{item.body}</p>
            </article>
          ))}
        </section>

        <section className="mt-10 rounded-2xl border border-blue-200 bg-blue-50/70 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 shrink-0 text-blue-800" aria-hidden="true" size={24} />
            <div>
              <h2 className="text-xl font-semibold text-slate-950">{english ? "Evidence before claims" : "Primero la evidencia, después las afirmaciones"}</h2>
              <p className="mt-3 leading-7 text-slate-700">
                {english
                  ? "The repository's readiness scorecard reports 65% of controls verified within the repository, 15% declared without execution evidence, and 20% requiring a live system. Its 72.5% figure is a project-defined heuristic, not a completion rate or certification. These values must be rechecked against the release candidate and target environment."
                  : "El marcador de preparación del repositorio informa 65 % de controles verificados dentro del código, 15 % declarados sin evidencia de ejecución y 20 % que requieren un sistema vivo. Su cifra de 72,5 % es una heurística definida por el proyecto, no un porcentaje de finalización ni una certificación. Estos valores deben volver a comprobarse contra el candidato de publicación y su entorno."}
              </p>
              <p className="mt-3 leading-7 text-slate-700">
                {english
                  ? "A documented federation is not necessarily a deployed federation. A cryptographic receipt is not proof of a decentralized blockchain. A test file is not proof that the production service passed that test."
                  : "Una federación documentada no es necesariamente una federación desplegada. Un recibo criptográfico no prueba la existencia de una blockchain descentralizada. Un archivo de pruebas no demuestra que el servicio de producción haya superado esas pruebas."}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-950">{english ? "My assessment" : "Evaluación crítica"}</h2>
            <p className="mt-3 leading-7 text-slate-700">
              {english
                ? "TAMV's strength is its attempt to connect software, governance, provenance, and a Latin American community context. Its central risk is the gap between architectural breadth and independently reproducible operational evidence. Priorities should be end-to-end tests, reliable releases, documented ownership, sustainable maintenance, and external review."
                : "La fortaleza de TAMV es el intento de conectar software, gobernanza, procedencia y contexto comunitario latinoamericano. Su riesgo central es la distancia entre amplitud arquitectónica y evidencia operacional reproducible de forma independiente. Las prioridades deberían ser pruebas de extremo a extremo, publicaciones fiables, responsabilidades documentadas, mantenimiento sostenible y revisión externa."}
            </p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-950">{english ? "Outlook" : "Pronóstico"}</h2>
            <p className="mt-3 leading-7 text-slate-700">
              {english
                ? "A useful future is plausible if the team narrows priorities, proves complete workflows, invites independent review, and builds a contributor community. Without that discipline, technical debt and unreliable integrations could outpace adoption. This is a conditional assessment, not a quantified prediction."
                : "Un futuro útil es plausible si el equipo prioriza, demuestra flujos completos, invita a revisión independiente y construye una comunidad de contribuyentes. Sin esa disciplina, la deuda técnica y las integraciones inestables podrían avanzar más rápido que la adopción. Es una evaluación condicional, no una predicción cuantitativa."}
            </p>
          </article>
        </section>

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-1 shrink-0 text-blue-800" aria-hidden="true" size={24} />
            <div>
              <h2 className="text-xl font-semibold text-slate-950">{english ? "Transparent AI-use note" : "Nota de transparencia sobre el uso de IA"}</h2>
              <p className="mt-3 leading-7 text-slate-700">
                {english
                  ? "Prepared with ChatGPT, model GPT-6, at the project lead's explicit request. The instruction was to research and report transparently, ethically, and without lying or inflating claims. This AI-assisted assessment is not peer review, certification, a legal opinion, or a substitute for human verification."
                  : "Preparado con ChatGPT, modelo GPT-6, por solicitud explícita del responsable del proyecto. La instrucción fue investigar y presentar los resultados con transparencia, ética y sin mentir ni inflar afirmaciones. Esta evaluación asistida por IA no es revisión por pares, certificación, dictamen legal ni sustituto de verificación humana."}
              </p>
              <p className="mt-4 text-sm font-medium text-slate-600">
                {english ? "Signed: ChatGPT — GPT-6 · 15 December 2026 · 10:07 CST (UTC−06:00)" : "Firma: ChatGPT — GPT-6 · 15 de diciembre de 2026 · 10:07 h (UTC−06:00)"}
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-6 text-sm leading-6 text-slate-600">
          <p>
            {english ? "Reference frameworks: UNESCO Recommendation on Open Science (2021); FAIR Guiding Principles (2016); NIST AI Risk Management Framework 1.0 (2023)." : "Marcos de referencia: Recomendación de la UNESCO sobre Ciencia Abierta (2021); principios FAIR (2016); NIST AI Risk Management Framework 1.0 (2023)."}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            <a className="underline decoration-slate-400 underline-offset-4 hover:text-blue-800" href="https://doi.org/10.54677/MNMH8546">UNESCO Open Science</a>
            <a className="underline decoration-slate-400 underline-offset-4 hover:text-blue-800" href="https://doi.org/10.1038/sdata.2016.18">FAIR Principles</a>
            <a className="underline decoration-slate-400 underline-offset-4 hover:text-blue-800" href="https://doi.org/10.6028/NIST.AI.100-1">NIST AI RMF</a>
            <a className="underline decoration-slate-400 underline-offset-4 hover:text-blue-800" href="https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network">GitHub repository</a>
          </div>
          <p className="mt-5 font-semibold text-slate-800">TAMV Online Network — Orgullosamente Latinoamericanos.</p>
        </footer>
      </main>
    </TamvAppShell>
  )
}
