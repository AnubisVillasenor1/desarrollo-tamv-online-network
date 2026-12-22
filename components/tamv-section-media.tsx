import { Film, Headphones, Image as ImageIcon } from "lucide-react"
import type { Locale } from "@/lib/i18n"
import { SectionAudioGuide } from "@/components/shared/section-audio-guide"
import styles from "./tamv-section-media.module.css"

export type TamvMediaArea =
  | "home"
  | "origins"
  | "atlas"
  | "who-we-are"
  | "architecture"
  | "hcu"
  | "audit"
  | "research"
  | "community"
  | "isabella"
  | "projects"
  | "excellence"
  | "governance"
  | "sources"
  | "researchers"
  | "learning"
  | "guide"
  | "join"
  | "developers"
  | "institutionalization"

type MediaKind = "image" | "video" | "audio"
type MediaSlot = {
  id: string
  kind: MediaKind
  area: TamvMediaArea
  titleEs: string
  titleEn: string
  purposeEs: string
  purposeEn: string
  ratio: string
}

type PublishedAsset = {
  kind: MediaKind
  src?: string
  altEs?: string
  altEn?: string
  sourceUrl: string
  sourceLabelEs: string
  sourceLabelEn: string
  licenseLabelEs?: string
  licenseLabelEn?: string
  embedUrl?: string
  audioSrc?: string
}

// Only assets with a traceable source are published. Unverified screenshots,
// founder portraits and product recordings remain explicitly unpublished.
const publishedAssets: Record<string, PublishedAsset> = {
  "IMG-02": {
    kind: "image",
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/PlazaRealdelMonte.JPG?width=1200",
    altEs: "Plaza principal de Real del Monte, Hidalgo, fotografía de archivo tomada el 14 de septiembre de 2008.",
    altEn: "Main plaza of Real del Monte, Hidalgo, archival photograph taken on 14 September 2008.",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:PlazaRealdelMonte.JPG",
    sourceLabelEs: "Thelmadatter · Wikimedia Commons",
    sourceLabelEn: "Thelmadatter · Wikimedia Commons",
    licenseLabelEs: "Dominio público declarado por la autora",
    licenseLabelEn: "Public domain as declared by the author",
  },
  "IMG-03": {
    kind: "image",
    src: "/visuals/living-memory-atlas.svg",
    altEs: "Ilustración editorial original de archivo cultural, mapas de memoria y registros conectados con procedencia; no representa personas ni una colección documental real.",
    altEn: "Original editorial illustration of cultural archives, memory maps and connected records with provenance; it does not depict people or a real archival collection.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/living-memory-atlas.svg",
    sourceLabelEs: "Ilustración original TAMV · Atlas de memoria viva",
    sourceLabelEn: "Original TAMV illustration · Living Memory Atlas",
  },
  "IMG-04": {
    kind: "image",
    src: "/visuals/tamv-innovation-hub-hero.svg",
    altEs: "Ilustración tecnológica original de TAMV con redes de investigación, gobernanza de IA, seguridad y procedencia digital.",
    altEn: "Original TAMV technology illustration with research networks, AI governance, security and digital provenance.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/tamv-innovation-hub-hero.svg",
    sourceLabelEs: "Ilustración original TAMV · Innovation Hub",
    sourceLabelEn: "Original TAMV illustration · Innovation Hub",
  },
  "IMG-05": {
    kind: "image",
    src: "/visuals/zero-trust-security.svg",
    altEs: "Arquitectura conceptual Zero Trust que separa navegador público, runtime de servidor, bóveda de secretos y APIs externas; no certifica la configuración desplegada.",
    altEn: "Conceptual Zero Trust architecture separating the public browser, server runtime, secrets vault and external APIs; it does not certify deployed configuration.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/zero-trust-security.svg",
    sourceLabelEs: "Diagrama original TAMV · arquitectura conceptual Zero Trust",
    sourceLabelEn: "Original TAMV diagram · conceptual Zero Trust architecture",
  },
  "IMG-07": {
    kind: "image",
    src: "/visuals/cryptographic-provenance.svg",
    altEs: "Cadena conceptual de procedencia: artefacto, hash SHA-512, firma Ed25519, marca temporal y recibo de auditoría.",
    altEn: "Conceptual provenance chain: artifact, SHA-512 digest, Ed25519 signature, timestamp and audit receipt.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/cryptographic-provenance.svg",
    sourceLabelEs: "Diagrama original TAMV · integridad criptográfica",
    sourceLabelEn: "Original TAMV diagram · cryptographic integrity",
  },
  "IMG-08": {
    kind: "image",
    src: "/visuals/open-science-lab.svg",
    altEs: "Flujo conceptual de investigación reproducible con pregunta, método, datos, evidencia, revisión y reutilización.",
    altEn: "Conceptual reproducible research workflow with question, method, data, evidence, review and reuse.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/open-science-lab.svg",
    sourceLabelEs: "Diagrama original TAMV · ciencia abierta",
    sourceLabelEn: "Original TAMV diagram · open science",
  },
  "IMG-09": {
    kind: "image",
    src: "/visuals/creator-community-network.svg",
    altEs: "Ilustración conceptual original de colaboración entre creadores independientes con propósito compartido; no representa miembros reales ni afiliaciones verificadas.",
    altEn: "Original conceptual illustration of independent creators collaborating around a shared purpose; it does not depict real members or verified affiliations.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/creator-community-network.svg",
    sourceLabelEs: "Ilustración original TAMV · Comunidad creadora",
    sourceLabelEn: "Original TAMV illustration · Creator community",
  },
  "IMG-10": {
    kind: "image",
    src: "/visuals/isabella-terminus-concept.svg",
    altEs: "Ilustración conceptual de Isabella Terminus como sistema de conocimiento gobernado; no es una captura del producto ni representa un robot.",
    altEn: "Conceptual illustration of Isabella Terminus as a governed knowledge system; not a product screenshot and does not depict a robot.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/isabella-terminus-concept.svg",
    sourceLabelEs: "Ilustración original TAMV · Isabella Terminus",
    sourceLabelEn: "Original TAMV illustration · Isabella Terminus",
  },
  "IMG-13": {
    kind: "image",
    src: "/visuals/ai-governance-framework.svg",
    altEs: "Marco conceptual de gobernanza de IA que combina identidad, autoridad, política, evidencia, seguridad y supervisión humana.",
    altEn: "Conceptual AI governance framework combining identity, authority, policy, evidence, safety and human oversight.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/ai-governance-framework.svg",
    sourceLabelEs: "Diagrama original TAMV · gobernanza de IA",
    sourceLabelEn: "Original TAMV diagram · AI governance",
  },
  "IMG-15": {
    kind: "image",
    src: "/visuals/persistent-identifiers.svg",
    altEs: "Diagrama conceptual que conecta persona investigadora, organización, obra y versión mediante identificadores persistentes; los registros son ilustrativos.",
    altEn: "Conceptual diagram connecting researcher, organization, work and version through persistent identifiers; records are illustrative.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/persistent-identifiers.svg",
    sourceLabelEs: "Ilustración original TAMV · identificadores persistentes",
    sourceLabelEn: "Original TAMV illustration · persistent identifiers",
  },
  "IMG-16": {
    kind: "image",
    src: "/visuals/learning-pathway.svg",
    altEs: "Ruta de aprendizaje progresivo con orientación, práctica, evidencia y revisión; no representa una certificación.",
    altEn: "Progressive learning path with orientation, practice, evidence and review; it does not represent certification.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/learning-pathway.svg",
    sourceLabelEs: "Diagrama original TAMV · formación digital",
    sourceLabelEn: "Original TAMV diagram · digital learning",
  },
  "IMG-17": {
    kind: "image",
    src: "/visuals/accessibility-by-design.svg",
    altEs: "Modelo conceptual de accesibilidad: estructura semántica, teclado, contraste, texto alternativo y reducción de movimiento.",
    altEn: "Conceptual accessibility model: semantic structure, keyboard, contrast, alt text and reduced motion.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/accessibility-by-design.svg",
    sourceLabelEs: "Diagrama original TAMV · accesibilidad",
    sourceLabelEn: "Original TAMV diagram · accessibility",
  },
  "IMG-18": {
    kind: "image",
    src: "/visuals/collaborator-staging-flow.svg",
    altEs: "Flujo conceptual de colaboración externa con identidad, staging, pull request, revisión de seguridad y migración autorizada.",
    altEn: "Conceptual external-collaboration flow with identity, staging, pull request, security review and authorized migration.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/collaborator-staging-flow.svg",
    sourceLabelEs: "Diagrama original TAMV · colaboración segura",
    sourceLabelEn: "Original TAMV diagram · secure collaboration",
  },
  "IMG-19": {
    kind: "image",
    src: "/visuals/developer-connector-architecture.svg",
    altEs: "Arquitectura conceptual del SDK de conectores con contrato tipado, compuerta de política, adaptador, API y procedencia; no es una captura del repositorio.",
    altEn: "Conceptual connector SDK architecture with typed contract, policy gate, adapter, API and provenance; not a repository screenshot.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/developer-connector-architecture.svg",
    sourceLabelEs: "Diagrama original TAMV · arquitectura de conectores",
    sourceLabelEn: "Original TAMV diagram · connector architecture",
  },
  "IMG-21": {
    kind: "image",
    src: "/visuals/human-oversight-ai.svg",
    altEs: "Modelo conceptual de supervisión humana de IA con revisión, parada segura, reversión y reparación.",
    altEn: "Conceptual AI human-oversight model with review, safe stop, rollback and repair.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/human-oversight-ai.svg",
    sourceLabelEs: "Diagrama original TAMV · supervisión humana",
    sourceLabelEn: "Original TAMV diagram · human oversight",
  },
  "IMG-20": {
    kind: "image",
    src: "/visuals/evidence-gated-roadmap.svg",
    altEs: "Ciclo de madurez que separa propuesto, implementado, probado, desplegado y verificado; cada estado requiere evidencia propia.",
    altEn: "Maturity lifecycle separating proposed, implemented, tested, deployed and verified; each state requires its own evidence.",
    sourceUrl: "https://github.com/OsoPanda1/desarrollo-tamv-online-network/blob/main/public/visuals/evidence-gated-roadmap.svg",
    sourceLabelEs: "Diagrama original TAMV · hoja de ruta basada en evidencia",
    sourceLabelEn: "Original TAMV diagram · evidence-gated roadmap",
  },
  "IMG-11": {
    kind: "image",
    src: "https://commons.wikimedia.org/wiki/Special:FilePath/Street2PlazaRealdelMonte.JPG?width=1200",
    altEs: "Calle de Hidalgo que conduce a la plaza principal de Real del Monte, fotografía de archivo del 14 de septiembre de 2008.",
    altEn: "Hidalgo street leading to the main plaza of Real del Monte, archival photograph dated 14 September 2008.",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Street2PlazaRealdelMonte.JPG",
    sourceLabelEs: "Thelmadatter · Wikimedia Commons",
    sourceLabelEn: "Thelmadatter · Wikimedia Commons",
    licenseLabelEs: "Dominio público declarado por la autora",
    licenseLabelEn: "Public domain as declared by the author",
  },
  "IMG-22": {
    kind: "image",
    src: "/brand/tamv-online-network-banner.webp",
    altEs: "Banner institucional sobre seda blanca. Arriba, el logotipo TAMV con el rótulo Online Network y la leyenda Tecnología Avanzada Mexicana Versátil, flanqueado por las palabras Conocimiento, Innovación y Gobernanza a la izquierda, y Ciencia, Tecnología y Cultura a la derecha. Al centro, un globo azul con puntos luminosos sobre Latinoamérica, con una catedral y un volcán nevado, una brújula y un libro abierto a un lado, y una pirámide mesoamericana con trazos de circuito y libros rotulados Investigación, Desarrollo, Colaboración y Progreso al otro. Abajo, la frase Orgullosamente Latinoamericanos y cinco valores: TAMV Online Network, Verificación total, Red colaborativa, Innovación continua y Soberanía digital.",
    altEn: "Institutional banner on white silk. At the top, the TAMV logo with the Online Network label and the tagline Tecnología Avanzada Mexicana Versátil, flanked by the words Knowledge, Innovation and Governance on the left and Science, Technology and Culture on the right. In the centre, a blue globe with glowing points over Latin America, with a cathedral and a snow-capped volcano, a compass and an open book on one side, and a Mesoamerican pyramid with circuit traces and books labelled Research, Development, Collaboration and Progress on the other. Below, the phrase Proudly Latin American and five values: TAMV Online Network, Total verification, Collaborative network, Continuous innovation and Digital sovereignty.",
    sourceUrl: "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/public/brand/tamv-online-network-banner.webp",
    sourceLabelEs: "Arte de marca TAMV · aportado por el equipo del proyecto",
    sourceLabelEn: "TAMV brand artwork · supplied by the project team",
  },
  "IMG-23": {
    kind: "image",
    src: "/brand/tamv-tecnologia-con-historia.webp",
    altEs: "Cartel con el lema Tecnología con Historia y la frase Pasado que inspira, tecnología que transforma. A la izquierda, un busto clásico con corona de laurel dorada y trazos luminosos de circuito; arriba, el logotipo TAMV; a la derecha, un globo con Latinoamérica iluminada. Al fondo, un pueblo de montaña con iglesias, rotulado Real del Monte, Hidalgo, México, y una fila de figuras luminosas que evolucionan desde un primate hasta una persona frente a una computadora. A la derecha, seis módulos: Isabella AI, LATAMV 2.0, Web3 y Blockchain, DeSci, RDM Digital y Federaciones F1 a F7. Al pie: Investigación, Desarrollo, Educación, Comunidad, Innovación y Sostenibilidad.",
    altEn: "Poster with the motto Tecnología con Historia (Technology with History) and the phrase Pasado que inspira, tecnología que transforma (A past that inspires, technology that transforms). On the left, a classical bust with a golden laurel wreath and glowing circuit traces; at the top, the TAMV logo; on the right, a globe with Latin America lit up. In the background, a mountain town with churches labelled Real del Monte, Hidalgo, México, and a row of glowing figures evolving from a primate to a person at a computer. On the right, six modules: Isabella AI, LATAMV 2.0, Web3 and Blockchain, DeSci, RDM Digital and Federations F1 to F7. At the bottom: Research, Development, Education, Community, Innovation and Sustainability.",
    sourceUrl: "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/public/brand/tamv-tecnologia-con-historia.webp",
    sourceLabelEs: "Arte de marca TAMV · aportado por el equipo del proyecto",
    sourceLabelEn: "TAMV brand artwork · supplied by the project team",
  },
  "IMG-24": {
    kind: "image",
    src: "/brand/tamv-creator-intelligence-skills.webp",
    altEs: "Cartel cuadrado en azul oscuro, plata y dorado. En el centro, un escudo hexagonal con una cabeza de chacal de estilo egipcio dorada a un lado y trazos de circuito azul al otro; debajo, el logotipo TAMV Online Network. El texto principal dice TAMV Creator Intelligence, publicado en skills.sh, con 41 habilidades especializadas, inteligencia artificial gobernada y escrutinio técnico y académico. Al pie, Real del Monte, Hidalgo, México, y la fecha 15 de noviembre de 2026. Las cifras y la fecha son las que declara el cartel.",
    altEn: "Square poster in dark blue, silver and gold. In the centre, a hexagonal shield with a golden Egyptian-style jackal head on one side and blue circuit traces on the other; below it, the TAMV Online Network logo. The main text reads TAMV Creator Intelligence, published on skills.sh, with 41 specialized skills, governed artificial intelligence and technical and academic scrutiny. At the bottom, Real del Monte, Hidalgo, México, and the date 15 November 2026. The figures and the date are those declared by the poster.",
    sourceUrl: "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/public/brand/tamv-creator-intelligence-skills.webp",
    sourceLabelEs: "Arte de marca TAMV · aportado por el equipo del proyecto",
    sourceLabelEn: "TAMV brand artwork · supplied by the project team",
  },
  "IMG-25": {
    kind: "image",
    src: "/brand/tamv-digital-terrarium.webp",
    altEs: "Domo de cristal sobre una base de metal y mármol con luces azules y una placa con el nombre TAMV. Dentro hay un pequeño ecosistema sobre suelo oscuro: árboles bonsái, plantas de hojas blancas y translúcidas, cristales y macetas blancas. Entre las plantas flotan iconos dorados y luminosos de wifi, candado y red, unidos por líneas de luz, y en la parte superior del domo se ve un panel holográfico. Es una ilustración conceptual.",
    altEn: "Glass dome on a metal and marble base with blue lights and a plaque reading TAMV. Inside is a small ecosystem on dark soil: bonsai trees, plants with white and translucent leaves, crystals and white pots. Glowing golden wifi, padlock and network icons float among the plants, joined by lines of light, and a holographic panel is visible at the top of the dome. It is a conceptual illustration.",
    sourceUrl: "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/public/brand/tamv-digital-terrarium.webp",
    sourceLabelEs: "Arte de marca TAMV · aportado por el equipo del proyecto",
    sourceLabelEn: "TAMV brand artwork · supplied by the project team",
  },
  "IMG-26": {
    kind: "image",
    src: "/images/tamv-hypercore-visual.png",
    altEs: "Visual aportado por el proyecto TAMV para la sección Isabella/HyperCore. Recurso gráfico integrado al repositorio; su descripción detallada debe revisarse contra el contexto de uso.",
    altEn: "Project-supplied TAMV visual for the Isabella/HyperCore section. Graphic asset integrated into the repository; detailed description should be reviewed against its usage context.",
    sourceUrl: "https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/blob/main/public/images/tamv-hypercore-visual.png",
    sourceLabelEs: "Recurso visual TAMV · aportado por el proyecto",
    sourceLabelEn: "TAMV visual asset · supplied by the project",
  },
  "VID-10": {
    kind: "video",
    embedUrl: "https://www.youtube-nocookie.com/embed/n31wbn6skew?rel=0",
    sourceUrl: "https://www.youtube.com/watch?v=n31wbn6skew",
    sourceLabelEs: "Canal Once · Viajar para contar: Real del Monte, Hidalgo",
    sourceLabelEn: "Canal Once · Viajar para contar: Real del Monte, Hidalgo",
  },
}

const areaLabels: Record<TamvMediaArea, { es: string; en: string }> = {
  home: { es: "Presentación institucional", en: "Institutional introduction" },
  origins: { es: "Orígenes y autoría", en: "Origins and authorship" },
  atlas: { es: "Atlas visual y territorio", en: "Visual atlas and territory" },
  "who-we-are": { es: "Identidad, propósito y memoria viva", en: "Identity, purpose and living memory" },
  architecture: { es: "Arquitectura y madurez", en: "Architecture and maturity" },
  hcu: { es: "Observatorio HCU", en: "HCU Observatory" },
  audit: { es: "Evidencia y auditoría", en: "Evidence and audit" },
  research: { es: "Investigación abierta", en: "Open research" },
  community: { es: "Comunidad creadora", en: "Creator community" },
  isabella: { es: "Isabella AI", en: "Isabella AI" },
  projects: { es: "Proyectos y RDM Digital", en: "Projects and RDM Digital" },
  excellence: { es: "Método 4L y excelencia", en: "4L Method and excellence" },
  governance: { es: "Gobernanza y transparencia", en: "Governance and transparency" },
  sources: { es: "Fuentes, procedencia y TPVA", en: "Sources, provenance and TPVA" },
  researchers: { es: "Identificadores y perfiles de investigación", en: "Researcher identifiers and profiles" },
  learning: { es: "Formación digital", en: "Digital learning" },
  guide: { es: "Experiencia accesible y orientación", en: "Accessible experience and guidance" },
  join: { es: "Colaboración latinoamericana", en: "Latin American collaboration" },
  developers: { es: "Documentación y código", en: "Documentation and code" },
  institutionalization: { es: "Visión, institucionalización e hitos", en: "Vision, institutionalization and milestones" },
}

const slots: MediaSlot[] = [
  { id: "IMG-01", kind: "image", area: "origins", titleEs: "Orígenes de TAMV", titleEn: "TAMV origins", purposeEs: "Retrato editorial del origen del proyecto y su autoría, con consentimiento y contexto.", purposeEn: "Editorial image documenting the project's origins and authorship, with consent and context.", ratio: "16 / 9" },
  { id: "IMG-02", kind: "image", area: "atlas", titleEs: "Real del Monte, Hidalgo", titleEn: "Real del Monte, Hidalgo", purposeEs: "Fotografía de archivo de la plaza principal; no representa necesariamente las condiciones actuales.", purposeEn: "Archival photograph of the main plaza; it does not necessarily represent current conditions.", ratio: "16 / 9" },
  { id: "IMG-03", kind: "image", area: "who-we-are", titleEs: "Memoria viva", titleEn: "Living memory", purposeEs: "Archivo cultural con procedencia y consentimiento cuando aplique.", purposeEn: "Cultural archive with provenance and consent where applicable.", ratio: "4 / 5" },
  { id: "IMG-04", kind: "image", area: "home", titleEs: "Banner institucional TAMV", titleEn: "TAMV institutional banner", purposeEs: "Activo gráfico institucional; no se presenta como captura de la aplicación.", purposeEn: "Institutional graphic asset; not presented as an application screenshot.", ratio: "16 / 9" },
  { id: "IMG-05", kind: "image", area: "architecture", titleEs: "Límites de confianza y secretos", titleEn: "Trust boundaries and secrets", purposeEs: "Diagrama conceptual de seguridad; no constituye una auditoría ni prueba de la configuración de producción.", purposeEn: "Conceptual security diagram; it is not an audit or proof of production configuration.", ratio: "16 / 9" },
  { id: "IMG-06", kind: "image", area: "hcu", titleEs: "Atlas HCU", titleEn: "HCU Atlas", purposeEs: "Visualización real del grafo, con nota de fuente y limitaciones.", purposeEn: "Actual graph visualization with source and limitation notes.", ratio: "16 / 9" },
  { id: "IMG-07", kind: "image", area: "sources", titleEs: "Procedencia de evidencia", titleEn: "Evidence provenance", purposeEs: "Diagrama del recorrido de un artefacto y su recibo.", purposeEn: "Diagram showing an artifact's provenance and receipt.", ratio: "16 / 9" },
  { id: "IMG-08", kind: "image", area: "research", titleEs: "Investigación abierta", titleEn: "Open research", purposeEs: "Diagrama conceptual de investigación reproducible; no es una ficha ni una captura de datos reales.", purposeEn: "Conceptual open and reproducible research diagram; not a product record or screenshot.", ratio: "4 / 3" },
  { id: "IMG-09", kind: "image", area: "community", titleEs: "Comunidad creadora", titleEn: "Creator community", purposeEs: "Fotografía autorizada de colaboración, sin sugerir afiliaciones inexistentes.", purposeEn: "Authorized collaboration photo without implying nonexistent affiliations.", ratio: "4 / 3" },
  { id: "IMG-10", kind: "image", area: "isabella", titleEs: "Isabella AI", titleEn: "Isabella AI", purposeEs: "Imagen de producto rotulada como captura o concepto, según corresponda.", purposeEn: "Product image labeled as a screenshot or concept, as appropriate.", ratio: "4 / 3" },
  { id: "IMG-11", kind: "image", area: "projects", titleEs: "Calles de Real del Monte", titleEn: "Streets of Real del Monte", purposeEs: "Fotografía de archivo del acceso a la plaza; imagen territorial de referencia, no una captura de RDM Digital.", purposeEn: "Archival photograph of the street leading to the plaza; a territorial reference, not a screenshot of RDM Digital.", ratio: "4 / 3" },
  { id: "IMG-12", kind: "image", area: "excellence", titleEs: "Método 4L", titleEn: "4L Method", purposeEs: "Infografía del método, citando la versión fuente; un diagrama genérico no sustituye la infografía del Método 4L.", purposeEn: "Method infographic citing its source version.", ratio: "4 / 3" },
  { id: "IMG-13", kind: "image", area: "governance", titleEs: "Gobernanza y transparencia", titleEn: "Governance and transparency", purposeEs: "Matriz de responsabilidades con fecha de revisión.", purposeEn: "Responsibility matrix with review date.", ratio: "4 / 3" },
  { id: "IMG-14", kind: "image", area: "audit", titleEs: "Verificación TPVA", titleEn: "TPVA verification", purposeEs: "Captura de verificación real pendiente; no representa un resultado TPVA real ni un recibo firmado hasta publicar una captura verificada.", purposeEn: "Verified TPVA screenshot pending; never fabricate statuses or results.", ratio: "16 / 9" },
  { id: "IMG-15", kind: "image", area: "researchers", titleEs: "Identificadores persistentes", titleEn: "Persistent identifiers", purposeEs: "Esquema de relaciones entre persona, organización, obra y versión; no representa registros ORCID reales.", purposeEn: "Diagram connecting person, organization, work and version.", ratio: "4 / 3" },
  { id: "IMG-16", kind: "image", area: "learning", titleEs: "Ruta de aprendizaje progresivo", titleEn: "Progressive learning pathway", purposeEs: "Diagrama original que explica orientación, práctica, evidencia y revisión; no implica certificación.", purposeEn: "Original diagram explaining orientation, practice, evidence and review; it does not imply certification.", ratio: "4 / 3" },
  { id: "IMG-17", kind: "image", area: "guide", titleEs: "Accesibilidad por diseño", titleEn: "Accessibility by design", purposeEs: "Modelo conceptual de estructura semántica, teclado, contraste, texto alternativo y reducción de movimiento.", purposeEn: "Conceptual model for semantic structure, keyboard, contrast, alt text and reduced motion.", ratio: "4 / 3" },
  { id: "IMG-18", kind: "image", area: "join", titleEs: "Colaboración externa segura", titleEn: "Secure external collaboration", purposeEs: "Flujo de contribución por staging, pull request, revisión de seguridad y migración autorizada.", purposeEn: "Contribution flow through staging, pull request, security review and authorized migration.", ratio: "4 / 3" },
  { id: "IMG-19", kind: "image", area: "developers", titleEs: "Arquitectura de conectores", titleEn: "Connector architecture", purposeEs: "Contrato tipado, compuerta de política, adaptadores, APIs y procedencia; no es una captura del repositorio.", purposeEn: "Typed contract, policy gate, adapters, APIs and provenance; not a repository screenshot.", ratio: "16 / 9" },
  { id: "IMG-20", kind: "image", area: "institutionalization", titleEs: "Hoja de ruta basada en evidencia", titleEn: "Evidence-gated roadmap", purposeEs: "Distingue propuesto, implementado, probado, desplegado y verificado; no se avanza de estado sin evidencia.", purposeEn: "Separates proposed, implemented, tested, deployed and verified; states do not advance without evidence.", ratio: "16 / 9" },

  { id: "AUD-01", kind: "audio", area: "who-we-are", titleEs: "Ecos de Real del Monte · podcast comunitario", titleEn: "Echoes of Real del Monte · community podcast", purposeEs: "Reproductor de audio accesible para episodios publicados con autorización, créditos y transcripción; permanece pendiente hasta disponer de un archivo o feed oficial verificable.", purposeEn: "Accessible audio player for authorized episodes with credits and transcript; remains pending until a verifiable official file or feed is available.", ratio: "16 / 9" },

  { id: "IMG-21", kind: "image", area: "isabella", titleEs: "Supervisión humana para Isabella", titleEn: "Human oversight for Isabella", purposeEs: "Diagrama conceptual de supervisión humana aplicable a Isabella; no es una captura del producto.", purposeEn: "Conceptual human-oversight diagram relevant to Isabella; it is not a product screenshot.", ratio: "4 / 3" },
  { id: "IMG-26", kind: "image", area: "isabella", titleEs: "HyperCore Turbo en Isabella", titleEn: "HyperCore Turbo in Isabella", purposeEs: "Visual del preflight determinista HyperCore integrado a Isabella; recurso gráfico aportado por el proyecto, no captura de producción.", purposeEn: "Visual for the deterministic HyperCore preflight integrated with Isabella; project-supplied graphic asset, not a production screenshot.", ratio: "16 / 9" },

  { id: "IMG-22", kind: "image", area: "who-we-are", titleEs: "TAMV Online Network · Tecnología Avanzada Mexicana Versátil", titleEn: "TAMV Online Network · Versatile Advanced Mexican Technology", purposeEs: "Banner institucional de marca aportado por el equipo del proyecto; es una ilustración, no una captura de la aplicación.", purposeEn: "Institutional brand banner supplied by the project team; it is an illustration, not an application screenshot.", ratio: "16 / 9" },
  { id: "IMG-23", kind: "image", area: "origins", titleEs: "Tecnología con historia", titleEn: "Technology with history", purposeEs: "Cartel de marca aportado por el equipo del proyecto que une el territorio de Real del Monte con la evolución tecnológica; es una ilustración, no un registro documental.", purposeEn: "Brand poster supplied by the project team that joins the Real del Monte territory with technological evolution; it is an illustration, not a documentary record.", ratio: "16 / 9" },
  { id: "IMG-24", kind: "image", area: "audit", titleEs: "TAMV Creator Intelligence en skills.sh", titleEn: "TAMV Creator Intelligence on skills.sh", purposeEs: "Cartel promocional aportado por el equipo del proyecto. Las cifras y la fecha que muestra son las que declara el cartel; esta página no las verifica.", purposeEn: "Promotional poster supplied by the project team. The figures and date it shows are the ones the poster declares; this page does not verify them.", ratio: "1 / 1" },
  { id: "IMG-25", kind: "image", area: "architecture", titleEs: "Ecosistema digital protegido", titleEn: "Protected digital ecosystem", purposeEs: "Ilustración conceptual de marca aportada por el equipo del proyecto; representa un ecosistema conectado y contenido, no una arquitectura desplegada.", purposeEn: "Conceptual brand illustration supplied by the project team; it represents a connected, contained ecosystem, not a deployed architecture.", ratio: "1 / 1" },
  { id: "VID-01", kind: "video", area: "home", titleEs: "Presentación institucional", titleEn: "Institutional introduction", purposeEs: "Video principal de 60–120 s; subtítulos ES/EN y transcripción.", purposeEn: "60–120 s main video; ES/EN captions and transcript.", ratio: "16 / 9" },
  { id: "VID-02", kind: "video", area: "origins", titleEs: "La historia de los orígenes", titleEn: "The origins story", purposeEs: "Relato de autoría y motivación, con fechas y contexto comprobables.", purposeEn: "Authorship and motivation story with checkable dates and context.", ratio: "16 / 9" },
  { id: "VID-03", kind: "video", area: "atlas", titleEs: "Recorrido por Living Atlas", titleEn: "Living Atlas walkthrough", purposeEs: "Demostración grabada de funciones realmente disponibles.", purposeEn: "Recorded demonstration of features that are actually available.", ratio: "16 / 9" },
  { id: "VID-04", kind: "video", area: "guide", titleEs: "Cómo navegar TAMV", titleEn: "How to navigate TAMV", purposeEs: "Tutorial inicial con pasos, subtítulos y transcripción.", purposeEn: "Beginner tutorial with steps, captions and transcript.", ratio: "16 / 9" },
  { id: "VID-05", kind: "video", area: "research", titleEs: "Investigación y fuentes", titleEn: "Research and sources", purposeEs: "Cómo seguir citas, DOI y procedencia bibliográfica.", purposeEn: "How to follow citations, DOIs and bibliographic provenance.", ratio: "16 / 9" },
  { id: "VID-06", kind: "video", area: "audit", titleEs: "Cómo leer un recibo TPVA", titleEn: "How to read a TPVA receipt", purposeEs: "Explicar hash, firma, alcance y límites sin prometer certificación.", purposeEn: "Explain hash, signature, scope and limits without promising certification.", ratio: "16 / 9" },
  { id: "VID-07", kind: "video", area: "hcu", titleEs: "Observatorio HCU", titleEn: "HCU Observatory", purposeEs: "Demostración del grafo con explicación de sus límites analíticos.", purposeEn: "Graph walkthrough explaining analytical limitations.", ratio: "16 / 9" },
  { id: "VID-08", kind: "video", area: "isabella", titleEs: "Isabella AI: guía de uso", titleEn: "Isabella AI: user guide", purposeEs: "Casos permitidos, límites, privacidad y supervisión humana.", purposeEn: "Supported use cases, limits, privacy and human oversight.", ratio: "16 / 9" },
  { id: "VID-09", kind: "video", area: "governance", titleEs: "Gobernanza comunitaria", titleEn: "Community governance", purposeEs: "Explicar decisiones, participación, apelaciones y transparencia.", purposeEn: "Explain decisions, participation, appeals and transparency.", ratio: "16 / 9" },
  { id: "VID-10", kind: "video", area: "projects", titleEs: "Real del Monte: historia y territorio", titleEn: "Real del Monte: history and territory", purposeEs: "Video de contexto territorial producido por Canal Once; es una fuente externa y no una producción de TAMV ni una demostración de RDM Digital.", purposeEn: "Territorial-context video produced by Canal Once; it is an external source, not a TAMV production or an RDM Digital demonstration.", ratio: "16 / 9" },
  { id: "VID-11", kind: "video", area: "join", titleEs: "Cómo contribuir", titleEn: "How to contribute", purposeEs: "Flujo real para proponer, revisar y documentar contribuciones.", purposeEn: "Real workflow to propose, review and document contributions.", ratio: "16 / 9" },
  { id: "VID-12", kind: "video", area: "institutionalization", titleEs: "Hoja de ruta y transparencia", titleEn: "Roadmap and transparency", purposeEs: "Estado actual, tareas pendientes, financiación y próximos hitos.", purposeEn: "Current status, pending work, funding and next milestones.", ratio: "16 / 9" },
]

export function TamvSectionMedia({ area, locale = "es" }: { area: TamvMediaArea; locale?: Locale }) {
  const en = locale === "en"
  const areaLabel = areaLabels[area]
  const scopedSlots = slots.filter((slot) => slot.area === area)
  if (scopedSlots.length === 0) return null

  return (
    <section className={styles.section} aria-labelledby={`section-media-title-${area}`} lang={locale} data-media-area={area}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>{en ? "CONTEXTUAL MEDIA" : "RECURSOS VISUALES CONTEXTUALES"}</p>
            <h2 id={`section-media-title-${area}`}>{en ? `Visual resources · ${areaLabel.en}` : `Recursos visuales · ${areaLabel.es}`}</h2>
            <p className={styles.description}>
              {en
                ? "Verified assets appear beside the topic they support. Unavailable recordings and screenshots remain marked as pending rather than being represented as real."
                : "Los activos verificables aparecen junto al tema que ilustran. Las grabaciones y capturas que no existen o no están verificadas permanecen marcadas como pendientes."}
            </p>
          </div>
          <span className={styles.count}>{String(scopedSlots.filter((slot) => publishedAssets[slot.id]).length).padStart(2, "0")} / {String(scopedSlots.length).padStart(2, "0")} {en ? "published" : "publicados"}</span>
        </header>

        <div className={styles.grid} data-count={scopedSlots.length}>
          {scopedSlots.map((slot, index) => {
            const title = en ? slot.titleEn : slot.titleEs
            const purpose = en ? slot.purposeEn : slot.purposeEs
            const asset = publishedAssets[slot.id]
            const isVideo = slot.kind === "video"
            const isAudio = slot.kind === "audio"
            const kindLabel = asset ? (isVideo ? (en ? "EXTERNAL VIDEO" : "VIDEO EXTERNO") : isAudio ? (en ? "PUBLISHED AUDIO" : "AUDIO PUBLICADO") : (en ? "PUBLISHED IMAGE" : "IMAGEN PUBLICADA")) : (isVideo ? (en ? "VIDEO · PENDING" : "VIDEO · PENDIENTE") : isAudio ? (en ? "AUDIO · PENDING" : "AUDIO · PENDIENTE") : (en ? "IMAGE · PENDING" : "IMAGEN · PENDIENTE"))
            return (
              <article className={styles.card} key={slot.id} data-kind={slot.kind} data-published={asset ? "true" : "false"}>
                {asset?.kind === "audio" && asset.audioSrc ? (
                  <div className={styles.mediaFrame} style={{ aspectRatio: slot.ratio, display: "flex", alignItems: "center", justifyContent: "center", padding: "1.25rem" }}>
                    <audio controls preload="none" aria-label={title} style={{ width: "100%" }}>
                      <source src={asset.audioSrc} />
                      {en ? "Your browser does not support audio playback." : "Tu navegador no admite la reproducción de audio."}
                    </audio>
                    <span className={styles.slotId}>{slot.id}</span>
                    <span className={styles.slotStatus}>{kindLabel}</span>
                  </div>
                ) : asset?.kind === "video" && asset.embedUrl ? (
                  <div className={styles.videoFrame} style={{ aspectRatio: slot.ratio }}>
                    <iframe
                      src={asset.embedUrl}
                      title={title}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                ) : asset?.kind === "image" && asset.src ? (
                  <figure className={styles.mediaFigure}>
                    <div className={styles.mediaFrame} style={{ aspectRatio: slot.ratio }}>
                      <img
                        src={asset.src}
                        alt={en ? asset.altEn ?? title : asset.altEs ?? title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy={asset.src.startsWith("https://") ? "no-referrer" : undefined}
                      />
                      <span className={styles.slotId}>{slot.id}</span>
                      <span className={styles.slotStatus}>{kindLabel}</span>
                    </div>
                    <figcaption className={styles.mediaCredit}>
                      <a href={asset.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {en ? asset.sourceLabelEn : asset.sourceLabelEs}
                      </a>
                      {asset.licenseLabelEs && <span>{en ? asset.licenseLabelEn : asset.licenseLabelEs}</span>}
                    </figcaption>
                    <div className={styles.mediaAudio}>
                      <SectionAudioGuide
                        variant="image"
                        title={title}
                        description={en ? asset.altEn ?? title : asset.altEs ?? title}
                        locale={locale}
                      />
                    </div>
                  </figure>
                ) : (
                  <div
                    className={styles.placeholder}
                    style={{ aspectRatio: slot.ratio }}
                    role="img"
                    aria-label={en
                      ? `${slot.id}, reserved ${slot.kind} slot for ${title}. Not published yet.`
                      : `${slot.id}, espacio reservado para ${isVideo ? "video" : isAudio ? "audio" : "imagen"} de ${title}. Pendiente de publicación.`}
                  >
                    <span className={styles.slotId}>{slot.id}</span>
                    <span className={styles.slotStatus}>{kindLabel}</span>
                    <span className={styles.iconFrame} aria-hidden="true">
                      {isVideo ? <Film size={26} strokeWidth={1.45} /> : isAudio ? <Headphones size={26} strokeWidth={1.45} /> : <ImageIcon size={26} strokeWidth={1.45} />}
                    </span>
                    <span className={styles.placeholderTitle}>{isVideo ? (en ? "Video not yet verified" : "Video aún no verificado") : isAudio ? (en ? "Audio not yet verified" : "Audio aún no verificado") : (en ? "Image not yet verified" : "Imagen aún no verificada")}</span>
                    <span className={styles.placeholderHint}>{en ? "Source, rights and accessibility review required" : "Requiere fuente, derechos y revisión de accesibilidad"}</span>
                  </div>
                )}
                <div className={styles.caption}>
                  <div className={styles.captionHeading}>
                    <span className={styles.index}>{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <h3>{title}</h3>
                      <p className={styles.purpose}>{purpose}</p>
                    </div>
                  </div>
                  <p className={styles.publicationNote}>
                    {asset?.kind === "audio" ? (
                      <>{en ? "Published audio · source:" : "Audio publicado · fuente:"} <a href={asset.sourceUrl} target="_blank" rel="noopener noreferrer">{en ? asset.sourceLabelEn : asset.sourceLabelEs}</a></>
                    ) : asset?.kind === "video" ? (
                      <>{en ? "External video · source:" : "Video externo · fuente:"} <a href={asset.sourceUrl} target="_blank" rel="noopener noreferrer">{en ? asset.sourceLabelEn : asset.sourceLabelEs}</a></>
                    ) : asset ? (
                      en ? "Source linked · attribution shown above" : "Fuente enlazada · atribución visible arriba"
                    ) : (
                      en ? "Editorial status: pending asset and rights review" : "Estado editorial: recurso pendiente y revisión de derechos"
                    )}
                  </p>
                </div>
              </article>
            )
          })}
        </div>

        <p className={styles.footerNote}>
          {en
            ? "Before publication: confirm source and license, record credits and date, add reviewed alt text for images, and provide captions plus a transcript for video."
            : "Antes de publicar: confirmar fuente y licencia, registrar créditos y fecha, revisar el texto alternativo de imágenes y proporcionar subtítulos y transcripción para los videos."}
        </p>
      </div>
    </section>
  )
}
