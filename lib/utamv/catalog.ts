/**
 * UTAMV academic catalog (source: UTAMV campus/masterclass repos, curated).
 * This is a catalog/reference view inside TAMV. It does NOT claim live enrollment,
 * payment processing, RVOE, state degrees, or certified issuance unless separately evidenced.
 */

export type UtamvLevel = "Certificación" | "Diplomado" | "Máster" | "Licenciatura" | "Maestría";

export interface UtamvCourseSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  level: UtamvLevel;
  category: string;
  hours: number;
  instructorName: string;
  instructorTitle: string;
  learningOutcomes: string[];
  moduleTitles: string[];
  status: "catalogo-referencia";
}

export const UTAMV_CATALOG_STATUS = {
  label: "Catálogo de referencia",
  note:
    "Catálogo integrado desde los repositorios UTAMV (academic-core / elite-masterclass / campus). " +
    "Se publica como referencia académica y de diseño curricular. No implica inscripción activa, cobro en vivo, " +
    "acreditación RVOE ni emisión de títulos/cédulas estatales.",
} as const;

export const UTAMV_COURSES: UtamvCourseSummary[] = [
  {
    id: "c1",
    slug: "marketing-digital-360",
    title: "Marketing Digital 360°",
    subtitle: "Fundamentos y estrategia para el ecosistema LATAM",
    description:
      "Fundamentos de marketing digital con enfoque OBE: SEO, SEM, social media, email marketing y analítica con casos aplicados a LATAM.",
    level: "Certificación",
    category: "Marketing Digital",
    hours: 30,
    instructorName: "RENATA JAZMIN",
    instructorTitle: "CEO Fundadora de ORBITA DIGITAL",
    learningOutcomes: [
      "Diseñar estrategias de marketing digital integrales para mercados latinoamericanos.",
      "Gestionar campañas con métricas y ROI medible.",
      "Implementar SEO técnico y de contenidos.",
      "Analizar métricas con GA4 y dashboards ejecutivos.",
      "Construir embudos de conversión orientados a e-commerce LATAM.",
    ],
    moduleTitles: [
      "Ecosistema digital y comportamiento del consumidor",
      "SEO y posicionamiento orgánico",
      "Campañas de adquisición y analítica",
    ],
    status: "catalogo-referencia",
  },
  {
    id: "c2",
    slug: "ia-aplicada-marketing",
    title: "Inteligencia Artificial Aplicada al Marketing",
    subtitle: "Automatización, contenido y decisión asistida por IA",
    description:
      "Aplicación práctica de IA en flujos de marketing: investigación, contenido, segmentación, automatización y medición.",
    level: "Diplomado",
    category: "Inteligencia Artificial",
    hours: 50,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Integrar herramientas de IA en procesos de marketing con criterios éticos.",
      "Diseñar prompts y flujos de trabajo reproducibles.",
      "Evaluar calidad, sesgo y utilidad de salidas generadas.",
    ],
    moduleTitles: ["Fundamentos de IA para marketing", "Flujos y automatización", "Medición y gobernanza"],
    status: "catalogo-referencia",
  },
  {
    id: "c3",
    slug: "seo-aeo-avanzado",
    title: "SEO y AEO Avanzado",
    subtitle: "Posicionamiento orgánico y respuestas para motores generativos",
    description:
      "SEO técnico/contenido y AEO para buscadores y motores generativos, con enfoque en evidencia y medición.",
    level: "Diplomado",
    category: "Marketing Digital",
    hours: 80,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Diseñar arquitectura SEO técnica y de contenidos.",
      "Optimizar para motores de respuesta y búsqueda generativa (AEO/GEO).",
      "Medir impacto orgánico con criterios auditables.",
    ],
    moduleTitles: ["SEO técnico", "Contenido y autoridad", "AEO/GEO y medición"],
    status: "catalogo-referencia",
  },
  {
    id: "c4",
    slug: "master-community-management",
    title: "Máster en Community Management NextGen 2.0",
    subtitle: "Comunidades, reputación y operación digital",
    description:
      "Gestión estratégica de comunidades digitales, narrativa, moderación, métricas y protocolos de reputación.",
    level: "Máster",
    category: "Comunicación Digital",
    hours: 100,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Diseñar estrategias de comunidad y contenido con gobernanza.",
      "Operar flujos de moderación y respuesta ante crisis.",
      "Medir salud de comunidad con indicadores verificables.",
    ],
    moduleTitles: ["Estrategia de comunidad", "Operación y moderación", "Métricas y reputación"],
    status: "catalogo-referencia",
  },
  {
    id: "c5",
    slug: "diplomado-ecommerce",
    title: "Diplomado en E-Commerce y Marketplaces",
    subtitle: "Operación comercial digital y embudos de conversión",
    description:
      "Diseño y operación de comercio digital: catálogo, checkout, confianza, analítica y crecimiento.",
    level: "Diplomado",
    category: "E-Commerce",
    hours: 120,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Diseñar embudos de conversión y operación de tienda/marketplace.",
      "Instrumentar analítica y métricas de negocio.",
      "Aplicar controles de confianza y cumplimiento básico.",
    ],
    moduleTitles: ["Modelo de negocio y catálogo", "Conversión y operación", "Analítica y confianza"],
    status: "catalogo-referencia",
  },
  {
    id: "c6",
    slug: "licenciatura-marketing-digital",
    title: "Licenciatura en Marketing Digital",
    subtitle: "Formación integral (catálogo de referencia)",
    description:
      "Programa integral de marketing digital. Referencia curricular; no constituye oferta escolarizada con RVOE ni título estatal.",
    level: "Licenciatura",
    category: "Marketing Digital",
    hours: 150,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Integrar estrategia, contenidos, datos y operación digital.",
      "Diseñar sistemas de adquisición y retención medibles.",
      "Aplicar marcos éticos y de evidencia en decisiones de marketing.",
    ],
    moduleTitles: ["Fundamentos", "Estrategia y canales", "Datos, ética y proyecto integrador"],
    status: "catalogo-referencia",
  },
  {
    id: "c7",
    slug: "maestria-ia-negocios",
    title: "Maestría en IA y Transformación de Negocios",
    subtitle: "Estrategia, sistemas y gobernanza de IA (catálogo de referencia)",
    description:
      "Programa de posgrado de referencia sobre adopción de IA en negocios, con enfoque en gobernanza, riesgo y valor medible. No constituye título estatal ni RVOE.",
    level: "Maestría",
    category: "Inteligencia Artificial",
    hours: 150,
    instructorName: "Equipo UTAMV",
    instructorTitle: "Facilitación académica UTAMV",
    learningOutcomes: [
      "Evaluar casos de uso de IA con criterios de valor, riesgo y viabilidad.",
      "Diseñar controles de gobernanza y trazabilidad para sistemas de IA.",
      "Conducir transformación digital con métricas y evidencia.",
    ],
    moduleTitles: ["Estrategia de IA", "Arquitectura y datos", "Gobernanza, riesgo y despliegue"],
    status: "catalogo-referencia",
  },
];

export function getUtamvCourse(slug: string): UtamvCourseSummary | undefined {
  return UTAMV_COURSES.find((course) => course.slug === slug);
}

export const UTAMV_PROGRAM_STATS = {
  courseCount: UTAMV_COURSES.length,
  totalHours: UTAMV_COURSES.reduce((sum, course) => sum + course.hours, 0),
  levels: Array.from(new Set(UTAMV_COURSES.map((course) => course.level))),
} as const;
