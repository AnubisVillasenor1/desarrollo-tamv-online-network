import { z } from "zod";

const HOST_LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
const DOMAIN_PATTERN = new RegExp("^(?=.{1,253}$)" + HOST_LABEL + "(?:\\." + HOST_LABEL + ")+$", "u");
const REF_PATTERN = /^@e[1-9][0-9]{0,5}$/u;
const SAFE_SESSION_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/u;

export const BrowserTaskSchema = z.object({
  taskId: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u),
  objective: z.string().trim().min(1).max(500),
  mode: z.literal("governed").default("governed"),
  sessionId: z.string().regex(SAFE_SESSION_PATTERN),
  allowedDomains: z.array(z.string().toLowerCase().regex(DOMAIN_PATTERN)).min(1).max(50),
  allowSubdomains: z.boolean().default(false),
  maxActions: z.number().int().min(1).max(100).default(100),
  maxRetries: z.number().int().min(0).max(3).default(3),
  maxReplans: z.number().int().min(0).max(5).default(5),
  timeoutSeconds: z.number().int().min(1).max(120).default(120),
  verifyAfterAction: z.boolean().default(true),
  captureFailureEvidence: z.boolean().default(true),
}).strict();

const RefSchema = z.string().regex(REF_PATTERN);
const PublicInputSchema = {
  value: z.string().max(10_000),
  sensitivity: z.enum(["public", "sensitive"]),
};

export const BrowserActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("navigate"), url: z.string().url().max(4096) }).strict(),
  z.object({ kind: z.literal("snapshot") }).strict(),
  z.object({ kind: z.literal("get_url") }).strict(),
  z.object({ kind: z.literal("screenshot"), path: z.string().max(240).optional() }).strict(),
  z.object({ kind: z.literal("back") }).strict(),
  z.object({ kind: z.literal("forward") }).strict(),
  z.object({ kind: z.literal("reload") }).strict(),
  z.object({ kind: z.literal("scroll"), direction: z.enum(["up", "down"]), amount: z.number().int().min(1).max(2000) }).strict(),
  z.object({ kind: z.literal("hover"), ref: RefSchema }).strict(),
  z.object({ kind: z.literal("click"), ref: RefSchema }).strict(),
  z.object({ kind: z.literal("fill"), ref: RefSchema, ...PublicInputSchema }).strict(),
  z.object({ kind: z.literal("type"), ref: RefSchema, ...PublicInputSchema }).strict(),
  z.object({ kind: z.literal("select"), ref: RefSchema, ...PublicInputSchema }).strict(),
  z.object({ kind: z.literal("auth_login"), profile: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/u) }).strict(),
  z.object({ kind: z.literal("upload"), ref: RefSchema, filePath: z.string().min(1).max(1024) }).strict(),
  z.object({ kind: z.literal("download"), ref: RefSchema, fileName: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/u) }).strict(),
  z.object({ kind: z.literal("close") }).strict(),
]);

export const ApprovalGrantSchema = z.object({
  id: z.string().trim().min(8).max(160),
  taskId: z.string().trim().min(1).max(128),
  actionDigest: z.string().regex(/^[a-f0-9]{64}$/u),
  approvedBy: z.string().trim().min(1).max(200),
  expiresAt: z.string().datetime({ offset: true }),
  proof: z.string().min(16).max(4096),
}).strict();

export type BrowserTask = z.infer<typeof BrowserTaskSchema>;
export type BrowserAction = z.infer<typeof BrowserActionSchema>;
export type ApprovalGrant = z.infer<typeof ApprovalGrantSchema>;
