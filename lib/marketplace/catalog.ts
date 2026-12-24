/**
 * Catálogo tipado del marketplace TAMV: una sola fuente para la UI pública,
 * los tests de integridad y cualquier consumidor futuro.
 *
 * Fuentes trazables (ninguna ficha se inventa aquí):
 *  - Skills de creador: `generated-inventory.json`, generado desde
 *    `.agents/skills` + `.claude/skills` deduplicadas por
 *    `scripts/generate-marketplace-inventory.mjs`.
 *  - Skills nativas ejecutables: registro real de `lib/skills`.
 *  - Tools/extensiones/skills Isabella: `services/isabella` (catálogo
 *    declarativo; catalogar no instala ni ejecuta).
 *  - APIs: grupos de rutas reales `app/api/**` del inventario generado,
 *    más los grupos declarados de Isabella.
 *  - Programas/servicios: fichas curadas con ruta de evidencia en el repo.
 *  - Precios: SOLO los definidos en `lib/billing/catalog.ts` (niveles USD) y
 *    `lib/billing/plans.ts` (membresías MXN). Todo lo demás queda como
 *    «precio por definir por Edwin»; nunca se inventa un importe.
 *
 * Estados verificados (qué significa cada uno, sin inflar):
 *  - `funcional`: código ejecutable en el repo con contrato y tests.
 *  - `parcial`: existe en el repo, pero despliegue/disponibilidad o alguna
 *    capacidad no están verificados o están incompletos.
 *  - `fail-closed`: bloqueado por diseño hasta cumplir condiciones
 *    (proveedor, secretos, capacidades headline, términos). No vende.
 *  - `declarado`: solo catalogado/documentado; sin ejecución verificada.
 *
 * Monetización creadora: reparto declarado 75 % creador / 25 % TAMV sobre la
 * base neta contractual (`lib/licensing/monetization.ts`), sujeto a revisión
 * jurídica y fiscal y a términos aceptados. Checkout y liquidaciones siguen
 * gated fail-closed: este catálogo no cobra ni liquida nada.
 */
import inventory from "./generated-inventory.json" with { type: "json" }
import { formatUsd, tierDeliversHeadline, TIERS } from "../billing/catalog.ts"
import { isMembershipCheckoutAvailable, MEMBERSHIP_PLANS } from "../billing/plans.ts"
import { createDefaultRegistry } from "../skills/index.ts"
import { CUSTOMIZATION_CATALOG } from "../../services/isabella/src/customization/catalog.ts"
import { ISABELLA_API_GROUPS, ISABELLA_MODULES } from "../../services/isabella/src/isabella/library.ts"

export const MARKETPLACE_CATEGORIES = ["skills", "tools", "apis", "programs", "modules", "extensions"] as const
export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number]

export const MARKETPLACE_STATUSES = ["funcional", "parcial", "fail-closed", "declarado"] as const
export type MarketplaceStatus = (typeof MARKETPLACE_STATUSES)[number]

export type MarketplacePrice =
  | { kind: "defined"; labelEs: string; labelEn: string; source: string }
  | { kind: "pending" }

export type MarketplaceEntry = {
  id: string
  name: string
  category: MarketplaceCategory
  status: MarketplaceStatus
  descriptionEs: string
  descriptionEn: string
  version?: string
  classification?: string
  details: readonly string[]
  /** Ruta en el repo que respalda la ficha (debe existir; lo verifica el test). */
  evidencePath: string
  /** Ruta interna relacionada (debe existir como página; lo verifica el test). */
  href: string
  price: MarketplacePrice
  monetizationEs: string
  monetizationEn: string
}

export const PENDING_PRICE_LABEL = {
  es: "Precio por definir por Edwin",
  en: "Price to be defined by Edwin",
} as const

export const CREATOR_REVENUE_SHARE = {
  creatorBps: 7500,
  tamvBps: 2500,
  source: "lib/licensing/monetization.ts",
  noteEs: "Reparto declarado 75 % creador / 25 % TAMV sobre la base neta contractual, sujeto a revisión jurídica y fiscal. Checkout y liquidaciones permanecen gated fail-closed hasta validar proveedor, facturación, reembolsos y términos aceptados.",
  noteEn: "Declared 75% creator / 25% TAMV split on the contractually defined net base, subject to legal and tax review. Checkout and payouts remain fail-closed gated until provider, billing, refunds and accepted terms are validated.",
} as const

const pendingMonetization = {
  monetizationEs: "Sin precio de venta definido; no se cobra por esta ficha.",
  monetizationEn: "No sale price defined; this entry is not charged for.",
}

function creatorSkillEntries(): MarketplaceEntry[] {
  return inventory.creatorSkills.map((skill) => ({
    id: `creator-skill:${skill.name}`,
    name: skill.name,
    category: "skills" as const,
    // SKILL.md completo en ambos espejos; el hub no lo ejecuta ni lo vende.
    status: "parcial" as const,
    descriptionEs: skill.description,
    descriptionEn: skill.description,
    version: skill.version ?? undefined,
    classification: [skill.pack, skill.license].filter(Boolean).join(" · ") || undefined,
    details: [
      `Espejos: ${skill.mirrors.join(" + ")} (deduplicada)`,
      ...(skill.license ? [`Licencia declarada: ${skill.license}`] : []),
    ],
    evidencePath: skill.sourcePath,
    href: "/marketplace/creator",
    price: { kind: "pending" as const },
    monetizationEs: "Skill documental bajo la licencia declarada en su SKILL.md; cualquier venta futura usaría el reparto 75/25 declarado, sujeto a revisión jurídica y fiscal.",
    monetizationEn: "Documentary skill under the licence declared in its SKILL.md; any future sale would use the declared 75/25 split, subject to legal and tax review.",
  }))
}

function nativeSkillEntries(): MarketplaceEntry[] {
  return createDefaultRegistry().list().map((skill) => ({
    id: `native-skill:${skill.id}`,
    name: skill.name,
    category: "skills" as const,
    status: "funcional" as const,
    descriptionEs: skill.description,
    descriptionEn: skill.description,
    version: skill.version,
    classification: `${skill.federation} · riesgo ${skill.risk}`,
    details: ["Ejecutable vía registro nativo con compuerta de evidencia fail-closed", "Sin evidencia verificada no hay éxito; riesgo alto exige revisión humana"],
    evidencePath: "lib/skills/index.ts",
    href: "/desarrolladores",
    price: { kind: "pending" as const },
    ...pendingMonetization,
  }))
}

function customizationEntries(): MarketplaceEntry[] {
  const entries: MarketplaceEntry[] = []
  for (const entry of CUSTOMIZATION_CATALOG) {
    if (entry.kind === "skill") {
      entries.push({
        id: `isabella-skill:${entry.id}`,
        name: entry.displayName ?? entry.id,
        category: "skills",
        status: "declarado",
        descriptionEs: entry.description,
        descriptionEn: entry.description,
        version: entry.version,
        classification: `Isabella · ${entry.riskTier} · ${entry.state}`,
        details: [`Activación: ${entry.activation}`, `Referencias: ${entry.references.length}`, "Catalogar no autoriza, no instala y no ejecuta"],
        evidencePath: "services/isabella/src/customization/catalog.ts",
        href: "/isabella",
        price: { kind: "pending" },
        ...pendingMonetization,
      })
    } else if (entry.kind === "mcp-server") {
      for (const tool of entry.tools) {
        entries.push({
          id: `tool:${entry.id}.${tool.name}`,
          name: tool.name,
          category: "tools",
          status: "declarado",
          descriptionEs: tool.description,
          descriptionEn: tool.description,
          classification: `${entry.displayName ?? entry.id} · ${tool.readOnlyHint ? "read-only hint" : "puede tener efectos"}`,
          details: [`Transporte: ${entry.transport}`, `Read-only hint: ${tool.readOnlyHint ? "sí" : "no"}`, "Esquema catalogado; ejecución no verificada desde el hub"],
          evidencePath: "services/isabella/src/customization/catalog.ts",
          href: "/mcp",
          price: { kind: "pending" },
          ...pendingMonetization,
        })
      }
    } else {
      entries.push({
        id: `extension:${entry.id}`,
        name: entry.displayName ?? entry.id,
        category: "extensions",
        status: "declarado",
        descriptionEs: entry.description,
        descriptionEn: entry.description,
        version: entry.version,
        classification: `${entry.kind} · ${entry.state}`,
        details: entry.kind === "plugin"
          ? [...entry.bundles.rules, ...entry.bundles.skills, ...entry.bundles.hooks, ...entry.bundles.mcpServers]
          : entry.kind === "hook"
            ? [`Evento: ${entry.event}`, `Habilitado en catálogo: ${entry.enabled ? "sí" : "no"}`]
            : [`Ruta: ${entry.path}`, `Trigger: ${entry.trigger}`],
        evidencePath: "services/isabella/src/customization/catalog.ts",
        href: "/isabella",
        price: { kind: "pending" },
        ...pendingMonetization,
      })
    }
  }
  entries.push({
    id: "tool:isabella-native-tools",
    name: "Herramientas nativas de Isabella (superficie del hub)",
    category: "tools",
    status: "parcial",
    descriptionEs: "Superficie de herramientas nativas conectada al asistente del hub, con validación de entrada y compuertas de evidencia. Su disponibilidad depende del despliegue y de la configuración del operador.",
    descriptionEn: "Native tool surface wired to the hub assistant, with input validation and evidence gates. Availability depends on deployment and operator configuration.",
    classification: "Hub · asistente",
    details: ["La ficha enlaza la superficie; no concede acceso ni claves"],
    evidencePath: "lib/isabella-native-tools.ts",
    href: "/isabella",
    price: { kind: "pending" },
    ...pendingMonetization,
  })
  return entries
}

const FAIL_CLOSED_API_GROUPS = new Set(["billing", "marketplace", "webhooks"])

function apiEntries(): MarketplaceEntry[] {
  const real: MarketplaceEntry[] = inventory.apiGroups.map((group) => ({
    id: `api:${group.group}`,
    name: `API ${group.group}`,
    category: "apis" as const,
    status: FAIL_CLOSED_API_GROUPS.has(group.group) ? "fail-closed" as const : "parcial" as const,
    descriptionEs: FAIL_CLOSED_API_GROUPS.has(group.group)
      ? "Grupo de rutas implementado pero gated fail-closed: sin proveedor, secretos y términos validados no procesa cobros ni liquidaciones."
      : "Grupo de rutas implementado en el repositorio. La ficha no confirma despliegue ni disponibilidad operativa; varias rutas exigen sesión y autorización.",
    descriptionEn: FAIL_CLOSED_API_GROUPS.has(group.group)
      ? "Implemented route group kept fail-closed gated: without a validated provider, secrets and terms it processes no charges or payouts."
      : "Route group implemented in the repository. This entry does not confirm deployment or operational availability; several routes require a session and authorization.",
    classification: `${group.routeCount} rutas en el repo`,
    details: group.routes,
    evidencePath: `app/api/${group.group}`,
    href: "/desarrolladores",
    price: { kind: "pending" as const },
    ...pendingMonetization,
  }))
  const declared: MarketplaceEntry[] = ISABELLA_API_GROUPS.map((group) => ({
    id: `api:isabella-declared:${group.id}`,
    name: group.name,
    category: "apis" as const,
    status: "declarado" as const,
    descriptionEs: "Grupo de endpoints Isabella documentado. Su inclusión no confirma despliegue ni disponibilidad operativa.",
    descriptionEn: "Documented Isabella endpoint group. Listing does not confirm deployment or operational availability.",
    classification: `${group.endpoints.length} endpoints declarados`,
    details: group.endpoints,
    evidencePath: "services/isabella/src/isabella/library.ts",
    href: "/desarrolladores",
    price: { kind: "pending" as const },
    ...pendingMonetization,
  }))
  return [...real, ...declared]
}

function moduleEntries(): MarketplaceEntry[] {
  return Object.values(ISABELLA_MODULES).map((module) => ({
    id: `module:${module.id}`,
    name: module.name,
    category: "modules" as const,
    status: "declarado" as const,
    descriptionEs: module.description,
    descriptionEn: module.description,
    classification: "Módulo Isabella documentado · despliegue sin verificar",
    details: [...module.capabilities, ...module.dependencies.map((dependency) => `Dependencia: ${dependency}`)],
    evidencePath: "services/isabella/src/isabella/library.ts",
    href: "/isabella",
    price: { kind: "pending" as const },
    ...pendingMonetization,
  }))
}

type ProgramSeed = Omit<MarketplaceEntry, "category" | "price" | "monetizationEs" | "monetizationEn"> &
  Partial<Pick<MarketplaceEntry, "price" | "monetizationEs" | "monetizationEn">>

const PROGRAMS: ProgramSeed[] = [
  { id: "program:foro-comunitario", name: "Foro comunitario", status: "parcial", descriptionEs: "Conversaciones, respuestas, reacciones, moderación y citación con registro. Requiere cuenta para publicar; el despliegue no está verificado desde esta ficha.", descriptionEn: "Conversations, replies, reactions, moderation and citation with a record. Posting requires an account; deployment is not verified from this entry.", evidencePath: "app/foro/page.tsx", href: "/foro", details: ["Ruta real de co-creación: proponer, responder y citar"] },
  { id: "program:portal-propuestas", name: "Portal de propuestas de investigación", status: "parcial", descriptionEs: "Envío privado de propuestas con revisión, consentimiento de publicación y apelación. Un envío no garantiza aceptación ni financiación.", descriptionEn: "Private research-proposal submission with review, publication consent and appeal. Submission does not guarantee acceptance or funding.", evidencePath: "app/portal/propuestas/nueva/page.tsx", href: "/portal/propuestas/nueva", details: ["Requiere sesión", "Empieza privado; resumen público solo con consentimiento"] },
  { id: "program:consola-colaboracion", name: "Consola de colaboración y contribuciones", status: "parcial", descriptionEs: "Registro de contribuciones con CLA, escaneo, revisión y transiciones de estado; cada contribución conserva autoría, revisión y evidencia SHA-256.", descriptionEn: "Contribution registry with CLA, scanning, review and state transitions; each contribution keeps authorship, review and SHA-256 evidence.", evidencePath: "lib/collaboration/contributions.ts", href: "/portal/colaboracion", details: ["Crédito y recibo: autoría + revisión + evidencia por contribución", "Requiere sesión y, para grants, CLA vigente"] },
  { id: "program:proponer-proyecto", name: "Proponer un proyecto a la comunidad", status: "parcial", descriptionEs: "Flujo para presentar un proyecto con repositorio, licencia, responsables y madurez declarada. No garantiza inclusión en el catálogo.", descriptionEn: "Flow to submit a project with repository, licence, maintainers and declared maturity. It does not guarantee catalogue inclusion.", evidencePath: "app/comunidad/proponer/page.tsx", href: "/comunidad/proponer", details: ["Registro de proyectos de la comunidad"] },
  { id: "program:enciclopedia", name: "Enciclopedia de conocimiento TAMV", status: "parcial", descriptionEs: "Corpus enciclopédico con capítulos públicos y privados gated por membresía. Los estados editoriales no equivalen a revisión por pares.", descriptionEn: "Encyclopedia corpus with public chapters and membership-gated private ones. Editorial statuses do not imply peer review.", evidencePath: "app/enciclopedia/page.tsx", href: "/enciclopedia", details: ["Capítulos privados según capacidad disponible del nivel"] },
  { id: "program:hcu", name: "Mapa HCU y grafo de conocimiento", status: "parcial", descriptionEs: "Observatorio espacial interactivo y APIs del grafo HCU con estados de evidencia. Visualización exploratoria, no verificación independiente.", descriptionEn: "Interactive spatial observatory and HCU graph APIs with evidence states. Exploratory visualization, not independent verification.", evidencePath: "app/hcu/page.tsx", href: "/hcu", details: ["Alternativas 2D y de registro para accesibilidad"] },
  { id: "program:msr-bookpi", name: "MSR / BookPI: registro y recibos verificables", status: "parcial", descriptionEs: "Ledger append-only con hash SHA-256 sobre JSON canónico, checkpoints y verificación de recibos. Sin cadena pública, gas ni token.", descriptionEn: "Append-only ledger with SHA-256 over canonical JSON, checkpoints and receipt verification. No public chain, gas or token.", evidencePath: "lib/msr", href: "/gobernanza", details: ["Recibo verificable para contribuciones y políticas"] },
  { id: "program:citemesh", name: "CITEMESH: salas y monitoreo", status: "parcial", descriptionEs: "Salas, tokens de unión, telemetría y monitoreo con servicio SFU en el repo. Disponibilidad operativa no verificada desde esta ficha.", descriptionEn: "Rooms, join tokens, telemetry and monitoring with an SFU service in the repo. Operational availability is not verified from this entry.", evidencePath: "services/citemesh-sfu", href: "/citemesh", details: ["Heartbeat y mantenimiento internos gated"] },
  { id: "program:federacion", name: "Federación heptafederada y nodo federado", status: "parcial", descriptionEs: "Runtime de federación, nodos, heartbeats y trabajos entre nodos. Heartbeats federados verificados: ninguno declarado en producción por esta ficha.", descriptionEn: "Federation runtime, nodes, heartbeats and cross-node jobs. This entry declares no production-verified federated heartbeats.", evidencePath: "lib/federation", href: "/ecosistema", details: ["7 federaciones; paridad y despliegue por verificar"] },
  { id: "program:orcid", name: "Integración ORCID", status: "parcial", descriptionEs: "Conexión ORCID, importación de perfil y obras, e invitaciones de coautoría con consentimiento.", descriptionEn: "ORCID connection, profile and works import, and co-authorship invitations with consent.", evidencePath: "app/docs/orcid-integration/page.tsx", href: "/docs/orcid-integration", details: ["Identidad académica trazable para crédito"] },
  { id: "program:tamv-pass", name: "TAMV Pass", status: "parcial", descriptionEs: "Token y metadatos de pase con verificación. Emisión y validez dependen de la configuración del operador.", descriptionEn: "Pass token and metadata with verification. Issuance and validity depend on operator configuration.", evidencePath: "lib/tamv-pass", href: "/cuenta", details: ["Verificación en /api/v1/tamv-pass/verify"] },
  { id: "program:isabella-consola", name: "Isabella: consola y asistente", status: "parcial", descriptionEs: "Consola y asistente Isabella conectados a superficies del hub con fuentes locales. No certificada para producción; despliegue no verificado desde esta ficha.", descriptionEn: "Isabella console and assistant wired to hub surfaces with local sources. Not production-certified; deployment not verified from this entry.", evidencePath: "app/isabella/console/page.tsx", href: "/isabella", details: ["Respuestas con fuentes; límites declarados en su ficha"] },
  { id: "program:marketplace-creadores", name: "Marketplace de creadores (checkout y liquidaciones)", status: "fail-closed", descriptionEs: "Onboarding Express alojado por el proveedor y propuesta de productos para revisión. Checkout y liquidaciones desactivados hasta validar proveedor, facturación, reembolsos, base neta y términos.", descriptionEn: "Provider-hosted Express onboarding and product submission for review. Checkout and payouts disabled until provider, billing, refunds, net base and terms are validated.", evidencePath: "app/marketplace/creator/page.tsx", href: "/marketplace/creator", details: ["Reparto declarado 75/25 sujeto a revisión jurídica y fiscal", "Sin secretos ni proveedor validados no se cobra"], monetizationEs: CREATOR_REVENUE_SHARE.noteEs, monetizationEn: CREATOR_REVENUE_SHARE.noteEn },
  { id: "program:formacion-utamv", name: "Formación y UTAMV (academia y red de ciencia abierta)", status: "parcial", descriptionEs: "Rutas de aprendizaje y academia abierta. UTAMV no opera como institución escolarizada ni emite títulos o cédulas estatales.", descriptionEn: "Learning paths and open academy. UTAMV does not operate as a state-accredited school nor issue state titles or licences.", evidencePath: "app/utamv/page.tsx", href: "/utamv", details: ["Curso de perfil y pitch de 5 módulos en membresías"] },
  { id: "program:estandar-latamv", name: "Estándar de integridad y evaluación LATAMV", status: "parcial", descriptionEs: "Evaluador y referencias del estándar abierto con API de evaluación. Una evaluación no es una certificación externa.", descriptionEn: "Open-standard evaluator and references with an evaluation API. An evaluation is not an external certification.", evidencePath: "lib/standard", href: "/estandar", details: ["Esquema y referencias públicas"] },
  { id: "program:auditoria-creator", name: "Auditoría Creator Intelligence", status: "parcial", descriptionEs: "Ficha de registro de auditoría de una página para reguladores e ingeniería, con bloque criptográfico declarado.", descriptionEn: "One-page audit record sheet for regulators and engineering, with a declared cryptographic block.", evidencePath: "app/auditoria-creator/page.tsx", href: "/auditoria-creator", details: ["Campos 01–07 y bloque SHA-512/Ed25519 declarados"] },
  { id: "program:servidor-mcp", name: "Servidor MCP TAMV", status: "parcial", descriptionEs: "Superficie MCP documentada para herramientas y contexto. El acceso efectivo depende de la configuración y autorización del operador.", descriptionEn: "Documented MCP surface for tools and context. Effective access depends on operator configuration and authorization.", evidencePath: "app/mcp/page.tsx", href: "/mcp", details: ["Catalogar una tool no la habilita"] },
  { id: "program:social-relay", name: "Social Relay", status: "parcial", descriptionEs: "Publicaciones e imágenes para relevo social con registro en el portal. Publicar fuera depende de cuentas conectadas y autorización.", descriptionEn: "Social-relay publications and images with a portal record. External posting depends on connected accounts and authorization.", evidencePath: "app/portal/social-relay/page.tsx", href: "/portal/social-relay", details: ["Requiere sesión"] },
  { id: "program:logros", name: "Logros y reconocimiento", status: "parcial", descriptionEs: "Catálogo de logros y registro de reconocimiento de la comunidad. No equivale a acreditación externa.", descriptionEn: "Achievements catalogue and community recognition record. It is not external accreditation.", evidencePath: "app/logros/page.tsx", href: "/logros", details: ["Crédito visible para contribuciones"] },
  { id: "program:multiverso-atlas", name: "Multiverso de conocimiento y Atlas", status: "parcial", descriptionEs: "Grafo de conocimiento y atlas visual para explorar relaciones, fuentes y estados de evidencia.", descriptionEn: "Knowledge graph and visual atlas to explore relationships, sources and evidence states.", evidencePath: "app/multiverso/page.tsx", href: "/multiverso", details: ["Exploración; no sustituye la fuente primaria"] },
]

function programEntries(): MarketplaceEntry[] {
  const curated = PROGRAMS.map((program) => ({
    ...program,
    category: "programs" as const,
    price: program.price ?? { kind: "pending" as const },
    monetizationEs: program.monetizationEs ?? pendingMonetization.monetizationEs,
    monetizationEn: program.monetizationEn ?? pendingMonetization.monetizationEn,
  }))
  const memberships: MarketplaceEntry[] = Object.values(MEMBERSHIP_PLANS).map((plan) => ({
    id: `program:membresia-${plan.id}`,
    name: plan.name,
    category: "programs" as const,
    status: isMembershipCheckoutAvailable(plan.id) ? "parcial" as const : "fail-closed" as const,
    descriptionEs: plan.description,
    descriptionEn: plan.description,
    classification: isMembershipCheckoutAvailable(plan.id)
      ? "Checkout gated por readiness del proveedor"
      : "Checkout empresarial cerrado hasta asientos, invitaciones y roles probados",
    details: ["Precio definido en el repo; cobro sujeto a proveedor y términos vigentes"],
    evidencePath: "lib/billing/plans.ts",
    href: "/membresias",
    price: {
      kind: "defined" as const,
      labelEs: `$${plan.amountMxn} MXN / mes`,
      labelEn: `MXN $${plan.amountMxn} / month`,
      source: "lib/billing/plans.ts",
    },
    monetizationEs: "Suscripción mensual definida en el repo; activación de cobros sujeta a proveedor, términos y readiness.",
    monetizationEn: "Monthly subscription defined in the repo; charging activation is subject to provider, terms and readiness.",
  }))
  const tiers: MarketplaceEntry[] = TIERS.map((tier) => {
    const headlineReady = tierDeliversHeadline(tier)
    return {
      id: `program:nivel-${tier.id}`,
      name: tier.name,
      category: "programs" as const,
      status: tier.id === "custom" ? "declarado" as const : headlineReady ? "parcial" as const : "fail-closed" as const,
      descriptionEs: tier.audience.es,
      descriptionEn: tier.audience.en,
      classification: tier.id === "custom"
        ? "Solo por cotización"
        : headlineReady
          ? "Capacidades headline disponibles; venta gated por interruptor del operador"
          : "No vendible: capacidades headline aún planificadas (fail-closed por diseño)",
      details: tier.capabilities.map((capability) => `${capability.es} — ${capability.status === "available" ? "disponible" : "planificada"}${capability.headline ? " (headline)" : ""}`),
      evidencePath: "lib/billing/catalog.ts",
      href: "/membresias",
      price: tier.monthlyUsdCents !== null && tier.yearlyUsdCents !== null
        ? {
            kind: "defined" as const,
            labelEs: `${formatUsd(tier.monthlyUsdCents, "es")} USD / mes · ${formatUsd(tier.yearlyUsdCents, "es")} USD / año`,
            labelEn: `${formatUsd(tier.monthlyUsdCents, "en")} USD / month · ${formatUsd(tier.yearlyUsdCents, "en")} USD / year`,
            source: "lib/billing/catalog.ts",
          }
        : tier.quoteRangeUsdCents
          ? {
              kind: "defined" as const,
              labelEs: `${formatUsd(tier.quoteRangeUsdCents[0], "es")}–${formatUsd(tier.quoteRangeUsdCents[1], "es")} USD / mes, por cotización`,
              labelEn: `${formatUsd(tier.quoteRangeUsdCents[0], "en")}–${formatUsd(tier.quoteRangeUsdCents[1], "en")} USD / month, by quote`,
              source: "lib/billing/catalog.ts",
            }
          : { kind: "pending" as const },
      monetizationEs: "Precio definido en el repo; un nivel solo se vende si entrega sus capacidades headline y el operador lo activa.",
      monetizationEn: "Price defined in the repo; a tier is only sold if it delivers its headline capabilities and the operator enables it.",
    }
  })
  return [...curated, ...memberships, ...tiers]
}

export function buildMarketplaceCatalog(): MarketplaceEntry[] {
  const entries = [
    ...nativeSkillEntries(),
    ...creatorSkillEntries(),
    ...customizationEntries(),
    ...apiEntries(),
    ...moduleEntries(),
    ...programEntries(),
  ]
  return entries.sort((a, b) =>
    MARKETPLACE_CATEGORIES.indexOf(a.category) - MARKETPLACE_CATEGORIES.indexOf(b.category)
    || a.name.localeCompare(b.name, "es"))
}

export function catalogCounts(entries: readonly MarketplaceEntry[]) {
  const byCategory = Object.fromEntries(MARKETPLACE_CATEGORIES.map((category) => [category, 0])) as Record<MarketplaceCategory, number>
  const byStatus = Object.fromEntries(MARKETPLACE_STATUSES.map((status) => [status, 0])) as Record<MarketplaceStatus, number>
  for (const entry of entries) {
    byCategory[entry.category] += 1
    byStatus[entry.status] += 1
  }
  return { total: entries.length, byCategory, byStatus }
}
