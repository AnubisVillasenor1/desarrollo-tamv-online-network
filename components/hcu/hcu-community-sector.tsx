"use client";

import { useCallback, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, Database, RefreshCw, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { CommunitySectorReport } from "@/lib/hcu/community-sector";

const DOMAIN_COLORS: Record<string, string> = {
  d1: "#6fe0d3",
  d2: "#86baff",
  d3: "#edca79",
  d4: "#b5a0f0",
  d5: "#8bd1a6",
  d6: "#f0b18d",
  d7: "#e68eac",
};

const DAY_LABELS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatPercent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-MX").format(value);
}

function formatMinutes(value: number | null): string {
  if (value === null) return "—";
  if (value < 60) return `${Math.round(value)} min`;
  if (value < 1440) return `${(value / 60).toFixed(1)} h`;
  return `${(value / 1440).toFixed(1)} d`;
}

function heatColor(count: number, max: number): string {
  if (count <= 0) return "rgba(126, 196, 207, 0.07)";
  const ratio = Math.min(1, count / Math.max(1, max));
  return `rgba(111, 224, 211, ${0.16 + ratio * 0.74})`;
}

export function HcuCommunitySector({ report: initialReport, locale }: { report: CommunitySectorReport; locale: Locale }) {
  const english = locale === "en";
  const [report, setReport] = useState(initialReport);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");

  const t = useCallback((es: string, en: string) => (english ? en : es), [english]);

  async function refresh() {
    setPending(true);
    setNotice("");
    try {
      const response = await fetch("/api/v1/hcu/community", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const next = (await response.json()) as CommunitySectorReport;
      setReport(next);
      setNotice(next.available ? t("Lectura actualizada.", "Reading refreshed.") : t("Sigue sin base de datos disponible.", "Database still unavailable."));
    } catch {
      setNotice(t("No se pudo actualizar la lectura.", "The reading could not be refreshed."));
    } finally {
      setPending(false);
    }
  }

  const { metrics, totals, domains, heatmap, contributors, escalations } = report;
  const health = metrics.health;
  const peakMax = Math.max(1, ...heatmap.grid.flat());
  const dayLabels = english ? DAY_LABELS_EN : DAY_LABELS_ES;

  const tiles: { label: string; value: string; hint: string }[] = [
    {
      label: t("Índice de participación", "Participation index"),
      value: report.available ? formatPercent(metrics.participationIndex) : "—",
      hint: t("mediana por persona (0–100)", "median per person (0–100)"),
    },
    {
      label: t("Involucramiento 30 d", "Engagement 30 d"),
      value: formatPercent(metrics.engagementRate),
      hint: `${metrics.activeParticipants30d} / ${metrics.registeredAccounts} ${t("cuentas activas", "active accounts")}`,
    },
    {
      label: t("Resolución de preguntas", "Question resolution"),
      value: formatPercent(metrics.resolution.rate),
      hint: `${metrics.resolution.resolved} / ${metrics.resolution.questions} ${t("resueltas", "resolved")}`,
    },
    {
      label: t("Primera respuesta", "First response"),
      value: formatMinutes(metrics.response?.medianMinutes ?? null),
      hint: metrics.response ? `p90 ${formatMinutes(metrics.response.p90Minutes)}` : t("sin respuestas registradas", "no recorded replies"),
    },
    {
      label: t("Momento 7 días", "7-day momentum"),
      value: report.available
        ? metrics.momentum.direction === "empty"
          ? "—"
          : metrics.momentum.changePct === null
            ? t("nuevo", "new")
            : `${metrics.momentum.changePct > 0 ? "+" : ""}${metrics.momentum.changePct}%`
        : "—",
      hint: `${metrics.momentum.recent7} vs ${metrics.momentum.previous7} ${t("eventos", "events")}`,
    },
    {
      label: t("Balance de contribución", "Contribution balance"),
      value: formatPercent(metrics.concentration.balance),
      hint: metrics.concentration.gini === null ? t("requiere ≥ 2 personas", "needs ≥ 2 people") : `Gini ${metrics.concentration.gini.toFixed(2)}`,
    },
    {
      label: t("Retorno de participantes", "Participant return"),
      value: formatPercent(metrics.retention.rate),
      hint: `${metrics.retention.returned} / ${metrics.retention.cohort} ${t("cohorte", "cohort")}`,
    },
    {
      label: t("Salud comunitaria", "Community health"),
      value: health.score === null ? "—" : `${health.score}`,
      hint: health.grade === "sin-datos" ? t("sin datos suficientes", "not enough data") : `${t("grado", "grade")} ${health.grade}`,
    },
  ];

  return (
    <section className="section hcu-community-section" id="comunidad" aria-labelledby="hcu-community-heading">
      <div className="container">
        <div className="hcu-community-head">
          <div>
            <p className="eyebrow">{t("HCU · SECTOR COMUNIDAD", "HCU · COMMUNITY SECTOR")}</p>
            <h2 id="hcu-community-heading">
              {t("Foros, grupos y chats como campo medible.", "Forums, groups and chats as a measurable field.")}
            </h2>
            <p>
              {t(
                "Algoritmos reales sobre la actividad registrada en PostgreSQL: participación, respuesta, resolución, concentración, momento, retención, confianza y flujo de chats. Es un índice de actividad, no una medida de impacto.",
                "Real algorithms over activity recorded in PostgreSQL: participation, response, resolution, concentration, momentum, retention, trust and chat flow. It is an activity index, not a measure of impact.",
              )}
            </p>
          </div>
          <div className="hcu-community-source">
            <span className={`hcu-community-badge ${report.available ? "is-live" : "is-offline"}`}>
              <Database aria-hidden="true" size={14} />
              {report.available ? t("PostgreSQL · datos reales", "PostgreSQL · real data") : t("Sin base configurada", "No database configured")}
            </span>
            <button type="button" className="hcu-community-refresh" onClick={refresh} disabled={pending}>
              <RefreshCw aria-hidden="true" size={14} className={pending ? "is-spinning" : undefined} />
              {pending ? t("Actualizando…", "Refreshing…") : t("Actualizar lectura", "Refresh reading")}
            </button>
            <small>
              {t("Corte", "Cutoff")}: {new Date(report.generatedAt).toLocaleString(english ? "en-US" : "es-MX", { dateStyle: "medium", timeStyle: "short" })}
            </small>
            <span role="status" aria-live="polite" className="sr-only">{notice}</span>
            {notice ? <small>{notice}</small> : null}
          </div>
        </div>

        {!report.available && (
          <div className="detail-note hcu-gap-note" role="status">
            <strong>{t("El sector Comunidad está cableado, pero esta instancia no tiene base de datos.", "The Community sector is wired, but this instance has no database.")}</strong>
            <span>
              {t(
                "No hay un DATABASE_URL/Neon configurado en este entorno, por lo que no se muestran cifras estimadas. Al configurar PostgreSQL y aplicar las migraciones 0012–0031, 0067 y el resto del esquema, esta sección calcula las métricas con datos reales del foro, grupos y chats.",
                "No DATABASE_URL/Neon is configured in this environment, so no estimated figures are shown. Once PostgreSQL is configured and migrations 0012–0031, 0067 and the rest of the schema are applied, this section computes metrics from real forum, group and chat data.",
              )}
            </span>
          </div>
        )}

        <div className="hcu-community-tiles" role="list">
          {tiles.map((tile) => (
            <article key={tile.label} className="hcu-community-tile" role="listitem">
              <span>{tile.label}</span>
              <strong>{tile.value}</strong>
              <small>{tile.hint}</small>
            </article>
          ))}
        </div>

        <div className="hcu-community-grid">
          <article className="hcu-community-panel hcu-community-domains">
            <header>
              <p className="eyebrow">{t("07 DOMINIOS CANÓNICOS", "07 CANONICAL DOMAINS")}</p>
              <h3>{t("Actividad por dominio del HCU", "Activity by HCU domain")}</h3>
            </header>
            <ul>
              {domains.map((domain) => (
                <li key={domain.id}>
                  <div className="hcu-community-domain-label">
                    <span style={{ "--dot": DOMAIN_COLORS[domain.id] } as CSSProperties}>
                      {english ? domain.nameEn : domain.nameEs}
                    </span>
                    <strong>{domain.share}%</strong>
                  </div>
                  <div className="hcu-community-bar" aria-hidden="true">
                    <i style={{ width: `${domain.activityIndex}%`, background: DOMAIN_COLORS[domain.id] }} />
                  </div>
                  <small>
                    {domain.topics} {t("temas", "topics")} · {domain.replies} {t("respuestas", "replies")} · {domain.messages} {t("mensajes", "messages")}
                    {domain.rsvps > 0 ? ` · ${domain.rsvps} RSVP` : ""}
                    {domain.pollVotes > 0 ? ` · ${domain.pollVotes} ${t("votos", "votes")}` : ""}
                  </small>
                </li>
              ))}
            </ul>
          </article>

          <article className="hcu-community-panel hcu-community-health">
            <header>
              <p className="eyebrow">{t("ÍNDICE COMPUESTO", "COMPOSITE INDEX")}</p>
              <h3>
                {t("Salud comunitaria", "Community health")} ·{" "}
                <span className="hcu-community-grade">{health.score === null ? "—" : `${health.score} / 100 · ${health.grade}`}</span>
              </h3>
            </header>
            <ul className="hcu-community-components">
              {health.components.map((component) => (
                <li key={component.id}>
                  <div className="hcu-community-domain-label">
                    <span>{english ? component.labelEn : component.labelEs} <em>· {Math.round(component.weight * 100)}%</em></span>
                    <strong>{component.available ? (component.value === null ? "—" : `${Math.round(component.value)}`) : "n/d"}</strong>
                  </div>
                  <div className="hcu-community-bar" aria-hidden="true">
                    <i style={{ width: `${component.available ? component.value ?? 0 : 0}%`, background: "#6fe0d3" }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="hcu-community-caveat">
              {t(
                "Los componentes sin datos se excluyen y el peso se renormaliza. El grado es orientativo y no certifica calidad ni impacto.",
                "Components without data are excluded and weights renormalized. The grade is indicative and does not certify quality or impact.",
              )}
            </p>
          </article>
        </div>

        <div className="hcu-community-grid">
          <article className="hcu-community-panel hcu-community-heatmap">
            <header>
              <p className="eyebrow">{t("MAPA DE CALOR · UTC", "HEATMAP · UTC")}</p>
              <h3>{t("Cuándo ocurre la actividad", "When activity happens")}</h3>
            </header>
            <div
              className="hcu-community-heat-grid"
              role="img"
              aria-label={
                heatmap.peak
                  ? t(
                      `Mapa de calor de ${heatmap.total} eventos. Pico: ${dayLabels[heatmap.peak.day]} a las ${heatmap.peak.hour}:00 UTC con ${heatmap.peak.count}.`,
                      `Heatmap of ${heatmap.total} events. Peak: ${dayLabels[heatmap.peak.day]} at ${heatmap.peak.hour}:00 UTC with ${heatmap.peak.count}.`,
                    )
                  : t("Mapa de calor sin eventos registrados.", "Heatmap with no recorded events.")
              }
            >
              {heatmap.grid.map((row, dayIndex) => (
                <div className="hcu-community-heat-row" key={dayIndex}>
                  <span className="hcu-community-heat-day">{dayLabels[dayIndex]}</span>
                  {row.map((count, hour) => (
                    <i
                      key={hour}
                      title={`${dayLabels[dayIndex]} ${hour}:00 UTC · ${count}`}
                      style={{ background: heatColor(count, peakMax) }}
                    />
                  ))}
                </div>
              ))}
              <div className="hcu-community-heat-hours" aria-hidden="true">
                <span>0</span><span>6</span><span>12</span><span>18</span><span>23</span>
              </div>
            </div>
            <p className="hcu-community-caveat">
              {heatmap.peak
                ? t(
                    `Pico: ${dayLabels[heatmap.peak.day]} ${heatmap.peak.hour}:00 UTC · ${heatmap.peak.count} eventos de ${heatmap.total}.`,
                    `Peak: ${dayLabels[heatmap.peak.day]} ${heatmap.peak.hour}:00 UTC · ${heatmap.peak.count} of ${heatmap.total} events.`,
                  )
                : t("Sin eventos registrados para construir el mapa.", "No recorded events to build the heatmap.")}
            </p>
          </article>

          <article className="hcu-community-panel hcu-community-chats">
            <header>
              <p className="eyebrow">{t("GRUPOS Y CHATS", "GROUPS AND CHATS")}</p>
              <h3>{t("Interacción en salas", "Interaction in rooms")}</h3>
            </header>
            <dl className="hcu-community-stats">
              <div><dt>{t("Grupos", "Groups")}</dt><dd>{metrics.groups.total} <small>({metrics.groups.public} {t("públicos", "public")} · {metrics.groups.private} {t("privados", "private")})</small></dd></div>
              <div><dt>{t("Miembros activos en grupos", "Active group members")}</dt><dd>{formatNumber(metrics.groups.activeMembers)}</dd></div>
              <div><dt>{t("Canales de chat", "Chat channels")}</dt><dd>{metrics.chats.channels}</dd></div>
              <div><dt>{t("Mensajes", "Messages")}</dt><dd>{formatNumber(metrics.chats.messages)}</dd></div>
              <div><dt>{t("Personas que escriben", "People writing")}</dt><dd>{metrics.chats.activeAuthors}</dd></div>
              <div><dt>{t("Brecha mediana entre mensajes", "Median gap between messages")}</dt><dd>{formatMinutes(metrics.chats.medianGapMinutes)}</dd></div>
              <div><dt>{t("Mensajes por miembro", "Messages per member")}</dt><dd>{metrics.groups.messagesPerMember ?? "—"}</dd></div>
            </dl>
            <div className="hcu-community-actions">
              <Link href="/comunidad/grupos">{t("Explorar grupos", "Explore groups")} <ArrowUpRight aria-hidden="true" size={14} /></Link>
              <Link href="/comunidad/chats">{t("Abrir chats", "Open chats")} <ArrowUpRight aria-hidden="true" size={14} /></Link>
              <Link href="/foro">{t("Ir al foro", "Go to forum")} <ArrowUpRight aria-hidden="true" size={14} /></Link>
            </div>
          </article>
        </div>

        <div className="hcu-community-grid">
          <article className="hcu-community-panel hcu-community-trust">
            <header>
              <p className="eyebrow">{t("CONFIANZA DEL FORO", "FORUM TRUST")}</p>
              <h3>{t("Niveles calculados", "Computed levels")}</h3>
            </header>
            <ul className="hcu-community-trust-list">
              {([
                ["trusted", t("Confianza", "Trusted")],
                ["member", t("Miembro", "Member")],
                ["new", t("Cuenta nueva", "New account")],
                ["staff", t("Moderación", "Staff")],
                ["silenced", t("Silenciada", "Silenced")],
              ] as const).map(([key, label]) => (
                <li key={key}>
                  <span>{label}</span>
                  <strong>{metrics.trust[key]}</strong>
                </li>
              ))}
            </ul>
            <p className="hcu-community-caveat">
              {t(
                "Calculado con las reglas públicas de confianza del foro. Es una distribución, no una certificación de conducta.",
                "Computed with the forum's public trust rules. It is a distribution, not a certification of conduct.",
              )}
            </p>
          </article>

          <article className="hcu-community-panel hcu-community-unanswered">
            <header>
              <p className="eyebrow">{t("CERO RESPUESTAS", "ZERO UNANSWERED")}</p>
              <h3>{t(`Preguntas sobre ${metrics.unanswered.slaMinutes / 60} h sin respuesta`, `Questions over ${metrics.unanswered.slaMinutes / 60} h unanswered`)}</h3>
            </header>
            <p className="hcu-community-caveat">
              {t(
                `${metrics.unanswered.overdue} de ${metrics.unanswered.evaluated} preguntas requieren revisión humana; ${metrics.unanswered.unassigned} siguen sin mentor asignado.`,
                `${metrics.unanswered.overdue} of ${metrics.unanswered.evaluated} questions need human review; ${metrics.unanswered.unassigned} have no assigned mentor.`,
              )}
            </p>
            {escalations.length === 0 ? (
              <p>{t("No hay preguntas vencidas en esta lectura.", "No overdue questions in this reading.")}</p>
            ) : (
              <ul className="hcu-community-escalations">
                {escalations.map((item) => (
                  <li key={item.topicId}>
                    <Link href={`/foro/${item.topicId}`}>{item.title}</Link>
                    <span>
                      {Math.round(item.ageMinutes / 60)} h · {item.severity === "overdue" ? t("vencida", "overdue") : t("en umbral", "at threshold")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="hcu-community-panel hcu-community-contributors">
            <header>
              <p className="eyebrow">{t("CONTRIBUCIÓN", "CONTRIBUTION")}</p>
              <h3>{t("Personas con mayor índice", "People with the highest index")}</h3>
            </header>
            {contributors.length === 0 ? (
              <p>{t("Sin actividad registrada.", "No recorded activity.")}</p>
            ) : (
              <ol className="hcu-community-contributor-list">
                {contributors.slice(0, 8).map((person) => (
                  <li key={person.name}>
                    <span className="hcu-community-contributor-name"><Users aria-hidden="true" size={13} /> {person.name}</span>
                    <strong>{person.index}</strong>
                    <small>
                      {person.topics} {t("temas", "topics")} · {person.replies} {t("resp.", "rep.")} · {person.accepted} {t("aceptadas", "accepted")} · {person.messages} {t("msgs", "msgs")}
                    </small>
                  </li>
                ))}
              </ol>
            )}
          </article>
        </div>

        <details className="hcu-community-algorithms">
          <summary>{t(`Algoritmos y fórmulas del sector (${report.algorithms.length})`, `Sector algorithms and formulas (${report.algorithms.length})`)}</summary>
          <ol>
            {report.algorithms.map((algorithm) => (
              <li key={algorithm.id}>
                <strong>{english ? algorithm.nameEn : algorithm.nameEs}</strong>
                <code>{algorithm.formula}</code>
              </li>
            ))}
          </ol>
          <ul className="hcu-community-limitations">
            {report.limitations.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <a href="/api/v1/hcu/community" target="_blank" rel="noopener noreferrer">
            {t("Abrir lectura JSON del sector", "Open sector JSON reading")} <ArrowUpRight aria-hidden="true" size={13} />
          </a>
        </details>

        <p className="hcu-community-totals">
          {t("Registro leído", "Record read")}: {formatNumber(totals.topics)} {t("temas", "topics")} · {formatNumber(totals.replies)} {t("respuestas", "replies")} ·{" "}
          {formatNumber(totals.reactions)} {t("reacciones", "reactions")} · {formatNumber(totals.eventRsvps)} RSVP · {formatNumber(totals.pollVotes)} {t("votos", "votes")} ·{" "}
          {formatNumber(totals.members)} {t("cuentas", "accounts")}
        </p>
      </div>
    </section>
  );
}
