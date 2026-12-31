export type IntegrationState = "configured" | "available" | "partial" | "pending"
export type IntegrationRecord = {
  id: string; name: string; category: string; state: IntegrationState; stateLabel: string
  summary: string; detail: string; href: string; actionLabel: string
}
type Environment = Readonly<Record<string, string | undefined>>
function present(env: Environment, key: string): boolean {
  return typeof env[key] === "string" && env[key]!.trim().length > 0
}
function allPresent(env: Environment, keys: string[]): boolean { return keys.every((key) => present(env, key)) }

export function buildIntegrationRegistry(env: Environment): IntegrationRecord[] {
  const githubReady = allPresent(env, ["GITHUB_WEBHOOK_SECRET", "GITHUB_TOKEN"])
  const githubPartial = present(env, "GITHUB_WEBHOOK_SECRET") || present(env, "GITHUB_TOKEN")
  const orcidKeys = ["ORCID_CLIENT_ID", "ORCID_CLIENT_SECRET", "ORCID_REDIRECT_URI", "ORCID_TOKEN_ENCRYPTION_KEY"]
  const orcidReady = allPresent(env, orcidKeys)
  const orcidPartial = orcidKeys.some((key) => present(env, key))
  const zenodoKeys = ["ZENODO_CLIENT_ID", "ZENODO_CLIENT_SECRET", "ZENODO_REDIRECT_URI", "ZENODO_TOKEN_ENCRYPTION_KEY"]
  const zenodoReady = allPresent(env, zenodoKeys)
  const zenodoPartial = zenodoKeys.some((key) => present(env, key))
  const dbUrlReady = present(env, "DATABASE_URL") || present(env, "POSTGRES_URL") || present(env, "SUPABASE_DB_URL")
  const supabaseReady = allPresent(env, ["SUPABASE_URL", "SUPABASE_ANON_KEY"])
  const supabasePartial = present(env, "SUPABASE_URL") || present(env, "SUPABASE_ANON_KEY") || present(env, "SUPABASE_SERVICE_ROLE_KEY") || present(env, "SUPABASE_JWT_SECRET") || present(env, "SUPABASE_DB_URL")
  const tursoReady = allPresent(env, ["TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN"])
  const tursoPartial = present(env, "TURSO_DATABASE_URL") || present(env, "TURSO_AUTH_TOKEN")
  const stripeMode = env.TAMV_BILLING_MODE?.trim().toLowerCase() || "disabled"
  const stripeReady = allPresent(env, ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"])
    && (stripeMode === "test" || stripeMode === "live")
  const stripePartial = present(env, "STRIPE_SECRET_KEY") || present(env, "STRIPE_WEBHOOK_SECRET")
    || stripeMode !== "disabled"
  const figshareTokenReady = typeof env.FIGSHARE_API_TOKEN === "string" && env.FIGSHARE_API_TOKEN.trim().length >= 16
  const gatewayReady = present(env, "VERCEL_OIDC_TOKEN")
    || allPresent(env, ["NEON_AI_GATEWAY_BASE_URL", "NEON_AI_GATEWAY_TOKEN"])
  const prismaReady = ["PRISMA_DATABASE_URL", "DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL", "POSTGRES_URL_NON_POOLING"]
    .some((key) => present(env, key))
  const mem0Ready = present(env, "MEM0_API_KEY")
  const mongoReady = present(env, "MONGODB_URI")
  return [
    {
      id: "github-collaboration", name: "GitHub · colaboración gobernada", category: "Webhook firmado · contribuciones",
      state: githubReady ? "configured" : githubPartial ? "partial" : "pending",
      stateLabel: githubReady ? "Credenciales presentes; instalación por verificar" : githubPartial ? "Configuración incompleta" : "Pendiente de configuración",
      summary: "El receptor valida HMAC-SHA-256, limita el tamaño de la carga, deduplica entregas y restringe repositorios de staging.",
      detail: "La presencia de variables no demuestra que el webhook esté instalado en GitHub ni que el flujo haya superado una prueba de extremo a extremo.",
      href: "/portal/colaboracion", actionLabel: "Abrir colaboración",
    },
    {
      id: "neon", name: "Neon / Vercel Postgres", category: "Base de datos · autoridad TAMV",
      state: dbUrlReady ? "configured" : "pending",
      stateLabel: dbUrlReady ? "URL Postgres presente; salud/migraciones se verifican aparte" : "DATABASE_URL/POSTGRES_URL no configurada",
      summary: "La app web usa PostgreSQL mediante un pool pg compartido con Drizzle y Better Auth (compatible Neon/Vercel Postgres/Supabase Postgres).",
      detail: "La presencia de la URL no prueba conexión, migraciones aplicadas ni preparación de producción. Prisma no es el ORM de la app web.",
      href: "/portal/integraciones", actionLabel: "Revisar estado",
    },
    {
      id: "supabase", name: "Supabase · integración Vercel", category: "Base de datos / auth · configurable",
      state: supabaseReady ? "configured" : supabasePartial ? "partial" : "pending",
      stateLabel: supabaseReady ? "Variables presentes; conexión real por verificar" : supabasePartial ? "Configuración incompleta" : "Sin configuración detectada",
      summary: "Soporta variables de integración Vercel/Supabase (URL/keys/JWT/DB URL). Puede usarse como Postgres por SUPABASE_DB_URL o servicio complementario.",
      detail: "La presencia de variables no prueba conexión, RLS/policies ni migraciones. La autoridad de datos debe declararse explícitamente por entorno.",
      href: "/portal/integraciones", actionLabel: "Revisar alcance",
    },
    {
      id: "turso", name: "Turso · libSQL", category: "Base de datos · edge/SQLite",
      state: tursoReady ? "configured" : tursoPartial ? "partial" : "pending",
      stateLabel: tursoReady ? "TURSO_DATABASE_URL/TOKEN presentes; conexión real por verificar" : tursoPartial ? "Configuración incompleta" : "Sin configuración detectada",
      summary: "Cableado para integración Vercel/Turso mediante TURSO_DATABASE_URL y TURSO_AUTH_TOKEN.",
      detail: "Turso/libSQL no reemplaza automáticamente el pool Postgres actual. Requiere cliente @libsql/client y adaptadores específicos antes de usarse como autoridad.",
      href: "/portal/integraciones", actionLabel: "Revisar estado",
    },
    {
      id: "stripe", name: "Stripe · membresías", category: "Pagos · suscripciones",
      state: stripeReady ? "configured" : stripePartial ? "partial" : "pending",
      stateLabel: stripeReady ? "Variables presentes; reglas de activación aún aplican" : stripeMode === "disabled" && stripePartial ? "Clave presente; checkout deshabilitado por defecto" : stripePartial ? "Configuración incompleta" : "Pendiente de configuración",
      summary: "El proyecto incluye checkout individual, portal de facturación y webhooks firmados e idempotentes.",
      detail: "Los cobros no se activan por tener una clave. Se requieren STRIPE_WEBHOOK_SECRET, modo explícito y aprobaciones del servidor; los cobros live siguen bloqueados sin sus aprobaciones.",
      href: "/membresias/condiciones", actionLabel: "Consultar condiciones",
    },
    {
      id: "ai-gateway", name: "Vercel AI Gateway", category: "Inferencia · modelos externos",
      state: gatewayReady ? "configured" : "pending",
      stateLabel: gatewayReady ? "Autenticación de runtime detectada; llamada no probada" : "Runtime Gateway no detectado",
      summary: "La web y el servicio Isabella usan el AI SDK Gateway con modelos configurables.",
      detail: "La credencial de runtime nunca se muestra. Este estado no confirma una respuesta de modelo ni disponibilidad del proveedor en tiempo real.",
      href: "/isabella", actionLabel: "Explorar Isabella",
    },
    {
      id: "prisma", name: "Prisma · auditoría de memoria de Isabella", category: "ORM · adaptador separado",
      state: prismaReady ? "configured" : "pending",
      stateLabel: prismaReady
        ? "URL Postgres presente y cliente generado; migración 0072 y conexión real por verificar"
        : "URL Postgres no configurada; auditoría de memoria en not_configured",
      summary: "prisma/schema.prisma y el cliente generado en lib/generated/prisma registran solo digests y metadatos de cada turno (tabla isabella_memory_events).",
      detail: "La app principal sigue usando Drizzle. Prisma no reemplaza esa autoridad: es una auditoría acotada con migración SQL append-only (0072). La presencia de URL no prueba conexión ni migración aplicada; sin URL la auditoría queda not_configured y el chat no se rompe.",
      href: "/desarrolladores", actionLabel: "Revisar arquitectura",
    },
    {
      id: "mem0", name: "Mem0 · memoria conversacional", category: "Memoria gobernada · Isabella",
      state: mem0Ready ? "configured" : "pending",
      stateLabel: mem0Ready ? "MEM0_API_KEY presente; búsqueda/escritura real por verificar" : "MEM0_API_KEY no configurada; memoria en not_configured",
      summary: "Isabella busca recuerdos por user_id y registra cada turno en Mem0, con redacción de secretos y correos antes de enviar o inyectar contexto.",
      detail: "La memoria se trata como contexto externo no confiable; la clave nunca se expone. Un fallo o timeout degrada a unavailable sin romper el chat y nunca simula recuerdos.",
      href: "/isabella", actionLabel: "Explorar Isabella",
    },
    {
      id: "mongodb-atlas", name: "MongoDB Atlas · turnos recientes", category: "Memoria gobernada · Isabella",
      state: mongoReady ? "configured" : "pending",
      stateLabel: mongoReady ? "MONGODB_URI presente; ping/escritura real por verificar" : "MONGODB_URI no configurada; archivo de turnos en not_configured",
      summary: "Archiva cada turno redactado en la colección isabella_memory_turns y sirve de respaldo de memoria reciente cuando Mem0 no devuelve recuerdos.",
      detail: "Solo se escribe tras una respuesta autorizada del modelo. La URI y credenciales viven en el entorno; el texto se redacta antes de persistir y los fallos degradan sin lanzar.",
      href: "/isabella", actionLabel: "Explorar Isabella",
    },
    {
      id: "tamv-native-gateway", name: "TAMV Gateway nativo (TGW v1.0)", category: "Inferencia federada · gobernanza CROWN",
      state: "partial",
      stateLabel: "Runtime Python y puente CROWN/HyperCore en código y pruebas; no desplegado en Vercel",
      summary: "Servicio Python con JWT EdDSA, RBAC, clasificación de egreso, rate limit, breaker, auditoría encadenada y frontal HTTP endurecido; el puente TS aplica CROWN de 6 factores y HyperCore tras ALLOW.",
      detail: "No forma parte de vercel.json y no se declara operativo en producción hasta desplegarlo con su config.json y secretos propios (TAMV_GATEWAY_PEPPER, TAMV_GATEWAY_METRICS_TOKEN).",
      href: "/desarrolladores", actionLabel: "Revisar arquitectura",
    },
    {
      id: "orcid-oauth", name: "ORCID", category: "OAuth · identidad investigadora",
      state: orcidReady ? "configured" : orcidPartial ? "partial" : "pending",
      stateLabel: orcidReady ? "Variables presentes; retorno real por verificar" : orcidPartial ? "Configuración incompleta" : "Pendiente de credenciales",
      summary: "Existe un flujo OAuth con sesión, estado, PKCE y almacenamiento de tokens del lado del servidor.",
      detail: "No equivale a validar cada obra del perfil, publicar obras en ORCID ni demostrar que la aplicación esté registrada correctamente en producción.",
      href: "/portal/perfil", actionLabel: "Abrir perfil investigador",
    },
    {
      id: "zenodo", name: "Zenodo", category: "OAuth · cuenta de investigación",
      state: zenodoReady ? "configured" : zenodoPartial ? "partial" : "pending",
      stateLabel: zenodoReady ? "OAuth y cifrado configurados; autorización individual pendiente" : zenodoPartial ? "Configuración incompleta" : "Pendiente de credenciales OAuth",
      summary: "La cuenta puede vincularse con OAuth; las credenciales quedan cifradas en el servidor.",
      detail: "El permiso inicial se limita a escritura de depósitos. Vincular una cuenta no crea ni publica depósitos, no sube archivos y no confirma una revocación remota.",
      href: "/portal/zenodo", actionLabel: "Vincular cuenta Zenodo",
    },
    {
      id: "figshare", name: "Figshare", category: "Metadatos públicos + API privada de investigación",
      state: figshareTokenReady ? "configured" : "available",
      stateLabel: figshareTokenReady
        ? "Token presente; autorización de cuenta y operación real por verificar"
        : "Búsqueda pública disponible; token de cuenta privada no detectado",
      summary: "El buscador público de investigación se complementa con una API privada admin-gated para listar artículos de cuenta, consultar un artículo y crear borradores.",
      detail: "La presencia del token no prueba acceso válido; no confirma acceso de cuenta ni declara webhook. La integración privada requiere sesión TAMV de administrador, same-origin en mutaciones y rate limiting. No sube archivos ni publica registros.",
      href: "/portal/integraciones", actionLabel: "Revisar integración",
    },
    {
      id: "social-relay", name: "TAMV Social Relay", category: "Publicación editorial · redes sociales", state: "partial",
      stateLabel: "Centro editorial disponible; publicación externa pendiente",
      summary: "El centro conserva publicaciones canónicas, metadatos y trazabilidad antes de cualquier distribución.",
      detail: "Un registro no significa que una red social esté autorizada, conectada o que se haya publicado contenido. Cada plataforma requiere credenciales, permisos y pruebas propias.",
      href: "/portal/social-relay", actionLabel: "Abrir Social Relay",
    },
    {
      id: "github-discussions", name: "GitHub Discussions y foros open source", category: "Comunidad · eventos y moderación", state: "pending",
      stateLabel: "Integración específica pendiente",
      summary: "El webhook de colaboración actual procesa eventos de pull requests; no es una integración de Discussions ni un conector universal de foros.",
      detail: "La siguiente implementación debe definir proveedor, firma, idempotencia, consentimiento, moderación y límites de publicación antes de activar efectos externos.",
      href: "https://github.com/OsoPanda1/desarrollo-tamv-online-network", actionLabel: "Revisar repositorio",
    },
  ]
}
