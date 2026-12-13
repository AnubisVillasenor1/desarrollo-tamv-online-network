import type { Metadata } from "next";
import Link from "next/link";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { SectionAudioGuide } from "@/components/shared/section-audio-guide";
import { FORUM_CATEGORY_POLICY, FORUM_KINDS, FORUM_LIMITS, FORUM_REPORT_REASONS, FORUM_RULES } from "@/lib/forum/policy";
import { FORUM_LEVELS } from "@/lib/forum/trust";

export const metadata: Metadata = {
  title: "Reglas del foro comunitario TAMV",
  description: "Normas de convivencia, categorías, temas para empezar, cómo reportar contenido y cómo funciona la moderación del foro.",
};

export default function ForumRulesPage() {
  return <TamvAppShell>
    <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8">
      <nav className="text-sm text-muted-foreground" aria-label="Ruta de navegación">
        <Link className="underline underline-offset-4" href="/foro">Foro comunitario</Link> · <span>Reglas</span>
      </nav>
      <header className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#875638]">TAMV · Comunidad</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Reglas, temas y moderación</h1>
        <p className="mt-4 leading-7 text-muted-foreground">Estas normas aplican a todas las conversaciones y respuestas del foro. Leer es público; participar requiere una cuenta.</p>
        <SectionAudioGuide title="Reglas, temas y moderación" description="Las reglas explican cómo participar con respeto, proteger datos personales, citar fuentes y reportar contenido. Los reportes no ocultan automáticamente publicaciones; un moderador revisa cada caso y documenta sus decisiones." locale="es" />
      </header>

      <section className="mt-10" aria-labelledby="rules-title">
        <h2 id="rules-title" className="text-2xl font-semibold">Normas de convivencia</h2>
        <ol className="mt-4 grid gap-3">
          {FORUM_RULES.map((rule, index) => <li className="rounded-xl border border-border bg-card p-4" key={rule.id}>
            <p className="font-semibold">{index + 1}. {rule.title}</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{rule.text}</p>
          </li>)}
        </ol>
      </section>

      <section className="mt-10" aria-labelledby="levels-title">
        <h2 id="levels-title" className="text-2xl font-semibold">Quién puede hacer qué</h2>
        <p className="mt-2 text-sm text-muted-foreground">Los permisos crecen con la participación real. Ningún nivel se compra.</p>
        <dl className="mt-4 grid gap-3">
          {FORUM_LEVELS.map((level) => <div className="rounded-xl border border-border bg-card p-4" key={level.id}>
            <dt className="font-semibold">{level.title}</dt>
            <dd className="mt-1 text-sm text-muted-foreground">{level.how}</dd>
            <dd className="mt-1 text-sm">{level.can}</dd>
          </div>)}
        </dl>
      </section>

      <section className="mt-10" aria-labelledby="kinds-title">
        <h2 id="kinds-title" className="text-2xl font-semibold">Tipos de publicación</h2>
        <ul className="mt-4 grid list-disc gap-2 pl-5 text-sm leading-6">
          {FORUM_KINDS.map((kind) => <li key={kind.id}><strong>{kind.label}:</strong> {kind.description}</li>)}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">Cada edición conserva la versión anterior con su huella SHA-256, visible públicamente. TAMV no asigna DOI: solo muestra el que la persona autora declare. La huella prueba que un texto no cambió, no que sea cierto.</p>
      </section>

      <section className="mt-10" aria-labelledby="topics-title">
        <h2 id="topics-title" className="text-2xl font-semibold">Categorías y temas para empezar</h2>
        <p className="mt-2 text-sm text-muted-foreground">Cada categoría tiene un propósito. Los temas sugeridos son puntos de partida; puedes abrir cualquier tema que cumpla las normas.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {FORUM_CATEGORY_POLICY.map((category) => <article className="rounded-2xl border border-border bg-card p-5" key={category.id}>
            <h3 className="text-lg font-semibold">{category.label}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
            <ul className="mt-3 grid list-disc gap-1 pl-5 text-sm">
              {category.starters.map((starter) => <li key={starter}>{starter}</li>)}
            </ul>
          </article>)}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="report-title">
        <h2 id="report-title" className="text-2xl font-semibold">Cómo reportar contenido</h2>
        <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm leading-6">
          <li>Abre la conversación o la respuesta y pulsa <strong>Reportar</strong>.</li>
          <li>Elige un motivo: {FORUM_REPORT_REASONS.map((reason) => reason.label.toLowerCase()).join(", ")}.</li>
          <li>Agrega un detalle opcional de hasta {FORUM_LIMITS.reportDetailsMax} caracteres. El reporte no oculta el contenido por sí solo.</li>
          <li>Un moderador revisa la cola. Puede descartar el reporte o ocultar el contenido con una justificación registrada.</li>
        </ol>
        <p className="mt-3 text-sm text-muted-foreground">Puedes enviar hasta {FORUM_LIMITS.reportsPerHour} reportes por hora. Solo puedes tener un reporte abierto por contenido. No puedes reportar tu propio contenido.</p>
      </section>

      <section className="mt-10" aria-labelledby="moderation-title">
        <h2 id="moderation-title" className="text-2xl font-semibold">Método de moderación</h2>
        <ul className="mt-4 grid list-disc gap-2 pl-5 text-sm leading-6">
          <li><strong>Visible:</strong> se muestra a todas las personas.</li>
          <li><strong>Oculta:</strong> deja de mostrarse al público. Un moderador la puede restaurar.</li>
          <li><strong>Retirada:</strong> la retira el autor o un moderador. Queda registrada.</li>
          <li>Cada decisión exige una justificación y queda en un registro de auditoría de solo escritura, con quién, cuándo y por qué. No se guarda el texto del contenido en ese registro.</li>
          <li>Moderar no es un juicio legal ni la afirmación de que el contenido sea falso. Es una decisión de visibilidad sobre la plataforma.</li>
          <li>Las apelaciones y los conflictos se tratan según la <Link className="underline underline-offset-4" href="/comunidad">carta de gobernanza comunitaria</Link>.</li>
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="files-title">
        <h2 id="files-title" className="text-2xl font-semibold">Archivos adjuntos</h2>
        <ul className="mt-4 grid list-disc gap-2 pl-5 text-sm leading-6">
          <li>Tipos permitidos: PNG, JPG, WEBP, PDF, TXT y Markdown.</li>
          <li>Hasta {FORUM_LIMITS.attachmentsPerPost} archivos por publicación, {FORUM_LIMITS.attachmentMaxBytes / 1024 / 1024} MB cada uno y {FORUM_LIMITS.attachmentsTotalMaxBytes / 1024 / 1024} MB en total.</li>
          <li>El tipo se verifica por el contenido del archivo, no solo por su extensión. Los archivos son públicos: no subas documentos con datos personales ni secretos.</li>
        </ul>
      </section>

      <p className="mt-10 text-xs leading-5 text-muted-foreground">Estas reglas describen el funcionamiento del foro, no una certificación. Si detectas un problema con estas normas, propónlo en el foro, en la categoría Comunidad.</p>
    </div>
  </TamvAppShell>;
}
