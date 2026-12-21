/**
 * Archivo documental — lógica pura.
 *
 * Este módulo no lee disco, no consulta la base de datos y no importa Next.js.
 * Valida y consulta el índice derivado del repositorio público
 * `OsoPanda1/documentacion-total-tamv-online` (ver
 * `data/archive/documentacion-total-tamv-online.v1.json`).
 *
 * El índice describe lo que el archivo contiene (nombre, tipo, tamaño, hash y
 * categoría) y señala copias duplicadas. No copia los documentos, no certifica
 * licencias y no afirma que su contenido esté ratificado, desplegado o vigente.
 */

export const DOCUMENT_ARCHIVE_SCHEMA = "tamv-document-archive/v1" as const;

export const CANONICAL_FEDERATION_CODES = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const;

const SHA256_HEX = /^[0-9a-f]{64}$/u;
const ARCHIVE_ID = /^[a-z0-9][a-z0-9-]{0,119}$/u;
const MAX_QUERY_CHARS = 120;
const DEFAULT_LIMIT = 60;
const MAX_LIMIT = 200;

/** Cadenas con forma de credencial: el índice nunca debe publicarlas, sólo marcarlas como redactadas. */
const CREDENTIAL_PATTERNS: readonly RegExp[] = Object.freeze([
  /ghp_[A-Za-z0-9]{20,}/u,
  /github_pat_[A-Za-z0-9_]{20,}/u,
  /gho_[A-Za-z0-9]{20,}/u,
  /ghs_[A-Za-z0-9]{20,}/u,
  /sk-[A-Za-z0-9]{20,}/u,
]);

export interface ArchiveDocument {
  id: string;
  file: string;
  kind: string;
  bytes: number;
  sha256: string;
  title: string;
  textChars: number;
  category: string;
  textSha256?: string;
  duplicateGroup?: string;
  canonicalCandidate?: boolean;
  placeholder?: boolean;
  credentialRedacted?: boolean;
}

export interface ArchiveCategory {
  id: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  federationCodes: string[];
}

export interface ArchiveDuplicateGroup {
  groupId: string;
  members: string[];
  canonicalId: string;
  redundantIds: string[];
  textChars: number;
}

export interface DocumentArchiveSource {
  repository: string;
  url: string;
  defaultBranch: string;
  commit: string;
  capturedAt: string;
  licenseAudit: string;
  runtimeIntegration: string;
}

export interface DocumentArchiveSummary {
  files: number;
  withText: number;
  totalTextChars: number;
  totalBytes: number;
  emptyOrPlaceholder: number;
  duplicateGroups: number;
  redundantCopies: number;
  canonicalCandidates: number;
  credentialRedacted: number;
  byCategory: Record<string, number>;
  byKind: Record<string, number>;
}

export interface DocumentArchive {
  schema: typeof DOCUMENT_ARCHIVE_SCHEMA;
  snapshotDate: string;
  source: DocumentArchiveSource;
  statement: string;
  categories: ArchiveCategory[];
  summary: DocumentArchiveSummary;
  duplicates: ArchiveDuplicateGroup[];
  documents: ArchiveDocument[];
}

export interface ArchiveQuery {
  q?: string | null;
  category?: string | null;
  onlyCanonical?: boolean;
  limit?: number | null;
}

export interface ArchiveQueryResult {
  total: number;
  matched: number;
  returned: number;
  query: { q: string; category: string | null; onlyCanonical: boolean };
  documents: ArchiveDocument[];
}

/** Minúsculas, sin diacríticos, espacios colapsados y longitud acotada. */
export function normalizeSearch(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, MAX_QUERY_CHARS);
}

/**
 * Valida la coherencia interna del índice. Devuelve la lista de errores; una
 * lista vacía significa que el índice puede publicarse.
 */
export function validateDocumentArchive(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object") return ["El índice no es un objeto."];
  const archive = input as Partial<DocumentArchive>;

  if (archive.schema !== DOCUMENT_ARCHIVE_SCHEMA) {
    errors.push(`schema: se esperaba ${DOCUMENT_ARCHIVE_SCHEMA}.`);
  }
  if (!archive.source || typeof archive.source.url !== "string" || !archive.source.url.startsWith("https://github.com/")) {
    errors.push("source.url: debe apuntar al repositorio público en GitHub.");
  }
  if (typeof archive.statement !== "string" || archive.statement.length < 40) {
    errors.push("statement: falta la declaración de alcance y límites.");
  }
  if (!Array.isArray(archive.categories) || archive.categories.length === 0) {
    errors.push("categories: debe declarar al menos una categoría.");
  }
  if (!Array.isArray(archive.documents) || archive.documents.length === 0) {
    errors.push("documents: el índice está vacío.");
    return errors;
  }
  if (!Array.isArray(archive.duplicates)) errors.push("duplicates: debe ser una lista.");

  const categoryIds = new Set<string>();
  for (const category of archive.categories ?? []) {
    if (!ARCHIVE_ID.test(category.id ?? "")) errors.push(`categories: id inválido (${category.id}).`);
    if (categoryIds.has(category.id)) errors.push(`categories: id duplicado (${category.id}).`);
    categoryIds.add(category.id);
    if (!category.nameEs || !category.nameEn) errors.push(`categories.${category.id}: faltan nombres es/en.`);
    if (!Array.isArray(category.federationCodes) || category.federationCodes.length === 0) {
      errors.push(`categories.${category.id}: debe mapear al menos una federación canónica.`);
    }
    for (const code of category.federationCodes ?? []) {
      if (!(CANONICAL_FEDERATION_CODES as readonly string[]).includes(code)) {
        errors.push(`categories.${category.id}: federación desconocida (${code}).`);
      }
    }
  }

  const seenIds = new Set<string>();
  const seenFiles = new Set<string>();
  for (const document of archive.documents ?? []) {
    const label = document?.id ?? "(sin id)";
    if (!ARCHIVE_ID.test(document?.id ?? "")) errors.push(`documents.${label}: id inválido.`);
    if (seenIds.has(document.id)) errors.push(`documents.${label}: id duplicado.`);
    seenIds.add(document.id);
    if (typeof document.file !== "string" || document.file.length === 0 || /[/\\]/u.test(document.file)) {
      errors.push(`documents.${label}: file debe ser un nombre de archivo plano.`);
    }
    if (seenFiles.has(document.file)) errors.push(`documents.${label}: archivo duplicado (${document.file}).`);
    seenFiles.add(document.file);
    if (!Number.isInteger(document.bytes) || document.bytes < 0) errors.push(`documents.${label}: bytes inválidos.`);
    if (!SHA256_HEX.test(document.sha256 ?? "")) errors.push(`documents.${label}: sha256 inválido.`);
    if (!Number.isInteger(document.textChars) || document.textChars < 0) errors.push(`documents.${label}: textChars inválido.`);
    if (!categoryIds.has(document.category)) errors.push(`documents.${label}: categoría desconocida (${document.category}).`);
    if (document.textSha256 !== undefined && !SHA256_HEX.test(document.textSha256)) {
      errors.push(`documents.${label}: textSha256 inválido.`);
    }
    if (document.canonicalCandidate && document.placeholder) {
      errors.push(`documents.${label}: un marcador vacío no puede ser candidato canónico.`);
    }
    if (document.canonicalCandidate && document.textChars < 6000) {
      errors.push(`documents.${label}: un candidato canónico debe tener al menos 6000 caracteres de texto.`);
    }
    if (CREDENTIAL_PATTERNS.some((pattern) => pattern.test(`${document.title} ${document.file}`))) {
      errors.push(`documents.${label}: contiene una cadena con forma de credencial sin redactar.`);
    }
  }

  const byId = new Map((archive.documents ?? []).map((document) => [document.id, document]));
  for (const group of archive.duplicates ?? []) {
    if (!group.canonicalId || !group.members?.includes(group.canonicalId)) {
      errors.push(`duplicates.${group.groupId}: canonicalId debe pertenecer al grupo.`);
      continue;
    }
    for (const id of group.members) {
      const document = byId.get(id);
      if (!document) errors.push(`duplicates.${group.groupId}: miembro inexistente (${id}).`);
      else if (document.duplicateGroup !== group.groupId) {
        errors.push(`duplicates.${group.groupId}: ${id} no apunta al grupo.`);
      }
    }
    const canonical = byId.get(group.canonicalId);
    if (canonical && group.members.some((id) => id !== group.canonicalId && (byId.get(id)?.textChars ?? 0) > canonical.textChars)) {
      errors.push(`duplicates.${group.groupId}: el canónico no es el miembro con más texto.`);
    }
    if ((group.redundantIds ?? []).includes(group.canonicalId)) {
      errors.push(`duplicates.${group.groupId}: el canónico no puede ser redundante.`);
    }
  }

  const summary = archive.summary;
  if (!summary) {
    errors.push("summary: falta el resumen.");
  } else {
    if (summary.files !== archive.documents.length) errors.push("summary.files: no coincide con documents.");
    if (summary.duplicateGroups !== (archive.duplicates ?? []).length) {
      errors.push("summary.duplicateGroups: no coincide con duplicates.");
    }
    const withText = archive.documents.filter((document) => document.textChars > 0).length;
    if (summary.withText !== withText) errors.push("summary.withText: no coincide con documents.");
    const placeholders = archive.documents.filter((document) => document.placeholder).length;
    if (summary.emptyOrPlaceholder !== placeholders) {
      errors.push("summary.emptyOrPlaceholder: no coincide con documents.");
    }
    const candidates = archive.documents.filter((document) => document.canonicalCandidate).length;
    if (summary.canonicalCandidates !== candidates) {
      errors.push("summary.canonicalCandidates: no coincide con documents.");
    }
    const redundant = (archive.duplicates ?? []).reduce((total, group) => total + group.redundantIds.length, 0);
    if (summary.redundantCopies !== redundant) errors.push("summary.redundantCopies: no coincide con duplicates.");
    const redacted = archive.documents.filter((document) => document.credentialRedacted).length;
    if (summary.credentialRedacted !== redacted) {
      errors.push("summary.credentialRedacted: no coincide con documents.");
    }
  }

  return errors;
}

/** URL de lectura del documento en el repositorio de origen (no se copia el archivo). */
export function archiveDocumentUrl(source: DocumentArchiveSource, file: string): string {
  const base = source.url.replace(/\/+$/u, "");
  const branch = encodeURIComponent(source.defaultBranch || "main");
  return `${base}/blob/${branch}/${encodeURIComponent(file)}`;
}

/**
 * Filtra y ordena documentos del archivo. Lo comparten el endpoint público y el
 * explorador del navegador para que ambos respondan exactamente lo mismo.
 */
export function filterDocuments<T extends ArchiveDocument>(documents: readonly T[], query: ArchiveQuery = {}): T[] {
  const q = normalizeSearch(query.q);
  const requestedCategory = typeof query.category === "string" ? query.category.trim() : "";
  const category = requestedCategory.length > 0 ? requestedCategory : null;
  const onlyCanonical = Boolean(query.onlyCanonical);
  const terms = q.length > 0 ? q.split(" ").filter(Boolean) : [];

  return documents
    .filter((document) => {
      if (category && document.category !== category) return false;
      if (onlyCanonical && !document.canonicalCandidate) return false;
      if (terms.length === 0) return true;
      const haystack = normalizeSearch(`${document.title} ${document.file} ${document.id}`);
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => b.textChars - a.textChars || a.title.localeCompare(b.title, "es"));
}

/** Busca y filtra documentos del archivo sin mutar la entrada. */
export function searchDocuments(archive: DocumentArchive, query: ArchiveQuery = {}): ArchiveQueryResult {
  const q = normalizeSearch(query.q);
  const requestedCategory = typeof query.category === "string" ? query.category.trim() : "";
  const category = archive.categories.some((item) => item.id === requestedCategory) ? requestedCategory : null;
  const onlyCanonical = Boolean(query.onlyCanonical);
  const rawLimit = Number(query.limit ?? DEFAULT_LIMIT);
  const limit = Number.isFinite(rawLimit) ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(rawLimit))) : DEFAULT_LIMIT;
  const matched = filterDocuments(archive.documents, { q, category, onlyCanonical });

  return {
    total: archive.documents.length,
    matched: matched.length,
    returned: Math.min(limit, matched.length),
    query: { q, category, onlyCanonical },
    documents: matched.slice(0, limit),
  };
}

/** Etiqueta legible del tamaño de texto; 0 se muestra como "sin texto". */
export function formatTextSize(textChars: number): string {
  if (!Number.isFinite(textChars) || textChars <= 0) return "0";
  if (textChars >= 1_000_000) return `${(textChars / 1_000_000).toFixed(1)} M`;
  if (textChars >= 1_000) return `${Math.round(textChars / 1_000)} k`;
  return String(textChars);
}
