import { timingSafeEqual } from "node:crypto";

export function authorize(request: Request): boolean {
  const expected = (process.env.TAMV_EVIDENCE_GRAPH_SECRET?.trim() || process.env.TAMV_GOVERNANCE_SECRET?.trim());
  if (!expected || expected.length < 32) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const configured = Buffer.from(expected, "utf8");
  if (supplied.length !== configured.length) return false;
  return timingSafeEqual(supplied, configured);
}
