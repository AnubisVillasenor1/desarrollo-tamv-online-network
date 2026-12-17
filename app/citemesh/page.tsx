import type { Metadata } from "next";
import Link from "next/link";

import { CitemeshRooms } from "@/components/citemesh/citemesh-rooms";
import { PageIntro } from "@/components/shared/page-intro";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { getAppRole, requireUser } from "@/lib/auth-helpers";

export const metadata: Metadata = {
  title: "CITEMESH · Salas de audio y vídeo | TAMV",
  description: "Salas WebRTC con SFU regionales, selección de ruta, calidad adaptativa y monitorización de medios CITEMESH.",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function CitemeshPage() {
  const account = await requireUser("/citemesh");
  const role = await getAppRole(account.id);

  return (
    <TamvAppShell>
      <PageIntro
        number="07.1"
        eyebrow="CITEMESH · RED DE MEDIOS FEDERADA"
        title="Audio y vídeo"
        accent="con control de ruta y calidad."
        description="Salas autenticadas, SFU WebRTC regionales, relays de medios entre nodos y adaptación de calidad por métricas reales del navegador."
        actions={
          <div className="flex flex-wrap gap-4">
            <Link href="/isabella/console" className="text-link">Consola Isabella</Link>
            {role === "admin" && <Link href="/citemesh/monitoring" className="text-link">Monitorización CITEMESH</Link>}
          </div>
        }
      />
      <section className="section">
        <div className="container space-y-8">
          <CitemeshRooms />
          <p className="text-xs leading-5 text-muted-foreground">
            CITEMESH no usa Daily como proveedor de ejecución. La señalización y el enrutamiento regional son TAMV; el plano de medios usa mediasoup/WebRTC.
            El estado global sólo se declara operativo cuando los nodos regionales han publicado heartbeats y la malla registra enlaces interregionales.
          </p>
        </div>
      </section>
    </TamvAppShell>
  );
}
