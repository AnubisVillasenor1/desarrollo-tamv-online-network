import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http";
import { canonicalPublicationHash, generateRelayContent, sha256, SOCIAL_NETWORKS, type PublicationType } from "@/lib/social-relay";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function validSourceUrl(value: string): string | null {
  if (!value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch { return null; }
}

function imageType(bytes: Buffer, declared: string): string | null {
  if (declared === "image/png" && bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return declared;
  if (declared === "image/jpeg" && bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return declared;
  if (declared === "image/webp" && bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return declared;
  return null;
}

function validType(value: string): value is PublicationType {
  return ["evidence", "debate", "history", "announcement"].includes(value);
}

function getNetworkStates() {
  const facebookConfigured = Boolean(process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ID && process.env.TAMV_SOCIAL_FACEBOOK_PAGE_ACCESS_TOKEN);
  return {
    facebook: { state: facebookConfigured ? "configured_unverified" : "pending_connection", label: facebookConfigured ? "Credenciales presentes · API sin verificar" : "Pendiente de conexión", detail: facebookConfigured ? "Falta una comprobación real de permisos y publicación." : "Configura credenciales privadas y valida la API antes de publicar." },
    instagram: { state: "pending_connection", label: "Pendiente de conectar", detail: "La cuenta y los permisos deben validarse." },
    threads: { state: "pending_connection", label: "Pendiente de conectar", detail: "La cuenta y los permisos deben validarse." },
    tiktok: { state: "account_missing", label: "Pendiente de crear cuenta", detail: "Crear y verificar la cuenta en la plataforma." },
    youtube: { state: "account_missing", label: "Pendiente de crear canal", detail: "Crear y verificar el canal en la plataforma." },
    telegram: { state: "account_missing", label: "Pendiente de crear canal", detail: "Crear el canal y configurar su integración." },
    reddit: { state: "account_missing", label: "Pendiente de crear espacio", detail: "Crear cuenta y espacio antes de conectar." },
    linkedin: { state: "account_missing", label: "Pendiente de crear página", detail: "Crear la página y autorizar la integración." },
    x: { state: "account_missing", label: "Pendiente de crear cuenta", detail: "Crear la cuenta y validar acceso a la API." },
    whatsapp: { state: "account_missing", label: "Pendiente de crear canal", detail: "Crear el canal; solo distribuir a suscriptores." },
  };
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "social-relay-publications-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para consultar Social Relay.", 401);
  const result = await pool.query(
    `SELECT p.id, p.title, p.body, p.publication_type AS "type", p.source_url AS "sourceUrl",
            p.image_mime AS "imageMime", p.image_sha256 AS "imageSha256", p.revision,
            p.canonical_sha256 AS "canonicalSha256", p.created_at AS "createdAt", p.updated_at AS "updatedAt",
            COALESCE(jsonb_agg(jsonb_build_object(
              'id', v.id, 'network', v.network, 'content', v.content,
              'contentSha256', v.content_sha256, 'status', v.delivery_status,
              'externalUrl', v.external_url, 'failureReason', v.failure_reason, 'revision', v.revision
            ) ORDER BY v.network) FILTER (WHERE v.id IS NOT NULL), '[]'::jsonb) AS versions,
            COALESCE((SELECT jsonb_agg(jsonb_build_object('revision', r.revision, 'title', r.title, 'canonicalSha256', r.canonical_sha256, 'createdAt', r.created_at) ORDER BY r.revision DESC)
              FROM public.social_relay_publication_revisions r WHERE r.publication_id = p.id), '[]'::jsonb) AS revisions
       FROM public.social_relay_publications p
       LEFT JOIN public.social_relay_versions v ON v.publication_id = p.id AND v.revision = p.revision
      WHERE p.user_id = $1
      GROUP BY p.id
      ORDER BY p.created_at DESC LIMIT 100`,
    [session.user.id],
  );
  return apiJson({ publications: result.rows, networkStates: getNetworkStates() });
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "social-relay-publications-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para crear una publicación.", 401);
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_IMAGE_BYTES + 32_000) return apiError("La imagen o el formulario supera el límite permitido.", 413);

  let form: FormData;
  try { form = await request.formData(); } catch { return apiError("El formulario no se pudo interpretar.", 400); }
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const typeValue = String(form.get("type") ?? "");
  const sourceInput = String(form.get("sourceUrl") ?? "").trim();
  if (title.length < 1 || title.length > 200 || body.length < 1 || body.length > 6000 || !validType(typeValue)) {
    return apiError("Título, texto o tipo no válido. Límites: título 200, texto 6000.", 400);
  }
  const sourceUrl = sourceInput ? validSourceUrl(sourceInput) : null;
  if (sourceInput && !sourceUrl) return apiError("La fuente debe ser una URL HTTPS válida.", 400);

  let imageBytes: Buffer | null = null;
  let imageMime: string | null = null;
  let imageSha256: string | null = null;
  const image = form.get("image");
  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE_BYTES) return apiError("La imagen supera el límite de 3 MiB.", 413);
    imageBytes = Buffer.from(await image.arrayBuffer());
    imageMime = imageType(imageBytes, image.type);
    if (!imageMime) return apiError("Solo se aceptan imágenes JPEG, PNG o WebP válidas.", 415);
    imageSha256 = sha256(imageBytes);
  }

  const canonical = { schemaVersion: 1 as const, title, body, type: typeValue, sourceUrl, imageSha256 };
  const canonicalSha256 = canonicalPublicationHash(canonical);
  const id = `TAMV-PUB-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;
  const generated = generateRelayContent({ title, body, type: typeValue, sourceUrl });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT id FROM public."user" WHERE id = $1 FOR UPDATE`, [session.user.id]);
    const rate = await client.query(
      "SELECT count(*)::int AS total FROM public.social_relay_publications WHERE user_id = $1 AND created_at >= now() - interval '24 hours'",
      [session.user.id],
    );
    if (Number(rate.rows[0]?.total ?? 0) >= 30) {
      await client.query("ROLLBACK");
      return apiError("Límite temporal alcanzado: máximo 30 registros por cuenta cada 24 horas.", 429);
    }
    await client.query(
      `INSERT INTO public.social_relay_publications
        (id, user_id, title, body, publication_type, source_url, image_bytes, image_mime, image_sha256, revision, canonical_sha256)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10)`,
      [id, session.user.id, title, body, typeValue, sourceUrl, imageBytes, imageMime, imageSha256, canonicalSha256],
    );
    await client.query(
      `INSERT INTO public.social_relay_publication_revisions
        (id, publication_id, revision, title, body, publication_type, source_url, image_sha256, canonical_sha256, created_by)
       VALUES ($1,$2,1,$3,$4,$5,$6,$7,$8,$9)`,
      [randomUUID(), id, title, body, typeValue, sourceUrl, imageSha256, canonicalSha256, session.user.id],
    );
    for (const network of SOCIAL_NETWORKS) {
      const content = generated[network];
      await client.query(
        `INSERT INTO public.social_relay_versions
          (id, publication_id, revision, network, content, content_sha256, delivery_status)
         VALUES ($1,$2,1,$3,$4::jsonb,$5,'ready')`,
        [randomUUID(), id, network, JSON.stringify(content), sha256(JSON.stringify(content))],
      );
    }
    await client.query(
      `INSERT INTO public.social_relay_events (id, publication_id, user_id, action, detail)
       VALUES ($1,$2,$3,'created',$4::jsonb)`,
      [randomUUID(), id, session.user.id, JSON.stringify({ revision: 1, canonicalSha256, versionsGenerated: SOCIAL_NETWORKS.length })],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Social Relay create failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar el registro canónico.", 500);
  } finally {
    client.release();
  }
  return apiJson({
    publication: {
      id, title, body, type: typeValue, sourceUrl, revision: 1,
      createdAt: new Date().toISOString(), canonicalSha256,
      generatedVersions: SOCIAL_NETWORKS.length, externalPublications: 0,
    },
  }, 201);
}
