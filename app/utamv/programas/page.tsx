import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Clock, GraduationCap } from "lucide-react";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { LanguageSwitch } from "@/components/shared/language-switch";
import { PageIntro } from "@/components/shared/page-intro";
import { resolveLocale } from "@/lib/i18n";
import { UTAMV_CATALOG_STATUS, UTAMV_COURSES, UTAMV_PROGRAM_STATS } from "@/lib/utamv/catalog";

type SearchParams = Promise<{ lang?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en";
  return english
    ? { title: "UTAMV programs catalog", description: "Reference catalog of UTAMV programs integrated into TAMV. No RVOE, no state degrees, no live enrollment claim." }
    : { title: "Catálogo de programas UTAMV", description: "Catálogo de referencia de programas UTAMV integrado en TAMV. Sin RVOE, sin títulos estatales, sin afirmación de inscripción en vivo." };
}

export default async function UtamvProgramasPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang);
  const english = locale === "en";

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number="07A"
        eyebrow={english ? "UTAMV / ACADEMIC CATALOG" : "UTAMV / CATÁLOGO ACADÉMICO"}
        title={english ? "Programs, " : "Programas, "}
        accent={english ? "as reference." : "como referencia."}
        description={
          english
            ? "Academic catalog integrated from UTAMV repositories (academic-core, elite-masterclass, campus). Reference curriculum: not a live enrollment system, not RVOE, not a state degree issuer."
            : "Catálogo académico integrado desde los repositorios UTAMV (academic-core, elite-masterclass, campus). Currícula de referencia: no es un sistema de inscripción en vivo, no es RVOE ni emite títulos estatales."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/utamv/programas" locale={locale} />}
      />

      <section className="section">
        <div className="container">
          <div className="doc-warning" role="note" style={{ marginBottom: 24 }}>
            <strong>{english ? "Catalog status" : "Estado del catálogo"}</strong>
            <p>{UTAMV_CATALOG_STATUS.note}</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginBottom: 24 }}>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{english ? "Programs" : "Programas"}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{UTAMV_PROGRAM_STATS.courseCount}</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{english ? "Total hours (reference)" : "Horas totales (referencia)"}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{UTAMV_PROGRAM_STATS.totalHours}</div>
            </div>
            <div className="card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{english ? "Levels" : "Niveles"}</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{UTAMV_PROGRAM_STATS.levels.join(" · ")}</div>
            </div>
          </div>

          <div style={{ display: "grid", gap: 16 }}>
            {UTAMV_COURSES.map((course) => (
              <article key={course.id} className="card" style={{ padding: 20 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8, fontSize: 12 }}>
                  <span className="pill">{course.level}</span>
                  <span className="pill">{course.category}</span>
                  <span className="pill">{course.hours}h</span>
                </div>
                <h2 style={{ margin: "0 0 6px 0", fontSize: 22 }}>{course.title}</h2>
                <p style={{ margin: "0 0 8px 0", opacity: 0.85 }}>{course.subtitle}</p>
                <p style={{ margin: "0 0 12px 0" }}>{course.description}</p>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, opacity: 0.85, marginBottom: 12 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><GraduationCap size={14} aria-hidden="true" />{course.instructorName}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Clock size={14} aria-hidden="true" />{course.hours} {english ? "hours" : "horas"}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><BookOpen size={14} aria-hidden="true" />{course.moduleTitles.length} {english ? "modules" : "módulos"}</span>
                </div>
                <Link className="btn-secondary" href={`/utamv/programas/${course.slug}?lang=${locale}`}>
                  {english ? "View program" : "Ver programa"} <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>

          <p style={{ marginTop: 24, fontSize: 13, opacity: 0.75 }}>
            {english ? "Source repos (reference): " : "Repos fuente (referencia): "}
            <a href="https://github.com/OsoPanda1/utamv-campus" target="_blank" rel="noreferrer noopener">utamv-campus</a>
            {" · "}
            <a href="https://github.com/OsoPanda1/utamv-elite-masterclass" target="_blank" rel="noreferrer noopener">utamv-elite-masterclass</a>
            {" · "}
            <a href="https://github.com/OsoPanda1/utamv-academic-core" target="_blank" rel="noreferrer noopener">utamv-academic-core</a>
          </p>
        </div>
      </section>
    </TamvAppShell>
  );
}
