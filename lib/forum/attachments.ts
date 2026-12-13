import "server-only"

import { createHash, randomUUID } from "node:crypto"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import {
  decodeStrictBase64,
  detectAttachmentMimeType,
  FORUM_LIMITS,
  sanitizeAttachmentFilename,
  type ForumAttachmentMimeType,
} from "@/lib/forum/policy"

export type PendingAttachment = {
  filename: string
  mimeType: ForumAttachmentMimeType
  bytes: Uint8Array
  sha256: string
}

export type PublicAttachment = {
  id: string
  filename: string
  mimeType: ForumAttachmentMimeType
  byteSize: number
}

/** Validates attachments sent with a topic or reply. Nothing is stored here. */
export function parsePendingAttachments(
  value: unknown,
): { ok: true; files: PendingAttachment[] } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, files: [] }
  if (!Array.isArray(value)) return { ok: false, error: "Los archivos deben enviarse como una lista." }
  if (value.length > FORUM_LIMITS.attachmentsPerPost) {
    return { ok: false, error: `Puedes adjuntar hasta ${FORUM_LIMITS.attachmentsPerPost} archivos por publicación.` }
  }
  const files: PendingAttachment[] = []
  let total = 0
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { ok: false, error: "Archivo no válido." }
    const { filename, mimeType, dataBase64 } = item as Record<string, unknown>
    if (typeof filename !== "string" || typeof mimeType !== "string" || typeof dataBase64 !== "string") {
      return { ok: false, error: "Cada archivo necesita nombre, tipo y contenido." }
    }
    const bytes = decodeStrictBase64(dataBase64)
    if (!bytes) return { ok: false, error: "El contenido del archivo no es base64 válido." }
    total += bytes.length
    if (total > FORUM_LIMITS.attachmentsTotalMaxBytes) {
      return { ok: false, error: `Los archivos de una publicación no pueden superar ${FORUM_LIMITS.attachmentsTotalMaxBytes / 1024 / 1024} MB en total.` }
    }
    const checked = detectAttachmentMimeType(bytes, mimeType)
    if (!checked.ok) return { ok: false, error: checked.error }
    files.push({
      filename: sanitizeAttachmentFilename(filename),
      mimeType: checked.mimeType,
      bytes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    })
  }
  return { ok: true, files }
}

/** Stores pending attachments inside the caller's transaction. */
export async function insertPendingAttachments(
  client: PoolClient,
  owner: { topicId: string; replyId: string | null; userId: string },
  files: PendingAttachment[],
): Promise<void> {
  for (const file of files) {
    await client.query(
      `INSERT INTO public.forum_attachments
         (id, topic_id, reply_id, user_id, filename, mime_type, byte_size, sha256, content)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        randomUUID(),
        owner.topicId,
        owner.replyId,
        owner.userId,
        file.filename,
        file.mimeType,
        file.bytes.length,
        file.sha256,
        Buffer.from(file.bytes),
      ],
    )
  }
}

/** Metadata only (never the bytes) for the attachments of a topic itself. */
export async function listTopicAttachments(topicId: string): Promise<PublicAttachment[]> {
  const result = await pool.query(
    `SELECT id, filename, mime_type AS "mimeType", byte_size AS "byteSize"
       FROM public.forum_attachments
      WHERE topic_id = $1 AND reply_id IS NULL
      ORDER BY created_at ASC, id ASC`,
    [topicId],
  )
  return result.rows as PublicAttachment[]
}

/** Metadata only for the attachments of a page of replies, grouped by reply id. */
export async function listTopicAttachmentsByTopic(topicIds: string[]): Promise<Record<string, PublicAttachment[]>> {
  const grouped: Record<string, PublicAttachment[]> = {}
  if (topicIds.length === 0) return grouped
  const result = await pool.query(
    `SELECT id, topic_id AS "topicId", filename, mime_type AS "mimeType", byte_size AS "byteSize"
       FROM public.forum_attachments
      WHERE topic_id = ANY($1::text[]) AND reply_id IS NULL
      ORDER BY created_at ASC, id ASC`,
    [topicIds],
  )
  for (const row of result.rows as Array<PublicAttachment & { topicId: string }>) {
    const { topicId, ...attachment } = row
    ;(grouped[topicId] ??= []).push(attachment)
  }
  return grouped
}

export async function listReplyAttachments(replyIds: string[]): Promise<Record<string, PublicAttachment[]>> {
  const grouped: Record<string, PublicAttachment[]> = {}
  if (replyIds.length === 0) return grouped
  const result = await pool.query(
    `SELECT id, reply_id AS "replyId", filename, mime_type AS "mimeType", byte_size AS "byteSize"
       FROM public.forum_attachments
      WHERE reply_id = ANY($1::text[])
      ORDER BY created_at ASC, id ASC`,
    [replyIds],
  )
  for (const row of result.rows as Array<PublicAttachment & { replyId: string }>) {
    const { replyId, ...attachment } = row
    ;(grouped[replyId] ??= []).push(attachment)
  }
  return grouped
}

/** Bytes of one attachment, only while its topic and (if any) reply are visible to the public. */
export async function getPublicAttachment(
  id: string,
): Promise<{ filename: string; mimeType: ForumAttachmentMimeType; sha256: string; content: Buffer } | null> {
  const result = await pool.query(
    `SELECT a.filename, a.mime_type AS "mimeType", a.sha256, a.content
       FROM public.forum_attachments a
       JOIN public.forum_topics t ON t.id = a.topic_id AND t.moderation_status = 'visible'
       LEFT JOIN public.forum_replies r ON r.id = a.reply_id
      WHERE a.id = $1
        AND (a.reply_id IS NULL OR r.moderation_status = 'visible')`,
    [id],
  )
  if (!result.rowCount) return null
  return result.rows[0] as { filename: string; mimeType: ForumAttachmentMimeType; sha256: string; content: Buffer }
}
