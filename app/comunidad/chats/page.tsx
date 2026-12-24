import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { LanguageSwitch } from "@/components/shared/language-switch";
import { PageIntro } from "@/components/shared/page-intro";
import { ChatRoom } from "@/components/community/chat-room";
import { getServerSession } from "@/lib/auth-helpers";
import { ensurePlazaChannel, listChatChannels, type ChatChannelRow } from "@/lib/community/chats";
import { resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ lang?: string; canal?: string; grupo?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en";
  return english
    ? { title: "Community chats | TAMV Online Network", description: "Group channels and the open plaza: persistent messages, membership checks, hourly limits and moderation." }
    : { title: "Chats comunitarios | TAMV Online Network", description: "Canales de grupo y plaza abierta: mensajes persistentes, control de membresía, límites por hora y moderación." };
}

export default async function CommunityChatsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const locale = resolveLocale(params.lang);
  const english = locale === "en";
  const session = await getServerSession().catch(() => null);
  let channels: ChatChannelRow[] = [];
  let unavailable = false;
  try {
    if (session?.user) await ensurePlazaChannel(session.user.id);
    channels = await listChatChannels(session?.user?.id ?? null);
  } catch {
    unavailable = true;
  }

  const requested = params.canal && channels.some((channel) => channel.id === params.canal)
    ? params.canal
    : params.grupo
      ? channels.find((channel) => channel.groupSlug === params.grupo)?.id ?? null
      : null;
  const initialChannelId = requested ?? channels[0]?.id ?? null;

  return (
    <TamvAppShell locale={locale} vertical="community">
      <PageIntro
        number="02.3"
        eyebrow={english ? "TAMV ONLINE NETWORK · COMMUNITY" : "TAMV ONLINE NETWORK · COMUNIDAD"}
        title={english ? "Conversations in real time." : "Conversaciones en tiempo real."}
        accent={english ? "Persistent, moderated and member-aware." : "Persistentes, moderadas y con control de membresía."}
        description={
          english
            ? "Every group has its general channel and the community shares an open plaza. Messages persist in PostgreSQL; private channel access requires active membership and moderation keeps the log."
            : "Cada grupo tiene su canal general y la comunidad comparte una plaza abierta. Los mensajes persisten en PostgreSQL; acceder a un canal privado exige membresía activa y la moderación conserva el registro."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/comunidad/chats" locale={locale} />}
      />
      <section className="section">
        <div className="container">
          <div className="community-subnav">
            <Link href="/comunidad">Comunidad</Link>
            <Link href="/comunidad/grupos">Grupos <ArrowUpRight aria-hidden="true" size={13} /></Link>
            <Link href="/foro">Foro <ArrowUpRight aria-hidden="true" size={13} /></Link>
          </div>
          <ChatRoom
            initialChannels={channels}
            authenticated={Boolean(session?.user)}
            initialChannelId={initialChannelId}
            unavailable={unavailable}
            viewerName={session?.user?.name ?? null}
          />
        </div>
      </section>
    </TamvAppShell>
  );
}
