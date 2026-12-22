import "server-only"

import { and, desc, eq, gte, isNotNull } from "drizzle-orm"
import { db } from "@/lib/db"
import { hcuAtoms, hcuRuns, hcuShocks, proposalEvents, researchProjects, researchProposals } from "@/lib/db/schema"
import { listRecentVisibleTopics } from "@/lib/forum/read"
import { HCU_ACTIVITY_LIMITS, sanitizeActivityEvents, type HcuActivityEvent } from "@/lib/hcu/activity"

const DAY_MS = 86_400_000
const LOOKBACK_DAYS = 400

const clip = (value: string, max: number = HCU_ACTIVITY_LIMITS.titleLength) => (value.length > max ? `${value.slice(0, max - 1)}…` : value)
const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : "")

const PROPOSAL_ACTIONS: Record<string, { es: string; en: string; weight: number }> = {
  submitted: { es: "Propuesta enviada", en: "Proposal submitted", weight: 1.2 },
  received: { es: "Propuesta recibida", en: "Proposal received", weight: 1 },
  under_review: { es: "Propuesta en revisión", en: "Proposal under review", weight: 1.1 },
  accepted: { es: "Propuesta aceptada", en: "Proposal accepted", weight: 1.8 },
  published: { es: "Propuesta publicada", en: "Proposal published", weight: 2.2 },
  rejected: { es: "Propuesta no aceptada", en: "Proposal not accepted", weight: 1 },
  appealed: { es: "Apelación registrada", en: "Appeal filed", weight: 1.1 },
}

/**
 * Eventos públicos de TAMV. Sólo registros ya visibles al público: propuestas
 * publicadas, proyectos públicos, conversaciones visibles del foro y átomos
 * públicos del modelo. Nunca incluye contenido privado ni identidades.
 */
export async function getPublicHcuActivity(): Promise<HcuActivityEvent[]> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * DAY_MS)
  const events: HcuActivityEvent[] = []

  const [publications, projects, atoms, topics] = await Promise.all([
    db
      .select({ id: researchProposals.id, title: researchProposals.title, abstract: researchProposals.abstract, publishedAt: researchProposals.publishedAt })
      .from(researchProposals)
      .where(and(eq(researchProposals.visibility, "public"), eq(researchProposals.status, "published"), eq(researchProposals.shareConsent, true), isNotNull(researchProposals.publishedAt), gte(researchProposals.publishedAt, since)))
      .orderBy(desc(researchProposals.publishedAt))
      .limit(50)
      .catch(() => []),
    db
      .select({ id: researchProjects.id, slug: researchProjects.slug, titleEs: researchProjects.titleEs, titleEn: researchProjects.titleEn, descriptionEs: researchProjects.descriptionEs, updatedAt: researchProjects.updatedAt })
      .from(researchProjects)
      .where(and(eq(researchProjects.visibility, "public"), gte(researchProjects.updatedAt, since)))
      .orderBy(desc(researchProjects.updatedAt))
      .limit(40)
      .catch(() => []),
    db
      .select({ id: hcuAtoms.id, nameEs: hcuAtoms.nameEs, nameEn: hcuAtoms.nameEn, updatedAt: hcuAtoms.updatedAt })
      .from(hcuAtoms)
      .where(and(eq(hcuAtoms.userId, "system"), eq(hcuAtoms.visibility, "public"), gte(hcuAtoms.updatedAt, since)))
      .orderBy(desc(hcuAtoms.updatedAt))
      .limit(40)
      .catch(() => []),
    listRecentVisibleTopics(10).catch(() => []),
  ])

  for (const row of publications) {
    events.push({
      id: `pub:${row.id}`,
      source: "tamv",
      kind: "publication",
      at: iso(row.publishedAt),
      titleEs: clip(`Publicación: ${row.title}`),
      titleEn: clip(`Publication: ${row.title}`),
      hint: clip(row.abstract, 400),
      href: "/investigacion/publicaciones",
      weight: 2,
    })
  }
  for (const row of projects) {
    events.push({
      id: `proj:${row.id}`,
      source: "tamv",
      kind: "research",
      at: iso(row.updatedAt),
      titleEs: clip(`Proyecto actualizado: ${row.titleEs}`),
      titleEn: clip(`Project updated: ${row.titleEn}`),
      hint: clip(row.descriptionEs, 400),
      href: `/proyectos/${encodeURIComponent(row.slug)}`,
      weight: 1.3,
    })
  }
  for (const row of atoms) {
    events.push({
      id: `atom:${row.id}:${iso(row.updatedAt)}`,
      source: "tamv",
      kind: "model",
      at: iso(row.updatedAt),
      titleEs: clip(`Modelo HCU actualizado: ${row.nameEs}`),
      titleEn: clip(`HCU model updated: ${row.nameEn}`),
      atomIds: [row.id],
      weight: 0.9,
    })
  }
  for (const row of topics) {
    events.push({
      id: `forum:${row.id}`,
      source: "tamv",
      kind: "forum",
      at: row.lastActivityAt || row.createdAt,
      titleEs: clip(`Foro: ${row.title}`),
      titleEn: clip(`Forum: ${row.title}`),
      href: `/foro/${encodeURIComponent(row.id)}`,
      weight: 0.8 + Math.min(1, row.replyCount / 10),
    })
  }
  return sanitizeActivityEvents(events).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export type HcuProjectOption = { id: string; title: string; status: string }

/**
 * Trabajo propio de la persona: sus propuestas (proyectos de investigación), el
 * ciclo editorial de cada una, sus ejecuciones HCU, choques y átomos privados.
 * Siempre acotado a `userId`.
 */
export async function getUserHcuActivity(userId: string): Promise<{ projects: HcuProjectOption[]; events: HcuActivityEvent[] }> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * DAY_MS)
  const [proposals, editorial, runs, shocks, atoms] = await Promise.all([
    db
      .select({ id: researchProposals.id, title: researchProposals.title, abstract: researchProposals.abstract, status: researchProposals.status, createdAt: researchProposals.createdAt })
      .from(researchProposals)
      .where(eq(researchProposals.userId, userId))
      .orderBy(desc(researchProposals.createdAt))
      .limit(25),
    db
      .select({ id: proposalEvents.id, proposalId: proposalEvents.proposalId, toStatus: proposalEvents.toStatus, action: proposalEvents.action, createdAt: proposalEvents.createdAt })
      .from(proposalEvents)
      .where(and(eq(proposalEvents.userId, userId), gte(proposalEvents.createdAt, since)))
      .orderBy(desc(proposalEvents.createdAt))
      .limit(80),
    db
      .select({ id: hcuRuns.id, scenario: hcuRuns.scenario, createdAt: hcuRuns.createdAt })
      .from(hcuRuns)
      .where(and(eq(hcuRuns.userId, userId), gte(hcuRuns.createdAt, since)))
      .orderBy(desc(hcuRuns.createdAt))
      .limit(40),
    db
      .select({ id: hcuShocks.id, atomId: hcuShocks.atomId, year: hcuShocks.year, intensity: hcuShocks.intensity, createdAt: hcuShocks.createdAt })
      .from(hcuShocks)
      .where(and(eq(hcuShocks.userId, userId), gte(hcuShocks.createdAt, since)))
      .orderBy(desc(hcuShocks.createdAt))
      .limit(40),
    db
      .select({ id: hcuAtoms.id, nameEs: hcuAtoms.nameEs, nameEn: hcuAtoms.nameEn, updatedAt: hcuAtoms.updatedAt })
      .from(hcuAtoms)
      .where(and(eq(hcuAtoms.userId, userId), gte(hcuAtoms.updatedAt, since)))
      .orderBy(desc(hcuAtoms.updatedAt))
      .limit(40),
  ])

  const proposalById = new Map(proposals.map((row) => [row.id, row]))
  const events: HcuActivityEvent[] = []

  for (const row of proposals) {
    events.push({
      id: `mine:proposal:${row.id}`,
      source: "project",
      kind: "proposal",
      at: iso(row.createdAt),
      titleEs: clip(`Propuesta registrada: ${row.title}`),
      titleEn: clip(`Proposal registered: ${row.title}`),
      hint: clip(row.abstract, 400),
      href: `/portal/propuestas/${encodeURIComponent(row.id)}`,
      projectId: row.id,
      weight: 1.2,
    })
  }
  for (const row of editorial) {
    const parent = proposalById.get(row.proposalId)
    const label = PROPOSAL_ACTIONS[row.toStatus ?? row.action] ?? { es: `Propuesta: ${row.action}`, en: `Proposal: ${row.action}`, weight: 1 }
    events.push({
      id: `mine:event:${row.id}`,
      source: "project",
      kind: "proposal",
      at: iso(row.createdAt),
      titleEs: clip(`${label.es}${parent ? ` · ${parent.title}` : ""}`),
      titleEn: clip(`${label.en}${parent ? ` · ${parent.title}` : ""}`),
      hint: parent ? clip(`${parent.title} ${parent.abstract}`, 400) : undefined,
      href: `/portal/propuestas/${encodeURIComponent(row.proposalId)}`,
      projectId: row.proposalId,
      weight: label.weight,
    })
  }
  for (const row of runs) {
    events.push({
      id: `mine:run:${row.id}`,
      source: "project",
      kind: "simulation",
      at: iso(row.createdAt),
      titleEs: clip(`Simulación HCU: ${row.scenario}`),
      titleEn: clip(`HCU simulation: ${row.scenario}`),
      hint: row.scenario,
      href: "/portal/hcu",
      weight: 1.4,
    })
  }
  for (const row of shocks) {
    events.push({
      id: `mine:shock:${row.id}`,
      source: "project",
      kind: "shock",
      at: iso(row.createdAt),
      titleEs: `Choque ${row.intensity > 0 ? "+" : ""}${row.intensity} en ${row.year}`,
      titleEn: `Shock ${row.intensity > 0 ? "+" : ""}${row.intensity} in ${row.year}`,
      atomIds: [row.atomId],
      href: "/portal/hcu",
      weight: 1.3,
    })
  }
  for (const row of atoms) {
    events.push({
      id: `mine:atom:${row.id}:${iso(row.updatedAt)}`,
      source: "project",
      kind: "model",
      at: iso(row.updatedAt),
      titleEs: clip(`Tu modelo: ${row.nameEs}`),
      titleEn: clip(`Your model: ${row.nameEn}`),
      atomIds: [row.id],
      href: "/portal/hcu",
      weight: 1,
    })
  }

  return {
    projects: proposals.map((row) => ({ id: row.id, title: clip(row.title, 90), status: row.status })),
    events: sanitizeActivityEvents(events).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
  }
}