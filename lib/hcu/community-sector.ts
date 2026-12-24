/**
 * Sector Comunidad del HCU — algoritmos puros y deterministas.
 *
 * Sin base de datos ni Next.js: recibe una instantánea ya leída de PostgreSQL
 * (o un vacío declarado) y deriva métricas reproducibles de participación,
 * interacción, resolución, concentración, momento, retención, mapa de calor,
 * confianza y salud comunitaria. Todas las fórmulas están documentadas en
 * `COMMUNITY_SECTOR_ALGORITHMS` y son verificadas por pruebas.
 *
 * El resultado es un índice heurístico sobre actividad registrada: no mide
 * impacto, calidad argumental, causalidad ni verificación independiente.
 */
import { planEscalations, type ThreadSnapshot } from "../community/zero-unanswered.ts";
import { computeForumLevel } from "../forum/trust.ts";

export const COMMUNITY_SECTOR_SCHEMA = "tamv-hcu-community-sector/v1" as const;
export const UNANSWERED_SLA_MINUTES = 2880; // 48 h declaradas como umbral de revisión, no SLA contractual

export const COMMUNITY_SECTOR_DOMAINS = [
  { id: "d1", nameEs: "Identidad y confianza", nameEn: "Identity and trust" },
  { id: "d2", nameEs: "Conocimiento e investigación", nameEn: "Knowledge and research" },
  { id: "d3", nameEs: "Gobernanza y responsabilidad", nameEn: "Governance and accountability" },
  { id: "d4", nameEs: "Inteligencia artificial", nameEn: "Artificial intelligence" },
  { id: "d5", nameEs: "Aprendizaje y academia", nameEn: "Learning and academia" },
  { id: "d6", nameEs: "Economía y participación", nameEn: "Economy and participation" },
  { id: "d7", nameEs: "Territorio y comunidad", nameEn: "Territory and community" },
] as const;

export type CommunityDomainId = (typeof COMMUNITY_SECTOR_DOMAINS)[number]["id"];

export interface SectorTopic {
  id: string;
  title: string;
  category: string;
  kind: string;
  status: string;
  createdAt: string;
  lastActivityAt: string;
  authorId: string;
  replyCount: number;
  reactionCount: number;
  acceptedReply: boolean;
  pinned: boolean;
  tags: string[];
  pollVotes: number;
  eventRsvps: number;
}

export interface SectorReply {
  id: string;
  topicId: string;
  authorId: string;
  createdAt: string;
  accepted: boolean;
  reactionCount: number;
}

export interface SectorMember {
  id: string;
  name: string;
  role: string;
  accountAgeDays: number;
  visiblePosts: number;
  likesReceived: number;
  recentModerationActions: number;
  silencedUntil: string | null;
}

export interface SectorGroup {
  id: string;
  visibility: string;
  memberCount: number;
  messageCount: number;
}

export interface SectorChannel {
  id: string;
  groupId: string | null;
  visibility: string | null;
  memberCount: number;
  messageCount: number;
}

export interface SectorMessage {
  id: string;
  channelId: string;
  groupId: string | null;
  authorId: string;
  createdAt: string;
}

export interface CommunitySectorSnapshot {
  generatedAt: string;
  topics: SectorTopic[];
  replies: SectorReply[];
  members: SectorMember[];
  groups: SectorGroup[];
  channels: SectorChannel[];
  messages: SectorMessage[];
}

export interface CommunitySectorAlgorithm {
  id: string;
  nameEs: string;
  nameEn: string;
  formula: string;
}

export const COMMUNITY_SECTOR_ALGORITHMS: readonly CommunitySectorAlgorithm[] = Object.freeze([
  { id: "participation-index", nameEs: "Índice de participación por persona", nameEn: "Per-person participation index", formula: "100 · (1 − e^(−puntaje/25)), puntaje = 3·temas + 1.5·respuestas + 4·aceptadas + 0.5·reacciones recibidas + 0.5·mensajes" },
  { id: "engagement-rate", nameEs: "Tasa de involucramiento", nameEn: "Engagement rate", formula: "100 · participantes activos (30 días) / cuentas registradas" },
  { id: "first-response", nameEs: "Latencia de primera respuesta", nameEn: "First-response latency", formula: "mediana y p90 de (primera respuesta − creación del tema) en minutos" },
  { id: "resolution-rate", nameEs: "Tasa de resolución", nameEn: "Resolution rate", formula: "100 · preguntas con respuesta aceptada / preguntas visibles" },
  { id: "zero-unanswered", nameEs: "Escalamiento de preguntas sin respuesta", nameEn: "Zero-unanswered escalation", formula: "preguntas sin respuesta con antigüedad ≥ umbral (48 h), ordenadas por federación" },
  { id: "gini", nameEs: "Concentración de contribución (Gini)", nameEn: "Contribution concentration (Gini)", formula: "G = ΣᵢΣⱼ |xᵢ − xⱼ| / (2·n²·x̄); balance = 100·(1 − G)" },
  { id: "momentum", nameEs: "Momento de actividad a 7 días", nameEn: "7-day activity momentum", formula: "eventos en [ahora−7d, ahora] frente a [ahora−14d, ahora−7d]" },
  { id: "retention", nameEs: "Retorno de participantes", nameEn: "Participant return rate", formula: "100 · participantes de [ahora−60d, ahora−30d) que vuelven en [ahora−30d, ahora]" },
  { id: "heatmap", nameEs: "Mapa de calor temporal", nameEn: "Temporal heatmap", formula: "conteo de temas, respuestas y mensajes por día de semana (UTC) y hora" },
  { id: "trust-levels", nameEs: "Distribución de niveles de confianza", nameEn: "Trust-level distribution", formula: "computeForumLevel() sobre antigüedad, publicaciones visibles, reacciones y moderación reciente" },
  { id: "chat-flow", nameEs: "Flujo de chats", nameEn: "Chat flow", formula: "mediana de minutos entre mensajes consecutivos de personas distintas en cada canal" },
  { id: "community-health", nameEs: "Índice de salud comunitaria", nameEn: "Community health index", formula: "media ponderada de resolución (0.25), respuesta (0.20), involucramiento (0.20), momento (0.15) y balance (0.20); componentes sin datos se excluyen y se renormaliza el peso" },
]);

export const COMMUNITY_SECTOR_LIMITATIONS: readonly string[] = Object.freeze([
  "El índice de salud comunitaria es una heurística explícita sobre actividad registrada; no mide impacto, calidad argumental ni causalidad.",
  "Los datos provienen únicamente de PostgreSQL del proyecto (foro, grupos y chats). Sin base configurada se declara «sin datos» en lugar de estimar valores.",
  "La retención y el momento comparan ventanas de tiempo fijas; una comunidad pequeña produce porcentajes volátiles.",
  "El mapa de calor usa días y horas UTC, no la zona horaria local de cada persona.",
  "La distribución de confianza reutiliza las reglas públicas del foro; un nivel no es una certificación de conducta.",
]);

function round(value: number, digits = 0): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function parseTime(value: string | null | undefined): number | null {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, round(value)));
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(1, Math.max(0, p));
  const index = Math.ceil(rank * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

/** Coeficiente de Gini (0 = perfectamente igual, 1 = toda la contribución en una persona). */
export function gini(values: readonly number[]): number | null {
  const positive = values.filter((value) => Number.isFinite(value) && value >= 0);
  const total = positive.reduce((sum, value) => sum + value, 0);
  if (positive.length < 2 || total === 0) return null;
  const sorted = [...positive].sort((a, b) => a - b);
  let weighted = 0;
  for (let index = 0; index < sorted.length; index += 1) {
    weighted += (index + 1) * sorted[index];
  }
  const n = sorted.length;
  const value = (2 * weighted) / (n * total) - (n + 1) / n;
  return Math.max(0, Math.min(1, value));
}

export function participationScore(input: {
  topics: number;
  replies: number;
  accepted: number;
  reactionsReceived: number;
  messages: number;
}): { raw: number; index: number } {
  const raw = input.topics * 3 + input.replies * 1.5 + input.accepted * 4 + input.reactionsReceived * 0.5 + input.messages * 0.5;
  const index = clampPercent(100 * (1 - Math.exp(-raw / 25)));
  return { raw: round(raw, 2), index };
}

function includesAny(haystack: string, terms: readonly string[]): boolean {
  return terms.some((term) => haystack.includes(term));
}

const DOMAIN_KEYWORDS: Record<CommunityDomainId, readonly string[]> = {
  d1: ["identidad", "confianza", "privacidad", "seguridad", "auth", "sesión", "verificación", "cuenta"],
  d2: ["investigación", "research", "ciencia", "fuente", "publicación", "paper", "doi", "método", "dato"],
  d3: ["gobernanza", "moderación", "regla", "acuerdo", "asamblea", "política", "anuncio", "transparencia"],
  d4: ["isabella", "inteligencia artificial", " ia ", "modelo", "ml", "algoritmo", "agente", "llm"],
  d5: ["utamv", "academia", "curso", "aprendizaje", "taller", "mentoría", "estudio", "enseñanza"],
  d6: ["economía", "marketplace", "membresía", "colaboración", "participa", "propuesta", "proyecto", "financi"],
  d7: ["territorio", "real del monte", "comunidad", "cultura", "memoria", "grupo", "chat", "local", "encuentro"],
};

/** Mapea un tema al dominio canónico del HCU de forma determinista. */
export function domainForTopic(topic: Pick<SectorTopic, "category" | "kind" | "title" | "tags">): CommunityDomainId {
  const haystack = ` ${topic.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()} ${topic.tags.join(" ").toLowerCase()} `;
  for (const domain of COMMUNITY_SECTOR_DOMAINS) {
    if (includesAny(haystack, DOMAIN_KEYWORDS[domain.id])) return domain.id;
  }
  if (topic.kind === "announcement") return "d3";
  if (topic.kind === "event") return "d7";
  if (topic.kind === "question" || topic.kind === "publication" || topic.category === "research") return "d2";
  if (topic.kind === "project" || topic.category === "projects") return "d4";
  if (topic.category === "community") return "d7";
  return "d6";
}

export interface CommunityDomainActivity {
  id: CommunityDomainId;
  nameEs: string;
  nameEn: string;
  topics: number;
  replies: number;
  reactions: number;
  messages: number;
  rsvps: number;
  pollVotes: number;
  activityScore: number;
  activityIndex: number;
  share: number;
}

export interface ContributorSummary {
  name: string;
  topics: number;
  replies: number;
  accepted: number;
  reactionsReceived: number;
  messages: number;
  score: number;
  index: number;
}

export interface CommunityHealthComponent {
  id: string;
  labelEs: string;
  labelEn: string;
  weight: number;
  value: number | null;
  available: boolean;
}

export interface CommunityHealth {
  score: number | null;
  grade: "A" | "B" | "C" | "D" | "sin-datos";
  components: CommunityHealthComponent[];
}

export interface CommunitySectorMetrics {
  participationIndex: number;
  activeParticipants30d: number;
  registeredAccounts: number;
  engagementRate: number | null;
  response: { answeredTopics: number; medianMinutes: number | null; p90Minutes: number | null } | null;
  resolution: { questions: number; resolved: number; rate: number | null };
  unanswered: { slaMinutes: number; overdue: number; unassigned: number; evaluated: number };
  concentration: { gini: number | null; balance: number | null; contributors: number };
  momentum: { recent7: number; previous7: number; changePct: number | null; direction: "up" | "down" | "flat" | "new" | "empty" };
  retention: { cohort: number; returned: number; rate: number | null };
  trust: { new: number; member: number; trusted: number; staff: number; silenced: number };
  chats: { channels: number; messages: number; activeAuthors: number; medianGapMinutes: number | null };
  groups: { total: number; public: number; private: number; activeMembers: number; messages: number; messagesPerMember: number | null };
  health: CommunityHealth;
}

export interface CommunityHeatmap {
  days: number[];
  hours: number[];
  grid: number[][];
  peak: { day: number; hour: number; count: number } | null;
  total: number;
}

export interface CommunityEscalationRow {
  topicId: string;
  title: string;
  domain: CommunityDomainId;
  ageMinutes: number;
  severity: "normal" | "overdue" | null;
}

export interface CommunitySectorReport {
  schema: typeof COMMUNITY_SECTOR_SCHEMA;
  generatedAt: string;
  source: "postgresql" | "unavailable";
  available: boolean;
  totals: {
    topics: number;
    replies: number;
    members: number;
    groups: number;
    channels: number;
    messages: number;
    reactions: number;
    eventRsvps: number;
    pollVotes: number;
    acceptedAnswers: number;
  };
  metrics: CommunitySectorMetrics;
  domains: CommunityDomainActivity[];
  heatmap: CommunityHeatmap;
  contributors: ContributorSummary[];
  escalations: CommunityEscalationRow[];
  algorithms: readonly CommunitySectorAlgorithm[];
  limitations: readonly string[];
}

function normalizeComponent(value: number | null, target: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (target <= 0) return null;
  return clampPercent((value / target) * 100);
}

function buildComponents(input: {
  resolutionRate: number | null;
  medianResponseMinutes: number | null;
  engagementRate: number | null;
  momentumDirection: CommunitySectorMetrics["momentum"]["direction"];
  momentumChange: number | null;
  balance: number | null;
}): CommunityHealthComponent[] {
  let responsiveness: number | null = null;
  if (input.medianResponseMinutes !== null) {
    const minutes = input.medianResponseMinutes;
    responsiveness = minutes <= 60 ? 100 : minutes <= 240 ? 85 : minutes <= 720 ? 70 : minutes <= 1440 ? 55 : minutes <= 4320 ? 35 : 15;
  }
  let momentum: number | null = null;
  if (input.momentumDirection === "flat") momentum = 50;
  else if (input.momentumDirection === "up" || input.momentumDirection === "new") {
    momentum = 50 + Math.min(50, Math.abs(input.momentumChange ?? 25));
  } else if (input.momentumDirection === "down") {
    momentum = Math.max(0, 50 - Math.min(50, Math.abs(input.momentumChange ?? 25)));
  }
  return [
    { id: "resolution", labelEs: "Resolución de preguntas", labelEn: "Question resolution", weight: 0.25, value: input.resolutionRate, available: input.resolutionRate !== null },
    { id: "responsiveness", labelEs: "Respuesta inicial", labelEn: "First response", weight: 0.20, value: responsiveness, available: responsiveness !== null },
    { id: "engagement", labelEs: "Involucramiento", labelEn: "Engagement", weight: 0.20, value: normalizeComponent(input.engagementRate, 30), available: input.engagementRate !== null },
    { id: "momentum", labelEs: "Momento a 7 días", labelEn: "7-day momentum", weight: 0.15, value: momentum, available: momentum !== null },
    { id: "balance", labelEs: "Balance de contribución", labelEn: "Contribution balance", weight: 0.20, value: input.balance, available: input.balance !== null },
  ];
}

function healthFromComponents(components: CommunityHealthComponent[]): CommunityHealth {
  const available = components.filter((component) => component.available && component.value !== null);
  const weightSum = available.reduce((sum, component) => sum + component.weight, 0);
  if (available.length === 0 || weightSum === 0) return { score: null, grade: "sin-datos", components };
  const score = clampPercent(available.reduce((sum, component) => sum + (component.value ?? 0) * component.weight, 0) / weightSum);
  const grade = score >= 80 ? "A" : score >= 60 ? "B" : score >= 40 ? "C" : "D";
  return { score, grade, components };
}

export function emptyCommunitySectorMetrics(): CommunitySectorMetrics {
  return {
    participationIndex: 0,
    activeParticipants30d: 0,
    registeredAccounts: 0,
    engagementRate: null,
    response: null,
    resolution: { questions: 0, resolved: 0, rate: null },
    unanswered: { slaMinutes: UNANSWERED_SLA_MINUTES, overdue: 0, unassigned: 0, evaluated: 0 },
    concentration: { gini: null, balance: null, contributors: 0 },
    momentum: { recent7: 0, previous7: 0, changePct: null, direction: "empty" },
    retention: { cohort: 0, returned: 0, rate: null },
    trust: { new: 0, member: 0, trusted: 0, staff: 0, silenced: 0 },
    chats: { channels: 0, messages: 0, activeAuthors: 0, medianGapMinutes: null },
    groups: { total: 0, public: 0, private: 0, activeMembers: 0, messages: 0, messagesPerMember: null },
    health: {
      score: null,
      grade: "sin-datos",
      components: buildComponents({
        resolutionRate: null,
        medianResponseMinutes: null,
        engagementRate: null,
        momentumDirection: "empty",
        momentumChange: null,
        balance: null,
      }),
    },
  };
}

function emptyHeatmap(): CommunityHeatmap {
  return {
    days: [0, 1, 2, 3, 4, 5, 6],
    hours: Array.from({ length: 24 }, (_, hour) => hour),
    grid: Array.from({ length: 7 }, () => new Array<number>(24).fill(0)),
    peak: null,
    total: 0,
  };
}

export function buildCommunitySectorReport(snapshot: CommunitySectorSnapshot): CommunitySectorReport {
  const nowMs = parseTime(snapshot.generatedAt) ?? Date.now();
  const DAY = 86_400_000;
  const topics = snapshot.topics;
  const replies = snapshot.replies;
  const members = snapshot.members;
  const messages = snapshot.messages;
  const topicById = new Map(topics.map((topic) => [topic.id, topic]));

  // --- Participación por persona -------------------------------------------
  interface ContributorAccumulator {
    name: string;
    topics: number;
    replies: number;
    accepted: number;
    reactionsReceived: number;
    messages: number;
  }
  const contributorsByKey = new Map<string, ContributorAccumulator>();
  const accept = (id: string, fallbackName: string) => {
    const known = members.find((member) => member.id === id)?.name;
    const key = id;
    if (!contributorsByKey.has(key)) {
      contributorsByKey.set(key, { name: known ?? fallbackName, topics: 0, replies: 0, accepted: 0, reactionsReceived: 0, messages: 0 });
    }
    return contributorsByKey.get(key)!;
  };
  for (const topic of topics) {
    accept(topic.authorId, "Persona").topics += 1;
    accept(topic.authorId, "Persona").reactionsReceived += topic.reactionCount;
  }
  for (const reply of replies) {
    const entry = accept(reply.authorId, "Persona");
    entry.replies += 1;
    entry.reactionsReceived += reply.reactionCount;
    if (reply.accepted) entry.accepted += 1;
  }
  for (const message of messages) accept(message.authorId, "Persona").messages += 1;

  const contributors: ContributorSummary[] = [...contributorsByKey.values()]
    .map((entry) => {
      const score = participationScore(entry);
      return { ...entry, score: score.raw, index: score.index };
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 10);

  const contributorScores = [...contributorsByKey.values()].map((entry) => participationScore(entry).raw);
  const contributorGini = gini(contributorScores);
  const balance = contributorGini === null ? null : clampPercent(100 * (1 - contributorGini));

  // --- Participantes activos (30 días) ------------------------------------
  const activeIds = new Set<string>();
  const window30 = nowMs - 30 * DAY;
  for (const topic of topics) {
    const created = parseTime(topic.createdAt);
    if (created !== null && created >= window30) activeIds.add(topic.authorId);
  }
  for (const reply of replies) {
    const created = parseTime(reply.createdAt);
    if (created !== null && created >= window30) activeIds.add(reply.authorId);
  }
  for (const message of messages) {
    const created = parseTime(message.createdAt);
    if (created !== null && created >= window30) activeIds.add(message.authorId);
  }
  const registeredAccounts = members.length;
  const engagementRate = registeredAccounts > 0 ? clampPercent((activeIds.size / registeredAccounts) * 100) : null;

  // --- Latencia de primera respuesta y resolución --------------------------
  const firstReplyByTopic = new Map<string, number>();
  for (const reply of replies) {
    const created = parseTime(reply.createdAt);
    if (created === null) continue;
    const current = firstReplyByTopic.get(reply.topicId);
    if (current === undefined || created < current) firstReplyByTopic.set(reply.topicId, created);
  }
  const latencies: number[] = [];
  for (const topic of topics) {
    if (topic.replyCount <= 0) continue;
    const created = parseTime(topic.createdAt);
    const first = firstReplyByTopic.get(topic.id);
    if (created !== null && first !== undefined && first >= created) latencies.push((first - created) / 60_000);
  }
  const response = latencies.length > 0
    ? { answeredTopics: latencies.length, medianMinutes: round(median(latencies) ?? 0, 1), p90Minutes: round(percentile(latencies, 0.9) ?? 0, 1) }
    : null;

  const questions = topics.filter((topic) => topic.kind === "question");
  const resolvedQuestions = questions.filter((topic) => topic.acceptedReply);
  const resolutionRate = questions.length > 0 ? clampPercent((resolvedQuestions.length / questions.length) * 100) : null;

  // --- Cero respuestas (reutiliza el planificador existente) ---------------
  const domainByTopicId = new Map<string, CommunityDomainId>();
  const federationIndex: Record<CommunityDomainId, string> = { d1: "F1", d2: "F2", d3: "F3", d4: "F4", d5: "F5", d6: "F6", d7: "F7" };
  for (const topic of topics) domainByTopicId.set(topic.id, domainForTopic(topic));
  const snapshots: ThreadSnapshot[] = questions.map((topic) => ({
    id: topic.id,
    federationCode: federationIndex[domainForTopic(topic)],
    createdAt: topic.createdAt,
    replyCount: topic.replyCount,
    assignedMentor: null,
    escalatedAt: null,
  }));
  const plan = planEscalations(snapshots, { slaMinutes: UNANSWERED_SLA_MINUTES, now: new Date(nowMs).toISOString(), maxEscalations: 200 });
  const escalations: CommunityEscalationRow[] = plan.escalations.slice(0, 12).map((decision) => ({
    topicId: decision.threadId,
    title: topicById.get(decision.threadId)?.title ?? "(tema sin título)",
    domain: (Object.entries(federationIndex).find(([, code]) => code === decision.federationCode)?.[0] as CommunityDomainId | undefined) ?? "d7",
    ageMinutes: decision.ageMinutes ?? 0,
    severity: decision.severity,
  }));
  const unassigned = plan.escalations.filter((decision) => decision.assignment === "unassigned").length;

  // --- Momento y retención --------------------------------------------------
  const countInWindow = (startMs: number, endMs: number): number => {
    let total = 0;
    for (const topic of topics) {
      const created = parseTime(topic.createdAt);
      if (created !== null && created >= startMs && created < endMs) total += 1;
    }
    for (const reply of replies) {
      const created = parseTime(reply.createdAt);
      if (created !== null && created >= startMs && created < endMs) total += 1;
    }
    for (const message of messages) {
      const created = parseTime(message.createdAt);
      if (created !== null && created >= startMs && created < endMs) total += 1;
    }
    return total;
  };
  const recent7 = countInWindow(nowMs - 7 * DAY, nowMs + 1);
  const previous7 = countInWindow(nowMs - 14 * DAY, nowMs - 7 * DAY);
  let direction: CommunitySectorMetrics["momentum"]["direction"] = "flat";
  let changePct: number | null = 0;
  if (recent7 === 0 && previous7 === 0) { direction = "empty"; changePct = null; }
  else if (previous7 === 0) { direction = "new"; changePct = null; }
  else {
    changePct = round(((recent7 - previous7) / previous7) * 100, 1);
    direction = changePct > 5 ? "up" : changePct < -5 ? "down" : "flat";
  }

  const contributorsIn = (startMs: number, endMs: number): Set<string> => {
    const ids = new Set<string>();
    const add = (authorId: string, createdAt: string) => {
      const created = parseTime(createdAt);
      if (created !== null && created >= startMs && created < endMs) ids.add(authorId);
    };
    topics.forEach((topic) => add(topic.authorId, topic.createdAt));
    replies.forEach((reply) => add(reply.authorId, reply.createdAt));
    messages.forEach((message) => add(message.authorId, message.createdAt));
    return ids;
  };
  const cohort = contributorsIn(nowMs - 60 * DAY, nowMs - 30 * DAY);
  const returning = contributorsIn(nowMs - 30 * DAY, nowMs + 1);
  let returned = 0;
  for (const id of cohort) if (returning.has(id)) returned += 1;
  const retentionRate = cohort.size > 0 ? clampPercent((returned / cohort.size) * 100) : null;

  // --- Confianza ------------------------------------------------------------
  const trust = { new: 0, member: 0, trusted: 0, staff: 0, silenced: 0 };
  for (const member of members) {
    const level = computeForumLevel(
      {
        role: member.role,
        silencedUntil: member.silencedUntil,
        accountAgeDays: member.accountAgeDays,
        visiblePosts: member.visiblePosts,
        likesReceived: member.likesReceived,
        recentModerationActions: member.recentModerationActions,
      },
      nowMs,
    );
    trust[level] += 1;
  }

  // --- Chats y grupos -------------------------------------------------------
  const chatAuthors = new Set<string>();
  const messagesByChannel = new Map<string, SectorMessage[]>();
  for (const message of messages) {
    chatAuthors.add(message.authorId);
    const list = messagesByChannel.get(message.channelId) ?? [];
    list.push(message);
    messagesByChannel.set(message.channelId, list);
  }
  const gaps: number[] = [];
  for (const list of messagesByChannel.values()) {
    const ordered = [...list]
      .map((message) => ({ ...message, ms: parseTime(message.createdAt) }))
      .filter((message): message is SectorMessage & { ms: number } => message.ms !== null)
      .sort((a, b) => a.ms - b.ms);
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].authorId === ordered[index - 1].authorId) continue;
      gaps.push((ordered[index].ms - ordered[index - 1].ms) / 60_000);
    }
  }
  const groupMembers = snapshot.groups.reduce((sum, group) => sum + group.memberCount, 0);
  const groupMessages = snapshot.channels.reduce((sum, channel) => sum + channel.messageCount, 0) + snapshot.messages.length * 0;
  const chatsMetrics: CommunitySectorMetrics["chats"] = {
    channels: snapshot.channels.length,
    messages: messages.length,
    activeAuthors: chatAuthors.size,
    medianGapMinutes: gaps.length > 0 ? round(median(gaps) ?? 0, 1) : null,
  };
  const groupsMetrics: CommunitySectorMetrics["groups"] = {
    total: snapshot.groups.length,
    public: snapshot.groups.filter((group) => group.visibility === "public").length,
    private: snapshot.groups.filter((group) => group.visibility === "private").length,
    activeMembers: groupMembers,
    messages: Math.max(groupMessages, messages.length),
    messagesPerMember: groupMembers > 0 ? round(Math.max(groupMessages, messages.length) / groupMembers, 2) : null,
  };

  // --- Dominios canónicos ---------------------------------------------------
  const domainAccumulator = new Map<CommunityDomainId, { topics: number; replies: number; reactions: number; messages: number; rsvps: number; pollVotes: number }>();
  for (const domain of COMMUNITY_SECTOR_DOMAINS) {
    domainAccumulator.set(domain.id, { topics: 0, replies: 0, reactions: 0, messages: 0, rsvps: 0, pollVotes: 0 });
  }
  for (const topic of topics) {
    const bucket = domainAccumulator.get(domainForTopic(topic))!;
    bucket.topics += 1;
    bucket.reactions += topic.reactionCount;
    bucket.rsvps += topic.eventRsvps;
    bucket.pollVotes += topic.pollVotes;
  }
  for (const reply of replies) {
    const topic = topicById.get(reply.topicId);
    const domain = topic ? domainForTopic(topic) : "d7";
    const bucket = domainAccumulator.get(domain)!;
    bucket.replies += 1;
    bucket.reactions += reply.reactionCount;
  }
  for (const message of messages) {
    const channel = snapshot.channels.find((item) => item.id === message.channelId);
    const group = channel?.groupId ? snapshot.groups.find((item) => item.id === channel.groupId) : null;
    // Sin texto del mensaje, los canales abiertos se asignan a participación y
    // los de grupo a territorio/comunidad; es un criterio declarado, no semántico.
    const domain: CommunityDomainId = group ? "d7" : message.groupId ? "d7" : "d6";
    domainAccumulator.get(domain)!.messages += 1;
  }
  const rawDomains = COMMUNITY_SECTOR_DOMAINS.map((domain) => {
    const bucket = domainAccumulator.get(domain.id)!;
    const activityScore = bucket.topics * 3 + bucket.replies * 1 + bucket.reactions * 0.5 + bucket.messages * 0.5 + bucket.rsvps * 2 + bucket.pollVotes * 0.5;
    return { ...domain, ...bucket, activityScore };
  });
  const totalActivity = rawDomains.reduce((sum, domain) => sum + domain.activityScore, 0);
  const maxActivity = Math.max(0, ...rawDomains.map((domain) => domain.activityScore));
  const domains: CommunityDomainActivity[] = rawDomains.map((domain) => ({
    ...domain,
    activityScore: round(domain.activityScore, 2),
    activityIndex: maxActivity > 0 ? clampPercent((domain.activityScore / maxActivity) * 100) : 0,
    share: totalActivity > 0 ? clampPercent((domain.activityScore / totalActivity) * 100) : 0,
  }));

  // --- Mapa de calor --------------------------------------------------------
  const heatmap = emptyHeatmap();
  const addHeat = (createdAt: string) => {
    const ms = parseTime(createdAt);
    if (ms === null) return;
    const date = new Date(ms);
    const day = date.getUTCDay();
    const hour = date.getUTCHours();
    heatmap.grid[day][hour] += 1;
    heatmap.total += 1;
  };
  topics.forEach((topic) => addHeat(topic.createdAt));
  replies.forEach((reply) => addHeat(reply.createdAt));
  messages.forEach((message) => addHeat(message.createdAt));
  for (let day = 0; day < 7; day += 1) {
    for (let hour = 0; hour < 24; hour += 1) {
      const count = heatmap.grid[day][hour];
      if (count > 0 && (heatmap.peak === null || count > heatmap.peak.count)) heatmap.peak = { day, hour, count };
    }
  }

  // --- Salud comunitaria ----------------------------------------------------
  const components = buildComponents({
    resolutionRate,
    medianResponseMinutes: response?.medianMinutes ?? null,
    engagementRate,
    momentumDirection: direction,
    momentumChange: changePct,
    balance,
  });
  const health = healthFromComponents(components);

  const participationIndex = contributorScores.length > 0 ? clampPercent(median(contributorScores.map((score) => 100 * (1 - Math.exp(-score / 25)))) ?? 0) : 0;
  const metrics: CommunitySectorMetrics = {
    participationIndex,
    activeParticipants30d: activeIds.size,
    registeredAccounts,
    engagementRate,
    response,
    resolution: { questions: questions.length, resolved: resolvedQuestions.length, rate: resolutionRate },
    unanswered: { slaMinutes: UNANSWERED_SLA_MINUTES, overdue: plan.escalations.length, unassigned, evaluated: plan.evaluated },
    concentration: { gini: contributorGini === null ? null : round(contributorGini, 3), balance, contributors: contributorScores.length },
    momentum: { recent7, previous7, changePct, direction },
    retention: { cohort: cohort.size, returned, rate: retentionRate },
    trust,
    chats: chatsMetrics,
    groups: groupsMetrics,
    health,
  };

  const totals = {
    topics: topics.length,
    replies: replies.length,
    members: members.length,
    groups: snapshot.groups.length,
    channels: snapshot.channels.length,
    messages: messages.length,
    reactions: topics.reduce((sum, topic) => sum + topic.reactionCount, 0) + replies.reduce((sum, reply) => sum + reply.reactionCount, 0),
    eventRsvps: topics.reduce((sum, topic) => sum + topic.eventRsvps, 0),
    pollVotes: topics.reduce((sum, topic) => sum + topic.pollVotes, 0),
    acceptedAnswers: replies.filter((reply) => reply.accepted).length,
  };

  return {
    schema: COMMUNITY_SECTOR_SCHEMA,
    generatedAt: new Date(nowMs).toISOString(),
    source: "postgresql",
    available: true,
    totals,
    metrics,
    domains,
    heatmap,
    contributors,
    escalations,
    algorithms: COMMUNITY_SECTOR_ALGORITHMS,
    limitations: COMMUNITY_SECTOR_LIMITATIONS,
  };
}

export function unavailableCommunitySectorReport(generatedAt: string = new Date().toISOString()): CommunitySectorReport {
  return {
    schema: COMMUNITY_SECTOR_SCHEMA,
    generatedAt,
    source: "unavailable",
    available: false,
    totals: { topics: 0, replies: 0, members: 0, groups: 0, channels: 0, messages: 0, reactions: 0, eventRsvps: 0, pollVotes: 0, acceptedAnswers: 0 },
    metrics: emptyCommunitySectorMetrics(),
    domains: COMMUNITY_SECTOR_DOMAINS.map((domain) => ({
      ...domain,
      topics: 0,
      replies: 0,
      reactions: 0,
      messages: 0,
      rsvps: 0,
      pollVotes: 0,
      activityScore: 0,
      activityIndex: 0,
      share: 0,
    })),
    heatmap: emptyHeatmap(),
    contributors: [],
    escalations: [],
    algorithms: COMMUNITY_SECTOR_ALGORITHMS,
    limitations: COMMUNITY_SECTOR_LIMITATIONS,
  };
}
