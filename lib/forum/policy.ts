// Single source of truth for the community forum's categories, rules, limits and
// attachment policy. Pure module (no imports) so the API, the UI and the tests
// read the same values. The category ids must match the CHECK constraint in
// migrations/0012_community_forum.sql; tests/forum-policy.test.mjs enforces it.

export const FORUM_CATEGORY_POLICY = [
  {
    id: "general",
    label: "General",
    description: "Temas abiertos de la comunidad que no encajan en otra categoría.",
    starters: ["¿Qué te trajo a TAMV y qué esperas construir aquí?", "¿Qué herramienta usas a diario y por qué?"],
  },
  {
    id: "research",
    label: "Investigación",
    description: "Preguntas, hallazgos y métodos. Cita fuentes verificables y di qué parte es hipótesis.",
    starters: ["¿Qué fuentes usaste para sostener esta afirmación?", "Propón una métrica para evaluar un proyecto comunitario"],
  },
  {
    id: "projects",
    label: "Proyectos",
    description: "Propuestas, avances y necesidades de proyectos de código abierto de la comunidad.",
    starters: ["Presenta tu proyecto: problema, alcance y qué necesitas", "Busco colaboradores para una tarea concreta"],
  },
  {
    id: "community",
    label: "Comunidad",
    description: "Organización, encuentros, acuerdos y bienvenida a nuevas personas.",
    starters: ["Propuesta de encuentro o sesión de trabajo", "Presentación de nuevas personas en la comunidad"],
  },
] as const;

export type ForumCategoryId = (typeof FORUM_CATEGORY_POLICY)[number]["id"];
export const FORUM_CATEGORY_IDS: readonly ForumCategoryId[] = FORUM_CATEGORY_POLICY.map((category) => category.id);

export const FORUM_KINDS = [
  { id: "discussion", label: "Conversación", description: "Debate abierto sobre un tema." },
  { id: "question", label: "Pregunta", description: "Busca una respuesta; puedes marcar la que resuelve tu duda." },
  { id: "project", label: "Proyecto", description: "Muestra lo que construyes y pide pruebas, revisión o colaboración." },
  { id: "publication", label: "Publicación citable", description: "Trabajo con licencia, versiones, huella SHA-256 y cita exportable." },
  { id: "announcement", label: "Anuncio", description: "Avisos oficiales de moderación." },
  { id: "event", label: "Evento", description: "Encuentro o sesión con fecha y confirmación de asistencia." },
] as const;

export type ForumKindId = (typeof FORUM_KINDS)[number]["id"];
export const FORUM_KIND_IDS: readonly ForumKindId[] = FORUM_KINDS.map((kind) => kind.id);

export const FORUM_LICENSES = [
  { id: "CC-BY-4.0", label: "Creative Commons Atribución 4.0" },
  { id: "CC-BY-SA-4.0", label: "Creative Commons Atribución-CompartirIgual 4.0" },
  { id: "CC0-1.0", label: "CC0 1.0 (dominio público)" },
  { id: "Apache-2.0", label: "Apache License 2.0" },
  { id: "MIT", label: "MIT" },
  { id: "all-rights-reserved", label: "Todos los derechos reservados" },
] as const;

export const FORUM_SORTS = [
  { id: "activity", label: "Actividad reciente" },
  { id: "newest", label: "Más nuevas" },
  { id: "top", label: "Más valoradas" },
  { id: "unanswered", label: "Sin respuesta" },
] as const;

export const FORUM_RULES = [
  { id: "respect", title: "Respeto", text: "Sin acoso, insultos, amenazas ni discriminación por origen, género, creencias o condición." },
  { id: "no-spam", title: "Sin spam", text: "Nada de publicidad no solicitada, cadenas ni publicaciones repetidas." },
  { id: "privacy", title: "Datos personales", text: "No publiques datos personales ajenos ni información privada sin consentimiento de la persona." },
  { id: "sources", title: "Fuentes", text: "En investigación, cita fuentes verificables y distingue hechos de opiniones e hipótesis." },
  { id: "legal", title: "Contenido legal", text: "No compartas contenido ilegal, software malicioso ni credenciales de acceso." },
  { id: "files", title: "Archivos", text: "Solo los tipos permitidos, hasta dos archivos por publicación y 1,5 MB por archivo. No subas documentos con datos sensibles." },
  { id: "integrity", title: "Autoría e integridad", text: "Publica solo trabajo propio o con permiso, declara la licencia correcta y no manipules votos ni reacciones." },
] as const;

export const FORUM_REPORT_REASONS = [
  { id: "spam", label: "Spam o publicidad" },
  { id: "harassment", label: "Acoso o insultos" },
  { id: "misinformation", label: "Información falsa o engañosa" },
  { id: "privacy", label: "Datos personales expuestos" },
  { id: "illegal", label: "Contenido ilegal o malicioso" },
  { id: "other", label: "Otro motivo" },
] as const;

export type ForumReportReasonId = (typeof FORUM_REPORT_REASONS)[number]["id"];

export const FORUM_LIMITS = {
  topicTitleMin: 5,
  topicTitleMax: 180,
  topicBodyMin: 10,
  topicBodyMax: 6000,
  replyMin: 2,
  replyMax: 4000,
  topicsPerHour: 5,
  repliesPerHour: 20,
  reportsPerHour: 10,
  reactionsPerHour: 60,
  reportDetailsMax: 500,
  moderationNoteMin: 10,
  moderationNoteMax: 1000,
  tagsPerTopic: 5,
  tagMaxLength: 32,
  pollOptionsMax: 6,
  editsPerHour: 30,
  sanctionMaxDays: 90,
  attachmentsPerPost: 2,
  attachmentMaxBytes: 1_572_864, // 1.5 MiB per file
  attachmentsTotalMaxBytes: 3_145_728, // 3 MiB per post
  // Vercel Functions cap request bodies at 4.5 MB. Base64 adds 4/3 overhead and the
  // JSON envelope needs room, so the JSON body limit stays below the platform cap.
  postBodyMaxBytes: 4_400_000,
  filenameMaxLength: 120,
} as const;

export const FORUM_ATTACHMENT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/markdown",
] as const;

export type ForumAttachmentMimeType = (typeof FORUM_ATTACHMENT_MIME_TYPES)[number];

/**
 * Normalizes user-authored plain text at the forum boundary. Markup remains text
 * and is rendered by React as text; this intentionally does not reinterpret or
 * strip HTML-like content, which could destroy legitimate discussion.
 */
export function sanitizeForumText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
    .trim();
}

export function isForumCategory(value: unknown): value is ForumCategoryId {
  return typeof value === "string" && (FORUM_CATEGORY_IDS as readonly string[]).includes(value);
}

export function isForumReportReason(value: unknown): value is ForumReportReasonId {
  return typeof value === "string" && FORUM_REPORT_REASONS.some((reason) => reason.id === value);
}

const TEXT_TYPES: readonly string[] = ["text/plain", "text/markdown"];

/**
 * Decides the real type of a file from its bytes, never from the client's claim.
 * Returns the sniffed type only when it matches the declared one (text types are
 * accepted as UTF-8 without NUL bytes). Anything else is rejected.
 */
export function detectAttachmentMimeType(
  bytes: Uint8Array,
  declared: string,
): { ok: true; mimeType: ForumAttachmentMimeType } | { ok: false; error: string } {
  const unsupported = { ok: false as const, error: "Tipo de archivo no permitido." };
  if (!(FORUM_ATTACHMENT_MIME_TYPES as readonly string[]).includes(declared)) return unsupported;
  if (bytes.length === 0 || bytes.length > FORUM_LIMITS.attachmentMaxBytes) {
    return { ok: false, error: `Cada archivo debe pesar entre 1 byte y ${FORUM_LIMITS.attachmentMaxBytes / 1024 / 1024} MB.` };
  }
  const mismatch = { ok: false as const, error: "El contenido del archivo no corresponde a su tipo." };
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (declared === "image/png") {
    return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? { ok: true, mimeType: declared } : mismatch;
  }
  if (declared === "image/jpeg") {
    return startsWith([0xff, 0xd8, 0xff]) ? { ok: true, mimeType: declared } : mismatch;
  }
  if (declared === "image/webp") {
    const riff = startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8);
    return riff ? { ok: true, mimeType: declared } : mismatch;
  }
  if (declared === "application/pdf") {
    return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]) ? { ok: true, mimeType: declared } : mismatch;
  }
  if (TEXT_TYPES.includes(declared)) {
    if (bytes.includes(0)) return mismatch;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return mismatch;
    }
    return { ok: true, mimeType: declared as ForumAttachmentMimeType };
  }
  return unsupported;
}

/** Strict standard base64 (no whitespace, correct padding). Returns null when invalid. */
export function decodeStrictBase64(value: string): Uint8Array | null {
  if (value.length === 0 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value) return null;
  return new Uint8Array(bytes);
}

/** Keeps a readable, safe file name: no path separators, control characters or reserved symbols. */
export function sanitizeAttachmentFilename(name: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, FORUM_LIMITS.filenameMaxLength)
    .trim();
  return cleaned.length > 0 ? cleaned : "archivo";
}
