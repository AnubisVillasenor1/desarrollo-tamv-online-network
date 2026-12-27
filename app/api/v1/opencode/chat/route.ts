import { randomUUID } from "node:crypto";
import { getAppRole } from "../../../../../lib/auth-helpers.ts";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "../../../../../lib/http.ts";
import { findModel, getOpenCodeCatalog } from "../../../../../lib/opencode/catalog.ts";
import { callConsoleChat, OpenCodeClientError } from "../../../../../lib/opencode/clients.ts";
import { commissionUsd, evaluateChargingGate, readOpenCodeConfig } from "../../../../../lib/opencode/config.ts";
import { evaluateOpenCodeCall, type DataClassification } from "../../../../../lib/opencode/governance.ts";
import { opencodeError, opencodeJson, requireOpenCodeSession, WORKSPACE_ID_PATTERN } from "../../../../../lib/opencode/http.ts";
import { completeOpenCodeUsage, reserveOpenCodeUsage } from "../../../../../lib/opencode/metering.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CLASSIFICATIONS: ReadonlySet<string> = new Set(["public", "internal", "confidential", "personal"]);

/**
 * Puente Console de pago gobernado por Isabella/CROWN.
 * Gratuito: rechazado aquí (exige OpenCode local). Cobro al usuario: gated,
 * nunca se ejecuta en esta ruta; solo se mide coste y comisión (null si el
 * porcentaje de Edwin sigue pendiente).
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await requireOpenCodeSession(request, "opencode-chat", 20);
  if (auth instanceof Response) return auth;
  if (!isSameOriginRequest(request)) {
    return opencodeError("cross_origin_blocked", "Origen no permitido.", 403);
  }
  const config = readOpenCodeConfig();
  if (!config.consoleEnabled) {
    return opencodeError("console_bridge_disabled", "Puente Console deshabilitado (TAMV_OPENCODE_CONSOLE_ENABLED).", 503);
  }
  if (!config.consoleApiKeyPresent) {
    return opencodeError("console_api_key_missing", "Clave Console de servicio no configurada en servidor.", 503);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await readJsonBody(request, 64 * 1024);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("body");
    body = parsed as Record<string, unknown>;
  } catch (error) {
    const status = error instanceof RequestBodyError && error.code === "payload_too_large" ? 413 : 400;
    return opencodeError("invalid_body", "Cuerpo JSON inválido o demasiado grande.", status);
  }

  const modelId = typeof body.modelId === "string" ? body.modelId.trim() : "";
  const classification = typeof body.classification === "string" ? body.classification : "";
  const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId : "tamv";
  const maxOutputTokens = typeof body.maxOutputTokens === "number" ? body.maxOutputTokens : 1024;
  const messagesRaw = Array.isArray(body.messages) ? body.messages : [];
  if (!modelId || !CLASSIFICATIONS.has(classification) || !WORKSPACE_ID_PATTERN.test(workspaceId)) {
    return opencodeError("invalid_request", "modelId, classification explícita y workspaceId válido son obligatorios.", 400);
  }
  if (messagesRaw.length === 0 || messagesRaw.length > 20) {
    return opencodeError("invalid_messages", "Entre 1 y 20 mensajes.", 400);
  }
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [];
  let totalChars = 0;
  for (const raw of messagesRaw) {
    const m = (raw ?? {}) as Record<string, unknown>;
    if (!["system", "user", "assistant"].includes(String(m.role))
      || typeof m.content !== "string" || m.content.length === 0 || m.content.length > 20_000) {
      return opencodeError("invalid_messages", "Mensaje inválido.", 400);
    }
    totalChars += m.content.length;
    messages.push({ role: m.role as "system" | "user" | "assistant", content: m.content });
  }

  const sensitive = classification === "confidential" || classification === "personal";
  if (sensitive) {
    const role = await getAppRole(auth.userId).catch(() => "member" as const);
    if (role !== "admin" && role !== "editor") {
      return opencodeError("forbidden_sensitive_data", "Datos sensibles a modelos externos: solo admin/editor con aprobación humana.", 403);
    }
  }

  let catalog;
  try {
    catalog = await getOpenCodeCatalog();
  } catch {
    return opencodeError("opencode_catalog_unavailable", "Catálogo oficial no disponible: fail-closed.", 503);
  }
  const model = findModel(catalog, modelId);
  if (!model) return opencodeError("model_not_in_catalog", "Modelo no presente en el catálogo oficial vigente.", 404);
  if (model.free) {
    return opencodeError("free_model_requires_opencode", "Modelo gratuito: usa el adaptador OpenCode local gobernado, no el puente Console.", 409);
  }

  // Estimación declarada para reserva de presupuesto (chars/4, techo).
  const estimatedUsage = {
    inputTokens: Math.max(1, Math.ceil(totalChars / 4)),
    outputTokens: maxOutputTokens,
  };
  let reservation;
  try {
    reservation = await reserveOpenCodeUsage({
      actorUserId: auth.userId, workspaceId, model, estimatedUsage, config,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "budget_unavailable";
    const known = ["pricing_unavailable", "budget_not_configured", "budget_exceeded", "user_cap_exceeded", "workspace_cap_exceeded"];
    return opencodeError(
      known.includes(code) ? code : "budget_unavailable",
      "Presupuesto no permite la llamada o medición no disponible (fail-closed).",
      known.includes(code) ? 402 : 503,
    );
  }

  const decision = evaluateOpenCodeCall({
    operationId: randomUUID(),
    actorUserId: auth.userId,
    workspaceId,
    model,
    catalog,
    classification: classification as DataClassification,
    // Gasto dentro de presupuesto reservado = preautorizado; la acción es
    // sensible cuando hay datos confidenciales/personales.
    sensitiveAction: sensitive,
    humanApprovalRef: typeof body.humanApprovalRef === "string" && body.humanApprovalRef.trim()
      ? body.humanApprovalRef.trim() : null,
    retentionAcknowledged: body.retentionAcknowledged === true,
    estimatedCostUsd: reservation.estimatedCostUsd,
    budgetChecked: true,
    evaluatedAt: new Date().toISOString(),
  });
  if (!decision.allowed) {
    await completeOpenCodeUsage({
      reservationId: reservation.reservationId, model,
      actualUsage: { inputTokens: 0, outputTokens: 0 }, status: "failed",
    }).catch(() => null);
    return opencodeJson({
      ok: false, error: decision.code, message: decision.reason,
      warnings: decision.warnings, evidence: decision.evidence,
    }, 403);
  }

  try {
    const result = await callConsoleChat({
      apiKey: process.env.OPENCODE_API_KEY,
      model, messages, maxOutputTokens,
    });
    const actualCostUsd = await completeOpenCodeUsage({
      reservationId: reservation.reservationId, model,
      actualUsage: result.usage, status: "succeeded",
    }).catch(() => null);
    return opencodeJson({
      ok: true,
      content: result.content,
      modelId: model.id,
      usage: result.usage,
      estimatedCostUsd: reservation.estimatedCostUsd,
      actualCostUsd,
      commissionUsd: actualCostUsd === null ? null : commissionUsd(actualCostUsd, config),
      charging: evaluateChargingGate(config),
      warnings: decision.warnings,
      evidence: decision.evidence,
    });
  } catch (error) {
    await completeOpenCodeUsage({
      reservationId: reservation.reservationId, model,
      actualUsage: { inputTokens: 0, outputTokens: 0 }, status: "failed",
    }).catch(() => null);
    const code = error instanceof OpenCodeClientError ? error.code : "console_error";
    return opencodeError(code, error instanceof Error ? error.message : "Error Console.", 502);
  }
}
