import type { MetadataRoute } from "next"
import { getSiteOrigin } from "@/lib/seo"

const origin = getSiteOrigin()
const publicPaths = [
  "/",
  "/quienes-somos",
  "/origenes",
  "/atlas",
  "/logros",
  "/guia",
  "/proyectos",
  "/arquitectura",
  "/arquitectura/cuantica",
  "/investigacion",
  "/mcp",
  "/investigacion/publicaciones",
  "/investigadores",
  "/comunidad",
  "/comunidad/estado",
  "/comunidad/modulos",
  "/comunidad/nexus",
  "/formacion",
  "/hcu",
  "/fuentes",
  "/enciclopedia",
  "/multiverso",
  "/enciclopedia/00-prefacio-metodologia",
  "/enciclopedia/01-taxonomia-del-ecosistema",
  "/enciclopedia/02-federaciones-y-modelos-historicos",
  "/enciclopedia/03-proyectos-y-subproyectos",
  "/enciclopedia/04-modulos-tecnicos",
  "/enciclopedia/05-gobernanza-identidad-seguridad",
  "/enciclopedia/06-ciencia-abierta-evidencia",
  "/enciclopedia/07-librerias-estandares-plataformas",
  "/enciclopedia/08-registro-bibliografico",
  "/enciclopedia/09-matriz-trazabilidad",
  "/enciclopedia/10-guia-consulta-glosario",
  "/enciclopedia/11-inventario-mantenimiento",
  "/enciclopedia/12-taxonomias-alternativas",
  "/enciclopedia/13-investigacion-consolidacion",
  "/enciclopedia/14-exodo-brutal",
  "/enciclopedia/15-reconciliacion-versiones-respaldo",
  "/enciclopedia/16-arquitectura-multiuniverso-conocimiento-abierto",
  "/enciclopedia/17-hcu-perfiles-reproducibilidad",
  "/enciclopedia/18-registro-integracion",
  "/enciclopedia/19-secciones-pendientes",
  "/enciclopedia/20-anexos-no-canonicos",
  "/gobernanza",
  "/soberania-digital",
  "/utamv",
  "/isabella",
  "/excelencia",
  "/auditoria-creator",
  "/desarrolladores",
  "/desarrolladores/independiente",
  "/docs/orcid-integration",
  "/estandar",
  "/ecosistema",
  "/membresias",
  "/institucionalizacion",
  "/membresias/condiciones",
  "/privacidad",
  "/apoyar",
  "/cuenta",
  "/unete",
]

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths.map((path) => {
    const url = new URL(path, origin).toString()
    return {
      url,
      alternates: {
        languages: {
          es: url,
          en: `${url}?lang=en`,
        },
      },
      changeFrequency: path === "/" ? "weekly" : "monthly",
      priority: path === "/" ? 1 : ["/guia", "/desarrolladores", "/hcu", "/ecosistema", "/enciclopedia", "/multiverso"].includes(path) ? 0.85 : 0.7,
    }
  })
}
