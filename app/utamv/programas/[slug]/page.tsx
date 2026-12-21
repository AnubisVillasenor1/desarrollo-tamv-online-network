import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, Clock, GraduationCap, ShieldAlert } from "lucide-react";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { LanguageSwitch } from "@/components/shared/language-switch";
import { PageIntro } from "@/components/shared/page-intro";
import { resolveLocale } from "@/lib/i18n";
import { UTAMV_CATALOG_STATUS, UTAMV_COURSES, getUtamvCourse } from "@/lib/utamv/catalog";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ lang?: string }>;

export function generateStaticParams() {
  return UTAMV_COURSES.map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { slug } = await params;
  await searchParams;
  const course = getUtamvCourse(slug);
  if (!course) return { title: "UTAMV" };
  return {
    title: `${course.title} — UTAMV`,
    description: course.description,
    alternates: { languages: { es: `/utamv/programas/${slug}?lang=es`, en: `/utamv/programas/${slug}?lang=en` } },
  };
}

export default async function UtamvProgramDetailPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const locale = resolveLocale((await searchParams).lang);
  const english = locale === "en";
  const course = getUtamvCourse(slug);
  if (!course) notFound();

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number={course.id.toUpperCase()}
        eyebrow={`UTAMV / ${course.level.toUpperCase()}`}
        title={course.title}
        accent=""
        description={course.subtitle}
        locale={locale}
        actions={<LanguageSwitch pathname={`/utamv/programas/${course.slug}`} locale={locale} />}
      />

      <section className="section">
        <div className="container" style={{ maxWidth: 980 }}>
          <p style={{ marginBottom: 16 }}>
            <Link href={`/utamv/programas?lang=${locale}`} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ArrowLeft size={14} aria-hidden="true" /> {english ? "Back to catalog" : "Volver al catálogo"}
            </Link>
          </p>

          <div className="doc-warning" role="note" style={{ marginBottom: 20 }}>
            <ShieldAlert aria-hidden="true" />
            <strong>{english ? "Reference notice" : "Aviso de referencia"}</strong>
            <p>{UTAMV_CATALOG_STATUS.note}</p>
          </div>

          <div className="card" style={{ padding: 24, marginBottom: 20 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, fontSize: 12 }}>
              <span className="pill">{course.level}</span>
              <span className="pill">{course.category}</span>
              <span className="pill">{course.status}</span>
            </div>
            <p style={{ marginTop: 0 }}>{course.description}</p>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 14, opacity: 0.9 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Clock size={15} aria-hidden="true" />{course.hours} {english ? "reference hours" : "horas de referencia"}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><BookOpen size={15} aria-hidden="true" />{course.moduleTitles.length} {english ? "modules" : "módulos"}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><GraduationCap size={15} aria-hidden="true" />{course.instructorName} — {course.instructorTitle}</span>
            </div>
          </div>

          <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ marginTop: 0 }}>{english ? "Learning outcomes" : "Resultados de aprendizaje"}</h2>
              <ul>
                {course.learningOutcomes.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ marginTop: 0 }}>{english ? "Modules (reference)" : "Módulos (referencia)"}</h2>
              <ol>
                {course.moduleTitles.map((item) => <li key={item}>{item}</li>)}
              </ol>
            </div>
          </div>

          <p style={{ marginTop: 24, fontSize: 13, opacity: 0.75 }}>
            {english
              ? "This page exposes catalog structure integrated from UTAMV repos. It does not process payments, enrollments, or issue credentials."
              : "Esta página expone estructura de catálogo integrada desde repos UTAMV. No procesa pagos, inscripciones ni emite credenciales."}
          </p>
        </div>
      </section>
    </TamvAppShell>
  );
}
