/**
 * Utilidades de texto deterministas para la capa cognitiva.
 *
 * No usan modelos, embeddings ni red. La misma entrada produce siempre la misma
 * salida, lo que permite probar y auditar cada recuperación.
 */

const STOPWORDS = new Set([
  "a", "al", "algo", "ante", "así", "como", "con", "contra", "cual", "cuando",
  "de", "del", "desde", "donde", "durante", "e", "el", "ella", "ellas", "ellos",
  "en", "entre", "era", "es", "esa", "ese", "eso", "esta", "este", "esto",
  "fue", "ha", "hacia", "hasta", "hay", "la", "las", "le", "les", "lo", "los",
  "más", "me", "mi", "mis", "muy", "no", "nos", "o", "para", "pero", "por",
  "que", "qué", "se", "ser", "si", "sin", "sobre", "son", "su", "sus", "también",
  "te", "tiene", "todo", "todos", "tu", "un", "una", "uno", "y", "ya", "yo",
  "the", "and", "for", "from", "that", "this", "with", "are", "was", "were",
]);

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

export function uniqueTerms(value: string): string[] {
  return [...new Set(tokenize(value))].sort();
}

export function splitSentences(value: string): string[] {
  return value
    .replace(/\s+/gu, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 40);
}

/** Minúsculas sin acentos conservando la longitud, para que los índices coincidan. */
function foldPreservingLength(value: string): string {
  let folded = "";
  for (let index = 0; index < value.length; index += 1) {
    folded += (value[index].normalize("NFD")[0] ?? value[index]).toLowerCase()[0] ?? value[index];
  }
  return folded;
}

export function excerptAround(text: string, query: string, max = 280): string {
  if (text.length <= max) return text.trim();
  const terms = tokenize(query);
  const folded = foldPreservingLength(text);
  let index = -1;
  for (const term of terms) {
    const found = folded.indexOf(term);
    if (found >= 0 && (index < 0 || found < index)) index = found;
  }
  if (index < 0) return `${text.slice(0, max).trim()}…`;
  const start = Math.max(0, index - Math.floor(max / 3));
  const slice = text.slice(start, start + max).trim();
  return `${start > 0 ? "…" : ""}${slice}${start + max < text.length ? "…" : ""}`;
}

/**
 * Secciones y sus conjuntos de tokens, cacheados por texto exacto con tope
 * LRU: los documentos ganadores de ORION se repiten entre consultas y antes
 * se retokenizaban enteros en cada una. Clave = texto completo, así que un
 * corpus recargado con texto distinto nunca sirve secciones viejas.
 */
const PASSAGE_CACHE_MAX = 128;
const passageCache = new Map<string, Array<{ part: string; tokens: Set<string> }>>();

function passageSections(text: string): Array<{ part: string; tokens: Set<string> }> {
  const cached = passageCache.get(text);
  if (cached) {
    passageCache.delete(text);
    passageCache.set(text, cached);
    return cached;
  }
  const sections = text
    .split(/(?=^#{1,4}\s)/mu)
    .filter((part) => part.trim().length > 0)
    .map((part) => ({ part, tokens: new Set(tokenize(part)) }));
  passageCache.set(text, sections);
  if (passageCache.size > PASSAGE_CACHE_MAX) {
    const oldest = passageCache.keys().next().value;
    if (oldest !== undefined) passageCache.delete(oldest);
  }
  return sections;
}

/** Sección de Markdown que mejor cubre la consulta (la primera, si empatan). */
export function bestPassage(text: string, query: string): { section: string | null; excerpt: string } {
  const terms = [...new Set(tokenize(query))];
  const sections = passageSections(text);
  let best = sections[0]?.part ?? text;
  let bestScore = -1;
  for (const { part, tokens } of sections) {
    const score = terms.length === 0
      ? 0
      : terms.filter((term) => tokens.has(term)).length / terms.length;
    if (score > bestScore) {
      best = part;
      bestScore = score;
    }
  }
  const heading = /^#{1,4}\s+(.+)$/mu.exec(best);
  return { section: heading ? heading[1].trim() : null, excerpt: excerptAround(best, query) };
}

export function coverage(queryTerms: string[], text: string): number {
  if (queryTerms.length === 0) return 0;
  const tokens = new Set(tokenize(text));
  return queryTerms.filter((term) => tokens.has(term)).length / queryTerms.length;
}

export function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
