import { z } from "zod";

const text = z.string().trim().min(1).max(4000);
const key = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).refine((k) => k !== "__proto__", "clave reservada");

export const QuestionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("noul"),
    instructions: text,
    criteria: z.strictObject({ true: text, false: text }).optional(),
  }),
  z.strictObject({
    type: z.literal("choice"),
    instructions: text,
    criteria: z.record(key, text).refine((c) => {
      const n = Object.keys(c).length;
      return n >= 2 && n <= 26;
    }, "choice requiere entre 2 y 26 opciones"),
  }),
  z.strictObject({
    type: z.literal("score"),
    instructions: text,
    criteria: z.array(text).min(2).max(10),
  }),
]);
export type Question = z.infer<typeof QuestionSchema>;

export const DecisionRequestSchema = z.strictObject({
  requestId: z.string().min(1).max(128),
  state: z.string().trim().min(1).max(100_000),
  questions: z.record(key, QuestionSchema).refine((q) => {
    const n = Object.keys(q).length;
    return n >= 1 && n <= 32;
  }, "se requieren entre 1 y 32 preguntas"),
});
export type DecisionRequest = z.infer<typeof DecisionRequestSchema>;

/** Salida cruda de un proveedor: SIN valores por defecto. */
export type RawAnswer =
  | { type: "noul"; value: number }
  | { type: "choice"; probabilities: Record<string, number> }
  | { type: "score"; probabilities: number[] };

/** `probability` es la del modelo; NO está calibrada contra resultados reales. */
export type Answer =
  | { type: "noul"; noul: number; calibrated: false }
  | { type: "choice"; choice: string; probability: number; margin: number; probabilities: Record<string, number>; calibrated: false }
  | { type: "score"; score: number; maxScore: number; levelIndex: number; levelLabel: string; probabilities: number[]; calibrated: false };
