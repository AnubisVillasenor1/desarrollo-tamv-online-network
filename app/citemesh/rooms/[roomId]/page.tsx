import type { Metadata } from "next";
import Link from "next/link";

import { CitemeshRoom } from "@/components/citemesh/citemesh-room";
import { PageIntro } from "@/components/shared/page-intro";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { requireUser } from "@/lib/auth-helpers";

export const metadata: Metadata = {
  title: "Sala CITEMESH · TAMV",
  description: "Sala de medios WebRTC con selección regional y adaptación de vídeo.",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ roomId: string }> };

export default async function CitemeshRoomPage({ params }: Context) {
  await requireUser("/citemesh");
  const { roomId } = await params;

  return (
    <TamvAppShell>
      <PageIntro
        number="07.2"
        eyebrow="CITEMESH · SALA EN TIEMPO REAL"
        title="Conexión multimedia"
        accent="con monitorización de calidad."
        description="El navegador mide la ruta hacia las regiones disponibles y selecciona una SFU viva. La credencial de sala es temporal y se envía al cliente regional mediante un canal de mensaje entre orígenes."
        actions={<Link href="/citemesh" className="text-link">Volver a las salas</Link>}
      />
      <section className="section">
        <div className="container">
          <CitemeshRoom roomId={roomId} />
        </div>
      </section>
    </TamvAppShell>
  );
}
