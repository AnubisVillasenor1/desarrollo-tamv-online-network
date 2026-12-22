import type { CSSProperties } from "react"
import Link from "next/link"
import { ArrowUpRight, Orbit, Scale } from "lucide-react"
import { LanguageSwitch } from "@/components/shared/language-switch"
import type { Locale } from "@/lib/i18n"

type HeroDomain = { id: string; nameEs: string; nameEn: string }

const DOMAIN_COLORS = ["#6fe0d3", "#86baff", "#edca79", "#e68eac", "#b5a0f0", "#8bd1a6", "#f0b18d"]

export function HcuObservatoryHero({
  locale,
  domains,
  stats,
  publicGraphAvailable,
}: {
  locale: Locale
  domains: HeroDomain[]
  stats: { domains: number; atoms: number; edges: number }
  publicGraphAvailable: boolean
}) {
  const english = locale === "en"

  return (
    <section className="hcu-hero-observatory" id="inicio-hcu" aria-labelledby="hcu-hero-title" data-hcu-immersive="hero">
      <div className="container hcu-hero-inner">
        <div className="hcu-hero-copy">
          <p className="hcu-hero-kicker">
            <span>03</span>
            {english ? "HCU / SPATIAL KNOWLEDGE OBSERVATORY" : "HCU / OBSERVATORIO ESPACIAL DE CONOCIMIENTO"}
          </p>
          <h1 id="hcu-hero-title">
            {english ? <>A living field of <em>traceable knowledge.</em></> : <>Un campo vivo de <em>conocimiento trazable.</em></>}
          </h1>
          <p className="hcu-hero-lead">
            {english
              ? "One perspective-projected 3D field where the public graph and the synthetic seven-federation profile meet. Every relationship keeps its source namespace and evidence status: the geometry describes declared links, it does not claim causality or prediction."
              : "Un único campo 3D en perspectiva donde el grafo público y el perfil sintético de siete federaciones se encuentran. Cada relación conserva su espacio de nombres y su estado de evidencia: la geometría describe vínculos declarados, no afirma causalidad ni predicción."}
          </p>
          <div className="hcu-hero-actions">
            <a className="hcu-hero-primary" href="#campo-hcu">
              <Orbit aria-hidden="true" />
              {english ? "Enter the 3D field" : "Entrar al campo 3D"}
            </a>
            <Link className="hcu-hero-secondary" href="/hcu/razonamiento-juridico">
              <Scale aria-hidden="true" />
              {english ? "Legal reasoning map" : "Mapa de razonamiento jurídico"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link className="hcu-hero-secondary" href="/desarrolladores">
              {english ? "API & integration" : "API e integración"}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          <p className="hcu-hero-note">
            {english
              ? "Synthetic assumption stays labelled as hypothesis. No value is presented as an independent measurement."
              : "El supuesto sintético permanece etiquetado como hipótesis. Ningún valor se presenta como medición independiente."}
          </p>
        </div>

        <aside className="hcu-hero-deck" aria-label={english ? "HCU field instrument" : "Instrumento del campo HCU"}>
          <div className="hcu-deck-top">
            <span className="hcu-deck-live"><i aria-hidden="true" />{english ? "LIVE FIELD" : "CAMPO EN VIVO"}</span>
            <LanguageSwitch pathname="/hcu" locale={locale} />
          </div>
          <div className="hcu-deck-orbit" aria-hidden="true">
            <span className="hcu-deck-ring hcu-deck-ring-one" />
            <span className="hcu-deck-ring hcu-deck-ring-two" />
            <span className="hcu-deck-ring hcu-deck-ring-three" />
            <span className="hcu-deck-core">HCU</span>
            {domains.slice(0, 7).map((domain, index) => (
              <i
                key={domain.id}
                className="hcu-deck-node"
                style={{ "--node-angle": `${(360 / 7) * index}deg`, "--node-color": DOMAIN_COLORS[index % DOMAIN_COLORS.length] } as CSSProperties}
              />
            ))}
          </div>
          <ul className="hcu-deck-domains">
            {domains.slice(0, 7).map((domain, index) => (
              <li key={domain.id}>
                <i style={{ background: DOMAIN_COLORS[index % DOMAIN_COLORS.length] }} aria-hidden="true" />
                {english ? domain.nameEn : domain.nameEs}
              </li>
            ))}
          </ul>
          <div className="hcu-deck-status">
            <span>{stats.domains.toString().padStart(2, "0")} {english ? "domains" : "dominios"}</span>
            <span>{stats.atoms.toString().padStart(2, "0")} {english ? "atoms" : "átomos"}</span>
            <span>{stats.edges.toString().padStart(2, "0")} {english ? "relations" : "relaciones"}</span>
            <span className="hcu-deck-profile">
              {publicGraphAvailable
                ? english ? "Public graph + federation profile" : "Grafo público + perfil federativo"
                : english ? "Declared federation profile" : "Perfil federativo declarado"}
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
