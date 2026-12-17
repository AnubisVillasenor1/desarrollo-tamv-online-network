import type { Metadata } from "next";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { ForumModerationBoard } from "@/components/forum/forum-moderation-board";
import { PortalNav } from "@/components/portal/portal-nav";
import { requireModeratorPage } from "@/lib/auth-helpers";

export const metadata: Metadata = { title: "Moderación del foro", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ForumModerationPage() {
  await requireModeratorPage();
  return <TamvAppShell><div className="container portal-section"><PortalNav active="/portal/moderacion/foro" /></div><ForumModerationBoard /></TamvAppShell>;
}
