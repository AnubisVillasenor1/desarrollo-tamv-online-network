import { verifyToipRecord, type ToipSignedRecord } from "@/lib/toip/v0_3";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { readLimitedText } from "@/lib/http/read-limited-text";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BYTES = 256 * 1024;

/** Stateless cryptographic verification; it does not persist records or certify identity/truth. */
export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "toip-v03-verify", limit: 60, windowMs: 10 * 60 * 1000 });
  if (limited) return limited;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return Response.json({ valid:false,error:"unsupported_media_type" },{status:415,headers});
  const length = request.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > MAX_BYTES) return Response.json({valid:false,error:"payload_too_large",maxBytes:MAX_BYTES},{status:413,headers});
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({valid:false,error:"invalid_json"},{status:400,headers}); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return Response.json({valid:false,error:"invalid_shape"},{status:400,headers});
  const input = body as Record<string,unknown>;
  if (typeof input.content !== "string" || Buffer.byteLength(input.content,"utf8") > MAX_BYTES || !input.record || typeof input.record !== "object") return Response.json({valid:false,error:"record_and_content_required"},{status:400,headers});
  const result = verifyToipRecord(input.record as ToipSignedRecord,input.content);
  return Response.json({...result,semantics:"Cryptographic integrity only; real-world identity, issuer authority, truth, semantic fidelity, trusted time and persistent registration are not established."},{status:result.valid?200:422,headers});
}
