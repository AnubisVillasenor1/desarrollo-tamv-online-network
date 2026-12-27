import assert from "node:assert/strict";
import test from "node:test";
import {
  COMMUNITY_SECTOR_ALGORITHMS,
  COMMUNITY_SECTOR_SCHEMA,
  buildCommunitySectorReport,
  domainForTopic,
  gini,
  median,
  participationScore,
  percentile,
  unavailableCommunitySectorReport,
} from "../lib/hcu/community-sector.ts";

const NOW = "2026-12-24T12:00:00.000Z";
const NOW_MS = Date.parse(NOW);
const HOUR = 3_600_000;
const DAY = 86_400_000;
const at = (offsetMs) => new Date(NOW_MS + offsetMs).toISOString();

function snapshot() {
  return {
    generatedAt: NOW,
    members: [
      { id: "u1", name: "Ana", role: "admin", accountAgeDays: 200, visiblePosts: 30, likesReceived: 40, recentModerationActions: 0, silencedUntil: null },
      { id: "u2", name: "Beto", role: "member", accountAgeDays: 20, visiblePosts: 20, likesReceived: 12, recentModerationActions: 0, silencedUntil: null },
      { id: "u3", name: "Carla", role: "member", accountAgeDays: 2, visiblePosts: 4, likesReceived: 1, recentModerationActions: 0, silencedUntil: null },
      { id: "u4", name: "Dani", role: "member", accountAgeDays: 0.2, visiblePosts: 1, likesReceived: 0, recentModerationActions: 0, silencedUntil: null },
    ],
    topics: [
      { id: "t1", title: "¿Cómo citar fuentes?", category: "research", kind: "question", status: "open", createdAt: at(-3 * DAY), lastActivityAt: at(-2 * DAY), authorId: "u2", replyCount: 1, reactionCount: 2, acceptedReply: true, pinned: false, tags: ["investigación"], pollVotes: 0, eventRsvps: 0 },
      { id: "t2", title: "Pregunta sin respuesta sobre metodología", category: "research", kind: "question", status: "open", createdAt: at(-10 * DAY), lastActivityAt: at(-10 * DAY), authorId: "u1", replyCount: 0, reactionCount: 0, acceptedReply: false, pinned: false, tags: ["método"], pollVotes: 0, eventRsvps: 0 },
      { id: "t3", title: "Encuentro del grupo local", category: "community", kind: "event", status: "open", createdAt: at(-1 * DAY), lastActivityAt: at(-20 * HOUR), authorId: "u3", replyCount: 1, reactionCount: 0, acceptedReply: false, pinned: false, tags: ["territorio"], pollVotes: 0, eventRsvps: 3 },
      { id: "t4", title: "Proyecto con Isabella", category: "projects", kind: "project", status: "open", createdAt: at(-2 * DAY), lastActivityAt: at(-2 * DAY), authorId: "u4", replyCount: 0, reactionCount: 0, acceptedReply: false, pinned: false, tags: ["isabella"], pollVotes: 0, eventRsvps: 0 },
      { id: "t5", title: "Charla general antigua", category: "general", kind: "discussion", status: "open", createdAt: at(-40 * DAY), lastActivityAt: at(-40 * DAY), authorId: "u3", replyCount: 0, reactionCount: 0, acceptedReply: false, pinned: false, tags: [], pollVotes: 0, eventRsvps: 0 },
    ],
    replies: [
      { id: "r1", topicId: "t1", authorId: "u2", createdAt: at(-3 * DAY + 30 * 60_000), accepted: true, reactionCount: 1 },
      { id: "r2", topicId: "t3", authorId: "u3", createdAt: at(-1 * DAY + 2 * HOUR), accepted: false, reactionCount: 0 },
    ],
    groups: [
      { id: "g1", visibility: "public", memberCount: 3, messageCount: 2 },
    ],
    channels: [
      { id: "c1", groupId: "g1", visibility: "public", memberCount: 3, messageCount: 2 },
      { id: "c2", groupId: null, visibility: null, memberCount: 0, messageCount: 0 },
    ],
    messages: [
      { id: "m1", channelId: "c1", groupId: "g1", authorId: "u2", createdAt: at(-3 * HOUR) },
      { id: "m2", channelId: "c1", groupId: "g1", authorId: "u3", createdAt: at(-2.5 * HOUR) },
      { id: "m3", channelId: "c1", groupId: "g1", authorId: "u3", createdAt: at(-2 * HOUR) },
      { id: "m4", channelId: "c2", groupId: null, authorId: "u4", createdAt: at(-2 * DAY) },
    ],
  };
}

test("pure math helpers keep their documented shapes", () => {
  assert.equal(median([]), null);
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(percentile([], 0.9), null);
  assert.equal(percentile([10, 20, 30, 40], 0.9), 40);
  assert.equal(gini([]), null);
  assert.equal(gini([5]), null);
  assert.equal(gini([5, 5, 5, 5]), 0);
  assert.ok(gini([0, 0, 0, 100]) > 0.7);
  const first = participationScore({ topics: 1, replies: 0, accepted: 0, reactionsReceived: 0, messages: 0 });
  const second = participationScore({ topics: 5, replies: 10, accepted: 3, reactionsReceived: 8, messages: 20 });
  assert.ok(second.raw > first.raw);
  assert.ok(second.index > first.index);
  assert.ok(second.index <= 100);
});

test("domainForTopic maps canonical HCU domains deterministically", () => {
  assert.equal(domainForTopic({ title: "Dudas sobre gobernanza y moderación", category: "general", kind: "discussion", tags: [] }), "d3");
  assert.equal(domainForTopic({ title: "Proyecto con Isabella", category: "projects", kind: "project", tags: ["isabella"] }), "d4");
  assert.equal(domainForTopic({ title: "Encuentro del grupo local", category: "community", kind: "event", tags: [] }), "d7");
  assert.equal(domainForTopic({ title: "Pregunta de método", category: "research", kind: "question", tags: [] }), "d2");
  assert.equal(domainForTopic({ title: "Charla general", category: "general", kind: "discussion", tags: [] }), "d6");
});

test("buildCommunitySectorReport derives traceable, deterministic metrics", () => {
  const report = buildCommunitySectorReport(snapshot());
  assert.equal(report.schema, COMMUNITY_SECTOR_SCHEMA);
  assert.equal(report.source, "postgresql");
  assert.equal(report.available, true);
  assert.equal(report.algorithms.length, 12);
  assert.equal(report.totals.topics, 5);
  assert.equal(report.totals.replies, 2);
  assert.equal(report.totals.members, 4);
  assert.equal(report.totals.messages, 4);

  // Primera respuesta: 30 min y 120 min → mediana 75 min, p90 120 min.
  assert.equal(report.metrics.response.answeredTopics, 2);
  assert.equal(report.metrics.response.medianMinutes, 75);
  assert.equal(report.metrics.response.p90Minutes, 120);

  // Resolución: 1 de 2 preguntas.
  assert.equal(report.metrics.resolution.questions, 2);
  assert.equal(report.metrics.resolution.resolved, 1);
  assert.equal(report.metrics.resolution.rate, 50);

  // Pregunta sin respuesta de 10 días supera el umbral de 48 h y no tiene mentor.
  assert.equal(report.metrics.unanswered.slaMinutes, 2880);
  assert.equal(report.metrics.unanswered.evaluated, 2);
  assert.ok(report.metrics.unanswered.overdue >= 1);
  assert.equal(report.metrics.unanswered.unassigned, report.metrics.unanswered.overdue);
  assert.equal(report.escalations[0].title, "Pregunta sin respuesta sobre metodología");
  assert.equal(report.escalations[0].domain, "d2");

  // Involucramiento: las 4 cuentas tuvieron actividad en los últimos 30 días.
  assert.equal(report.metrics.activeParticipants30d, 4);
  assert.equal(report.metrics.engagementRate, 100);

  // Retención: cohorte de [−60d, −30d) = {u3}; vuelve en los últimos 30 días → 100 %.
  assert.equal(report.metrics.retention.cohort, 1);
  assert.equal(report.metrics.retention.returned, 1);
  assert.equal(report.metrics.retention.rate, 100);

  // Confianza: un caso por nivel con las reglas públicas del foro.
  assert.deepEqual(report.metrics.trust, { new: 1, member: 1, trusted: 1, staff: 1, silenced: 0 });

  // Chats: 4 mensajes en 2 canales; brecha entre autores distintos = 30 min.
  assert.equal(report.metrics.chats.channels, 2);
  assert.equal(report.metrics.chats.messages, 4);
  assert.equal(report.metrics.chats.activeAuthors, 3);
  assert.equal(report.metrics.chats.medianGapMinutes, 30);

  // Grupos: 1 público, 3 miembros activos.
  assert.equal(report.metrics.groups.total, 1);
  assert.equal(report.metrics.groups.public, 1);
  assert.equal(report.metrics.groups.private, 0);
  assert.equal(report.metrics.groups.activeMembers, 3);

  // Dominios: 7 canónicos, participaciones suman 100 y la actividad máxima indexa 100.
  assert.equal(report.domains.length, 7);
  const shareSum = report.domains.reduce((sum, domain) => sum + domain.share, 0);
  assert.ok(shareSum >= 99 && shareSum <= 101, `share sum ${shareSum}`);
  assert.equal(Math.max(...report.domains.map((domain) => domain.activityIndex)), 100);
  const d2 = report.domains.find((domain) => domain.id === "d2");
  assert.equal(d2.topics, 2);
  assert.equal(d2.replies, 1);

  // Mapa de calor: 7×24 y total igual a eventos con marca de tiempo.
  assert.equal(report.heatmap.grid.length, 7);
  assert.ok(report.heatmap.grid.every((row) => row.length === 24));
  assert.equal(report.heatmap.total, 5 + 2 + 4);
  assert.ok(report.heatmap.peak && report.heatmap.peak.count >= 1);

  // Salud: 5 componentes con pesos que suman 1 y resultado acotado.
  assert.equal(report.metrics.health.components.length, 5);
  const weightSum = report.metrics.health.components.reduce((sum, component) => sum + component.weight, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-9);
  assert.ok(report.metrics.health.score >= 0 && report.metrics.health.score <= 100);
  assert.ok(["A", "B", "C", "D"].includes(report.metrics.health.grade));

  // Concentración: balance complementario del Gini.
  const { gini: g, balance } = report.metrics.concentration;
  assert.ok(g !== null && g >= 0 && g <= 1);
  assert.ok(balance !== null && Math.abs(balance - Math.round(100 * (1 - g))) <= 1);

  // Determinismo: misma instantánea → mismo informe.
  assert.deepEqual(buildCommunitySectorReport(snapshot()), report);
});

test("momentum compares the last 7 days against the previous 7 days", () => {
  const report = buildCommunitySectorReport(snapshot());
  // Ventana reciente: t1, t3, t4 (3 temas) + r1, r2 (2 respuestas) + 4 mensajes de chat = 9.
  // Ventana previa: t2 = 1. El resto queda fuera.
  assert.equal(report.metrics.momentum.recent7, 9);
  assert.equal(report.metrics.momentum.previous7, 1);
  assert.equal(report.metrics.momentum.changePct, 800);
  assert.equal(report.metrics.momentum.direction, "up");
});

test("an empty snapshot declares no data instead of inventing zeros as health", () => {
  const report = buildCommunitySectorReport({ generatedAt: NOW, topics: [], replies: [], members: [], groups: [], channels: [], messages: [] });
  assert.equal(report.available, true);
  assert.equal(report.metrics.engagementRate, null);
  assert.equal(report.metrics.resolution.rate, null);
  assert.equal(report.metrics.response, null);
  assert.equal(report.metrics.health.score, null);
  assert.equal(report.metrics.health.grade, "sin-datos");
  assert.equal(report.metrics.momentum.direction, "empty");
  assert.equal(report.heatmap.peak, null);
});

test("unavailable report keeps every metric null or empty with honest limitations", () => {
  const report = unavailableCommunitySectorReport(NOW);
  assert.equal(report.source, "unavailable");
  assert.equal(report.available, false);
  assert.equal(report.metrics.health.grade, "sin-datos");
  assert.equal(report.metrics.health.score, null);
  assert.equal(report.totals.topics, 0);
  assert.equal(report.domains.length, 7);
  assert.equal(report.contributors.length, 0);
  assert.ok(report.limitations.some((item) => item.includes("sin datos")));
  assert.ok(COMMUNITY_SECTOR_ALGORITHMS.some((algorithm) => algorithm.id === "community-health"));
});
