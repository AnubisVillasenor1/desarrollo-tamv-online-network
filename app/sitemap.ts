import type { MetadataRoute } from "next"
import { getSiteOrigin } from "@/lib/seo"
import { canonicalChapters } from "@/lib/encyclopedia/chapter-data"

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
  "/toip",
  "/institucionalizacion",
  "/membresias/condiciones",
  "/privacidad",
  "/apoyar",
  "/cuenta",
  "/unete",
  "/co-creacion",
  "/marketplace",
]

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...publicPaths, ...canonicalChapters.map((chapter) => `/enciclopedia/${chapter.slug}`)]
  return paths.map((path) => {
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
