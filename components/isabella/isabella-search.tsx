"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, LoaderCircle, Search } from "lucide-react";

import { ListenButton } from "@/components/shared/listen-button";
import type { Locale } from "@/lib/i18n";

type Artifact = {
  id: string;
  title: string;
  summary: string;
  source: string;
  section?: string | null;
  score: number;
  verified: boolean;
};

type Gap = { kind: string; detail: string; terms: string[] };

type SearchPayload = {
  success?: unknown;
  error?: unknown;
  data?: {
    query?: unknown;
    searched_documents?: unknown;
    artifacts?: unknown;
    gaps?: unknown;
    limits?: unknown;
  };
};

function isArtifact(value: unknown): value is Artifact {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.summary === "string" &&
    typeof item.source === "string" &&
    typeof item.score === "number" &&
    typeof item.verified === "boolean"
  );
}

function isGap(value: unknown): value is Gap {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.kind === "string" && typeof item.detail === "string" && Array.isArray(item.terms);
}

export function IsabellaSearch({ locale }: { locale: Locale }) {
  const english = locale === "en";
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [searchedDocuments, setSearchedDocuments] = useState<number | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (text.length < 2 || pending) return;

    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/isabella/search", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: text, limit: 5 }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!payload || typeof payload !== "object") throw new Error("INVALID_RESPONSE");
      const record = payload as SearchPayload;
      if (!response.ok || record.success !== true) {
        setError(
          typeof record.error === "string"
            ? record.error
            : english
              ? "The local corpus search is not available right now."
              : "La búsqueda en el corpus local no está disponible en este momento.",
        );
        setSearched(true);
        setArtifacts([]);
        setGaps([]);
        return;
      }
      const nextArtifacts = Array.isArray(record.data?.artifacts) ? record.data.artifacts.filter(isArtifact) : [];
      const nextGaps = Array.isArray(record.data?.gaps) ? record.data.gaps.filter(isGap) : [];
      setArtifacts(nextArtifacts);
      setGaps(nextGaps);
      setSearchedDocuments(typeof record.data?.searched_documents === "number" ? record.data.searched_documents : null);
      setSearched(true);
    } catch {
      setError(
        english
          ? "Could not reach the local corpus search. Check the connection and try again."
          : "No se pudo contactar la búsqueda del corpus local. Revisa la conexión e inténtalo de nuevo.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7" aria-labelledby="isabella-search-heading">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><BookOpen aria-hidden="true" size={24} /></div>
        <div className="min-w-0 flex-1">
          <h2 id="isabella-search-heading" className="text-xl font-semibold tracking-tight text-slate-950">
            {english ? "Search the curated corpus" : "Buscar en el corpus curado"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {english
              ? "Deterministic lexical retrieval over Isabella's versioned corpus. It returns excerpts with their source and declares terms it cannot match. It is not a generative model, needs no sign-in, and does not call an external provider."
              : "Recuperación lexical determinista sobre el corpus versionado de Isabella. Devuelve extractos con su fuente y declara los términos que no puede cubrir. No es un modelo generativo, no exige iniciar sesión y no llama a un proveedor externo."}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="isabella-search-query" className="sr-only">
          {english ? "Search term" : "Término de búsqueda"}
        </label>
        <input
          id="isabella-search-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={200}
          required
          disabled={pending}
          placeholder={english ? "e.g. governance, provenance, HCU…" : "p. ej. gobernanza, procedencia, HCU…"}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={pending || query.trim().length < 2}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? <LoaderCircle className="animate-spin" size={16} /> : <Search aria-hidden="true" size={16} />}
          {english ? "Search" : "Buscar"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="mt-5 space-y-3" aria-live="polite">
        {searched && !error && artifacts.length === 0 && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            {english
              ? "No document in the corpus matches this query. No evidence is inferred."
              : "Ningún documento del corpus coincide con esta consulta. No se infiere evidencia."}
          </p>
        )}
        {artifacts.map((artifact) => (
          <article key={artifact.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-950">{artifact.title}</h3>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                {Math.round(artifact.score * 100)}%
              </span>
              <span className={"rounded-full px-2 py-0.5 text-[11px] font-semibold " + (artifact.verified ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200")}>
                {artifact.verified ? (english ? "verified in corpus" : "verificado en corpus") : (english ? "unverified" : "sin verificar")}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">{artifact.summary}</p>
            <p className="mt-2 break-all font-mono text-[11px] text-slate-500">{artifact.source}{artifact.section ? ` · § ${artifact.section}` : ""}</p>
            <ListenButton
              text={`${artifact.title}. ${artifact.summary}`}
              label={english ? "Listen to excerpt" : "Escuchar extracto"}
              className="mt-3 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-800"
            />
          </article>
        ))}
        {gaps.length > 0 && (
          <ul className="space-y-2">
            {gaps.map((gap, index) => (
              <li key={`${gap.kind}-${index}`} className="rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600">
                <strong className="text-slate-800">{gap.kind}</strong>
                {": "}
                {gap.detail}
                {gap.terms.length > 0 && <span className="mt-1 block font-mono text-[11px] text-slate-500">{gap.terms.join(" · ")}</span>}
              </li>
            ))}
          </ul>
        )}
        {searched && !error && searchedDocuments !== null && (
          <p className="text-xs text-slate-500">
            {english ? `Searched ${searchedDocuments} corpus documents.` : `Se buscaron ${searchedDocuments} documentos del corpus.`}
          </p>
        )}
      </div>
    </section>
  );
}
