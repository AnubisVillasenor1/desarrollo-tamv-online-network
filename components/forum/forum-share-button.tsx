"use client";

import { useState } from "react";

export function ForumShareButton({ topicId, title }: { topicId: string; title: string }) {
  const [status, setStatus] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [sharing, setSharing] = useState(false);

  async function shareTopic() {
    const url = `${window.location.origin}/foro/${encodeURIComponent(topicId)}`;
    setSharing(true);
    setStatus("");
    setShareUrl("");

    try {
      if (navigator.share) {
        await navigator.share({ title, text: "Conversación del foro comunitario TAMV", url });
        setStatus("Conversación compartida.");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setStatus("Enlace copiado.");
      } else {
        setShareUrl(url);
        setStatus("Copia el enlace para compartir esta conversación.");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShareUrl(url);
      setStatus("No se pudo compartir automáticamente. Puedes copiar este enlace.");
    } finally {
      setSharing(false);
    }
  }

  return <div className="inline-flex flex-wrap items-center gap-2">
    <button
      className="rounded-full border border-border px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
      type="button"
      aria-label={`Compartir conversación: ${title}`}
      disabled={sharing}
      onClick={() => void shareTopic()}
    >
      {sharing ? "Compartiendo…" : "Compartir"}
    </button>
    {status && <span className="text-xs text-muted-foreground" role="status" aria-live="polite">{status}{shareUrl && <> <a className="underline underline-offset-4" href={shareUrl}>{shareUrl}</a></>}</span>}
  </div>;
}
