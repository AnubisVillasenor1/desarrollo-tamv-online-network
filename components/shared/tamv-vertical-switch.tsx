"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { localizedPath, type Locale } from "@/lib/i18n"

const studyPrefixes = [
  "/estudio",
  "/atlas",
  "/hcu",
  "/enciclopedia",
  "/investigacion",
  "/fuentes",
  "/gobernanza",
  "/estandar",
  "/ecosistema",
  "/institucionalizacion",
  "/quienes-somos",
  "/membresias",
  "/soberania-digital",
  "/arquitectura",
  "/logros",
]

const communityPrefixes = [
  "/comunidad",
  "/desarrolladores",
  "/foro",
  "/proyectos",
  "/unete",
  "/guia",
]

function matchesRoute(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export function TamvVerticalSwitch({ locale = "es", vertical }: { locale?: Locale; vertical?: "study" | "community" }) {
  const pathname = usePathname() ?? "/"
  const inferredVertical = matchesRoute(pathname, studyPrefixes)
    ? "study"
    : matchesRoute(pathname, communityPrefixes)
      ? "community"
      : undefined
  const activeVertical = inferredVertical ?? vertical
  const english = locale === "en"

  return <nav className="tamv-vertical-switch" aria-label={english ? "Choose TAMV space" : "Elegir espacio TAMV"} lang={locale}>
    <div className="tamv-vertical-switch-inner">
      <span className="tamv-vertical-switch-label">TAMV ONLINE NETWORK</span>
      <Link className={`tamv-vertical-switch-link${activeVertical === "study" ? " is-active" : ""}`} aria-current={activeVertical === "study" ? "page" : undefined} href={localizedPath("/estudio", locale)} title={english ? "Study & Research — evidence, governance, sources" : "Estudio e investigación — evidencia, gobernanza, fuentes"}>
        <strong>{english ? "Study" : "Estudio"}</strong>
        <small>{english ? "Evidence · governance · sources" : "Evidencia · gobernanza · fuentes"}</small>
      </Link>
      <Link className={`tamv-vertical-switch-link${activeVertical === "community" ? " is-active" : ""}`} aria-current={activeVertical === "community" ? "page" : undefined} href={localizedPath("/comunidad", locale)} title={english ? "Community Devs — projects, code, collaboration" : "Community Devs — proyectos, código, colaboración"}>
        <strong>{english ? "Community" : "Comunidad"}</strong>
        <small>Community Devs</small>
      </Link>
    </div>
  </nav>
}
