import { z } from "zod";
import { mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { verifyDocumentWatermark } from "@/lib/isabella/watermark";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ document: z.string().min(1).max(500_000) }).strict();

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "isabella-verify-document", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readMLJson(request, 2_000_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "VERIFY_DOCUMENT_INPUT_INVALID" });
  const trustedKey = (
    process.env.ISABELLA_WATERMARK_PUBLIC_KEY_HEX ??
    process.env.ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX ??
    ""
  ).trim();
  if (!/^[a-f0-9]{64}$/.test(trustedKey)) return mlJson(503, { error: "WATERMARK_TRUST_KEY_NOT_CONFIGURED" });
  const verification = verifyDocumentWatermark(parsed.data.document, trustedKey);
  return mlJson(200, { ...verification });
}
