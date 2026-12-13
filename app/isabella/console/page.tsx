import type { Metadata } from "next";
import Link from "next/link";

import { IsabellaChat } from "@/components/isabella/isabella-chat";
import { IsabellaConsole } from "@/components/isabella/isabella-console";
import { PageIntro } from "@/components/shared/page-intro";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { requireUser } from "@/lib/auth-helpers";
import { resolveLocale } from "@/lib/i18n";

type SearchParams = Promise<{ lang?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en";
  return english
    ? { title: "Isabella Console | TAMV", description: "Authenticated, consent-based Isabella assistant with LATAMV policy enforcement." }
    : { title: "Consola de Isabella | TAMV", description: "Asistente Isabella autenticado y basado en consentimiento, con aplicación de políticas LATAMV." };
}

export default async function IsabellaConsolePage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser("/isabella/console");
  const locale = resolveLocale((await searchParams).lang);
  const english = locale === "en";

  return (
    <TamvAppShell locale={locale}>
      <PageIntro
        number="10.1"
        eyebrow="ISABELLA · ISA-API · LATAMV"
        title={english ? "A governed workspace," : "Un espacio gobernado,"}
        accent={english ? "with explicit consent." : "con consentimiento explícito."}
        description={english
          ? "Authenticated TAMV console. Requests require an active signed LATAMV policy before external model access."
          : "Consola autenticada de TAMV. Las solicitudes requieren una política LATAMV firmada y vigente antes de acceder al modelo externo."}
        locale={locale}
        actions={<Link href={`/isabella?lang=${locale}`} className="text-link">{english ? "Technical record" : "Ficha técnica"}</Link>}
      />
      <section className="section">
        <div className="container space-y-8">
          <IsabellaChat locale={locale} />
          <IsabellaConsole />
        </div>
      </section>
    </TamvAppShell>
  );
}
