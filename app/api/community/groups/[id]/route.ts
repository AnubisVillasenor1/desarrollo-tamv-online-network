import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson } from "@/lib/http";
import { getCommunityGroup, listGroupMembers } from "@/lib/community/groups";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "community-group-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  try {
    const session = await getRequestSession(request.headers).catch(() => null);
    const viewerId = session?.user?.id ?? null;
    const group = await getCommunityGroup(id, viewerId);
    if (!group) return apiError("Grupo no encontrado.", 404);
    const members = await listGroupMembers(group.id, viewerId);
    return apiJson({
      group,
      members: members.map(({ userId, ...member }) => ({ ...member, isViewer: userId === viewerId })),
      viewer: {
        authenticated: Boolean(viewerId),
        status: group.viewerStatus,
        role: group.viewerRole,
      },
    });
  } catch (error) {
    console.error("Community group read failed", error instanceof Error ? error.message : "unknown error");
    return apiError("El grupo no está disponible temporalmente.", 503);
  }
}
