/**
 * Tipos de publicación, etiquetas, licencias, huella de contenido y citas.
 * Módulo puro (solo node:crypto) compartido por la API y las pruebas.
 */
import { createHash } from "node:crypto";
import { FORUM_KIND_IDS, FORUM_LICENSES, FORUM_LIMITS, type ForumKindId } from "./policy.ts";

export type TopicMetadata = {
  kind: ForumKindId;
  tags: string[];
  license: string | null;
  externalDoi: string | null;
  eventStartsAt: string | null;
  eventUrl: string | null;
  pollOptions: string[];
};

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const TAG_PATTERN = /^[a-z0-9ñ]+(?:-[a-z0-9ñ]+)*$/;
const DOI_PATTERN = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/;

export function normalizeTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/([aeiou])[\u0300-\u036f]+/g, "$1")
    .normalize("NFC")
    .replace(/[\s_]+/g, "-");
}

export function parseTags(input: unknown): Parsed<string[]> {
  if (input === undefined || input === null) return { ok: true, value: [] };
  if (!Array.isArray(input) || !input.every((tag) => typeof tag === "string")) {
    return { ok: false, error: "Las etiquetas deben enviarse como una lista de texto." };
  }
  const tags = [...new Set((input as string[]).map(normalizeTag).filter(Boolean))];
  if (tags.length > FORUM_LIMITS.tagsPerTopic) return { ok: false, error: `Usa hasta ${FORUM_LIMITS.tagsPerTopic} etiquetas.` };
  if (!tags.every((tag) => tag.length >= 2 && tag.length <= FORUM_LIMITS.tagMaxLength && TAG_PATTERN.test(tag))) {
    return { ok: false, error: `Cada etiqueta usa letras, números y guiones (2 a ${FORUM_LIMITS.tagMaxLength} caracteres).` };
  }
  return { ok: true, value: tags };
}

function optionalText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseTopicMetadata(data: Record<string, unknown>, now: number = Date.now()): Parsed<TopicMetadata> {
  const kind = data.kind === undefined ? "discussion" : data.kind;
  if (typeof kind !== "string" || !(FORUM_KIND_IDS as readonly string[]).includes(kind)) {
    return { ok: false, error: "Tipo de publicación no válido." };
  }
  const tags = parseTags(data.tags);
  if (!tags.ok) return tags;

  const license = optionalText(data.license) || null;
  if (license && !FORUM_LICENSES.some((item) => item.id === license)) return { ok: false, error: "Licencia no válida." };
  if (kind === "publication" && !license) return { ok: false, error: "Una publicación citable necesita una licencia." };

  const externalDoi = optionalText(data.externalDoi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") || null;
  if (externalDoi && (externalDoi.length > 200 || !DOI_PATTERN.test(externalDoi))) return { ok: false, error: "El DOI no tiene un formato válido." };

  let eventStartsAt: string | null = null;
  let eventUrl: string | null = null;
  if (kind === "event") {
    const startsAt = Date.parse(optionalText(data.eventStartsAt));
    if (!Number.isFinite(startsAt) || startsAt <= now) return { ok: false, error: "Un evento necesita una fecha y hora futuras." };
    eventStartsAt = new Date(startsAt).toISOString();
    const url = optionalText(data.eventUrl);
    if (url) {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:" || parsed.username || parsed.password || url.length > 500) throw new Error("invalid");
        eventUrl = parsed.toString();
      } catch {
        return { ok: false, error: "El enlace del evento debe ser https." };
      }
    }
  }

  const rawOptions = data.pollOptions;
  let pollOptions: string[] = [];
  if (rawOptions !== undefined && rawOptions !== null) {
    if (!Array.isArray(rawOptions) || !rawOptions.every((item) => typeof item === "string")) {
      return { ok: false, error: "Las opciones de la encuesta deben ser texto." };
    }
    pollOptions = (rawOptions as string[]).map((item) => item.trim()).filter(Boolean);
    if (pollOptions.length > 0 && (
      pollOptions.length < 2 || pollOptions.length > FORUM_LIMITS.pollOptionsMax ||
      new Set(pollOptions).size !== pollOptions.length || pollOptions.some((item) => item.length > 120)
    )) {
      return { ok: false, error: `Una encuesta necesita de 2 a ${FORUM_LIMITS.pollOptionsMax} opciones distintas (hasta 120 caracteres).` };
    }
  }

  return { ok: true, value: { kind: kind as ForumKindId, tags: tags.value, license, externalDoi, eventStartsAt, eventUrl, pollOptions } };
}

export function countLinks(text: string): number {
  return text.match(/\b(?:https?:\/\/|www\.)\S+/gi)?.length ?? 0;
}

/** SHA-256 del texto exacto de una versión (título y cuerpo, en forma NFC). */
export function contentSha256(title: string | null, body: string): string {
  return createHash("sha256")
    .update(JSON.stringify({ body: body.normalize("NFC"), title: title === null ? null : title.normalize("NFC") }))
    .digest("hex");
}

export type CitationSource = {
  id: string;
  title: string;
  authorName: string;
  createdAt: string;
  updatedAt: string | null;
  version: number;
  license: string | null;
  externalDoi: string | null;
  contentSha256: string;
  url: string;
};

export const CITATION_FORMATS = ["text", "bibtex", "csl"] as const;
export type CitationFormat = (typeof CITATION_FORMATS)[number];

function bibtexEscape(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\{}%&$#_]/g, (match) => {
    if (match === "\\") return "\\textbackslash{}";
    return `\\${match}`;
  });
}

/** Cita de la versión vigente. Nunca inventa un DOI: solo incluye el que declaró el autor. */
export function formatCitation(source: CitationSource, format: CitationFormat): { contentType: string; body: string } {
  const issued = new Date(source.updatedAt ?? source.createdAt);
  const year = issued.getUTCFullYear();
  const note = `Versión ${source.version}; SHA-256 ${source.contentSha256}`;
  if (format === "bibtex") {
    const fields = [
      `  author = {${bibtexEscape(source.authorName)}}`,
      `  title = {${bibtexEscape(source.title)}}`,
      `  year = {${year}}`,
      `  howpublished = {Foro TAMV Online Network}`,
      `  url = {${source.url}}`,
      ...(source.externalDoi ? [`  doi = {${source.externalDoi}}`] : []),
      `  note = {${note}}`,
    ];
    return { contentType: "application/x-bibtex; charset=utf-8", body: `@misc{tamv-${source.id.slice(0, 8)}-v${source.version},\n${fields.join(",\n")}\n}\n` };
  }
  if (format === "csl") {
    return {
      contentType: "application/vnd.citationstyles.csl+json; charset=utf-8",
      body: JSON.stringify({
        id: source.id,
        type: "post",
        title: source.title,
        author: [{ literal: source.authorName }],
        issued: { "date-parts": [[year, issued.getUTCMonth() + 1, issued.getUTCDate()]] },
        "container-title": "Foro TAMV Online Network",
        URL: source.url,
        version: String(source.version),
        ...(source.externalDoi ? { DOI: source.externalDoi } : {}),
        ...(source.license ? { license: source.license } : {}),
        note,
      }, null, 2),
    };
  }
  const doi = source.externalDoi ? ` https://doi.org/${source.externalDoi}` : "";
  return {
    contentType: "text/plain; charset=utf-8",
    body: `${source.authorName} (${year}). ${source.title} (versión ${source.version}). Foro TAMV Online Network. ${source.url}${doi} [SHA-256 ${source.contentSha256}]\n`,
  };
}
