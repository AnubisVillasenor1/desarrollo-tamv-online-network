"use client";

import { useState, type FormEvent } from "react";
import { forumRequest } from "@/components/forum/forum-topic-tools";
import { FORUM_LIMITS } from "@/lib/forum/policy";

/** Silenciar o rehabilitar una cuenta. El servidor exige rol admin o editor. */
export function ForumSanctionForm() {
  const [email, setEmail] = useState("");
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  async function send(action: "silence" | "lift") {
    setMessage("");
    try {
      const result = await forumRequest<{ silencedUntil: string | null }>("/api/forum/sanctions", "POST", { email, days, reason, action });
      setMessage(result.silencedUntil ? `Cuenta silenciada hasta ${new Date(result.silencedUntil).toLocaleString("es-MX")}.` : "Sanción levantada.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "No fue posible aplicar la sanción.");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send("silence");
  }

  return <details className="mt-6 rounded-2xl border border-border bg-card p-5">
    <summary className="cursor-pointer text-lg font-semibold">Silenciar una cuenta</summary>
    <form className="mt-4 grid gap-3 md:grid-cols-[1fr_6rem_2fr_auto_auto] md:items-end" onSubmit={submit}>
      <label className="grid gap-1 text-sm">Correo<input className="rounded-lg border border-border bg-background px-3 py-2" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label className="grid gap-1 text-sm">Días<input className="rounded-lg border border-border bg-background px-3 py-2" type="number" min={1} max={FORUM_LIMITS.sanctionMaxDays} value={days} onChange={(event) => setDays(Number(event.target.value))} required /></label>
      <label className="grid gap-1 text-sm">Motivo<input className="rounded-lg border border-border bg-background px-3 py-2" value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={1000} required /></label>
      <button className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground" type="submit">Silenciar</button>
      <button className="rounded-full border border-border px-4 py-2 text-sm" type="button" onClick={() => void send("lift")}>Levantar</button>
    </form>
    {message && <p className="mt-3 text-sm" role="status">{message}</p>}
  </details>;
}
