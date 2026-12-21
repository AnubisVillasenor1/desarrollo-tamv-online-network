import { NextResponse } from "next/server";
import { guardPublicClaim } from "@/lib/governance/claim-guard";
import { loadModelConfig } from "@/lib/isabella/model/config";
import { chatWithModel } from "@/lib/isabella/model/gateway";
import { authorizePatRequest, isFiniteVector, isIdentifier, isRecord, readPatJson } from "@/lib/pat/http";
import { appendPatAuditEvent, appendPatProcessingEvent, hasPatPolicyConsent, loadPatCorpus, loadPatMap, loadPatProcessingPolicy } from "@/lib/pat/store";
import { applyMap } from "@/lib/pat/map";
import { topK } from "@/lib/pat/retrieve";
import { resolvePatJurisdiction } from "@/lib/compliance/pat-jurisdiction";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
function fail(status: number, error: string, detail?: string) { return NextResponse.json({ ok: false, error, ...(detail ? { detail } : {}) }, { status, headers: HEADERS }); }
function safeQuestion(value: unknown): string | null { if (typeof value !== "string") return null; const q = value.trim(); return q.length >= 2 && q.length <= 4000 ? q : null; }
function safeTopK(value: unknown): number { if (value === undefined) return 5; return typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 10 ? value : 0; }

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-pat-read-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const auth = await authorizePatRequest(request, ["pat", "read"], ["member", "reviewer", "editor", "admin"]);
  if (!auth.ok) return auth.response;
  const body = await readPatJson(request, 262144); if (!body.ok) return body.response;
  if (!isRecord(body.value)) return fail(422, "PAT_BODY_INVALID");
  const mapId = body.value.map_id; const question = safeQuestion(body.value.question); const queryVector = body.value.query_vector;
  const topKLimit = safeTopK(body.value.top_k); const synthesize = body.value.synthesize !== false;
  if (!isIdentifier(mapId) || !question || !isFiniteVector(queryVector, 65536) || topKLimit === 0) return fail(422, "PAT_INPUT_INVALID");

  try {
    const map = await loadPatMap(mapId);
    if (!map) { await appendPatAuditEvent(auth.actor.id, "pat.read.deny", mapId, { reason: "map_not_tested_or_not_found" }).catch(() => undefined); return fail(404, "PAT_MAP_NOT_AVAILABLE"); }
    if (queryVector.length !== map.anchorDim) return fail(422, "PAT_VECTOR_DIMENSION_MISMATCH");
    const mapped = applyMap(map.matrix, queryVector);
    const corpus = await loadPatCorpus(map, 1000);
    if (corpus.length === 0) return fail(503, "PAT_CORPUS_EMPTY");
    const hypotheses = topK(mapped, corpus.map((row) => ({ corpusId: row.corpusId, ordinal: row.ordinal, text: row.text, vec: row.vector, provenance: row.provenance })), topKLimit);
    let synthesis: string | null = null;
    let modelStatus: "not_requested" | "not_configured" | "policy_blocked" | "synthesized" | "claim_guard_blocked" = synthesize ? "not_configured" : "not_requested";
    const jurisdiction: string | null = resolvePatJurisdiction(process.env.TAMV_PRIMARY_JURISDICTION);

    if (synthesize && jurisdiction) {
      const policy = await loadPatProcessingPolicy(map.domain, jurisdiction);
      const configured = loadModelConfig(process.env);
      if (policy && policy.ai_external_processing === true && policy.cross_border_transfer_allowed === true && configured.ok && configured.config) {
        const requiredConsent = policy.legal_basis === "consent";
        const consentGranted = requiredConsent ? await hasPatPolicyConsent(auth.actor.id, map.domain, jurisdiction, policy.version) : true;
        if (consentGranted) {
          const context = hypotheses.map((hypothesis, index) => ({ title: "PAT hypothesis " + (index + 1) + " — " + hypothesis.corpusId + ":" + hypothesis.ordinal, text: hypothesis.text }));
          const promptParts = ["Estas son hipótesis recuperadas por TAMV PAT. No son hechos verificados."];
          hypotheses.forEach((hypothesis, index) => promptParts.push((index + 1) + ". [score=" + hypothesis.score.toFixed(6) + "] " + hypothesis.text));
          promptParts.push("", "Pregunta:", question, "", "Responde en 1 a 3 oraciones específicas. Mantén el estado epistémico como hipótesis y no inventes evidencia.");
          const result = await chatWithModel({ message: promptParts.join("\n"), context,
            dataClasses: Array.isArray(policy.data_classes) ? policy.data_classes : ["internal"],
            consentGranted, humanApproved: false, riskLevel: "medium", purpose: "pat_modality_read", model: configured.config.model }, { config: configured.config });
          if (result.ok) {
            const guarded = guardPublicClaim(result.content, ["PAT no constituye verificación independiente de la modalidad", "la salida debe permanecer en estado hypothesis"]);
            if (guarded.allowed) { synthesis = result.content; modelStatus = "synthesized"; }
            else modelStatus = "claim_guard_blocked";
          } else modelStatus = "policy_blocked";
        } else modelStatus = "policy_blocked";
      } else modelStatus = "policy_blocked";
    } else if (synthesize) modelStatus = "policy_blocked";

    if (synthesis !== null && jurisdiction) {
      const activePolicy = await loadPatProcessingPolicy(map.domain, jurisdiction);
      if (activePolicy) {
        await appendPatProcessingEvent(
          auth.actor.id,
          String(activePolicy.id),
          "pat.external_ai_synthesis",
          "pat_modality_read",
          jurisdiction,
          String(activePolicy.legal_basis),
          true,
          true,
          {
            mapId,
            modelStatus,
            hypothesisCount: hypotheses.length,
            governanceRevision: auth.actor.governanceRevision,
          },
        );
      }
    }

    const audit = await appendPatAuditEvent(auth.actor.id, synthesize ? "pat.read" : "pat.retrieve", mapId, {
      topK: topKLimit, hypothesisCount: hypotheses.length, jurisdiction, synthesize, modelStatus,
      mapStatus: map.status, governanceRevision: auth.actor.governanceRevision,
    });
    return NextResponse.json({ ok: true,
      map: { id: map.id, domain: map.domain, corpusId: map.corpusId, kind: map.kind, status: map.status, encoder: { id: map.encoderId, name: map.encoderName, revision: map.encoderRev, dimension: map.encoderDim }, anchorDimension: map.anchorDim, nPairs: map.nPairs },
      hypotheses, synthesis, epistemicStatus: "hypothesis", aiDisclosure: synthesis !== null, modelStatus,
      auditId: audit.recordHash, governanceRevision: auth.actor.governanceRevision }, { headers: HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : "PAT_READ_FAILED";
    const code = message === "PAT_ENCRYPTION_NOT_CONFIGURED" || message === "PAT_ENCRYPTION_INVALID" ? message
      : message.includes("PAT_DECRYPT_FAILED") || message === "PAT_EMBEDDING_HASH_MISMATCH" ? "PAT_ENCRYPTED_ARTIFACT_INVALID"
      : message.includes("PAT_HASH_MISMATCH") ? "PAT_ARTIFACT_INTEGRITY_FAILED" : message;
    return fail(503, code);
  }
}
