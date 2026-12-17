/**
 * Respuestas locales de Isabella.
 *
 * Conversación extractiva y determinista sobre el corpus versionado: recupera
 * secciones (BM25), selecciona las frases que cubren la pregunta y cita cada
 * una. No usa modelos ni red y no redacta hechos que no estén en las fuentes.
 * Si la evidencia no alcanza, lo dice.
 */
import registry from "../../data/isabella/capabilities.json" with { type: "json" };
import { scanForSecrets } from "../skills/output-gate.ts";
import { normalizeText, round, tokenize } from "./text.ts";
import type { Corpus } from "./types.ts";

export type AnswerIntent =
  | "greeting"
  | "identity"
  | "capabilities"
  | "knowledge"
  | "no_evidence"
  | "secret_refused";

export interface AnswerStatement {
  text: string;
  ref: number;
}

export interface AnswerSource {
  ref: number;
  title: string;
  path: string;
  section: string | null;
}

export interface IsabellaAnswer {
  mode: "local_extractive";
  intent: AnswerIntent;
  answer: string;
  statements: AnswerStatement[];
  sources: AnswerSource[];
  /** Proporción de términos de la pregunta presentes en lo citado; no mide veracidad. */
  coverage: number;
  confidence: "alta" | "media" | "baja" | "ninguna";
  gaps: string[];
  followUps: string[];
}

interface Section {
  path: string;
  title: string;
  heading: string | null;
  body: string;
  stems: Map<string, number>;
  headingStems: Set<string>;
  /** Encabezado propio, sin el título del documento. */
  ownStems: Set<string>;
  /** Primera sección del documento: suele contener la definición. */
  intro: boolean;
  length: number;
  /** Encabezado normalizado, precomputado para la coincidencia exacta. */
  normalizedHeading: string | null;
  /** Unidades citables con sus raíces; se calculan una vez, bajo demanda. */
  units: Array<{ text: string; order: number; present: Set<string> }> | null;
}

interface AnswerIndex {
  sections: Section[];
  /** Frecuencia documental por raíz: antes se reescaneaban todas las secciones por término y consulta. */
  documentFrequency: Map<string, number>;
  averageLength: number;
}

/** Palabras de la pregunta que no ayudan a localizar evidencia. */
const QUESTION_NOISE = new Set([
  "quien", "quienes", "cual", "cuales", "como", "cuando", "donde", "cuanto", "cuantos", "cuantas",
  "puedo", "puede", "pueden", "podria", "hacer", "hago", "hace", "dime", "dame", "explica",
  "explicame", "quiero", "saber", "necesito", "favor", "isabella", "tamv", "sirve", "existe",
  "tienes", "tienen", "esta", "estan", "algun", "alguna", "what", "who", "how", "can", "does",
  "please", "about", "which",
]);

/** Raíz aproximada en español: suficiente para unir plurales y conjugaciones frecuentes. */
export function stem(token: string): string {
  let value = token;
  for (const suffix of ["adoras", "adores", "adora", "ador", "aciones", "acion", "amiento", "imiento", "ando", "iendo", "ados", "adas", "idos", "idas", "ado", "ada", "ido", "ida"]) {
    if (value.length - suffix.length >= 4 && value.endsWith(suffix)) return value.slice(0, -suffix.length);
  }
  if (value.length > 4 && value.endsWith("es")) value = value.slice(0, -2);
  else if (value.length > 3 && value.endsWith("s")) value = value.slice(0, -1);
  if (value.length > 5 && /(?:ar|er|ir)$/u.test(value)) value = value.slice(0, -2);
  else if (value.length > 4 && /[aeo]$/u.test(value)) value = value.slice(0, -1);
  return value;
}

function stems(text: string): string[] {
  return tokenize(text).map(stem);
}

export function questionTerms(question: string): Array<{ word: string; stem: string }> {
  const seen = new Set<string>();
  const terms: Array<{ word: string; stem: string }> = [];
  for (const word of tokenize(question)) {
    if (QUESTION_NOISE.has(word)) continue;
    const root = stem(word);
    if (seen.has(root)) continue;
    seen.add(root);
    terms.push({ word, stem: root });
  }
  return terms;
}

const indexCache = new WeakMap<Corpus, AnswerIndex>();

function buildIndex(corpus: Corpus): AnswerIndex {
  const cached = indexCache.get(corpus);
  if (cached) return cached;
  const sections: Section[] = [];
  for (const document of corpus.documents) {
    // Los bloques de código no aportan frases legibles y confunden los encabezados.
    const text = document.text.replace(/^```[\s\S]*?^```/gmu, " ");
    let first = true;
    for (const part of text.split(/(?=^#{1,4}\s)/mu)) {
      const match = /^#{1,4}\s+(.+)$/mu.exec(part);
      const body = (match ? part.slice(match.index + match[0].length) : part).trim();
      if (body.length < 20) continue;
      const heading = match ? plain(match[1]) : null;
      const counts = new Map<string, number>();
      // `documentTitle` conserva el título del archivo; en corpus troceados
      // `title` es sólo el encabezado de la sección y repetirlo inflaría sus términos.
      const documentTitle = document.documentTitle ?? document.title;
      const context = heading && heading !== documentTitle ? `${documentTitle} ${heading}` : documentTitle;
      const all = stems(`${context} ${body}`);
      for (const item of all) counts.set(item, (counts.get(item) ?? 0) + 1);
      sections.push({
        path: document.path,
        title: document.title,
        heading,
        body,
        stems: counts,
        headingStems: new Set(stems(`${heading ?? ""} ${documentTitle}`)),
        ownStems: new Set(match && !match[0].startsWith("# ") ? stems(heading ?? "") : []),
        intro: first,
        length: Math.max(all.length, 1),
        normalizedHeading: heading ? normalizeText(heading) : null,
        units: null,
      });
      first = false;
    }
  }
  const documentFrequency = new Map<string, number>();
  let totalLength = 0;
  for (const section of sections) {
    totalLength += section.length;
    for (const root of section.stems.keys()) {
      documentFrequency.set(root, (documentFrequency.get(root) ?? 0) + 1);
    }
  }
  const index: AnswerIndex = {
    sections,
    documentFrequency,
    averageLength: totalLength / Math.max(sections.length, 1),
  };
  indexCache.set(corpus, index);
  return index;
}

/** Calienta el índice extractivo; devuelve el número de secciones indexadas. */
export function warmAnswerIndex(corpus: Corpus): number {
  return buildIndex(corpus).sections.length;
}

function sectionUnits(section: Section): NonNullable<Section["units"]> {
  section.units ??= citableUnits(section.body).map((text, order) => ({
    text,
    order,
    present: new Set(stems(text)),
  }));
  return section.units;
}

function plain(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
    .replace(/<[^>]+>/gu, " ")
    .replace(/[*`]+|__/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Frases citables: elementos de lista, filas de tabla y oraciones de párrafo. */
export function citableUnits(body: string): string[] {
  const units: string[] = [];
  let paragraph: string[] = [];
  let header: string[] | null = null;
  const flush = () => {
    if (paragraph.length === 0) return;
    const text = plain(paragraph.join(" "));
    paragraph = [];
    units.push(...text.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9])/u));
  };
  for (const raw of body.split("\n")) {
    const line = raw.trim().replace(/^>\s?/u, "");
    if (line.startsWith("|")) {
      flush();
      const cells = line.split("|").slice(1, -1).map(plain);
      if (cells.every((cell) => /^:?-{2,}:?$/u.test(cell))) continue;
      if (header === null) header = cells;
      else units.push(cells.filter(Boolean).join(" — "));
      continue;
    }
    header = null;
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/u.exec(line);
    if (item) {
      flush();
      paragraph = [item[1]];
    } else if (line === "") {
      flush();
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return units
    .map((unit) => unit.trim())
    .filter((unit) => unit.length >= 25)
    .map((unit) => (unit.length > 400 ? `${unit.slice(0, 397).trimEnd()}…` : unit));
}

/** Los registros históricos pesan menos que la documentación vigente. */
function pathWeight(path: string): number {
  if (path.startsWith("docs/history/")) return 0.5;
  if (path.startsWith("docs/community/") || path.startsWith("docs/isabella/")) return 1.35;
  // El registro de capacidades repite vocabulario general; se consulta con su propia intención.
  if (path === "data/isabella/capabilities.json") return 0.7;
  return 1;
}

function reply(intent: AnswerIntent, answer: string, extra: Partial<IsabellaAnswer> = {}): IsabellaAnswer {
  return {
    mode: "local_extractive",
    intent,
    answer,
    statements: [],
    sources: [],
    coverage: 0,
    confidence: "ninguna",
    gaps: [],
    followUps: [],
    ...extra,
  };
}

const STARTERS = [
  "¿Qué reglas tiene el foro TAMV?",
  "¿Qué es Nanolize?",
  "¿Qué capacidades de Isabella están implementadas?",
];

function conversational(question: string): IsabellaAnswer | null {
  const text = normalizeText(question);
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|saludos|hey|hello|hi)( isabella)?( como estas)?$/u.test(text)) {
    return reply("greeting", "Hola, soy Isabella. Respondo con extractos citados de la documentación de TAMV. Pregúntame por el foro, la comunidad, la gobernanza o mis capacidades.", { followUps: STARTERS });
  }
  if (/\b(quien eres|que eres|who are you|eres una ia|eres humana|eres un modelo)\b/u.test(text)) {
    return reply("identity", "Soy Isabella, la capa de consulta de TAMV Online Network. En este modo no soy un modelo generativo: busco en un corpus de documentos versionados, cito lo que encuentro y declaro lo que no está. No tomo decisiones ni ejecuto acciones.", { followUps: STARTERS });
  }
  if (/\b(que puedes hacer|que sabes hacer|tus capacidades|capacidades de isabella|capacidades (estan )?implementadas|what can you do)\b/u.test(text)) {
    const label = { implemented: "Implementadas", partial: "Parciales", not_implemented: "No implementadas" } as const;
    const lines = (Object.keys(label) as Array<keyof typeof label>).map((status) => {
      const names = registry.capabilities.filter((item) => item.status === status).map((item) => item.name);
      return `${label[status]} (${names.length}): ${names.join("; ")}.`;
    });
    return reply("capabilities", `Hoy respondo preguntas con fuentes. Estado de las ${registry.capabilities.length} capacidades del diseño [1]:\n${lines.join("\n")}`, {
      sources: [{ ref: 1, title: "Registro de capacidades de Isabella", path: "data/isabella/capabilities.json", section: `Revisado ${registry.reviewedAt}` }],
      coverage: 1,
      confidence: "alta",
      followUps: STARTERS.slice(0, 2),
    });
  }
  return null;
}

export function answerQuestion(corpus: Corpus, question: string, previousQuestion?: string): IsabellaAnswer {
  if (!scanForSecrets(`${question}\n${previousQuestion ?? ""}`).clean) {
    return reply("secret_refused", "Tu mensaje parece contener una credencial o secreto. No lo proceso: revócalo si ya lo compartiste y vuelve a preguntar sin él.");
  }
  const direct = conversational(question);
  if (direct) return direct;

  // A checked-in research corpus cannot answer live-market questions merely because
  // a source document mentions the same asset. Refuse current quotes without a live feed.
  const normalizedQuestion = normalizeText(question);
  const asksLiveValue =
    /\b(precio|cotizacion|valor|tipo de cambio|cotiza)\b/u.test(normalizedQuestion) &&
    /\b(hoy|ahora|actual|actualmente|tiempo real)\b/u.test(normalizedQuestion);
  if (asksLiveValue) {
    return reply(
      "no_evidence",
      "Esta consulta requiere datos actuales en tiempo real; el corpus local de TAMV no es una fuente de cotizaciones y no voy a inventar un precio.",
      { gaps: ["fuente de datos en tiempo real"], followUps: STARTERS },
    );
  }

  let terms = questionTerms(question);
  // Una repregunta corta ("¿y quién puede?") hereda el tema de la anterior.
  if (terms.length < 2 && previousQuestion) {
    const inherited = questionTerms(previousQuestion).filter((term) => !terms.some((item) => item.stem === term.stem));
    terms = [...terms, ...inherited];
  }
  // "¿Qué es TAMV?" sólo tiene palabras muy generales: son el tema.
  if (terms.length === 0) {
    terms = [...new Set(tokenize(question).filter((word) => word === "tamv" || word === "isabella"))]
      .map((word) => ({ word, stem: stem(word) }));
  }
  if (terms.length === 0) {
    return reply("no_evidence", "No identifico un tema en la pregunta. Menciona qué quieres consultar.", { followUps: STARTERS });
  }

  const { sections, documentFrequency, averageLength: average } = buildIndex(corpus);
  const idf = new Map(terms.map((term) => {
    const frequency = documentFrequency.get(term.stem) ?? 0;
    return [term.stem, Math.log(1 + (sections.length - frequency + 0.5) / (frequency + 0.5))];
  }));
  const unknown = terms.filter((term) => !documentFrequency.has(term.stem));

  const definition = /^(que es|que son|what is)\b/u.test(normalizeText(question));
  const asked = ` ${normalizeText(question)} `;
  /** La pregunta es literalmente el encabezado: esa sección es la respuesta. */
  const isExact = (section: Section) =>
    section.normalizedHeading !== null && section.normalizedHeading.includes(" ") && asked.includes(` ${section.normalizedHeading} `);
  const ranked = sections
    .map((section) => {
      let score = 0;
      for (const term of terms) {
        const count = section.stems.get(term.stem) ?? 0;
        if (count === 0) continue;
        const weight = idf.get(term.stem) ?? 0;
        score += weight * ((count * 2.2) / (count + 1.2 * (0.25 + 0.75 * (section.length / average))));
        if (section.headingStems.has(term.stem)) score += weight * 0.6;
        if (section.ownStems.has(term.stem)) score += weight * 0.8;
        if (definition && section.intro && section.headingStems.has(term.stem)) score += weight * 2;
      }
      const distinct = terms.filter((term) => section.stems.has(term.stem)).length;
      return { section, score: score * pathWeight(section.path) * (0.5 + distinct / terms.length) * (isExact(section) ? 4 : 1) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.section.path.localeCompare(b.section.path));

  const best = ranked[0]?.score ?? 0;
  const statements: AnswerStatement[] = [];
  const sources: AnswerSource[] = [];
  const covered = new Set<string>();
  const seen = new Set<string>();

  for (const { section, score } of ranked.slice(0, 6)) {
    if (sources.length >= 3 || statements.length >= 5 || score < best * 0.55) break;
    const all = sectionUnits(section)
      .map(({ text, order, present }) => {
        const hits = terms.filter((term) => present.has(term.stem));
        return { text, order, hits, score: hits.reduce((sum, term) => sum + (idf.get(term.stem) ?? 0), 0) };
      })
      .filter((unit) => !seen.has(unit.text));
    // Si el encabezado ya responde al tema, sus primeras líneas valen aunque no repitan las palabras.
    const onTopic = sources.length === 0
      && section.heading !== null
      && (isExact(section) || terms.filter((term) => section.ownStems.has(term.stem)).length * 2 >= terms.length);
    const chosen = (onTopic
      ? all.slice(0, 4)
      : all.filter((unit) => unit.hits.length > 0)
        .sort((a, b) => b.score - a.score || a.order - b.order)
        .slice(0, sources.length === 0 ? 3 : 1))
      .sort((a, b) => a.order - b.order);
    if (chosen.length === 0) continue;
    const ref = sources.length + 1;
    sources.push({ ref, title: section.title, path: section.path, section: section.heading });
    for (const term of terms) if (section.headingStems.has(term.stem)) covered.add(term.stem);
    for (const unit of chosen) {
      seen.add(unit.text);
      statements.push({ text: unit.text, ref });
      for (const term of unit.hits) covered.add(term.stem);
    }
    if (ref === 1 && isExact(section)) break;
  }

  const coverage = round(covered.size / terms.length);
  const missing = terms.filter((term) => !covered.has(term.stem)).map((term) => term.word);
  const gaps = [...new Set([...unknown.map((term) => term.word), ...missing])];
  // Con términos ausentes de todo el corpus, media coincidencia no basta para responder.
  if (statements.length === 0 || coverage < 0.34 || (unknown.length > 0 && coverage <= 0.5)) {
    return reply("no_evidence", `No encuentro evidencia suficiente en el corpus para responder${gaps.length ? ` (no aparece: ${gaps.join(", ")})` : ""}. No voy a rellenarlo con suposiciones.`, {
      gaps,
      coverage,
      followUps: STARTERS,
    });
  }

  const confidence = coverage >= 0.75 ? "alta" : coverage > 0.5 ? "media" : "baja";
  const body = statements.map((item) => `${item.text} [${item.ref}]`).join("\n");
  const opening = confidence === "baja" ? "La coincidencia es parcial. Esto es lo más cercano que dice la documentación:" : "Según la documentación:";
  const followUps = [...new Set(ranked.slice(0, 12)
    .map((item) => item.section.heading)
    .filter((heading): heading is string => !!heading && !sources.some((source) => source.section === heading)))]
    .slice(0, 3)
    .map((heading) => `Háblame de: ${heading.replace(/^[\d.]+\s*/u, "")}`);

  return reply("knowledge", `${opening}\n${body}`, { statements, sources, coverage, confidence, gaps, followUps });
}
