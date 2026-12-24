import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { LanguageSwitch } from "@/components/shared/language-switch";
import { PageIntro } from "@/components/shared/page-intro";
import { GroupsBoard, type GroupListItem } from "@/components/community/groups-board";
import { getServerSession } from "@/lib/auth-helpers";
import { listCommunityGroups } from "@/lib/community/groups";
import { resolveLocale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ lang?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const english = resolveLocale((await searchParams).lang) === "en";
  return english
    ? { title: "Community groups | TAMV Online Network", description: "Create and join community groups with their own chat channel, open or by request, persisted in PostgreSQL." }
    : { title: "Grupos comunitarios | TAMV Online Network", description: "Crea y únete a grupos comunitarios con su propio canal de chat, abiertos o con solicitud, persistidos en PostgreSQL." };
}

export default async function CommunityGroupsPage({ searchParams }: { searchParams: SearchParams }) {
  const locale = resolveLocale((await searchParams).lang);
  const english = locale === "en";
  const session = await getServerSession().catch(() => null);
  let groups: GroupListItem[] = [];
  let unavailable = false;
  try {
    groups = await listCommunityGroups(session?.user?.id ?? null);
  } catch {
    unavailable = true;
  }

  return (
    <TamvAppShell locale={locale} vertical="community">
      <PageIntro
        number="02.2"
        eyebrow={english ? "TAMV ONLINE NETWORK · COMMUNITY" : "TAMV ONLINE NETWORK · COMUNIDAD"}
        title={english ? "Groups with their own room." : "Grupos con su propia sala."}
        accent={english ? "Open, on request or private." : "Abiertos, con solicitud o privados."}
        description={
          english
            ? "Each group registers its owner, admits members according to its policy and opens a general chat channel. Private groups are only visible to active members."
            : "Cada grupo registra a su owner, admite miembros según su política y abre un canal general de chat. Los grupos privados solo son visibles para miembros activos."
        }
        locale={locale}
        actions={<LanguageSwitch pathname="/comunidad/grupos" locale={locale} />}
      />
      <section className="section">
        <div className="container">
          <div className="community-subnav">
            <Link href="/comunidad">Comunidad</Link>
            <Link href="/comunidad/chats">Chats <ArrowUpRight aria-hidden="true" size={13} /></Link>
            <Link href="/foro">Foro <ArrowUpRight aria-hidden="true" size={13} /></Link>
          </div>
          <GroupsBoard initialGroups={groups} authenticated={Boolean(session?.user)} unavailable={unavailable} />
        </div>
      </section>
    </TamvAppShell>
  );
}
