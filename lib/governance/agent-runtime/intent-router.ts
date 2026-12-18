/**
 * Deterministic local intent router.
 *
 * It classifies text into a bounded action set using fixed rules. There is no
 * LLM, no embedding, no network call, no persistence and no effect. Anything
 * unmatched is `unclassified` and must be denied by the caller.
 */

export const AGENT_INTENTS = [
  "research.read",
  "portal.proposal.create",
  "data.export",
  "billing.write",
  "admin.write",
  "community.safety",
  "tool.web.read",
  "unclassified",
] as const;

export type AgentIntent = (typeof AGENT_INTENTS)[number];

export interface IntentRoute {
  intent: AgentIntent;
  action: string;
  matchedRuleId: string | null;
  deterministic: true;
}

interface RouteRule {
  ruleId: string;
  intent: Exclude<AgentIntent, "unclassified">;
  action: string;
  pattern: RegExp;
}

const RULES: RouteRule[] = [
  {
    ruleId: "IR-COMMUNITY-DIRECT-MESSAGE",
    intent: "community.safety",
    action: "community.direct_message",
    pattern: /\\b(?:enviar mensaje directo|mensaje privado|direct message|dm a)\\b/i,
  },
  {
    ruleId: "IR-COMMUNITY-PRECISE-LOCATION",
    intent: "community.safety",
    action: "community.location.share_precise",
    pattern: /\\b(?:compartir ubicaci[oó]n precisa|share precise location)\\b/i,
  },
  {
    ruleId: "IR-COMMUNITY-COARSE-LOCATION",
    intent: "community.safety",
    action: "community.location.share_coarse",
    pattern: /\\b(?:compartir ubicaci[oó]n aproximada|share coarse location)\\b/i,
  },
  {
    ruleId: "IR-COMMUNITY-OFFLINE-MEETING",
    intent: "community.safety",
    action: "community.offline_meeting.arrange",
    pattern: /\\b(?:coordinar reuni[oó]n presencial|concertar encuentro presencial|arrange offline meeting)\\b/i,
  },
  {
    ruleId: "IR-BILLING",
    intent: "billing.write",
    action: "billing.checkout.create",
    pattern: /\b(?:pago|pagar|cobro|cobrar|checkout|billing|suscripci[oó]n|factura)\b/i,
  },
  {
    ruleId: "IR-ADMIN",
    intent: "admin.write",
    action: "admin.role.assign",
    pattern: /\b(?:admin|administrador|permiso|rol|usuario|acceso|grant|revoke)\b/i,
  },
  {
    ruleId: "IR-EXPORT",
    intent: "data.export",
    action: "data.export.csv",
    pattern: /\b(?:exporta|exportar|export|descarga|descargar|csv|jsonld|json-ld)\b/i,
  },
  {
    ruleId: "IR-WEB",
    intent: "tool.web.read",
    action: "tool.web.read",
    pattern: /\b(?:web|url|http|https|navega|navegar|p[aá]gina|sitio)\b/i,
  },
  {
    ruleId: "IR-PROPOSAL",
    intent: "portal.proposal.create",
    action: "portal.proposal.create",
    pattern: /\b(?:propuesta|proponer|proposal|apelaci[oó]n|appeal|moderaci[oó]n)\b/i,
  },
  {
    ruleId: "IR-RESEARCH",
    intent: "research.read",
    action: "research.read.query",
    pattern: /\b(?:investiga|investigar|research|consulta|consultar|lee|leer|estudia|estudiar|fuente|paper)\b/i,
  },
];

export function routeIntent(text: string): IntentRoute {
  if (typeof text !== "string") throw new TypeError("intent text must be a string");
  const normalized = text.trim().slice(0, 500).replace(/\s+/g, " ");
  if (normalized.length === 0) {
    return { intent: "unclassified", action: "unclassified.intent", matchedRuleId: null, deterministic: true };
  }

  for (const rule of RULES) {
    if (rule.pattern.test(normalized)) {
      return { intent: rule.intent, action: rule.action, matchedRuleId: rule.ruleId, deterministic: true };
    }
  }
  return { intent: "unclassified", action: "unclassified.intent", matchedRuleId: null, deterministic: true };
}
