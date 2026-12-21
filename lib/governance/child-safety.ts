export type AgeAssurance = "adult" | "minor" | "unknown";
export type CommunityAction =
  | "publish_content"
  | "direct_message"
  | "share_precise_location"
  | "share_coarse_location"
  | "arrange_offline_meeting"
  | "report_abuse";

export interface ChildSafetyRequest {
  ageAssurance: AgeAssurance;
  action: CommunityAction;
  authenticated: boolean;
  consentPresent: boolean;
  consentPurposeMatches: boolean;
  recipientKnown: boolean;
  guardianApprovalVerified?: boolean;
  trustedModeratorPresent?: boolean;
}

export interface ChildSafetyDecision {
  policy: "tamv-child-safety/v1";
  allowed: boolean;
  outcome: "ALLOW" | "DENY" | "ESCALATE";
  reasons: string[];
  dataMinimization: string[];
  requiresHumanReview: boolean;
}

/**
 * Server-side policy decision helper. Call it at the effect boundary, not only
 * from UI code. This function intentionally collects no date of birth, address,
 * live coordinates, or other unnecessary identity data.
 */
export function evaluateChildSafety(input: ChildSafetyRequest): ChildSafetyDecision {
  const reasons: string[] = [];
  const dataMinimization = ["No recolectar fecha de nacimiento completa si basta una señal de edad por categoría.", "No registrar coordenadas precisas de menores.", "No incluir datos personales en logs de moderación."];
  let outcome: ChildSafetyDecision["outcome"] = "ALLOW";
  let requiresHumanReview = false;

  if (!input || !["adult", "minor", "unknown"].includes(input.ageAssurance) ||
      !["publish_content", "direct_message", "share_precise_location", "share_coarse_location", "arrange_offline_meeting", "report_abuse"].includes(input.action) ||
      typeof input.authenticated !== "boolean" || typeof input.consentPresent !== "boolean" ||
      typeof input.consentPurposeMatches !== "boolean" || typeof input.recipientKnown !== "boolean") {
    throw new TypeError("invalid child-safety request");
  }

  if (input.action === "report_abuse") {
    return { policy: "tamv-child-safety/v1", allowed: true, outcome: "ALLOW", reasons: ["El canal de denuncia permanece disponible."], dataMinimization, requiresHumanReview: true };
  }
  if (!input.authenticated) {
    outcome = "DENY";
    reasons.push("Se requiere una sesión autenticada para esta acción comunitaria.");
  }
  if (input.action === "share_precise_location" && input.ageAssurance !== "adult") {
    outcome = "DENY";
    reasons.push("La ubicación precisa está bloqueada cuando la edad no está verificada como adulta.");
  }
  if (input.action === "arrange_offline_meeting" && input.ageAssurance !== "adult") {
    outcome = "DENY";
    reasons.push("Las reuniones presenciales no se pueden coordinar desde una cuenta menor o de edad desconocida.");
  }
  if (input.action === "direct_message" && input.ageAssurance !== "adult") {
    outcome = "ESCALATE";
    requiresHumanReview = true;
    reasons.push("El contacto directo con edad menor o desconocida requiere revisión de seguridad.");
  }
  if (input.action === "share_coarse_location" && input.ageAssurance !== "adult") {
    if (!input.consentPresent || !input.consentPurposeMatches || !input.recipientKnown) {
      outcome = "DENY";
      reasons.push("La ubicación aproximada requiere consentimiento específico, finalidad coincidente y destinatario conocido.");
    } else {
      outcome = "ESCALATE";
      requiresHumanReview = true;
      reasons.push("La ubicación aproximada para menores o edad desconocida necesita revisión antes de compartirse.");
    }
  }
  if (!input.consentPresent || !input.consentPurposeMatches) {
    if (outcome !== "DENY") outcome = "DENY";
    reasons.push("Falta consentimiento vigente y específico para la finalidad solicitada.");
  }
  if (!input.recipientKnown && input.action !== "publish_content") {
    outcome = "DENY";
    reasons.push("El destinatario no está identificado; se aplica denegación por defecto.");
  }
  if (outcome === "ALLOW" && reasons.length === 0) reasons.push("No se detectó un bloqueo en esta evaluación; deben aplicarse además la autorización general y los controles del ejecutor.");
  return { policy: "tamv-child-safety/v1", allowed: outcome === "ALLOW", outcome, reasons, dataMinimization, requiresHumanReview };
}
