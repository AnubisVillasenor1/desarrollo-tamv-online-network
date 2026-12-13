import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TamvAppShell } from "@/components/tamv-app-shell";
import { ForumTopicView } from "@/components/forum/forum-topic-view";
import { UUID_PATTERN } from "@/lib/validation/uuid";

export const metadata: Metadata = {
  title: "Conversación · Foro comunitario TAMV",
  description: "Conversación pública del foro comunitario TAMV.",
};
export const dynamic = "force-dynamic";

export default async function ForumTopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  return <TamvAppShell><ForumTopicView topicId={id} /></TamvAppShell>;
}
