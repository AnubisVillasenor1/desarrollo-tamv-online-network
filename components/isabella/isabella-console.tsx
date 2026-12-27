"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowUpRight, LoaderCircle, Send, ShieldCheck } from "lucide-react";

import { ListenButton } from "@/components/shared/listen-button";

type ChatMessage = { role: "user" | "assistant"; content: string };
type FederatedPollData = {
  status?: unknown;
  result?: unknown;
  errorCode?: unknown;
};

async function waitForFederatedResult(pollUrl: string): Promise<{ content: string }> {
  // Only poll the same-origin API path returned by TAMV; never follow a URL
  // supplied by the user's message or by a model completion.
  if (!pollUrl.startsWith("/api/v1/federation/jobs/")) {
    throw new Error("FEDERATION_POLL_URL_INVALID");
  }

  for (let attempt = 0; attempt < 45; attempt += 1) {
    const response = await fetch(pollUrl, {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object" || !("data" in payload)) {
      throw new Error("FEDERATION_POLL_RESPONSE_INVALID");
    }
    const data = (payload as { data?: FederatedPollData }).data;
    if (!data || typeof data !== "object") throw new Error("FEDERATION_POLL_RESPONSE_INVALID");

    if (data.status === "succeeded") {
      const result = data.result;
      if (!result || typeof result !== "object" ||
          typeof (result as { content?: unknown }).content !== "string") {
        throw new Error("ISABELLA_F5_RESULT_INVALID");
      }
      return { content: (result as { content: string }).content };
    }
    if (data.status === "dead_letter") {
      throw new Error(typeof data.errorCode === "string" ? data.errorCode : "FEDERATION_JOB_DEAD_LETTER");
    }
    if (!response.ok && response.status !== 202) {
      throw new Error("FEDERATION_POLL_HTTP_" + response.status);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_500));
  }
  throw new Error("FEDERATION_JOB_TIMEOUT");
}


function publicError(code: string | undefined): string {
  switch (code) {
    case "LATAMV_GOVERNANCE_NOT_CONFIGURED_OR_INVALID":
    case "LATAMV_GOVERNANCE_POLICY_SIGNATURE_INVALID":
    case "LATAMV_GOVERNANCE_POLICY_REVISION_STALE":
      return "LATAMV bloqueó la solicitud: falta una política de gobernanza válida o su firma no pudo verificarse.";
    case "LATAMV_GOVERNANCE_DENIED":
      return "LATAMV denegó esta operación según la política activa.";
    case "MODEL_NOT_CONFIGURED":
      return "El proveedor de modelo externo no está configurado. Isabella conserva sus capacidades locales, pero el chat generativo no está disponible.";
    case "CONSENT_REQUIRED":
      return "Se requiere consentimiento explícito antes de enviar el mensaje al proveedor externo.";
    case "HUMAN_APPROVAL_REQUIRED":
      return "La evaluación de gobernanza requiere revisión humana adicional.";
    case "ISABELLA_GATEWAY_AUTH_FAILED":
      return "La clave de Vercel AI Gateway del nodo F5 no es válida o no tiene permisos.";
    case "ISABELLA_GATEWAY_RATE_LIMITED":
      return "Vercel AI Gateway limitó temporalmente la inferencia. El trabajo será reintentado según la política de la cola.";
    case "ISABELLA_GATEWAY_MODEL_INVALID":
      return "El nodo F5 necesita un modelo provider/model válido.";
    case "FEDERATION_JOB_TIMEOUT":
      return "Isabella aún no terminó la tarea F5. El trabajo puede seguir procesándose; consulta el estado antes de reenviarlo.";
    case "FEDERATION_JOB_DEAD_LETTER":
      return "La tarea F5 agotó sus reintentos y pasó a revisión operativa.";
    case "ATTEMPTS_EXHAUSTED":
      return "La tarea F5 agotó sus reintentos y pasó a revisión operativa.";
    default:
      return "La solicitud no pudo completarse. No se ha ejecutado ninguna acción externa desde el cliente.";
  }
}

export function IsabellaConsole() {
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [muoConsentRequired, setMuoConsentRequired] = useState<{ policyVersion: string; acceptedLicenses: string[] } | null>(null);
  const [muoLicense, setMuoLicense] = useState("");
  const [mode, setMode] = useState<"federated" | "local">("federated");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || pending) return;
    if (mode === "federated" && !consent) {
      setError("Confirma el consentimiento informado para usar el proveedor externo.");
      return;
    }

    setError("");
    setPending(true);
    setMessages((current) => [...current, { role: "user", content: text }]);
    setMessage("");
    try {
      if (mode === "local") {
        const response = await fetch("/api/isabella/orchestrate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ message: text, purpose: "console_local_orchestration" }),
        });
        const payload = await response.json().catch(() => null) as {
          success?: unknown; error?: unknown;
          data?: { status?: unknown; answer?: { text?: unknown; confidence?: unknown; sources?: Array<{ path?: unknown; section?: unknown }>; gaps?: unknown }; intent?: { routedSkill?: unknown }; governance?: { decision?: unknown }; mission?: { missionId?: unknown; stored?: unknown }; limits?: unknown };
        } | null;
        if (!response.ok || payload?.success !== true || typeof payload?.data?.answer?.text !== "string") {
          setMessages((current) => [...current, { role: "assistant", content: "La orquestación local no pudo completarse. No se ejecutó ninguna acción externa." }]);
          return;
        }
        const d = payload.data;
        const answerText = d?.answer?.text ?? "Sin respuesta.";
        const sources = Array.isArray(d?.answer?.sources) ? d.answer.sources.filter((s) => typeof s?.path === "string") : [];
        const sourceLines = sources.length > 0
          ? "\n\nFuentes:\n" + sources.slice(0, 4).map((s) => `- ${String(s.path)}${typeof s.section === "string" && s.section ? ` (${s.section})` : ""}`).join("\n")
          : "";
        const meta = `\n\nModo: local gobernado | Ruta: ${typeof d?.intent?.routedSkill === "string" ? d.intent.routedSkill : "n/d"} | Gobernanza: ${typeof d?.governance?.decision === "string" ? d.governance.decision : "n/d"}`;
        setMessages((current) => [...current, { role: "assistant", content: answerText + sourceLines + meta }]);
        return;
      }

      const response = await fetch("/api/isabella/chat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ message: text, consent_granted: true, purpose: "general_assistance" }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!payload || typeof payload !== "object") throw new Error("INVALID_RESPONSE");
      const record = payload as {
        success?: unknown;
        error?: unknown;
        policyVersion?: unknown;
        acceptedLicenses?: unknown;
        data?: {
          content?: unknown;
          status?: unknown;
          pollUrl?: unknown;
          governance?: { decision?: unknown; requiresHumanReview?: unknown; muo?: unknown };
        };
      };
      if (record.error === "MUO_POLICY_CONSENT_REQUIRED" && typeof record.policyVersion === "string" && Array.isArray(record.acceptedLicenses)) {
        const licenses = record.acceptedLicenses.filter((item): item is string => typeof item === "string");
        setMuoConsentRequired({ policyVersion: record.policyVersion, acceptedLicenses: licenses });
        setMuoLicense(licenses[0] ?? "");
        setMessages((current) => [...current, {
          role: "assistant",
          content: "Antes de continuar, debes registrar tu aceptación explícita de la política M.U.O.-TAMV y la licencia aplicable. Esta aceptación no concede permisos para ejecutar herramientas ni operaciones externas.",
        }]);
        return;
      }
      if (record.success !== true) {
        setMessages((current) => [...current, { role: "assistant", content: publicError(typeof record.error === "string" ? record.error : undefined) }]);
        return;
      }

      let answer: string;
      if (response.status === 202 && record.data?.status === "queued" && typeof record.data.pollUrl === "string") {
        const completed = await waitForFederatedResult(record.data.pollUrl);
        answer = completed.content;
      } else if (response.ok && typeof record.data?.content === "string") {
        // Compatibility path: legacy synchronous model execution.
        answer = record.data.content;
      } else {
        setMessages((current) => [...current, { role: "assistant", content: publicError(typeof record.error === "string" ? record.error : undefined) }]);
        return;
      }

      const governanceNote = typeof record.data?.governance?.decision === "string"
        ? `\n\nGobernanza: ${record.data.governance.decision}.${record.data.governance.requiresHumanReview === true ? " Requiere revisión humana." : ""}`
        : "";
      setMessages((current) => [...current, { role: "assistant", content: answer + governanceNote }]);
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : "UNKNOWN";
      setMessages((current) => [...current, { role: "assistant", content: publicError(code) }]);
      setError("La ejecución de Isabella no terminó correctamente. No vuelvas a enviar la consulta hasta revisar el estado del trabajo.");
    } finally {
      setPending(false);
    }
  }

  async function recordMuoConsent() {
    if (!muoConsentRequired || !muoLicense || pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/v1/governance/muo-tamv/consent", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          accepted: true,
          policyVersion: muoConsentRequired.policyVersion,
          license: muoLicense,
        }),
      });
      const payload = await response.json().catch(() => null) as { success?: unknown; error?: unknown } | null;
      if (!response.ok || payload?.success !== true) {
        setError("No fue posible registrar la aceptación M.U.O.-TAMV. Revisa la configuración o vuelve a intentarlo.");
        return;
      }
      setMuoConsentRequired(null);
      setError("Aceptación M.U.O.-TAMV registrada. Vuelve a enviar tu consulta para que pase por la compuerta de gobernanza.");
    } catch {
      setError("No se pudo contactar el servicio de consentimiento M.U.O.-TAMV.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-sky-50 p-3 text-sky-800"><ShieldCheck aria-hidden="true" size={24} /></div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight text-slate-950">Isabella · consola gobernada</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Chat autenticado de TAMV. La solicitud atraviesa el control LATAMV antes de llegar al proveedor externo; si falta la política firmada o la autorización, se bloquea.</p>
          </div>
        </div>
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-950">
          <AlertTriangle aria-hidden="true" className="mt-0.5 shrink-0" size={18} />
          <p>No envíes contraseñas, claves privadas, tokens, datos personales ni información sensible. La conversación no se guarda en esta interfaz; el proveedor externo puede procesar el mensaje si la solicitud es autorizada.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="min-h-56 space-y-4 p-4 md:p-6" aria-live="polite" aria-label="Conversación con Isabella">
          {messages.length === 0 ? (
            <div className="flex min-h-44 flex-col items-center justify-center text-center">
              <ShieldCheck aria-hidden="true" className="mb-3 text-slate-400" size={30} />
              <p className="font-medium text-slate-800">Lista para una consulta gobernada</p>
              <p className="mt-1 max-w-md text-sm text-slate-500">Las respuestas son asistencia generada, no decisiones oficiales ni ejecución de herramientas.</p>
            </div>
          ) : messages.map((item, index) => (
            <article key={index} className={item.role === "user" ? "ml-auto max-w-[90%] rounded-2xl bg-sky-50 p-4 text-slate-900" : "mr-auto max-w-[95%] rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-800"}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{item.role === "user" ? "Tú" : "Isabella · respuesta"}</p>
              <p className="whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p>
              {item.role === "assistant" && (
                <ListenButton
                  text={item.content}
                  label="Escuchar respuesta"
                  className="mt-3 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-sky-500 hover:text-sky-800"
                />
              )}
            </article>
          ))}
          {pending && <div className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={16} /> Evaluando política y procesando solicitud…</div>}
        </div>

        {muoConsentRequired && (
          <section aria-labelledby="muo-consent-title" className="space-y-3 border-t border-amber-200 bg-amber-50 p-4 md:p-6">
            <h3 id="muo-consent-title" className="font-semibold text-amber-950">Consentimiento M.U.O.-TAMV requerido</h3>
            <p className="text-sm leading-5 text-amber-900">
              Política vigente: <strong>{muoConsentRequired.policyVersion}</strong>. Selecciona la licencia que aceptas para esta interacción.
              La aceptación se registra en la base de datos y queda vinculada a tu cuenta. La aceptación no concede permisos para ejecutar herramientas ni operaciones externas.
            </p>
            <label className="block text-sm font-medium text-amber-950" htmlFor="muo-license">Licencia de la interacción</label>
            <select
              id="muo-license"
              value={muoLicense}
              onChange={(event) => setMuoLicense(event.target.value)}
              disabled={pending}
              className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm text-slate-950"
            >
              {muoConsentRequired.acceptedLicenses.map((license) => <option key={license} value={license}>{license}</option>)}
            </select>
            <button
              type="button"
              onClick={() => void recordMuoConsent()}
              disabled={pending || !muoLicense}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Registrando…" : "Aceptar política y registrar consentimiento"}
            </button>
          </section>
        )}

        <form onSubmit={submit} className="space-y-4 border-t border-slate-200 p-4 md:p-6">
          <label htmlFor="isabella-message" className="block text-sm font-medium text-slate-800">Tu consulta</label>
          <textarea
            id="isabella-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={8_000}
            rows={4}
            required
            disabled={pending}
            placeholder="Escribe una consulta concreta para Isabella…"
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:opacity-60"
          />
          <div className="flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={() => setMode("federated")} className={`rounded-full px-3 py-1.5 font-semibold ring-1 ${mode === "federated" ? "bg-sky-700 text-white ring-sky-700" : "bg-white text-slate-700 ring-slate-300"}`}>Modo federado/gateway</button>
            <button type="button" onClick={() => setMode("local")} className={`rounded-full px-3 py-1.5 font-semibold ring-1 ${mode === "local" ? "bg-emerald-700 text-white ring-emerald-700" : "bg-white text-slate-700 ring-slate-300"}`}>Modo local gobernado</button>
          </div>
          {mode === "federated" ? (
            <label className="flex items-start gap-3 text-sm leading-5 text-slate-700">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-4 accent-sky-700" />
              <span>Consiento que esta consulta se procese mediante el proveedor de IA externo configurado, cuando esté habilitado. Entiendo que la política LATAMV puede bloquearla.</span>
            </label>
          ) : (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Modo local: usa corpus, LUMEN, ruteo y registro de misión sin llamar a proveedor externo. No requiere consentimiento de modelo externo.</p>
          )}
          {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Máximo 8.000 caracteres · Sin herramientas ni ejecución automática</p>
            <button type="submit" disabled={pending || !message.trim() || (mode === "federated" && !consent)} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50">
              {pending ? "Procesando…" : mode === "local" ? "Ejecutar local" : "Enviar consulta"} <Send aria-hidden="true" size={16} />
            </button>
          </div>
        </form>
      </div>
      <p className="text-sm text-slate-500"><a href="/isabella" className="inline-flex items-center gap-1 underline underline-offset-4">Volver a la ficha técnica <ArrowUpRight aria-hidden="true" size={14} /></a></p>
    </section>
  );
}
