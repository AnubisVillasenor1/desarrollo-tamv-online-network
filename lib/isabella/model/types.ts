import type { DataClass, RiskLevel } from "../types.ts";
import type { SupportedLanguage } from "../languages.ts";

export type ModelReasoning = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export type ModelProvider = "vercel-ai-gateway" | "deepseek";

export interface ModelConfig {
  model: string;
  maxOutputTokens: number;
  timeoutMs: number;
  reasoning: ModelReasoning;
}

export type ModelConfigResult =
  | { ok: true; config: ModelConfig }
  | { ok: false; reason: "invalid_config"; detail: string };

export interface ModelContextItem {
  title: string;
  text: string;
  url?: string;
}

export interface ModelChatInput {
  message: string;
  context?: ModelContextItem[];
  dataClasses?: DataClass[];
  consentGranted?: boolean;
  humanApproved?: boolean;
  riskLevel?: RiskLevel;
  purpose?: string;
  model?: string;
  /** Idioma obligatorio de respuesta (allowlist de 12 idiomas). */
  responseLanguage?: SupportedLanguage;
  signal?: AbortSignal;
}

export interface ModelUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ModelGenerationRequest {
  model: string;
  messages: Array<{ role: "system" | "user"; content: string }>;
  maxOutputTokens: number;
  reasoning?: Exclude<ModelReasoning, "off">;
  signal: AbortSignal;
}

export interface ModelGenerationResponse {
  text: string;
  reasoningText?: string;
  usage?: {
    inputTokens?: number | null;
    outputTokens?: number | null;
    totalTokens?: number | null;
  };
}

export type ModelGenerator = (request: ModelGenerationRequest) => Promise<ModelGenerationResponse>;

export interface RedactionSummary {
  categories: string[];
  total_matches: number;
  stripped_query_params_in_urls: number;
}

export interface ModelAudit {
  provider: ModelProvider;
  model: string;
  reasoning: ModelReasoning;
  max_tokens: number;
  purpose: string;
  response_language?: SupportedLanguage;
  request_digest: string;
  response_digest: string;
  input_chars: number;
  sanitized_input_chars: number;
  context_items: number;
  redactions: string[];
  redaction_summary: RedactionSummary;
  has_reasoning_content: boolean;
  untrusted_context: boolean;
  timestamp: string;
}

export interface ModelGovernance {
  decision: string;
  rationale: string;
  policies: string[];
  requiresHumanReview: boolean;
}

export type ModelErrorCode =
  | "MODEL_INVALID_CONFIG"
  | "INVALID_MODEL_REQUEST"
  | "GOVERNANCE_BLOCKED"
  | "HUMAN_APPROVAL_REQUIRED"
  | "CONSENT_REQUIRED"
  | "SECRET_MATERIAL"
  | "MODEL_TIMEOUT"
  | "MODEL_AUTH_FAILED"
  | "MODEL_RATE_LIMITED"
  | "MODEL_UPSTREAM_ERROR"
  | "MODEL_INVALID_RESPONSE"
  | "AI_PRICING_NOT_CONFIGURED"
  | "AI_BUDGET_EXCEEDED"
  | "AI_BUDGET_NOT_CONFIGURED"
  | "AI_BILLING_UNAVAILABLE"
  | "AI_CREDIT_POOL_NOT_CONFIGURED"
  | "AI_CREDIT_POOL_EXHAUSTED"
  | "AI_USAGE_RECONCILIATION_REQUIRED";

export type ModelChatResult =
  | {
      ok: true;
      content: string;
      usage: ModelUsage;
      audit: ModelAudit;
      governance: ModelGovernance;
    }
  | {
      ok: false;
      status: number;
      code: ModelErrorCode;
      detail?: string;
      governance?: ModelGovernance;
    };

export interface ModelRuntime {
  config: ModelConfig;
  generate?: ModelGenerator;
  now?: () => Date;
}
