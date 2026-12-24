import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { TamvAppShell } from "@/components/tamv-app-shell"
import { CoCreationPaths } from "@/components/co-creation-paths"
import { LanguageSwitch } from "@/components/shared/language-switch"
import { PageIntro } from "@/components/shared/page-intro"
import { resolveLocale } from "@/lib/i18n"

type SearchParams = Promise<{ lang?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en"
  return english
    ? { title: "Co-create in TAMV — credit and receipt", description: "The traceable co-creation path in TAMV: explore projects, register, propose, contribute with a record, keep verifiable credit and receipts, and reach the creator marketplace with honest statuses." }
    : { title: "Co-crear en TAMV — crédito y recibo", description: "La ruta trazable de co-creación en TAMV: explora proyectos, regístrate, propón, contribuye con registro, conserva crédito y recibos verificables y llega al marketplace de creadores con estados honestos." }
}

export default async function CoCreationPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang)
  const english = locale === "en"
  return <TamvAppShell locale={locale} vertical="community">
    <PageIntro
      eyebrow={english ? "CO-CREATION · TAMV ONLINE NETWORK" : "CO-CREACIÓN · TAMV ONLINE NETWORK"}
      title={english ? "One path," : "Una sola ruta,"}
      accent={english ? "from idea to receipt." : "de la idea al recibo."}
      description={english
        ? "This page does not collect anything: it connects the real surfaces that already exist — account and profile, project registry, proposals, collaboration console, public credit, MSR/BookPI receipts and the creator marketplace — and states the honest status of each one."
        : "Esta página no recoge nada: conecta las superficies reales que ya existen — cuenta y perfil, registro de proyectos, propuestas, consola de colaboración, crédito público, recibos MSR/BookPI y marketplace de creadores — y declara el estado honesto de cada una."}
      locale={locale}
      actions={<LanguageSwitch pathname="/co-creacion" locale={locale} />}
    />
    <CoCreationPaths locale={locale} />
    <section className="section" aria-labelledby="co-creacion-siguiente">
      <div className="container">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">{english ? "START TODAY" : "EMPIEZA HOY"}</p>
            <h2 id="co-creacion-siguiente">{english ? "The smallest real first step." : "El primer paso real más pequeño."}</h2>
          </div>
          <p>{english
            ? "Pick one project, read its record and limits, and open a conversation or a tractable contribution. Document what changed: that record is your credit."
            : "Elige un proyecto, lee su ficha y sus límites, y abre una conversación o una contribución abordable. Documenta qué cambió: ese registro es tu crédito."}</p>
        </div>
        <p>
          <Link className="text-link" href={english ? "/comunidad?lang=en" : "/comunidad"}>{english ? "Community Devs" : "Community Devs"} <ArrowUpRight aria-hidden="true" /></Link>
          {" · "}
          <Link className="text-link" href={english ? "/unete?lang=en" : "/unete"}>{english ? "Four doors in" : "Cuatro puertas de entrada"} <ArrowUpRight aria-hidden="true" /></Link>
          {" · "}
          <Link className="text-link" href={english ? "/marketplace?lang=en" : "/marketplace"}>{english ? "Full catalog with verified statuses" : "Catálogo completo con estados verificados"} <ArrowUpRight aria-hidden="true" /></Link>
        </p>
      </div>
    </section>
  </TamvAppShell>
}
