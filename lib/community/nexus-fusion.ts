/**
 * Fusión Nexus — adaptación de `OsoPanda1/metaversotamv4` (Dreamspace Nexus,
 * HEAD c069279) al área de comunidad/foro de METAVERSO TAMV.
 *
 * Procedencia verificada en `source-provenance.md` del repo fuente: material
 * proporcionado por Anubis Villaseñor, arquitecto Edwin Oswaldo Castillo
 * Trejo; las pantallas de Banco, Universidad, Marketplace y BookPI son
 * demostraciones, no servicios financieros ni certificación activa. Por eso
 * cada módulo declara estado y pendiente honestos: nada aquí afirma
 * despliegue, presencia multiusuario, pagos ni certificación.
 *
 * No se copió código TanStack/Supabase ni activos con URL externa de Lovable:
 * se adaptaron registro de módulos, federaciones RDM, canon y espacios
 * DreamSpaces a datos tipados del stack destino. El muro social de la fuente
 * (social_posts/post_likes en Supabase) se sustituye por el foro persistente
 * ya existente (`/foro`, Better Auth + PostgreSQL), no por una tabla paralela.
 */

export const NEXUS_PROVENANCE = Object.freeze({
  sourceRepo: "OsoPanda1/metaversotamv4",
  sourceHead: "c069279",
  sourceName: "Dreamspace Nexus",
  adaptedAt: "2026-12-24",
  method:
    "Adaptación de datos y conceptos al stack destino (Next.js, Better Auth, Drizzle/PostgreSQL); sin copia de código TanStack/Supabase ni de activos alojados por Lovable.",
  limits:
    "Banco, Universidad, Marketplace y BookPI de la fuente son demostraciones declaradas; no son servicios financieros, certificación ni presencia multiusuario operativa.",
});

export type NexusModuleState = "parcial" | "declarado";

export interface NexusModule {
  id: string;
  name: string;
  source: string;
  category: string;
  detail: string;
  capability: string;
  pending: string;
  state: NexusModuleState;
  /** Ruta real del destino donde la capacidad vive o se discute. */
  href: string;
}

export const NEXUS_CATEGORIES: readonly string[] = Object.freeze([
  "Todo",
  "Crear",
  "Mundos",
  "Música",
  "Diseño",
  "Comunidad",
]);

export const NEXUS_MODULES: readonly NexusModule[] = Object.freeze([
  { id: "nextgen", name: "TAMV Nextgen", source: "tamv nextgen latam", category: "Mundos", detail: "Diseña tu próximo DreamSpace", capability: "Editor de mundos y escena 3D compartida", pending: "Presencia multiusuario y seguridad externa", state: "declarado", href: "/multiverso" },
  { id: "creators", name: "Creator Intelligence", source: "TAMV Creator Intelligence", category: "Crear", detail: "De una idea a contenido memorable", capability: "Brief, revisión IA autorizada y biblioteca de versiones", pending: "Publicación en redes, cobros, agentes y API externas", state: "parcial", href: "/comunidad/proponer" },
  { id: "music", name: "KAOS · Música", source: "Música con IA", category: "Música", detail: "Tu sonido. Tu universo.", capability: "Brief musical, letras, análisis PCM y síntesis local", pending: "Generación musical y voz neural", state: "parcial", href: "/foro" },
  { id: "cosmic", name: "Cosmic Core", source: "TAMV Cosmic Core", category: "Mundos", detail: "La integridad detrás de tu creación", capability: "Historial real de cambios y restauración de versiones", pending: "Defensas autónomas, HSM, réplicas y monitoreo externo", state: "declarado", href: "/gobernanza" },
  { id: "genesis", name: "Genesis", source: "Genesis Orchestrator", category: "Crear", detail: "Coordina el nacimiento de tu proyecto", capability: "Pipeline local de validación, huella y archivo", pending: "Nodos remotos y telemetría de infraestructura", state: "parcial", href: "/proyectos" },
  { id: "sovereign", name: "Sovereign Union", source: "Sovereign Union", category: "Comunidad", detail: "Conecta con quienes crean como tú", capability: "Muro público y favoritos personales con cuentas reales, hoy sobre el foro persistente TAMV", pending: "Mensajería, economía MSR y cursos completos", state: "parcial", href: "/foro" },
  { id: "ink", name: "Ink Flow", source: "Ink Flow Studio", category: "Diseño", detail: "La piel también es un lienzo", capability: "Galería fuente y proyectos de diseño privados", pending: "Reservas, depósitos y matching especializado", state: "declarado", href: "/marketplace" },
  { id: "audit", name: "Isabella · Evidencia", source: "Isabella Audit", category: "Crear", detail: "Cada cambio deja una huella", capability: "Revisión de evidencias con recibo y procedencia", pending: "Certificación externa y validación institucional", state: "parcial", href: "/isabella" },
  { id: "territory", name: "Real del Monte", source: "Real del Monte Twin", category: "Mundos", detail: "Explora el origen. Crea su futuro.", capability: "POIs, rutas culturales y cartografía interactiva del Nodo Cero", pending: "Comercios, noticias, eventos, transporte y foro vivos del territorio", state: "parcial", href: "/hcu" },
  { id: "papercraft", name: "Papercraft Legacy", source: "Papercraft Legacy", category: "Diseño", detail: "Mundos que puedes sostener", capability: "Colecciones, ficha de piezas e instrucciones fuente", pending: "Moldes originales, licencias y venta de ediciones", state: "declarado", href: "/marketplace" },
  { id: "design", name: "Alamexa Atlas", source: "Alamexa Design Atlas", category: "Diseño", detail: "Tu próximo objeto extraordinario", capability: "Brief de producto y selección creativa privada", pending: "Catálogo vivo, carrito, pedidos, stock y pagos", state: "declarado", href: "/marketplace" },
]);

export interface NexusFederation {
  id: string;
  name: string;
  motto: string;
  description: string;
  modules: readonly string[];
}

/** Las 7 federaciones RDM de la fuente, alineadas con el modelo heptafederado. */
export const NEXUS_FEDERATIONS: readonly NexusFederation[] = Object.freeze([
  { id: "educativa", name: "Federación Educativa TAMV", motto: "El conocimiento como soberanía", description: "UTAMV como academia y red de ciencia abierta; currículo descolonizado y pedagogía minera.", modules: ["Academia UTAMV", "Currículo descolonizado", "Pedagogía minera", "Bilingüe otomí-español"] },
  { id: "cultural", name: "Federación Cultural TAMV", motto: "Memoria que no se extrae", description: "Custodia del patrimonio cornish-mexicano, archivo oral y lenguas originarias.", modules: ["Archivo patrimonial", "Festival del Paste", "Lenguas originarias", "Memoria temporal"] },
  { id: "economica", name: "Federación Económica TAMV", motto: "Riqueza local, circulación local", description: "Comercio federado y comunalidad cooperativa; monetización gated hasta proveedor y revisión jurídica/fiscal.", modules: ["Comercios federados", "Cooperativas", "Marketplace gated"] },
  { id: "tecnologica", name: "Federación Tecnológica TAMV", motto: "Código que no coloniza", description: "Kernel TAMV, Isabella y soberanía algorítmica con evidencia verificable.", modules: ["Kernel TAMV", "Isabella", "Infraestructura soberana"] },
  { id: "salud", name: "Federación de Salud TAMV", motto: "Cuerpo territorio, territorio cuerpo", description: "Herbolaria, medicina mestiza y salud mental comunitaria.", modules: ["Herbolaria otomí", "Medicina mestiza", "Salud mental comunitaria"] },
  { id: "comunicacion", name: "Federación de Comunicación TAMV", motto: "La narrativa propia", description: "Prensa soberana, foro comunitario y broadcast con recibo.", modules: ["Foro comunitario", "Prensa soberana", "TAMV Online Network"] },
  { id: "gubernamental", name: "Federación Gubernamental TAMV", motto: "Asamblea, no representación", description: "Consejo del Nodo Cero y asambleas federadas con moderación fail-closed.", modules: ["Consejo Nodo Cero", "Asambleas federadas", "Moderación auditable"] },
]);

export const NEXUS_CANON = Object.freeze({
  lema: "Mientras existan ojos que sueñen y manos que construyan, TAMV vivirá.",
  layers: Object.freeze([
    "Declaración de Naturaleza",
    "Identidad y Horizonte",
    "Patrimonio Canónico",
    "Topología Operativa",
  ]),
  note: "Canon MD-X4 de la fuente citado como texto fundacional; no sustituye la taxonomía canónica vigente ni prueba capacidad operativa.",
});

export interface NexusSpace {
  id: string;
  title: string;
  description: string;
  state: NexusModuleState;
  pending: string;
}

/** DreamSpaces de la fuente sin participantes inventados: presencia no operativa. */
export const NEXUS_SPACES: readonly NexusSpace[] = Object.freeze([
  { id: "concert", title: "Concierto Sensorial", description: "Experiencia musical inmersiva con audio binaural.", state: "declarado", pending: "Streaming y presencia multiusuario verificados" },
  { id: "meditation", title: "Sala de Meditación", description: "Espacio de relajación con frecuencias y audio local.", state: "declarado", pending: "Sesiones en vivo moderadas" },
  { id: "social", title: "Plaza Social", description: "Encuentro comunitario; hoy la conversación real vive en el foro persistente.", state: "parcial", pending: "Avatares y multi-presencia XR" },
  { id: "podcast", title: "Studio Podcast", description: "Grabación y streaming comunitario con recibo de publicación.", state: "declarado", pending: "Grabación, streaming y derechos de emisión" },
]);

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function filterNexusModules(
  modules: readonly NexusModule[],
  options: { category?: string; query?: string } = {},
): NexusModule[] {
  const category = options.category?.trim();
  const query = options.query ? normalize(options.query.trim()) : "";
  return modules.filter((module) => {
    if (category && category !== "Todo" && module.category !== category) return false;
    if (!query) return true;
    const haystack = normalize(
      [module.name, module.source, module.category, module.detail, module.capability, module.pending].join(" "),
    );
    return query.split(/\s+/).every((term) => haystack.includes(term));
  });
}

export function nexusSummary() {
  return {
    modules: NEXUS_MODULES.length,
    parcial: NEXUS_MODULES.filter((m) => m.state === "parcial").length,
    declarado: NEXUS_MODULES.filter((m) => m.state === "declarado").length,
    federations: NEXUS_FEDERATIONS.length,
    spaces: NEXUS_SPACES.length,
    categories: NEXUS_CATEGORIES.length - 1,
  };
}

/** Invariantes de honestidad: ids únicos, rutas internas, pendientes explícitos. */
export function validateNexusFusion(): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const module of NEXUS_MODULES) {
    if (ids.has(module.id)) errors.push(`módulo duplicado: ${module.id}`);
    ids.add(module.id);
    if (!NEXUS_CATEGORIES.includes(module.category)) errors.push(`categoría desconocida: ${module.id}`);
    if (!module.href.startsWith("/")) errors.push(`ruta no interna: ${module.id}`);
    if (!module.pending.trim()) errors.push(`sin pendiente honesto: ${module.id}`);
  }
  if (NEXUS_FEDERATIONS.length !== 7) errors.push("deben ser exactamente 7 federaciones");
  return errors;
}
