import { z } from "zod";

export const ProbabilitySchema = z.number().min(0).max(1).finite();

export const ChoiceInputSchema = z.object({
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(32).refine((v) => new Set(v).size === v.length, "options must be unique"),
  // Probabilidades declaradas por proveedor/modelo. Deben cubrir TODAS las opciones.
  probabilities: z.array(ProbabilitySchema).optional(),
  evidenceIds: z.array(z.string().trim().min(1).max(200)).max(64).optional(),
  // Si no hay evidencia, se marca explícitamente; no se inventa una distribución.
  evidenceAbsent: z.boolean().optional(),
}).strict();

export type ChoiceInput = z.infer<typeof ChoiceInputSchema>;

export const NoulInputSchema = z.object({
  hypothesis: z.string().trim().min(1).max(500),
  // Probabilidad de soporte; null/undefined = ausencia de evidencia (NO cero).
  supportProbability: ProbabilitySchema.nullable().optional(),
  evidenceIds: z.array(z.string().trim().min(1).max(200)).max(64).optional(),
  evidenceAbsent: z.boolean().optional(),
}).strict();

export type NoulInput = z.infer<typeof NoulInputSchema>;

export const ScoreInputSchema = z.object({
  labels: z.array(z.string().trim().min(1).max(200)).min(2).max(32).refine((v) => new Set(v).size === v.length, "labels must be unique"),
  // Puede omitirse solo cuando un proveedor de inferencia calcula la distribución.
  probabilities: z.array(ProbabilitySchema).min(2).max(32).optional(),
  rubric: z.string().trim().min(1).max(200).optional(),
}).strict().superRefine((value, ctx) => {
  if (value.probabilities && value.probabilities.length !== value.labels.length) {
    ctx.addIssue({ code: "custom", message: "probabilities must match labels length exactly" });
  }
});

export type ScoreInput = z.infer<typeof ScoreInputSchema>;

export const VisionImageSchema = z.object({
  // Bytes reales (Uint8Array) o base64 estricto; el validador verifica firma/MIME/tamaño.
  bytes: z.instanceof(Uint8Array).optional(),
  base64: z.string().min(1).max(8_000_000).optional(),
  declaredMime: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]).optional(),
  name: z.string().trim().min(1).max(255).optional(),
}).strict().superRefine((value, ctx) => {
  if (!value.bytes && !value.base64) {
    ctx.addIssue({ code: "custom", message: "image bytes or base64 required" });
  }
});

export type VisionImageInput = z.infer<typeof VisionImageSchema>;

export const CognitiveRequestSchema = z.object({
  requestId: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/).optional(),
  intent: z.string().trim().min(1).max(500),
  text: z.string().trim().min(1).max(8000).optional(),
  images: z.array(VisionImageSchema).max(4).optional(),
  choice: ChoiceInputSchema.optional(),
  noul: NoulInputSchema.optional(),
  score: ScoreInputSchema.optional(),
  requireEvidence: z.boolean().optional(),
}).strict();

export type CognitiveRequest = z.infer<typeof CognitiveRequestSchema>;
