import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http";
import { canonicalPublicationHash, generateRelayContent, sha256, SOCIAL_NETWORKS, type PublicationType, type SocialNetwork } from "@/lib/social-relay";
import { dispatchToFacebook, unsupportedNetworkDispatch } from "@/lib/social-relay-dispatch";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isType(value: unknown): value is PublicationType {
  return typeof value === "string" && ["evidence", "debate", "history", "announcement"].includes(value);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "social-relay-publications-id-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para modificar la publicación.", 401);
  const { id } = await context.params;
  if (!/^TAMV-PUB-[A-F0-9]{16}$/.test(id)) return apiError("Identificador no válido.", 400);
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("JSON no válido.", 400); }
  if (!body || typeof body !== "object") return apiError("Contenido no válido.", 400);
  const input = body as Record<string, unknown>;

  if (input.action === "verify-integrity") {
    const current = await pool.query(
      "SELECT title, body, publication_type AS type, source_url AS \"sourceUrl\", image_sha256 AS \"imageSha256\", canonical_sha256 AS \"canonicalSha256\" FROM public.social_relay_publications WHERE id=$1 AND user_id=$2",
      [id, session.user.id],
    );
    if (!current.rowCount) return apiError("Publicación no encontrada.", 404);
    const row = current.rows[0];
    const computed = canonicalPublicationHash({
      schemaVersion: 1,
      title: row.title,
      body: row.body,
      type: row.type,
      sourceUrl: row.sourceUrl,
      imageSha256: row.imageSha256,
    });
    return apiJson({ ok: true, valid: computed === row.canonicalSha256, storedHash: row.canonicalSha256, computedHash: computed });
  }

  if (input.action === "track") {
    const network = input.network as SocialNetwork;
    const event = input.event;
    if (!SOCIAL_NETWORKS.includes(network) || (event !== "copied" && event !== "opened_platform")) {
      return apiError("Evento de auditoría no válido.", 400);
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const owned = await client.query(
        "SELECT id FROM public.social_relay_publications WHERE id=$1 AND user_id=$2 FOR UPDATE",
        [id, session.user.id],
      );
      if (!owned.rowCount) { await client.query("ROLLBACK"); return apiError("Publicación no encontrada.", 404); }
      const version = await client.query(
        "SELECT id FROM public.social_relay_versions WHERE publication_id=$1 AND revision=(SELECT revision FROM public.social_relay_publications WHERE id=$1) AND network=$2",
        [id, network],
      );
      if (!version.rowCount) { await client.query("ROLLBACK"); return apiError("Adaptación no encontrada.", 404); }
      await client.query(
        "INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",
        [randomUUID(), id, version.rows[0].id, session.user.id, event, JSON.stringify({ network, effect: event === "copied" ? "copied_to_clipboard" : "opened_platform_page" })],
      );
      await client.query("COMMIT");
      return apiJson({ ok: true, tracked: event });
    } catch {
      await client.query("ROLLBACK").catch(() => undefined);
      return apiError("No se pudo registrar el evento.", 500);
    } finally { client.release(); }
  }

  if (input.action === "record-evidence") {
    const network = input.network as SocialNetwork;
    const externalUrl = typeof input.externalUrl === "string" ? input.externalUrl.trim() : "";
    const note = typeof input.note === "string" ? input.note.trim().slice(0, 1000) : "";
    if (!SOCIAL_NETWORKS.includes(network) || !externalUrl) return apiError("Red y URL de evidencia son obligatorias.", 400);
    try { const parsed = new URL(externalUrl); if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error(); }
    catch { return apiError("La evidencia debe ser una URL HTTPS válida.", 400); }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const owned = await client.query(
        "SELECT id FROM public.social_relay_publications WHERE id=$1 AND user_id=$2 FOR UPDATE",
        [id, session.user.id],
      );
      if (!owned.rowCount) { await client.query("ROLLBACK"); return apiError("Publicación no encontrada.", 404); }
      const version = await client.query(
        "SELECT id FROM public.social_relay_versions WHERE publication_id=$1 AND revision=(SELECT revision FROM public.social_relay_publications WHERE id=$1) AND network=$2",
        [id, network],
      );
      if (!version.rowCount) { await client.query("ROLLBACK"); return apiError("Adaptación no encontrada.", 404); }
      const versionId = version.rows[0].id as string;
      await client.query(
        "UPDATE public.social_relay_versions SET external_url=$1, updated_at=now() WHERE id=$2",
        [externalUrl, versionId],
      );
      await client.query(
        "INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail) VALUES ($1,$2,$3,$4,'evidence_added',$5::jsonb)",
        [randomUUID(), id, versionId, session.user.id, JSON.stringify({ network, externalUrl, note, verification: "evidence_recorded_not_platform_verified" })],
      );
      await client.query("COMMIT");
      return apiJson({ ok: true, statusUnchanged: true, evidenceRecorded: true, verifiedByPlatform: false });
    } catch {
      await client.query("ROLLBACK").catch(() => undefined);
      return apiError("No se pudo registrar la evidencia.", 500);
    } finally { client.release(); }
  }

  if (input.action === "record-failure" || input.action === "set-ready") {
    const network = input.network as SocialNetwork;
    const reason = typeof input.reason === "string" ? input.reason.trim().slice(0, 1000) : "";
    if (!SOCIAL_NETWORKS.includes(network)) return apiError("Red no válida.", 400);
    if (input.action === "record-failure" && !reason) return apiError("Describe brevemente el fallo registrado.", 400);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const owned = await client.query(
        "SELECT id FROM public.social_relay_publications WHERE id=$1 AND user_id=$2 FOR UPDATE",
        [id, session.user.id],
      );
      if (!owned.rowCount) { await client.query("ROLLBACK"); return apiError("Publicación no encontrada.", 404); }
      const version = await client.query(
        "SELECT id FROM public.social_relay_versions WHERE publication_id=$1 AND revision=(SELECT revision FROM public.social_relay_publications WHERE id=$1) AND network=$2",
        [id, network],
      );
      if (!version.rowCount) { await client.query("ROLLBACK"); return apiError("Adaptación no encontrada.", 404); }
      const versionId = version.rows[0].id as string;
      const status = input.action === "record-failure" ? "failed" : "ready";
      await client.query(
        "UPDATE public.social_relay_versions SET delivery_status=$1, failure_reason=$2, updated_at=now() WHERE id=$3",
        [status, status === "failed" ? reason : null, versionId],
      );
      await client.query(
        "INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail) VALUES ($1,$2,$3,$4,'status_changed',$5::jsonb)",
        [randomUUID(), id, versionId, session.user.id, JSON.stringify({ network, status, reason: status === "failed" ? reason : null, source: "manual_operator" })],
      );
      await client.query("COMMIT");
      return apiJson({ ok: true, status, verifiedByPlatform: false });
    } catch {
      await client.query("ROLLBACK").catch(() => undefined);
      return apiError("No se pudo actualizar el estado del repetidor.", 500);
    } finally { client.release(); }
  }

  if (input.action === "dispatch") {
    const network = input.network as SocialNetwork;
    if (!SOCIAL_NETWORKS.includes(network)) return apiError("Red no válida.", 400);
    const owned = await pool.query(
      `SELECT v.id, v.content, v.delivery_status AS status FROM public.social_relay_versions v
       JOIN public.social_relay_publications p ON p.id = v.publication_id
       WHERE p.id=$1 AND p.user_id=$2 AND v.revision=p.revision AND v.network=$3`,
      [id, session.user.id, network],
    );
    if (!owned.rowCount) return apiError("Adaptación no encontrada.", 404);
    const version = owned.rows[0];
    if (version.status === "published") return apiError("Esta adaptación ya está publicada en la plataforma.", 409);
    const content = version.content as { text?: unknown; sourceUrl?: unknown };
    const result = network === "facebook"
      ? await dispatchToFacebook({
          text: typeof content.text === "string" ? content.text : "",
          link: typeof content.sourceUrl === "string" ? content.sourceUrl : null,
          config: {
            pageId: process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ID,
            pageAccessToken: process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN,
          },
        })
      : unsupportedNetworkDispatch(network);
    if (!result.ok) {
      await pool.query(
        "INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail) VALUES ($1,$2,$3,$4,'status_changed',$5::jsonb)",
        [randomUUID(), id, version.id, session.user.id, JSON.stringify({ network, dispatch: "blocked", code: result.code, blockedBy: result.blockedBy, verifiedByPlatform: false })],
      ).catch(() => undefined);
      return apiJson({ ok: false, status: version.status, code: result.code, blockedBy: result.blockedBy, verifiedByPlatform: false }, 409);
    }
    await pool.query(
      "UPDATE public.social_relay_versions SET delivery_status='published', external_url=$1, external_post_id=$2, failure_reason=NULL, updated_at=now() WHERE id=$3",
      [result.externalUrl, result.externalPostId, version.id],
    );
    await pool.query(
      "INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail) VALUES ($1,$2,$3,$4,'status_changed',$5::jsonb)",
      [randomUUID(), id, version.id, session.user.id, JSON.stringify({ network, dispatch: "published", externalPostId: result.externalPostId, verifiedByPlatform: true })],
    );
    return apiJson({ ok: true, status: "published", externalUrl: result.externalUrl, externalPostId: result.externalPostId, verifiedByPlatform: true });
  }

  if (input.action === "record-manual-outcome") {
    const network = input.network as SocialNetwork;
    const externalUrl = typeof input.externalUrl === "string" ? input.externalUrl.trim() : "";
    if (!SOCIAL_NETWORKS.includes(network)) return apiError("Red no válida.", 400);
    if (externalUrl) {
      try { const parsed = new URL(externalUrl); if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error(); }
      catch { return apiError("La evidencia debe ser una URL HTTPS válida.", 400); }
    }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const owned = await client.query(
        "SELECT id FROM public.social_relay_publications WHERE id=$1 AND user_id=$2 FOR UPDATE",
        [id, session.user.id],
      );
      if (!owned.rowCount) { await client.query("ROLLBACK"); return apiError("Publicación no encontrada.", 404); }
      const version = await client.query(
        "SELECT id FROM public.social_relay_versions WHERE publication_id=$1 AND revision=(SELECT revision FROM public.social_relay_publications WHERE id=$1) AND network=$2",
        [id, network],
      );
      if (!version.rowCount) { await client.query("ROLLBACK"); return apiError("Adaptación no encontrada.", 404); }
      const versionId = version.rows[0].id as string;
      await client.query(
        `UPDATE public.social_relay_versions SET delivery_status='user_reported_published',
           external_url=COALESCE($1, external_url), updated_at=now() WHERE id=$2`,
        [externalUrl || null, versionId],
      );
      await client.query(
        `INSERT INTO public.social_relay_events (id, publication_id, version_id, user_id, action, detail)
         VALUES ($1,$2,$3,$4,'user_reported_published',$5::jsonb)`,
        [randomUUID(), id, versionId, session.user.id, JSON.stringify({ externalUrl: externalUrl || null, verification: "user_reported_not_platform_verified" })],
      );
      await client.query("COMMIT");
      return apiJson({ ok: true, status: "user_reported_published", verifiedByPlatform: false });
    } catch {
      await client.query("ROLLBACK").catch(() => undefined);
      return apiError("No se pudo registrar el resultado manual.", 500);
    } finally { client.release(); }
  }

  if (input.action !== "edit" || typeof input.title !== "string" || typeof input.body !== "string" || !isType(input.type)) {
    return apiError("Acción o campos no válidos.", 400);
  }
  const title = input.title.trim();
  const text = input.body.trim();
  const sourceUrlInput = typeof input.sourceUrl === "string" ? input.sourceUrl.trim() : "";
  let sourceUrl: string | null = null;
  if (sourceUrlInput) {
    try {
      const parsed = new URL(sourceUrlInput);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error();
      sourceUrl = parsed.toString();
    } catch { return apiError("La fuente debe ser una URL HTTPS válida.", 400); }
  }
  if (!title || title.length > 200 || !text || text.length > 6000) return apiError("Título o texto fuera de los límites.", 400);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT id, image_sha256 AS \"imageSha256\", revision FROM public.social_relay_publications WHERE id=$1 AND user_id=$2 FOR UPDATE",
      [id, session.user.id],
    );
    if (!current.rowCount) { await client.query("ROLLBACK"); return apiError("Publicación no encontrada.", 404); }
    const revision = Number(current.rows[0].revision) + 1;
    const canonicalSha256 = canonicalPublicationHash({
      schemaVersion: 1, title, body: text, type: input.type, sourceUrl,
      imageSha256: current.rows[0].imageSha256 ?? null,
    });
    await client.query(
      `UPDATE public.social_relay_publications
       SET title=$1, body=$2, publication_type=$3, source_url=$4, revision=$5,
           canonical_sha256=$6, updated_at=now()
       WHERE id=$7 AND user_id=$8`,
      [title, text, input.type, sourceUrl, revision, canonicalSha256, id, session.user.id],
    );
    const generated = generateRelayContent({ title, body: text, type: input.type, sourceUrl });
    await client.query(
      `INSERT INTO public.social_relay_publication_revisions
        (id, publication_id, revision, title, body, publication_type, source_url, image_sha256, canonical_sha256, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [randomUUID(), id, revision, title, text, input.type, sourceUrl, current.rows[0].imageSha256 ?? null, canonicalSha256, session.user.id],
    );
    for (const network of SOCIAL_NETWORKS) {
      const content = generated[network];
      await client.query(
        `INSERT INTO public.social_relay_versions (id, publication_id, revision, network, content, content_sha256, delivery_status)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,'ready')`,
        [randomUUID(), id, revision, network, JSON.stringify(content), sha256(JSON.stringify(content))],
      );
    }
    await client.query(
      `INSERT INTO public.social_relay_events (id, publication_id, user_id, action, detail)
       VALUES ($1,$2,$3,'edited',$4::jsonb)`,
      [randomUUID(), id, session.user.id, JSON.stringify({ revision, canonicalSha256, versionsGenerated: SOCIAL_NETWORKS.length })],
    );
    await client.query("COMMIT");
    return apiJson({ ok: true, id, revision, canonicalSha256, generatedVersions: SOCIAL_NETWORKS.length });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return apiError("No fue posible crear la nueva revisión.", 500);
  } finally { client.release(); }
}
