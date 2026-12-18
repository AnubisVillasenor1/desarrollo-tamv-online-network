import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CitemeshMonitor } from "@/components/citemesh/citemesh-monitor";
import { PageIntro } from "@/components/shared/page-intro";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { getAppRole, requireUser } from "@/lib/auth-helpers";

export const metadata: Metadata = {
  title: "Monitorización CITEMESH | TAMV",
  description: "Observabilidad operativa de SFU regionales y calidad de audio y vídeo.",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function CitemeshMonitoringPage() {
  const account = await requireUser("/citemesh/monitoring");
  const role = await getAppRole(account.id);
  if (role !== "admin") redirect("/citemesh");

  return (
    <TamvAppShell>
      <PageIntro
        number="07.3"
        eyebrow="CITEMESH · OBSERVABILIDAD OPERATIVA"
        title="La red, en tiempo real"
        accent="con evidencia medida."
        description="Heartbeats firmados, estado de nodos por región, enlaces entre SFU y percentiles de RTT, jitter, pérdida y ancho de banda calculados desde muestras persistidas."
        actions={<Link href="/citemesh" className="text-link">Administrar salas</Link>}
      />
      <section className="section">
        <div className="container">
          <CitemeshMonitor />
        </div>
      </section>
    </TamvAppShell>
  );
}
