import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { localizedPath, type Locale } from "@/lib/i18n"
import styles from "./co-creation-paths.module.css"

type Pair = { es: string; en: string }
const t = (english: boolean, pair: Pair) => (english ? pair.en : pair.es)

const STEPS: Array<{
  step: Pair
  title: Pair
  body: Pair
  links: Array<{ href: string; label: Pair }>
}> = [
  {
    step: { es: "01 · EXPLORA", en: "01 · EXPLORE" },
    title: { es: "Elige dónde aportar", en: "Choose where to contribute" },
    body: {
      es: "Revisa proyectos, el catálogo completo del marketplace y el ecosistema. Cada ficha declara su estado verificado y su evidencia antes de que inviertas tiempo.",
      en: "Review projects, the full marketplace catalog and the ecosystem. Every record states its verified status and evidence before you invest time.",
    },
    links: [
      { href: "/proyectos", label: { es: "Proyectos", en: "Projects" } },
      { href: "/marketplace", label: { es: "Marketplace", en: "Marketplace" } },
      { href: "/ecosistema", label: { es: "Ecosistema", en: "Ecosystem" } },
    ],
  },
  {
    step: { es: "02 · IDENTIDAD", en: "02 · IDENTITY" },
    title: { es: "Crea tu cuenta y tu perfil", en: "Create your account and profile" },
    body: {
      es: "Una cuenta TAMV y un perfil trazable —con ORCID si investigas— son la base del crédito: lo que aportes queda asociado a tu autoría, no a una sesión anónima.",
      en: "A TAMV account and a traceable profile —with ORCID if you research— are the basis of credit: what you contribute stays tied to your authorship, not an anonymous session.",
    },
    links: [
      { href: "/sign-up", label: { es: "Crear cuenta", en: "Create account" } },
      { href: "/portal/perfil", label: { es: "Mi perfil", en: "My profile" } },
      { href: "/unete", label: { es: "Cuatro puertas de entrada", en: "Four doors in" } },
    ],
  },
  {
    step: { es: "03 · PROPÓN", en: "03 · PROPOSE" },
    title: { es: "Registra tu proyecto o propuesta", en: "Register your project or proposal" },
    body: {
      es: "Presenta un proyecto a la comunidad o una propuesta de investigación por el portal privado. Empieza privado, se revisa por personas y un envío no garantiza aceptación.",
      en: "Submit a project to the community or a research proposal through the private portal. It starts private, is reviewed by people, and submission does not guarantee acceptance.",
    },
    links: [
      { href: "/comunidad/proponer", label: { es: "Proponer un proyecto", en: "Propose a project" } },
      { href: "/portal/propuestas/nueva", label: { es: "Nueva propuesta", en: "New proposal" } },
    ],
  },
  {
    step: { es: "04 · CONTRIBUYE", en: "04 · CONTRIBUTE" },
    title: { es: "Contribuye con registro", en: "Contribute with a record" },
    body: {
      es: "La consola de colaboración registra cada contribución con CLA, escaneo, revisión y transiciones de estado. La guía de desarrolladores y el foro son las rutas de trabajo diario.",
      en: "The collaboration console records each contribution with CLA, scanning, review and state transitions. The developer guide and the forum are the everyday work routes.",
    },
    links: [
      { href: "/portal/colaboracion", label: { es: "Consola de colaboración", en: "Collaboration console" } },
      { href: "/desarrolladores", label: { es: "Desarrolladores", en: "Developers" } },
      { href: "/foro", label: { es: "Foro", en: "Forum" } },
    ],
  },
  {
    step: { es: "05 · CRÉDITO Y RECIBO", en: "05 · CREDIT AND RECEIPT" },
    title: { es: "Tu autoría, verificable", en: "Your authorship, verifiable" },
    body: {
      es: "Autoría, revisión y evidencia SHA-256 por contribución; perfiles públicos, logros y recibos MSR/BookPI permiten comprobar quién aportó qué, sin inflar estados.",
      en: "Authorship, review and SHA-256 evidence per contribution; public profiles, achievements and MSR/BookPI receipts let anyone verify who contributed what, without inflating statuses.",
    },
    links: [
      { href: "/investigadores", label: { es: "Perfiles públicos", en: "Public profiles" } },
      { href: "/logros", label: { es: "Logros", en: "Achievements" } },
      { href: "/gobernanza", label: { es: "Gobernanza y recibos", en: "Governance and receipts" } },
    ],
  },
  {
    step: { es: "06 · PUBLICA Y VENDE", en: "06 · PUBLISH AND SELL" },
    title: { es: "Del aporte al marketplace", en: "From contribution to marketplace" },
    body: {
      es: "Propón productos para revisión en el espacio de creadores. El reparto declarado es 75 % creador / 25 % TAMV sobre la base neta, sujeto a revisión jurídica y fiscal; checkout y liquidaciones siguen gated fail-closed.",
      en: "Submit products for review in the creator workspace. The declared split is 75% creator / 25% TAMV on the net base, subject to legal and tax review; checkout and payouts remain fail-closed gated.",
    },
    links: [
      { href: "/marketplace/creator", label: { es: "Espacio de creadores", en: "Creator workspace" } },
      { href: "/comunidad", label: { es: "Community Devs", en: "Community Devs" } },
    ],
  },
]

const STATES: Array<{ dot: string; label: Pair; hint: Pair }> = [
  { dot: styles.dotFuncional, label: { es: "Funcional", en: "Functional" }, hint: { es: "código ejecutable en el repo con contrato y tests.", en: "executable code in the repo with contract and tests." } },
  { dot: styles.dotParcial, label: { es: "Parcial", en: "Partial" }, hint: { es: "existe en el repo; despliegue o capacidades sin verificar por completo.", en: "exists in the repo; deployment or capabilities not fully verified." } },
  { dot: styles.dotFailClosed, label: { es: "Fail-closed", en: "Fail-closed" }, hint: { es: "bloqueado por diseño hasta cumplir condiciones; no vende ni cobra.", en: "blocked by design until conditions are met; it does not sell or charge." } },
  { dot: styles.dotDeclarado, label: { es: "Declarado", en: "Declared" }, hint: { es: "solo catalogado o documentado; sin ejecución verificada.", en: "catalogued or documented only; no verified execution." } },
]

/**
 * Ruta de co-creación sobre superficies reales existentes. No es un
 * formulario: cada paso enlaza al registro, proyecto, contribución o
 * recibo que ya existe, y explica el estado honesto de cada superficie.
 */
export function CoCreationPaths({ locale = "es", variant = "full" }: { locale?: Locale; variant?: "full" | "compact" }) {
  const english = locale === "en"
  const steps = variant === "compact" ? STEPS.slice(0, 3) : STEPS
  return (
    <section className={`${styles.band} ${variant === "compact" ? styles.bandCompact : ""}`} aria-labelledby="co-creacion-title" lang={locale}>
      <div className="container">
        <p className={styles.eyebrow}>{english ? "CO-CREATE · CREDIT AND RECEIPT" : "CO-CREAR · CRÉDITO Y RECIBO"}</p>
        <h2 id="co-creacion-title" className={styles.title}>
          {english ? <>Build with others, <em>keep your authorship.</em></> : <>Construye con otras personas, <em>conserva tu autoría.</em></>}
        </h2>
        <p className={styles.lede}>
          {english
            ? "Co-creation in TAMV is not a form that disappears into a void: it is a traceable path over real surfaces — projects, registry, collaboration console, public credit and verifiable receipts. Each step says what exists, what is gated, and what is only declared."
            : "Co-crear en TAMV no es un formulario que desaparece: es una ruta trazable sobre superficies reales — proyectos, registro, consola de colaboración, crédito público y recibos verificables. Cada paso dice qué existe, qué está gated y qué solo está declarado."}
        </p>
        <ol className={styles.grid}>
          {steps.map((item) => (
            <li key={item.step.es} className={styles.card}>
              <span className={styles.step}>{t(english, item.step)}</span>
              <h3>{t(english, item.title)}</h3>
              <p>{t(english, item.body)}</p>
              <div className={styles.links}>
                {item.links.map((link) => (
                  <Link key={link.href} href={localizedPath(link.href, locale)}>
                    {t(english, link.label)} <ArrowUpRight aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ol>
        {variant === "compact" && (
          <p className={styles.note}>
            <Link href={localizedPath("/co-creacion", locale)} style={{ color: "#38B7A6", fontWeight: 700 }}>
              {english ? "See the full co-creation path, including credit, receipts and the creator marketplace" : "Ver la ruta completa de co-creación, con crédito, recibos y el marketplace de creadores"} <ArrowUpRight aria-hidden="true" style={{ width: 13, height: 13, verticalAlign: "-2px" }} />
            </Link>
          </p>
        )}
        <ul className={styles.states} aria-label={english ? "Verified status legend" : "Leyenda de estados verificados"}>
          {STATES.map((state) => (
            <li key={state.label.es}>
              <span className={`${styles.dot} ${state.dot}`} aria-hidden="true" />
              <span><strong>{t(english, state.label)}:</strong> {t(english, state.hint)}</span>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          {english
            ? "Honest limits: an account is not an accepted membership, a submission does not guarantee acceptance or funding, and no sale, checkout or payout happens until provider, billing, refunds and accepted terms are validated. Prices appear only where Edwin has defined them; everything else reads “price to be defined by Edwin”."
            : "Límites honestos: una cuenta no equivale a una membresía aceptada, un envío no garantiza aceptación ni financiación, y no hay venta, checkout ni liquidación hasta validar proveedor, facturación, reembolsos y términos aceptados. Los precios aparecen solo donde Edwin los ha definido; lo demás dice «precio por definir por Edwin»."}
        </p>
      </div>
    </section>
  )
}
